import { createHash } from "node:crypto";
import {
  lstatSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { canonicalPathSync, guardPath } from "@andon/core-utils";
import type { ReadResult } from "@andon/shared-types";
import { findNodeAtLocation, parseTree } from "jsonc-parser";

interface McpJson {
  mcpServers?: Record<string, unknown>;
}

const SERVER_KEY = "andon";
const SKILL_PATHS = [
  ".claude/skills/andon-docs/SKILL.md",
  ".cursor/skills/andon-docs/SKILL.md",
] as const;
const CONFIG_PATHS = [".mcp.json", ".cursor/mcp.json"] as const;
const BUNDLE_PATH =
  /^(.*\/)(otomatty\.andon-for-aidlc-\d+\.\d+\.\d+(?:-[\w.-]+)?)\/dist\/aidlc-mcp\.mjs$/;
const digest = (text: string) => createHash("sha256").update(text).digest("hex");

/** A checksum proves the installed Skill has not been edited since registration. */
function ownedSkill(existing: string): boolean {
  const marker = /\n<!-- andon-managed:([0-9a-f]{64}) -->\n$/.exec(existing);
  return marker !== null && digest(existing.slice(0, marker.index)) === marker[1];
}

/** Check existing ancestors too: a missing file beneath a junction has no realpath yet. */
async function guardRegistrationPath(root: string, rel: string): Promise<ReadResult<string>> {
  const parts = rel.split("/");
  for (let count = 1; count < parts.length; count++) {
    const parent = await guardPath(root, parts.slice(0, count).join("/"));
    if (!("ok" in parent)) return parent;
  }
  return guardPath(root, rel);
}

/** Check every component without following links before a write or delete. */
function prepareRegistrationPath(root: string, target: string): void {
  const rel = path.relative(path.resolve(root), target);
  if (!rel || path.isAbsolute(rel) || rel === ".." || rel.startsWith(`..${path.sep}`))
    throw new Error("registration-path-changed");
  let current = path.resolve(root);
  const realRoot = canonicalPathSync(root);
  const parts = rel.split(path.sep);
  for (let index = 0; index < parts.length; index++) {
    current = path.join(current, parts[index] as string);
    const directory = index < parts.length - 1;
    const stat = lstatSync(current, { throwIfNoEntry: false });
    if (!stat) {
      if (directory) throw new Error("registration-path-changed");
      return;
    }
    if (stat.isSymbolicLink() || (directory ? !stat.isDirectory() : !stat.isFile()))
      throw new Error("registration-path-changed");
    const real = canonicalPathSync(current);
    const realRel = path.relative(realRoot, real);
    if (path.isAbsolute(realRel) || realRel === ".." || realRel.startsWith(`..${path.sep}`))
      throw new Error("registration-path-changed");
  }
}

/** True only for the absolute bundle path this extension shipped; relative and development paths are kept. */
function generatedScript(script: string): boolean {
  const normalized = script.replace(/\\/g, "/");
  const absolute = path.posix.isAbsolute(normalized) || path.win32.isAbsolute(normalized);
  return absolute && BUNDLE_PATH.test(normalized);
}

/** Match only the generated entry, including cwd and absence of custom options. */
function generatedEntry(
  entry: unknown,
  root: string,
): entry is { command: string; args: [string, string]; cwd: string } {
  if (entry === null || typeof entry !== "object") return false;
  const value = entry as Record<string, unknown>;
  return (
    Object.keys(value).sort().join(",") === "args,command,cwd" &&
    value.command === "bun" &&
    value.cwd === root.replace(/\\/g, "/") &&
    Array.isArray(value.args) &&
    value.args.length === 2 &&
    value.args[0] === "run" &&
    typeof value.args[1] === "string" &&
    generatedScript(value.args[1])
  );
}

/** Count same-named properties so duplicate keys cannot split ownership from deletion. */
function propertyCount(text: string, objectPath: string[], key: string): number {
  const tree = parseTree(text);
  if (!tree) return 0;
  const object = objectPath.length === 0 ? tree : findNodeAtLocation(tree, objectPath);
  if (!object || object.type !== "object") return 0;
  return (object.children ?? []).filter((property) => property.children?.[0]?.value === key).length;
}

/** Drop one object member without rewriting neighbouring keys or spacing. */
function removeJsonMember(text: string, objectPath: string[], key: string): string | null {
  const tree = parseTree(text);
  if (!tree) return null;
  const object = findNodeAtLocation(tree, objectPath);
  if (!object || object.type !== "object") return null;
  const properties = object.children ?? [];
  const at = properties.findIndex((property) => property.children?.[0]?.value === key);
  if (at < 0) return null;
  const property = properties[at];
  if (!property) return null;
  let start = property.offset;
  let end = property.offset + property.length;
  const next = properties[at + 1];
  const previous = properties[at - 1];
  if (next) {
    while (end < next.offset && /\s/.test(text[end] ?? "")) end++;
    if (text[end] === ",") end++;
  } else if (previous) {
    let cursor = previous.offset + previous.length;
    while (cursor < start && /\s/.test(text[cursor] ?? "")) cursor++;
    if (text[cursor] === ",") start = cursor;
  }
  return `${text.slice(0, start)}${text.slice(end)}`;
}

function readOptional(file: string): string | null {
  try {
    return readFileSync(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function removeGeneratedServer(root: string, rel: string): Promise<boolean> {
  const guarded = await guardRegistrationPath(root, rel);
  if (!("ok" in guarded)) return false;
  const existing = await readFile(guarded.value, "utf8").catch((error) => {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  });
  if (existing === null) return false;
  let parsed: McpJson;
  try {
    parsed = JSON.parse(existing) as McpJson;
  } catch {
    return false;
  }
  if (
    parsed === null ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    parsed.mcpServers === undefined ||
    parsed.mcpServers === null ||
    typeof parsed.mcpServers !== "object" ||
    Array.isArray(parsed.mcpServers) ||
    !generatedEntry(parsed.mcpServers[SERVER_KEY], root)
  )
    return false;
  if (propertyCount(existing, [], "mcpServers") !== 1) return false;
  if (propertyCount(existing, ["mcpServers"], SERVER_KEY) !== 1) return false;
  const next = removeJsonMember(existing, ["mcpServers"], SERVER_KEY);
  if (next === null) return false;
  try {
    const rewritten = JSON.parse(next) as McpJson;
    if (
      rewritten !== null &&
      typeof rewritten === "object" &&
      !Array.isArray(rewritten) &&
      rewritten.mcpServers !== undefined &&
      rewritten.mcpServers !== null &&
      typeof rewritten.mcpServers === "object" &&
      !Array.isArray(rewritten.mcpServers) &&
      SERVER_KEY in rewritten.mcpServers
    )
      return false;
  } catch {
    return false;
  }
  prepareRegistrationPath(root, guarded.value);
  if (readOptional(guarded.value) !== existing) return false;
  writeFileSync(guarded.value, next, "utf8");
  return true;
}

async function removeOwnedSkill(root: string, rel: string): Promise<boolean> {
  const guarded = await guardRegistrationPath(root, rel);
  if (!("ok" in guarded)) return false;
  const existing = await readFile(guarded.value, "utf8").catch((error) => {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  });
  if (existing === null || !ownedSkill(existing)) return false;
  prepareRegistrationPath(root, guarded.value);
  if (readOptional(guarded.value) !== existing) return false;
  unlinkSync(guarded.value);
  const directory = path.dirname(guarded.value);
  const dirRel = path.relative(root, directory).split(path.sep).join("/");
  const guardedDir = await guardRegistrationPath(root, dirRel);
  if (!("ok" in guardedDir)) return true;
  try {
    prepareRegistrationPath(root, path.join(guardedDir.value, "SKILL.md"));
    if (readdirSync(guardedDir.value).length === 0) rmdirSync(guardedDir.value);
  } catch {
    // The Skill is already gone; leaving a non-empty or replaced directory is safe.
  }
  return true;
}

/** Remove registrations this extension previously wrote. Failures stay local to cleanup. */
export async function cleanupRetiredMcp(workspaceRoot: string): Promise<{ removed: boolean }> {
  let removed = false;
  try {
    for (const rel of CONFIG_PATHS) {
      try {
        if (await removeGeneratedServer(workspaceRoot, rel)) removed = true;
      } catch {
        // Keep cleaning the remaining files even if one config cannot be updated.
      }
    }
    for (const rel of SKILL_PATHS) {
      try {
        if (await removeOwnedSkill(workspaceRoot, rel)) removed = true;
      } catch {
        // A Skill that cannot be removed must not stop extension activation.
      }
    }
  } catch {
    return { removed };
  }
  return { removed };
}
