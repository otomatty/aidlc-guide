import { existsSync, lstatSync, readFileSync } from "node:fs";
import path from "node:path";
import { MAX_READ_BYTES } from "@andon/core-utils";
import { isReleaseId, isWorkflows212OrLater } from "@andon/shared-types";

/**
 * Which aidlc-workflows harness trees a workspace carries, and the version
 * each one records. Shared by the VS Code extension, the browser dashboard,
 * and the MCP server so every surface applies the same version check.
 */

export type HarnessId =
  | "cursor"
  | "claude"
  | "copilot"
  | "codex"
  | "kiro"
  | "kiro-ide"
  | "opencode";

export type DetectedHarness = {
  id: HarnessId;
  label: string;
};

export type HarnessDetectResult = {
  harnesses: DetectedHarness[];
  aidlcDirCollision: boolean;
};

export const HARNESS_LABELS: Record<HarnessId, string> = {
  cursor: "Cursor",
  claude: "Claude Code",
  copilot: "GitHub Copilot",
  codex: "Codex",
  kiro: "Kiro CLI (V2)",
  "kiro-ide": "Kiro",
  opencode: "opencode",
};

const PROJECTIONS = {
  ".claude": ["claude"],
  ".cursor": ["cursor"],
  ".codex": ["codex"],
  ".kiro": ["kiro", "kiro-ide"],
  ".aidlc": ["copilot", "opencode"],
} as const;

export type HarnessProjection = {
  harness: string;
  version: string;
  sourcePath: string;
  raw: string;
};

/** Both copy and native installs stamp the release that wrote each harness tree. */
function readStamp(sourcePath: string, allowed: readonly string[]): HarnessProjection | null {
  try {
    const raw = readFileSync(sourcePath, "utf8");
    const stamp = JSON.parse(raw);
    if (stamp?.schemaVersion !== 1 || !allowed.includes(stamp.distribution)) return null;
    const version =
      typeof stamp.frameworkVersion === "string" && isReleaseId(stamp.frameworkVersion)
        ? stamp.frameworkVersion
        : null;
    return version === null
      ? null
      : { harness: stamp.distribution as string, version, sourcePath, raw };
  } catch {
    return null;
  }
}

export function readHarnessProjections(root: string): HarnessProjection[] {
  const found: HarnessProjection[] = [];
  for (const [dir, allowed] of Object.entries(PROJECTIONS)) {
    const sourcePath = path.join(root, dir, "tools", "data", "aidlc-stamp.json");
    if (!existsSync(sourcePath)) continue;
    // A partial or invalid stamp is not proof of a configured installation.
    const stamp = readStamp(sourcePath, allowed);
    if (stamp) found.push(stamp);
  }
  return found;
}

/**
 * Upstream stamps both channels identically. Its packaged runtime embeds the
 * selected launch command in PROJECTED_INVOKE. Match only the exact shipped
 * Bun forms, never execute the text or use it to build a command. A missing
 * native binary or the presence of a .ts file is never evidence of a copy.
 */
export function isCopyProjection(projection: HarnessProjection): boolean {
  const data = path.dirname(projection.sourcePath);
  const tools = path.dirname(data);
  const harness = path.dirname(tools);
  const dir = path.basename(harness);
  try {
    if (JSON.parse(projection.raw).harnessDir !== dir) return false;
    if (![harness, tools, data].every((p) => lstatSync(p).isDirectory())) return false;
    if (!lstatSync(projection.sourcePath).isFile()) return false;
    const readTool = (name: string): string => {
      const file = path.join(tools, name);
      const info = lstatSync(file);
      if (!info.isFile() || info.size > MAX_READ_BYTES) return "";
      return readFileSync(file, "utf8");
    };
    const isolated = isWorkflows212OrLater(projection.version);
    const flags = isolated ? `--config=${dir}/tools/aidlc-bunfig.toml --no-env-file ` : "";
    const expected = `const PROJECTED_INVOKE = "bun ${flags}${dir}/tools/aidlc.ts";`;
    const declarations = readTool("aidlc-runtime-paths.ts").match(
      /^const PROJECTED_INVOKE = .*$/gm,
    );
    if (declarations?.length !== 1 || declarations[0] !== expected) return false;
    if (isolated && !lstatSync(path.join(tools, "aidlc-bunfig.toml")).isFile()) return false;
    return (
      lstatSync(path.join(tools, "aidlc.ts")).isFile() &&
      parseAidlcVersionSource(readTool("aidlc-version.ts")) === projection.version
    );
  } catch {
    return false;
  }
}

