import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import graph from "../../../.claude/tools/data/stage-graph.json";
import manifest from "../../../docs/official-docs.manifest.json";
import { lessons, chapters } from "../src/content/guide";
import { templates, templateText, resources } from "../src/content/resources";
import { searchGuide } from "../src/lookup";
import notes from "../src/content/stages.json";
import { readiness } from "../src/content/readiness";
import { documentHTML } from "../src/document";

const cwd = fileURLToPath(new URL("../", import.meta.url));
const bun = process.platform === "win32" ? "bun.exe" : "bun";
// Exercise the published files on a clean checkout, even when the developer has no dist/ yet.
execFileSync(bun, ["run", "build"], { cwd });
const read = (name: string) => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const html = read("dist/index.html");
const ids = Array.from(html.matchAll(/data-id="([^"]+)"/g), (m) => m[1]);
const entries = resources.map((p) => ({
  id: p.id,
  title: p.title,
  context: p.eyebrow,
  body: p.lead + " " + p.body.replace(/<[^>]*>/g, " "),
}));

describe("学習ガイド", () => {
  it("拡張と同じ名称、ワークフロー版、ステージ定義を使う", () => {
    expect(html).toContain("<title>AI-DLC Guide｜");
    expect(html).toContain(">AI-DLC Guide</a>");
    expect(html).toContain("v" + manifest.sourceVersion);
    expect(html).toContain("/blob/" + manifest.upstreamSha + "/docs/guide/");
    expect(Object.keys(notes).sort()).toEqual(graph.map((stage) => stage.slug).sort());
    expect(html).not.toMatch(/(localhost|127\.0\.0\.1|vscode):/);
  });
  it("生成結果には5章各3節と全ての資料が含まれる", () => {
    expect(html).toBe(documentHTML(read("src/icons.svg")));
    expect(chapters).toHaveLength(5);
    expect(lessons).toHaveLength(15);
    expect(chapters.map<string>((c) => c[2])).toEqual(
      lessons.filter((_, i) => i % 3 === 0).map((row) => row[0]),
    );
    expect(ids.length).toBe(69);
    expect(new Set(ids).size).toBe(ids.length);
    expect(html).not.toMatch(/undefined|模擬体験|模擬演習|正誤判定|クイズ/);
  });
  it("全リンク・前後の移動先・SVG参照が有効", () => {
    for (const [, to] of html.matchAll(/(?:<a [^>]*href="#|data-(?:prev|next)=")([^"]+)"/g)) {
      expect([...ids, "contents"]).toContain(to);
    }
    for (const [, s] of html.matchAll(/<use href="#([^"]+)"/g))
      expect(html).toContain('id="' + s + '"');
    expect(readiness.length).toBe(4);
  });
  it("33ステージに個別の図解と事例があり、前後に移動できる", () => {
    expect(graph).toHaveLength(33);
    const pages = resources.filter((p) => p.id.startsWith("stage-"));
    expect(pages.length).toBe(33);
    pages.forEach((p, i) => {
      expect(p.body).toContain("送料を例にすると");
      const stage = graph[i]!;
      expect(p.id).toBe("stage-" + stage.number.replace(".", "-"));
      expect(p.eyebrow).toContain(stage.name);
      expect(p.body).toContain(notes[stage.slug as keyof typeof notes].alt);
      expect(p.next).toBe(pages[i + 1]?.id ?? "atlas");
      expect(p.prev).toBe(pages[i - 1]?.id ?? "atlas");
    });
  });
  it("書式3種類の空欄版と記入例を別々に出力する", () => {
    expect(templates.length).toBe(3);
    for (const t of templates) {
      const blank = templateText(t, false),
        filled = templateText(t, true);
      expect(blank).toContain("未記入");
      expect(filled).not.toContain("未記入");
      for (const [k, v] of t[4]) {
        expect(blank).toContain(k);
        expect(filled).toContain(v);
      }
      expect(html).toContain(t[0] + "-example.md");
    }
  });
  it("症状・別表記・複数語・該当なしを検索できる", () => {
    for (const [q, id] of [
      ["プルリクレビュー", "faq-review"],
      ["承認後に進まない", "faq-stuck"],
      ["既存改修", "faq-brown"],
      ["ステージ 2.7", "stage-2-7"],
      ["ステージ2.7", "stage-2-7"],
      ["ＳＴＡＧＥ２．７", "stage-2-7"],
    ] as const) {
      expect(searchGuide(entries, q)[0]?.id).toBe(id);
    }
    expect(searchGuide(entries, "zz-no-matches-999")).toHaveLength(0);
  });
});
describe("Honoの静的配信", () => {
  let server: ChildProcess;
  let origin: string;
  const request = (path: string, init?: RequestInit) => fetch(origin + path, init);
  beforeAll(async () => {
    server = spawn(bun, ["src/server.ts"], {
      cwd,
      env: { ...process.env, HOST: "127.0.0.1", PORT: "0" },
      stdio: ["ignore", "pipe", "inherit"],
    });
    const ready = await Promise.race([
      once(server.stdout!, "data").then(([chunk]) => String(chunk)),
      once(server, "exit").then(([code]) => {
        throw new Error("Hono exited before startup (" + code + ")");
      }),
    ]);
    const url = ready.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
    if (!url) throw new Error("Unexpected server output: " + ready);
    origin = url;
  });
  afterAll(() => {
    server?.kill();
  });
  it("Workers は dist のみを配信し、Hono と同じヘッダーをすべてのアセットに付ける", async () => {
    const config = JSON.parse(read("wrangler.json"));
    expect(config.assets.directory).toBe("./dist");
    expect(config).not.toHaveProperty("main");
    const [pattern, ...directives] = read("dist/_headers").trim().split("\n");
    expect(pattern).toBe("/*");
    const response = await request("/");
    for (const key of ["Content-Security-Policy", "X-Content-Type-Options", "Referrer-Policy"]) {
      const value = response.headers.get(key);
      expect(value).toBeTruthy();
      expect(directives).toContain(`  ${key}: ${value}`);
    }
  });

  it("トップと静的ページを同じ内容で返す", async () => {
    const res = await request("/");
    expect(res.status).toBe(200);
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await res.text()).toBe(html);
    expect((await request("/index.html", { method: "HEAD" })).status).toBe(200);
  });
  it("画像、スタイル、クライアントのすべてを配信する", async () => {
    const paths = [
      "style.css",
      "guide.js",
      "mark.svg",
      "img/scenes.webp",
      "img/hero.webp",
      "img/team.webp",
      ...graph.map((s) => "img/stage-" + s.number.replace(".", "-") + ".avif"),
    ];
    await Promise.all(
      paths.map(async (p) => {
        const r = await request("/" + p);
        expect(r.status).toBe(200);
        expect(r.headers.get("content-type")).toMatch(/javascript|css|image/);
        expect((await r.arrayBuffer()).byteLength).toBeGreaterThan(20);
      }),
    );
  });
  it("配信範囲外のファイル・不明なURL・POSTを拒否する", async () => {
    for (const p of [
      "/package.json",
      "/wrangler.json",
      "/.dev.vars",
      "/src/server.ts",
      "/missing.html",
      "/.aidlc-version",
      "/docs/requirements.md",
      "/bun.lock",
      "/offline.html",
    ]) {
      expect((await request(p)).status).toBe(404);
    }
    expect((await request("/", { method: "POST" })).status).toBe(404);
  });
});
