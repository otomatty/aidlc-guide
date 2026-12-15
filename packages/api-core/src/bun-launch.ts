import { lstat } from "node:fs/promises";
import path from "node:path";

/**
 * Mirror aidlc-runtime-paths.ts bunLaunchFlags. A 2.12 copy ships its own
 * empty config so the project's bunfig.toml does not preload code in Bun.
 * Older copies have no such file. Neither should import project .env files.
 */
export async function copyBunFlags(tools: string): Promise<string[]> {
  const config = path.join(tools, "aidlc-bunfig.toml");
  try {
    for (const entry of [path.dirname(tools), tools, config]) {
      const stat = await lstat(entry);
      if (entry === config ? !stat.isFile() : !stat.isDirectory()) {
        throw new Error("AI-DLC の Bun 設定が通常のファイルではありません。");
      }
    }
    return [`--config=${config}`, "--no-env-file"];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return ["--no-env-file"];
    throw error;
  }
}
