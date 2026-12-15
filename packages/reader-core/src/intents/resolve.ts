import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { guardPath, readBounded } from "@andon/core-utils";
import type { IntentList, ReadResult } from "@andon/shared-types";
import { mainCheckoutOfWorktree } from "../git-worktree.ts";
import {
  indexIntentRecords,
  intentRecord,
  type IntentRegistryIndex,
  sortIntentNames,
} from "./order.ts";
import { readIntentRegistry } from "./registry.ts";
import { isSpaceName, readActiveSpace } from "./spaces.ts";

/**
 * L4 — cursor resolution and enumeration.
 *
 * Active resolution mirrors aidlc-lib `activeIntent()`:
 *   cursor (if it names a listed record) > lone non-archived intent > null.
 * Enumeration of `all` stays independent of the cursor (failure mode 2).
 */

export const DEFAULT_SPACE = "default";
const WORKSPACE_DIRNAME = "aidlc";

/** Cursors are one short line; the bound guards against a garbage file. */
const CURSOR_MAX_BYTES = 4096;

async function readCursor(root: string, space: string): Promise<string | null> {
  const file = await guardPath(root, `aidlc/spaces/${space}/intents/active-intent`);
  if (!("ok" in file)) return null;
  const read = await readBounded(file.value, CURSOR_MAX_BYTES);
  return read.ok ? read.value : null;
}

async function inheritedCursor(
  root: string,
  space: string,
  all: readonly string[],
): Promise<string | null> {
  const main = mainCheckoutOfWorktree(root);
  if (main === null) return null;
  const name = (await readCursor(main, space))?.trim();
  if (!name || !all.includes(name)) return null;
  const state = await guardPath(root, `aidlc/spaces/${space}/intents/${name}/aidlc-state.md`);
  if (!("ok" in state)) return null;
  try {
    return (await stat(state.value)).isFile() ? name : null;
  } catch {
    return null;
  }
}

export function intentsDirOf(rootPath: string, space: string): string {
  return path.join(rootPath, WORKSPACE_DIRNAME, "spaces", space, "intents");
}

/**
 * An explicit cursor may name an archived record, but a fresh clone must not
 * resume it implicitly (aidlc-record-core.activeIntent).
 */
export function electActive(
  all: readonly string[],
  cursor: string | null,
  registry?: IntentRegistryIndex,
): string | null {
  if (cursor !== null && all.includes(cursor)) return cursor;
  const candidates = registry
    ? all.filter((name) => {
        const status = intentRecord(registry, name)?.status;
        return typeof status !== "string" || status.trim().toLowerCase() !== "archived";
      })
    : all;
  return candidates.length === 1 ? (candidates[0] ?? null) : null;
}

export async function resolveIntents(
  rootPath: string,
  requestedSpace?: string,
): Promise<ReadResult<IntentList>> {
  if (requestedSpace !== undefined && !isSpaceName(requestedSpace))
    return { error: true, reason: "outside-record" };
  const activeSpace =
    requestedSpace === undefined
      ? await readActiveSpace(rootPath)
      : { ok: true, value: requestedSpace };
  if (!("ok" in activeSpace)) return activeSpace;
  const space = activeSpace.value;
  const dir = intentsDirOf(rootPath, space);
  const guarded = await guardPath(rootPath, path.relative(rootPath, dir));
  if (!("ok" in guarded)) return guarded;

  let all: string[];
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    all = entries.filter((e) => e.isDirectory() && !e.name.startsWith(".")).map((e) => e.name);
  } catch {
    return { ok: true, value: { space, active: null, all: [], selected: null } };
  }

  const records = await readIntentRegistry(rootPath, space, all);
  const registry = indexIntentRecords(records, all);
  all = sortIntentNames(all, registry);

  // CI / fresh clones have no committed active-intent cursor (gitignored).
  // With two or more records, lone-intent cannot elect — allow an explicit
  // override so smoke tests against the live workspace stay deterministic.
  // File cursor wins when present (local session); env fills the gap in CI.
  const localCursor = await readCursor(rootPath, space);
  const fileCursor =
    localCursor === null
      ? await inheritedCursor(rootPath, space, all)
      : localCursor.split(/\r?\n/)[0]?.trim() || null;
  const envCursor = process.env.AIDLC_ACTIVE_INTENT?.trim() || null;
  const cursor = fileCursor ?? envCursor;
  const active = electActive(all, cursor, registry);
  return { ok: true, value: { space, active, all, selected: null } };
}

/** Record directory of the active intent, or the standard no-active-intent error. */
export async function resolveRecordDir(rootPath: string): Promise<ReadResult<string>> {
  const intents = await resolveIntents(rootPath);
  if (!("ok" in intents)) return intents;
  if (intents.value.active === null) return { error: true, reason: "no-active-intent" };
  return {
    ok: true,
    value: path.join(intentsDirOf(rootPath, intents.value.space), intents.value.active),
  };
}
