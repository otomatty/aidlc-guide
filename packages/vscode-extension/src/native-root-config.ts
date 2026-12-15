/** Project files shared by native setup, staged repair, and the commit summary. */
export const SHARED_CONFIG_FILES: readonly string[] = [
  ".gitignore",
  ".gitattributes",
  "AGENTS.md",
  ".mcp.json",
  ".vscode/settings.json",
  "opencode.json",
  "install.ts",
];

export function markers(rel: string, identity: string) {
  return rel.endsWith(".md")
    ? { begin: `<!-- BEGIN AI-DLC:${identity} -->`, end: `<!-- END AI-DLC:${identity} -->` }
    : { begin: `# BEGIN AI-DLC:${identity}`, end: `# END AI-DLC:${identity}` };
}

export function blockRange(text: string, rel: string, identity: string) {
  const { begin, end } = markers(rel, identity);
  const begins = text.split(begin).length - 1;
  const ends = text.split(end).length - 1;
  if (!begins && !ends) return null;
  const start = text.indexOf(begin);
  const stop = text.indexOf(end);
  if (begins !== 1 || ends !== 1 || stop < start)
    throw new Error(`設定ブロックの区切りが不正です: ${rel}`);
  return { start, end: stop + end.length, body: text.slice(start + begin.length, stop).trim() };
}
