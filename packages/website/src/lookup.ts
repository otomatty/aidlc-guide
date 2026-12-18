import { rankItem, compareItems, rankings } from "@tanstack/match-sorter-utils";
export type Entry = { id: string; title: string; context: string; body: string };
const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/プルリク(?:エスト)?/g, "pr")
    .replaceAll("既存開発", "既存改修")
    .replaceAll("止まった", "進まない")
    .replaceAll("ユニット", "unit")
    .replaceAll("ワークフロー", "workflow")
    .replaceAll("ステージ", "stage")
    .replace(/stage\s+(?=\d)/g, "stage")
    .replaceAll("フェーズ", "phase")
    .replaceAll("ai-dlc", "aidlc");
export const searchGuide = (entries: Entry[], q: string) => {
  const terms = normalize(q)
    .trim()
    .split(/[\s　]+/)
    .filter(Boolean);
  if (!terms.length)
    return entries.filter((e) =>
      ["basics", "mob", "ready", "setup", "examples", "atlas", "templates", "faq"].includes(e.id),
    );
  const list = entries.map((e) => {
    const keys: [string, string, string] = [
      normalize(e.title),
      normalize(e.context),
      normalize(e.body),
    ];
    const ranks = terms.map((t) =>
      rankItem(keys, t, {
        accessors: [(v) => v[0], (v) => v[1], (v) => v[2]],
        threshold: rankings.CONTAINS,
      }),
    );
    const label = keys[1] + " " + keys[0];
    const phrase = label.includes(terms.join(" ")) ? 1 : 0;
    const position = ranks.reduce((sum, r) => sum + r.accessorIndex, 0);
    return { e, ranks, phrase, position };
  });
  return list
    .filter((row) => row.ranks.every((r) => r.passed))
    .sort(
      (a, b) =>
        b.phrase - a.phrase || a.position - b.position || compareItems(a.ranks[0]!, b.ranks[0]!),
    )
    .map((r) => r.e);
};