export type NativeProjection = HarnessProjection;

export function readNativeProjections(root: string): NativeProjection[] {
  return readHarnessProjections(root).filter((projection) => !isCopyProjection(projection));
}

/** Stamps that exist but cannot be read: a half-written release the gate must not pass. */
export function unreadableNativeStamps(root: string): string[] {
  return Object.entries(PROJECTIONS).flatMap(([dir, allowed]) => {
    const sourcePath = path.join(root, dir, "tools", "data", "aidlc-stamp.json");
    return existsSync(sourcePath) && readStamp(sourcePath, allowed) === null ? [sourcePath] : [];
  });
}

const DETECT_ORDER: HarnessId[] = [
  "cursor",
  "claude",
  "copilot",
  "codex",
  "kiro",
  "kiro-ide",
  "opencode",
];

function present(root: string, ...parts: string[]): boolean {
  return existsSync(path.join(root, ...parts));
}

function isCursor(root: string): boolean {
  return (
    present(root, ".cursor", "skills", "aidlc") || present(root, ".cursor", "aidlc-install.json")
  );
}

function isClaude(root: string): boolean {
  return present(root, ".claude", "skills", "aidlc");
}

function isCopilot(root: string): boolean {
  if (present(root, ".github", "skills", "aidlc")) return true;
  return (
    present(root, ".aidlc", "tools", "aidlc-version.ts") &&
    (present(root, ".github", "hooks", "aidlc.json") ||
      present(root, ".github", "agents", "aidlc-product-agent.md"))
  );
}

function isCodex(root: string): boolean {
  return present(root, ".codex", "tools", "aidlc-version.ts");
}

function isKiroIde(root: string): boolean {
  return present(root, ".kiro", "steering", "aidlc-active-memory.md");
}

function isKiroCli(root: string): boolean {
  return !isKiroIde(root) && present(root, ".kiro", "skills", "aidlc");
}

function isOpencode(root: string): boolean {
  return (
    present(root, ".opencode", "command", "aidlc.md") ||
    present(root, ".opencode", "plugin", "aidlc-opencode-adapter.ts")
  );
}

const DETECTORS: Record<HarnessId, (root: string) => boolean> = {
  cursor: isCursor,
  claude: isClaude,
  copilot: isCopilot,
  codex: isCodex,
  kiro: isKiroCli,
  "kiro-ide": isKiroIde,
  opencode: isOpencode,
};

export function detectHarnesses(workspaceRoot: string): HarnessDetectResult {
  return detectFromProjections(workspaceRoot, readHarnessProjections(workspaceRoot));
}

function detectFromProjections(
  workspaceRoot: string,
  projections: HarnessProjection[],
): HarnessDetectResult {
  const harnesses: DetectedHarness[] = [];
  const stamped = new Set(projections.map((p) => p.harness));
  for (const id of DETECT_ORDER) {
    const detector = DETECTORS[id];
    if (!stamped.has(id) && !detector(workspaceRoot)) continue;
    harnesses.push({ id, label: HARNESS_LABELS[id] });
  }
  const ids = new Set(harnesses.map((h) => h.id));
  return {
    harnesses,
    aidlcDirCollision: ids.has("copilot") && ids.has("opencode"),
  };
}

export type HarnessConflict = {
  ids: readonly HarnessId[];
  message: string;
};

/** Shared by the setup webview and the install/update entry points. */
export const HARNESS_CONFLICTS = [
  {
    ids: ["copilot", "opencode"],
    message: "GitHub Copilot と opencode は同じ .aidlc/ を使うため、同時に設定できません。",
  },
  {
    ids: ["kiro", "kiro-ide"],
    message:
      "Kiro（Kiro IDE・Kiro CLI v3）と Kiro CLI (V2) は同じ .kiro/ を使うため、同時に設定できません。",
  },
  ...(["kiro", "kiro-ide", "codex", "cursor"] as const).map((id) => ({
    ids: ["copilot", id] as const,
    message: `GitHub Copilot と ${HARNESS_LABELS[id]} は AGENTS.md の管理ブロックが異なるため、同時に設定できません。`,
  })),
] as const satisfies readonly HarnessConflict[];

