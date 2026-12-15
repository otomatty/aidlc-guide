export const UNIT_DAG_PATH = "inception/units-generation/unit-of-work-dependency.md";

/** aidlc-workflows v2.12.0 `UNIT_NAME_REGEX`, with its 64-character cap. */
export const UNIT_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

/** aidlc-unit-dag.ts `UNIT_KINDS`: a DAG naming any other kind is refused. */
export const UNIT_KINDS: ReadonlySet<string> = new Set([
  "service",
  "spec",
  "ui",
  "packaging",
  "library",
]);

function unquote(value: string): string {
  const t = value.trim();
  const quoted = (t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"));
  return quoted && t.length >= 2 ? t.slice(1, -1) : t;
}

/** The first fenced yaml block declaring `units:` (aidlc-unit-dag.ts `extractYamlUnitsBlock`). */
function unitsBlock(body: string, requireClosed: boolean): string[] | null {
  const lines = body.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (!/^```ya?ml\s*$/.test((lines[i] ?? "").trim())) continue;
    let end = i + 1;
    while (end < lines.length && !/^```\s*$/.test((lines[end] ?? "").trim())) end++;
    if (requireClosed && end === lines.length) return null;
    const inner = lines.slice(i + 1, end);
    if (inner.some((line) => /^\s*units\s*:/.test(line))) return inner;
    i = end;
  }
  return null;
}

/**
 * Positions of unquoted `target` characters in `text` from `from`, scanned as
 * aidlc-unit-dag.ts `parseInlineDepsList` scans: characters inside `"…"` or `'…'`
 * never match, and `\` escapes inside double quotes. With `first`, the scan
 * stops at the first match. `null` when a quote is still open where it stops.
 */
function unquotedAt(text: string, from: number, target: string, first: boolean): number[] | null {
  const hits: number[] = [];
  let quote: '"' | "'" | null = null;
  for (let i = from; i < text.length; i++) {
    const char = text[i] as string;
    if (quote !== null) {
      if (quote === '"' && char === "\\") i++;
      else if (char === quote) quote = null;
    } else if (char === '"' || char === "'") quote = char;
    else if (char === target) {
      hits.push(i);
      if (first) break;
    }
  }
  return quote === null ? hits : null;
}

/** A `depends_on` value read as aidlc-unit-dag.ts `parseInlineDepsList` reads it. */
function inlineList(raw: string): string[] | null {
  const t = raw.trim();
  if (t === "" || t === "[]") return [];
  // A bare scalar is kept whole: `auth # note` then names no Unit.
  if (!t.startsWith("[")) return [unquote(t)];
  const close = unquotedAt(t, 1, "]", true)?.[0] ?? -1;
  if (close === -1 || !/^[ \t]*(?:#[^\r\n]*)?$/.test(t.slice(close + 1))) return null;
  const body = t.slice(1, close);
  const commas = unquotedAt(body, 0, ",", false);
  if (commas === null) return null;
  const items: string[] = [];
  let begin = 0;
  for (const at of commas) {
    items.push(body.slice(begin, at));
    begin = at + 1;
  }
  items.push(body.slice(begin));
  return items.map(unquote).filter((item) => item !== "");
}

/**
 * The engine's Unit walk order from a `unit-of-work-dependency.md` body
 * (aidlc-unit-dag.ts `parseBoltDag`): dependency levels by Kahn's algorithm, each
 * level sorted. `null` wherever the engine refuses the block — absent,
 * malformed (names equal but for case, an unknown kind among them) or cyclic —
 * since the Units are then unknowable.
 */
export function parseUnitDag(
  body: string,
  purpose: "progress" | "review",
): { order: string[]; kinds: Map<string, string> } | null {
  const lines = unitsBlock(body, purpose === "review");
  if (lines === null) return null;
  const head = lines.findIndex((line) => /^\s*units\s*:/.test(line));
  if ((lines[head] ?? "").replace(/^\s*units\s*:/, "").trim() !== "") return null;

  const units: { name: string; deps: string[] }[] = [];
  const kinds = new Map<string, string>();
  // In 2.12 a block item belongs to the last list in this Unit. Repositories
  // are hints, never dependencies or filesystem paths to open in the reader.
  let inRepos = false;
  for (const line of lines.slice(head + 1)) {
    if (line.trim() === "") continue;
    const current = units.at(-1);
    const name = /^\s*-\s+name\s*:\s*(.+?)\s*$/.exec(line);
    if (name) {
      inRepos = false;
      units.push({ name: unquote(name[1] as string), deps: [] });
      continue;
    }
    if (current === undefined) return null;
    const list = /^\s*(depends_on|repos)\s*:\s*(.*)$/.exec(line);
    if (list) {
      inRepos = list[1] === "repos";
      const items = inlineList(list[2] ?? "");
      // Progress mirrors the engine's empty-list fallback. Never treat an
      // incomplete edit as evidence that a strict review is still current.
      if (items === null && purpose === "review") return null;
      if (!inRepos) current.deps = items ?? [];
      continue;
    }
    const kind = /^\s*kind\s*:\s*(.+?)\s*$/.exec(line);
    if (kind) {
      const value = unquote(kind[1] as string);
      if (!UNIT_KINDS.has(value)) return null;
      kinds.set(current.name, value);
      continue;
    }
    const item = /^\s*-\s+(.+?)\s*$/.exec(line);
    if (item) {
      if (!inRepos) current.deps.push(unquote(item[1] as string));
      continue;
    }
    return null;
  }

  // Build the reverse edges once. Re-scanning every remaining Unit at each
  // level is quadratic for a long chain, including when checking a review.
  type Node = { name: string; pending: number; next: Node[] };
  const graph = new Map<string, Node>();
  const folded = new Set<string>();
  for (const { name, deps } of units) {
    if (!UNIT_NAME.test(name) || folded.has(name.toLowerCase())) return null;
    folded.add(name.toLowerCase());
    graph.set(name, { name, pending: deps.length, next: [] });
  }
  for (const { name, deps } of units) {
    const node = graph.get(name) as Node;
    for (const dep of deps) {
      const parent = graph.get(dep);
      if (!parent || parent === node) return null;
      parent.next.push(node);
    }
  }

  const order: string[] = [];
  let level = [...graph.values()].filter((node) => node.pending === 0);
  while (level.length > 0) {
    const next: Node[] = [];
    // Match the default string sort used by the engine, independent of locale.
    level.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const node of level) {
      order.push(node.name);
      for (const child of node.next) {
        child.pending--;
        if (child.pending === 0) next.push(child);
      }
    }
    level = next;
  }
  return order.length > 0 && order.length === units.length ? { order, kinds } : null;
}
