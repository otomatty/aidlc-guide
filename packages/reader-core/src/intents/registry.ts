import { lstat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { guardPath, mapBounded, readBounded } from "@andon/core-utils";
import { getNodeValue, parseTree, type ParseError } from "jsonc-parser";
import { isSpaceName } from "./spaces.ts";

/** 2.12 Unit builds keep their own row to avoid conflicts in the shared list. */
export const RECORD_ENTRY_FILE = "aidlc-intent.json";
const LIST_LIMIT = 4 * 1024 * 1024;
const ENTRY_LIMIT = 256 * 1024;
type Row = Record<string, unknown>;

function object(value: unknown): value is Row {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function list(text: string): Row[] | null {
  const source = text.replace(/^\uFEFF/, "");
  try {
    const value: unknown = JSON.parse(source);
    return Array.isArray(value) ? value.filter(object) : null;
  } catch {
    // Only hand-edited lists need JSONC. Never use the parser's partial result.
  }
  try {
    const errors: ParseError[] = [];
    const tree = parseTree(source, errors, { allowTrailingComma: true });
    if (errors.length || tree?.type !== "array") return null;
    return (tree.children ?? []).map(getNodeValue).filter(object);
  } catch {
    return null;
  }
}

/** Mirrors aidlc-record-core.readListedIntents. A diff3 base belongs to neither side. */
export function listedIntents(text: string): Row[] | null {
  const whole = list(text);
  if (whole || !/^<{7}/m.test(text)) return whole;
  const ours: string[] = [];
  const theirs: string[] = [];
  let region: "both" | "ours" | "base" | "theirs" = "both";
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("<<<<<<<")) region = "ours";
    else if (region !== "both" && line.startsWith("|||||||")) region = "base";
    else if (region !== "both" && line.startsWith("=======")) region = "theirs";
    else if (region !== "both" && line.startsWith(">>>>>>>")) region = "both";
    else {
      if (region === "both" || region === "ours") ours.push(line);
      if (region === "both" || region === "theirs") theirs.push(line);
    }
  }
  const first = list(ours.join("\n"));
  const second = list(theirs.join("\n"));
  if (!first && !second) return null;
  const unique = new Map<string, Row>();
  for (const row of [...(first ?? []), ...(second ?? [])]) {
    const key = typeof row.uuid === "string" ? row.uuid : JSON.stringify(row);
    if (!unique.has(key)) unique.set(key, row);
  }
  return [...unique.values()];
}

type Read = (
  file: string,
  limit: number,
) => Promise<{ ok: true; value: string } | { ok?: false; reason: string }>;

/** listIntentDirs requires the state file. Never count a linked or orphaned row. */
async function hasRecord(file: string): Promise<boolean> {
  try {
    const dir = dirname(file);
    return (
      (await lstat(file)).isFile() &&
      (await lstat(dir)).isDirectory() &&
      (await lstat(join(dir, "aidlc-state.md"))).isFile()
    );
  } catch {
    return false;
  }
}

/** Read only the requested on-disk directories. Never resolve paths from a row. */
export async function readIntentRegistry(
  root: string,
  space: string,
  names: readonly string[],
  options: { warnings?: string[]; read?: Read; listLimit?: number } = {},
): Promise<Row[]> {
  if (!isSpaceName(space)) return [];
  const base = `aidlc/spaces/${space}/intents`;
  const shared = `${base}/intents.json`;
  const read = async (relative: string): Promise<string | null> => {
    const file = await guardPath(root, relative);
    if (!("ok" in file)) {
      options.warnings?.push(`${relative}: outside-record`);
      return null;
    }
    if (relative !== shared && !(await hasRecord(file.value))) return null;
    const limit = relative === shared ? (options.listLimit ?? LIST_LIMIT) : ENTRY_LIMIT;
    const result = await (options.read ?? readBounded)(file.value, limit);
    if (result.ok) return result.value;
    if (result.reason !== "not-found") options.warnings?.push(`${relative}: ${result.reason}`);
    return null;
  };
  const text = await read(shared);
  const parsed = text === null ? [] : listedIntents(text);
  if (!parsed) options.warnings?.push(`${shared}: invalid JSON`);
  const listed = parsed ?? [];
  const dirs = new Set(listed.map((row) => row.dirName));
  const ids = new Set(listed.map((row) => row.uuid));
  const missing = names.filter((name) => !dirs.has(name) && /^[a-z0-9][a-z0-9._-]*$/i.test(name));
  const kept = await mapBounded(missing, 4, async (name): Promise<Row | null> => {
    const relative = `${base}/${name}/${RECORD_ENTRY_FILE}`;
    const raw = await read(relative);
    if (raw === null) return null;
    try {
      const value: unknown = JSON.parse(raw);
      if (!object(value) || typeof value.uuid !== "string" || ids.has(value.uuid)) return null;
      return { ...value, dirName: name };
    } catch {
      options.warnings?.push(`${relative}: invalid JSON`);
      return null;
    }
  });
  return [...listed, ...kept.filter(object)];
}