export function findHarnessConflict(ids: readonly HarnessId[]): HarnessConflict | undefined {
  return HARNESS_CONFLICTS.find((conflict) => conflict.ids.every((id) => ids.includes(id)));
}

export function harnessVersionRel(id: HarnessId): string {
  switch (id) {
    case "cursor":
      return path.join(".cursor", "tools", "aidlc-version.ts");
    case "claude":
      return path.join(".claude", "tools", "aidlc-version.ts");
    case "copilot":
    case "opencode":
      return path.join(".aidlc", "tools", "aidlc-version.ts");
    case "codex":
      return path.join(".codex", "tools", "aidlc-version.ts");
    case "kiro":
    case "kiro-ide":
      return path.join(".kiro", "tools", "aidlc-version.ts");
    default: {
      const _never: never = id;
      return _never;
    }
  }
}

const VERSION_FILE_REL = [
  harnessVersionRel("cursor"),
  harnessVersionRel("claude"),
  harnessVersionRel("copilot"),
  harnessVersionRel("codex"),
  harnessVersionRel("kiro"),
] as const;

const VERSION_CONST_RE = /export\s+const\s+AIDLC_VERSION\s*=\s*(["'])([^"']+)\1/;
const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

export type WorkspaceAidlcVersion = {
  version: string | null;
  sourcePath: string | null;
  raw: string | null;
};

export function parseAidlcVersionSource(source: string): string | null {
  const match = VERSION_CONST_RE.exec(source);
  if (match === null || match[2] === undefined) return null;
  const value = match[2];
  // Matches the extension's parseSemver, which accepts a leading v.
  return SEMVER_RE.test(value.replace(/^[vV]/, "")) ? value : null;
}

/** Use each stamp once, then version files for older trees without stamps. */
export function readAllWorkspaceAidlcVersions(workspaceRoot: string): WorkspaceAidlcVersion[] {
  return versionsFromProjections(workspaceRoot, readHarnessProjections(workspaceRoot));
}

function versionsFromProjections(
  workspaceRoot: string,
  projections: HarnessProjection[],
): WorkspaceAidlcVersion[] {
  const found: WorkspaceAidlcVersion[] = projections.map(({ version, sourcePath, raw }) => ({
    version,
    sourcePath,
    raw,
  }));
  const stampedDirs = new Set(projections.map((p) => path.dirname(path.dirname(p.sourcePath))));
  const seen = new Set<string>();
  for (const rel of VERSION_FILE_REL) {
    const file = path.join(workspaceRoot, rel);
    if (stampedDirs.has(path.dirname(file))) continue;
    if (seen.has(file) || !existsSync(file)) continue;
    seen.add(file);
    let raw: string;
    try {
      raw = readFileSync(file, "utf8");
    } catch {
      // Present but unreadable (a directory, no permission) counts like an
      // unparseable file, so no caller mistakes it for a missing one.
      found.push({ version: null, sourcePath: file, raw: null });
      continue;
    }
    found.push({
      version: parseAidlcVersionSource(raw),
      sourcePath: file,
      raw,
    });
  }
  return found;
}

/**
 * The gate and installer need the same view of a workspace. Keep orphaned
 * records and tools with missing metadata visible, even in mixed installs.
 * Reuse one set of stamps for detection, version lookup and channel selection.
 */
export function readHarnessInventory(root: string, ids?: readonly HarnessId[]) {
  const projections = readHarnessProjections(root);
  const records = versionsFromProjections(root, projections);
  const detected =
    ids?.map((id) => ({ id, label: HARNESS_LABELS[id] })) ??
    detectFromProjections(root, projections).harnesses;
  const versions = records.map((entry) => entry.version);
  const tools = detected.map((tool) => {
    const record =
      projections.find((entry) => entry.harness === tool.id) ??
      records.find((entry) => entry.sourcePath === path.join(root, harnessVersionRel(tool.id)));
    if (!record) versions.push(null);
    return { ...tool, version: record?.version ?? null };
  });
  return { projections, records, tools, versions };
}
