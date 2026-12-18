// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { documentHTML } from "../src/document";

it("表紙を含む全ページにリンクのコピーと印刷の操作がある", () => {
  const doc = new DOMParser().parseFromString(documentHTML(""), "text/html");
  const pages = doc.querySelectorAll("article[data-id]");
  expect(pages.length).toBeGreaterThan(0);
  for (const page of pages) {
    for (const action of ["share", "print"]) {
      const buttons = page.querySelectorAll(`button[data-action="${action}"]`);
      expect(buttons, `${page.getAttribute("data-id")} / ${action}`).toHaveLength(1);
    }
  }
});

it("Web 版は入門手順から図解に寄り道しても、最後に読んだステップに戻れる", async () => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const body = new DOMParser().parseFromString(documentHTML(""), "text/html").body;
  document.body.replaceChildren(...body.childNodes);
  await import("../src/client");

  const active = () => document.querySelector<HTMLElement>("article:not([hidden])")!.dataset.id;
  const follow = async (selector: string) => {
    const changed = new Promise<void>((resolve) => {
      window.addEventListener("hashchange", () => resolve(), { once: true });
    });
    document.querySelector<HTMLElement>(selector)!.click();
    await changed;
  };

  expect(active()).toBe("home");
  expect(document.title).toMatch(/^AI-DLC Guide｜/);
  await follow('.hero a[href="#ready"]');
  expect(active()).toBe("ready");
  expect(document.title).toMatch(/｜AI-DLC Guide$/);
  document.querySelector<HTMLInputElement>("[data-check]")!.click();
  expect(document.getElementById("count")?.textContent).toBe("1 / 4");
  await follow('header a[href="#atlas"]');
  await follow('.atlas a[href="#stage-2-7"]');
  expect(active()).toBe("stage-2-7");
  expect(document.activeElement).toBe(document.querySelector("article:not([hidden]) h1"));
  expect(localStorage.getItem("aidlc.guide.step.v1")).toBe("ready");
  await follow('article:not([hidden]) [data-action="back"]');
  expect(active()).toBe("ready");
  await follow('header a[href="#home"]');
  expect(document.getElementById("resume-link")?.hidden).toBe(false);
  await follow("#resume-link");
  expect(active()).toBe("ready");
});
