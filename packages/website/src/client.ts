import { Store } from "@tanstack/store";
import { searchGuide } from "./lookup";
import { readiness } from "./content/readiness";

const one = <T extends Element = HTMLElement>(selector: string, parent: ParentNode = document) =>
  parent.querySelector<T>(selector)!;
const all = <T extends Element = HTMLElement>(selector: string, parent: ParentNode = document) =>
  Array.from(parent.querySelectorAll<T>(selector));
const pages = new Map(all("article[data-id]").map((el) => [el.dataset.id!, el]));
const catalog = [...pages.entries()]
  .filter(([id]) => id !== "home")
  .map(([id, el]) => ({
    id,
    title: el.dataset.title!,
    context: one(".eyebrow", el).textContent ?? "",
    body: el.textContent ?? "",
  }));
const toc = one<HTMLDialogElement>("#contents"),
  find = one<HTMLDialogElement>("#find"),
  zoom = one<HTMLDialogElement>("#zoom");
const query = one<HTMLInputElement>("#q");
const readHash = () => (pages.has(location.hash.slice(1)) ? location.hash.slice(1) : "home");
const key = "aidlc.guide.step.v1";
let last = "";
try {
  last = localStorage.getItem(key) ?? "";
} catch {
  /* Reading the file locally can disable storage. */
}
if (!pages.get(last)?.hasAttribute("data-index")) last = "";
const state = new Store({ id: readHash(), query: "", flags: readiness.map(() => false) });
function go(id: string) {
  if (id === "contents") {
    toc.showModal();
    return;
  }
  if (id === state.get().id) refresh(id);
  else location.hash = id;
}
function refresh(id: string, focusHeading = true) {
  for (const modal of all<HTMLDialogElement>("dialog[open]")) modal.close();
  const page = pages.get(id)!;
  for (const el of pages.values()) el.hidden = el !== page;
  document.title =
    page.dataset.title! + (id === "home" ? "｜開発チームのための入門ガイド" : "｜AI-DLC Guide");
  if (page.hasAttribute("data-index")) {
    last = id;
    try {
      localStorage.setItem(key, id);
    } catch {
      /* No persistent storage on this device. */
    }
  }
  const resume = one<HTMLAnchorElement>("#resume-link");
  resume.hidden = true;
  if (last && last !== "basics") {
    resume.hidden = false;
    resume.href = "#" + last;
    resume.textContent = `続きから（${Number(pages.get(last)!.dataset.index) + 1}）`;
  }
  for (const a of all<HTMLAnchorElement>('a[href^="#"]', toc)) {
    if (a.hash === "#" + id) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  for (const a of all<HTMLAnchorElement>("header nav a")) {
    const tag = id.startsWith("stage-")
      ? "atlas"
      : id.startsWith("faq-")
        ? "faq"
        : ["plan", "record", "retro"].includes(id)
          ? "templates"
          : id;
    if (a.hash === "#" + tag) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  if (focusHeading) one("h1", page).focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
function results(term: string) {
  const rows = searchGuide(catalog, term);
  const area = one("#found");
  one("#matches").textContent = term.trim()
    ? rows.length
      ? `${rows.length}件のページ`
      : "見つかりませんでした。別の言葉で検索するか、質問一覧を開いてください。"
    : "よく使うページ";
  const nodes = (rows.length ? rows : catalog.filter((r) => r.id === "faq")).map((row) => {
    const a = document.createElement("a"),
      label = document.createElement("small"),
      title = document.createElement("b");
    a.className = "result";
    a.href = "#" + row.id;
    label.textContent = row.context;
    title.textContent = row.title;
    a.append(label, title);
    return a;
  });
  area.replaceChildren(...nodes);
  one(".inside", find).scrollTop = 0;
}
function readinessResult(flags: boolean[]) {
  const idx = flags.findIndex((x) => !x);
  one("#count").textContent = `${flags.filter(Boolean).length} / ${flags.length}`;
  one("#advice").textContent =
    idx === -1
      ? "準備がそろいました。計画を記録し、次のページで対象の開発に合う手順を確認しましょう。"
      : readiness[idx]![2];
}
state.subscribe((v) => {
  if (pages.get(v.id)!.hidden === false) {
    if (find.open) results(v.query);
    if (v.id === "ready") readinessResult(v.flags);
  } else refresh(v.id);
});
function openSearch() {
  find.showModal();
  query.value = "";
  state.setState((s) => ({ ...s, query: "" }));
  query.focus();
}
let timer = 0;
function message(t: string) {
  const el = one("#message");
  el.hidden = false;
  el.textContent = t;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    el.hidden = true;
  }, 2800);
}
async function copy(t: string, block?: HTMLElement) {
  try {
    await navigator.clipboard.writeText(t);
    message("コピーしました。");
  } catch {
    if (block) {
      const range = document.createRange();
      range.selectNodeContents(block);
      const sel = getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      message("選択した内容を手動でコピーしてください。");
    } else window.prompt("このリンクをコピーしてください", t);
  }
}
document.addEventListener("click", (e) => {
  const target = e.target;
  if (!(target instanceof Element)) return;
  if (target instanceof HTMLDialogElement) {
    const box = target.getBoundingClientRect();
    if (
      e.clientX < box.left ||
      e.clientX > box.right ||
      e.clientY < box.top ||
      e.clientY > box.bottom
    )
      target.close();
  }
  const a = target.closest<HTMLAnchorElement>('a[href^="#"]');
  if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    go(a.hash.slice(1));
    return;
  }
  const b = target.closest("button");
  if (!b) return;
  if (b.hasAttribute("data-close")) {
    b.closest("dialog")?.close();
    return;
  }
  if (b.dataset.action === "contents") {
    toc.showModal();
    one(".inside", toc).scrollTop = 0;
    return;
  }
  if (b.dataset.action === "search") openSearch();
  if (b.dataset.action === "back") go(last || "basics");
  if (b.dataset.action === "print") window.print();
  if (b.dataset.action === "share") {
    if (location.protocol === "file:") {
      message(
        "このファイル内の位置は #" + state.get().id + " です。共有にはWeb版をご利用ください。",
      );
      return;
    }
    void copy(location.href);
  }
  if (b.hasAttribute("data-zoom")) {
    one("div", zoom).replaceChildren(one("img", b).cloneNode());
    zoom.showModal();
  }
  if (b.hasAttribute("data-copy")) {
    const pre = one("pre", b.closest(".snippet")!);
    void copy(pre.textContent ?? "", pre);
  }
  if (b.dataset.download) {
    const data = one("pre", b.parentElement!).textContent ?? "";
    const url = URL.createObjectURL(new Blob([data], { type: "text/markdown;charset=utf-8" }));
    const el = document.createElement("a");
    el.href = url;
    el.download = b.dataset.download;
    document.body.append(el);
    el.click();
    el.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
});
query.addEventListener("input", () => state.setState((s) => ({ ...s, query: query.value })));
query.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing) one("#found a")?.click();
});
for (const el of all<HTMLInputElement>("[data-check]")) {
  el.checked = false;
  el.addEventListener("change", () =>
    state.setState((s) => ({
      ...s,
      flags: s.flags.map((v, i) => (i === Number(el.dataset.check) ? el.checked : v)),
    })),
  );
}
window.addEventListener("hashchange", () => state.setState((s) => ({ ...s, id: readHash() })));
window.addEventListener("keydown", (e) => {
  if (e.isComposing || e.altKey || e.shiftKey || one("dialog[open]")) return;
  if (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) {
    e.preventDefault();
    openSearch();
    return;
  }
  if (e.metaKey || e.ctrlKey || e.target instanceof HTMLInputElement) return;
  const page = pages.get(state.get().id)!;
  const to =
    e.key === "ArrowRight"
      ? (page.dataset.next ?? "basics")
      : e.key === "ArrowLeft"
        ? page.dataset.prev
        : undefined;
  if (to) {
    e.preventDefault();
    go(to);
  }
});
refresh(readHash(), false);
