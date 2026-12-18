import { chapters, lessons, ico, esc, pad, jump } from "./content/guide";
import { workflowVersion } from "./content/workflows";
import { resources, type Page } from "./content/resources";
const chunks = chapters
  .map(
    ([title, , id, icon], i) =>
      `<a href="#${id}" class="chapter"><span class="disc">${ico(icon)}</span><div><small>第${i + 1}章</small><b>${title}</b></div></a>`,
  )
  .join("");
const tools = `<div class="toolset"><button data-action="share" title="このページのリンクをコピー" aria-label="リンクをコピー">${ico("link")}</button><button data-action="print" title="このページを印刷" aria-label="印刷">${ico("print")}</button></div>`;
const cover = `<article class="home page" data-id="home" data-title="AI-DLC Guide"><div class="hero"><div class="hero-copy">
<div class="title-row"><div class="eyebrow">開発チームのための入門ガイド</div>${tools}</div>
<h1 tabindex="-1">AI-DLC <br><span>Guide</span></h1>
<p>AIと人で、どう開発を進める？<br>送料の例で、依頼から運用まで学びます。</p>
<div class="actions">${jump("basics", "はじめる", "primary large")}${jump("ready", "導入手順から読む", "textlink")}<a class="textlink" id="resume-link" hidden></a></div>
</div><figure><img src="./img/hero.webp" width="770" height="433" fetchpriority="high" alt="開発者とAIが同じ画面で一つずつ作業を確認する"><figcaption>AI-Driven Development Life Cycle</figcaption></figure>
</div><div class="road"><div><h2>学習の流れ</h2><small>全5章・15ステップ</small></div><div class="chapters">${chunks}</div></div></article>`;
const header = `<header><div class="bar"><a class="brand" href="#home"><img alt="" width="32" height="32" src="./mark.svg">AI-DLC Guide</a><span class="ver">aidlc-workflows <b>${workflowVersion}</b></span>
<nav aria-label="ガイド内の移動">
<button data-action="contents">${ico("list")}目次</button>
<a href="#atlas">${ico("book")}ステージ一覧</a><a href="#faq">${ico("chat")}FAQ</a><a href="#templates">${ico("note")}テンプレート</a>
<button data-action="search" aria-label="検索">${ico("search")}<span>検索</span></button></nav></div></header>`;
const contents = `<dialog id="contents" aria-labelledby="tocHead"><div class="dtop"><h2 id="tocHead">目次</h2><button data-close aria-label="閉じる">${ico("close")}</button></div><div class="inside">
<div class="extras">${(
  [
    ["home", "表紙"],
    ["atlas", "ステージ一覧"],
    ["examples", "開発事例"],
    ["faq", "FAQ"],
    ["templates", "テンプレート"],
    ["sources", "参考資料"],
  ] as const
)
  .map(([a, b]) => jump(a, b, "outline"))
  .join("")}</div>
${chapters
  .map(
    ([chapter, , , icon], i) =>
      `<section class="toc-group"><h3>${ico(icon)} 第${i + 1}章　${chapter}</h3>${lessons
        .slice(i * 3, i * 3 + 3)
        .map(([key, t], j) => jump(key, `<small>${pad(i * 3 + j + 1)}</small>${t}`, "row"))
        .join("")}</section>`,
  )
  .join("")}</div></dialog>`;
const find = `<dialog id="find" aria-labelledby="searchHead"><div class="dtop"><h2 id="searchHead">ガイドを検索</h2><button data-close aria-label="閉じる">${ico("close")}</button></div>
<div class="inside"><label class="searchbox">${ico("search")}<input id="q" type="search" autocomplete="off" maxlength="80" aria-label="検索語" placeholder="例　既存改修、承認、Unit"></label><p class="caption" id="matches" role="status"></p><div id="found"></div></div></dialog>`;
const extras = `<dialog id="zoom" aria-label="拡大イラスト"><button data-close aria-label="閉じる">${ico("close")}</button><div></div></dialog><div id="message" role="status" hidden></div>`;
const render = (p: Page, n?: number) => {
  const core = n !== undefined,
    chapter = core ? Math.floor(n / 3) : 0;
  const before = p.prev ?? p.back ?? "home",
    after = p.next ?? "contents";
  const middle = core
    ? `<button class="progress" data-action="contents"><span>第${chapter + 1}章　${chapters[chapter]![0]}</span><progress max="15" value="${n + 1}" aria-label="学習位置"></progress><b>${pad(n + 1)} / 15</b></button>`
    : jump("home", "表紙へ", "subhome");
  const isStage = p.id.startsWith("stage-");
  return `<article class="page ${core ? "lesson" : "extra"}" data-title="${esc(p.title)}" data-id="${p.id}" data-prev="${before}" data-next="${after}" ${core ? `data-index="${n}"` : ""} hidden>
 <div class="frame"><div class="title-row"><span class="eyebrow">${esc(p.eyebrow)}</span>${tools}</div><h1 tabindex="-1">${esc(p.title)}</h1>${p.lead ? `<p class="lead">${esc(p.lead)}</p>` : ""}<div class="body">${p.body}</div></div>
 <footer><div class="bar">
 ${jump(before, core || isStage ? "前へ" : p.back ? "一覧へ" : "表紙へ", "outline prev")}
 ${core ? middle : `<button class="subhome" data-action="back">${ico("book")} 本文に戻る</button>`}
 ${after === "contents" ? '<button data-action="contents" class="primary">目次</button>' : jump(after, after === "templates" ? "書式を開く" : after === "atlas" ? "一覧へ" : "次へ", "primary next")}
 </div></footer></article>`;
};
export function documentHTML(sprite: string) {
  const pages = lessons.map(([id, title, lead, body], n) =>
    render(
      {
        id,
        title,
        lead,
        body,
        eyebrow: `STEP ${pad(n + 1)}　/　第${Math.floor(n / 3) + 1}章　${chapters[Math.floor(n / 3)]![0]}`,
        prev: lessons[n - 1]?.[0] ?? "home",
        next: lessons[n + 1]?.[0] ?? "templates",
      },
      n,
    ),
  );
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#ffffff">
 <title>AI-DLC Guide｜開発チームのための入門ガイド</title><meta name="description" content="AI-DLCの基本から実践までを、5章15ステップの図解で学ぶ開発チーム向けガイド。新規開発・既存改修の事例、33ステージの解説、FAQ、Markdown書式付き。">
 <link rel="icon" href="./mark.svg"><link rel="stylesheet" href="./style.css"></head><body>
 <svg class="sprite" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs>${sprite}
 <symbol id="i-search" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></symbol>
 <symbol id="i-close" viewBox="0 0 24 24"><path d="M5 5l14 14M5 19 19 5"/></symbol>
 <symbol id="i-link" viewBox="0 0 24 24"><path d="M10 8l3-3a4.25 4.25 0 0 1 6 6l-3 3M14 16l-3 3a4.25 4.25 0 0 1-6-6l3-3M9 15l6-6"/></symbol>
 </defs></svg>${header}<noscript>ガイドのページ移動にはJavaScriptを有効にしてください。</noscript>
 <main>${cover}${pages.join("")}${resources.map((p) => render(p)).join("")}</main>${contents}${find}${extras}<script src="./guide.js"></script></body></html>`;
}
