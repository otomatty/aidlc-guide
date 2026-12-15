import { lstat } from "node:fs/promises";
import { dirname } from "node:path";
import { guardPath, readBounded } from "@andon/core-utils";
import { isWorkflows212OrLater, parseReleaseId } from "@andon/shared-types";

const CURRENT = "aidlc/.aidlc-engine/sessions/usage-ledger.json";
const LEGACY = "aidlc/.aidlc-sessions/usage-ledger.json";
/** Exact workspace paths the watcher may observe, including during migration. */
export const USAGE_LEDGER_FILES: readonly string[] = [CURRENT, LEGACY];

// Windows can report ENOENT for a child of a regular file (ENOTDIR on POSIX).
// Only a missing directory or an empty ledger slot permits the pre-migration fallback.
async function canFallBackToLegacy(current: string): Promise<boolean> {
  const sessions = dirname(current);
  for (const directory of [dirname(sessions), sessions]) {
    try {
      if (!(await lstat(directory)).isDirectory()) return false;
    } catch (error) {
      return (error as NodeJS.ErrnoException).code === "ENOENT";
    }
  }
  return true;
}

/**
 * Select one snapshot for both model observations and effectiveness. The engine
 * moves the ledger on first use, except in projects pinned to another release.
 * Keep the caller's byte limits and never migrate, merge, or fall back on a
 * malformed or inaccessible new ledger.
 */
export async function readUsageLedger(
  root: string,
  warnings: string[],
  readJson: (relative: string) => Promise<unknown>,
): Promise<unknown> {
  const current = await guardPath(root, CURRENT);
  if (!("ok" in current)) {
    warnings.push(`${CURRENT}: outside-record`);
    return null;
  }
  try {
    await lstat(current.value);
  } catch (error) {
    if (
      (error as NodeJS.ErrnoException).code === "ENOENT" &&
      (await canFallBackToLegacy(current.value))
    )
      return readJson(LEGACY);
    warnings.push(`${CURRENT}: unreadable`);
    return null;
  }
  const pin = await guardPath(root, ".aidlc-version");
  if ("ok" in pin) {
    const value = await readBounded(pin.value, 256);
    if (value.ok) {
      const version = value.value.trim();
      if (parseReleaseId(version)?.preview === null && !isWorkflows212OrLater(version))
        return readJson(LEGACY);
    }
  }
  return readJson(CURRENT);
}
