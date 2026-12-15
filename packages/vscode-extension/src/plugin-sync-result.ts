import { translateDoctorText } from "./doctor-messages-ja.ts";

/**
 * A successful sync can leave a plugin uncomposed. Only data.held carries
 * every hold on repeated runs, including one where a previous version remains
 * composed. Ignore intentional pauses and unrelated plugins on a named install.
 */
export function pluginSyncResult(stdout: string, plugin?: string) {
  let result: { message?: unknown; data?: { held?: unknown } } | null;
  try {
    result = JSON.parse(stdout);
  } catch {
    return { message: null, held: null };
  }
  const message = typeof result?.message === "string" ? result.message : null;
  const rows = result?.data?.held;
  if (!Array.isArray(rows) || !rows.length) return { message, held: null };
  const reasons: string[] = [];
  for (const row of rows) {
    if (!row || typeof row.name !== "string" || !/^[a-z][a-z0-9-]*$/.test(row.name)) {
      reasons.push("保留されたプラグインの情報を確認できません。");
      continue;
    }
    if (plugin && row.name !== plugin) continue;
    const reason = typeof row.reason === "string" ? row.reason.trim() : "";
    const detail = translateDoctorText(reason, "fix") ?? reason;
    reasons.push(`${row.name} の組み込みが保留されました。${detail}`);
  }
  return { message, held: reasons.length ? reasons.join("\n") : null };
}
