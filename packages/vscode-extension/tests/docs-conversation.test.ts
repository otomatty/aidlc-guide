import { describe, expect, it, vi } from "vitest";
import type { ExtensionContext } from "vscode";
import {
  DOCS_CONVERSATION_KEY,
  loadDocsConversation,
  parseDocsConversation,
  saveDocsConversation,
  type DocsConversationState,
} from "../src/docs-conversation.ts";

const ROOT = "/projects/a";
function mockWorkspace(store = new Map<string, unknown>()) {
  const update = vi.fn(async (key: string, value: unknown) => { store.set(key, value); });
  const context = {
    workspaceState: { get: (key: string) => store.get(key), update, keys: () => [...store.keys()] },
    globalState: { get: vi.fn(() => ({ draft: "legacy private text", turns: [] })), update: vi.fn() },
  } as unknown as ExtensionContext;
  return { context, store };
}

describe("docs conversation workspace persistence", () => {
  const state: DocsConversationState = {
    turns: [{ id: "t1", question: "q", answer: "a", citations: [] }],
    draft: "partial question",
  };
  const empty = { turns: [], draft: "" };

  it("restores only inside the same workspace and project folder, including after reopening", async () => {
    const { context, store } = mockWorkspace();
    await saveDocsConversation(context, ROOT, state);
    expect(loadDocsConversation(mockWorkspace(store).context, ROOT)).toEqual(state);
    expect(loadDocsConversation(mockWorkspace().context, ROOT)).toEqual(empty);
    expect(loadDocsConversation(context, "/projects/b")).toEqual(empty);
    await saveDocsConversation(context, "/projects/b", { turns: [], draft: "other" });
    await saveDocsConversation(context, ROOT, empty);
    expect(loadDocsConversation(context, "/projects/b").draft).toBe("other");
    expect(loadDocsConversation(context, ROOT)).toEqual(empty);
  });

  it("never imports, overwrites or deletes the legacy shared thread", async () => {
    const { context } = mockWorkspace();
    expect(loadDocsConversation(context, ROOT)).toEqual(empty);
    await saveDocsConversation(context, ROOT, state);
    expect(context.workspaceState.update).toHaveBeenCalledWith(`${DOCS_CONVERSATION_KEY}:${ROOT}`, state);
    expect(context.globalState.get).not.toHaveBeenCalled();
    expect(context.globalState.update).not.toHaveBeenCalled();
  });

  it("keeps more than 8 turns in the restored list", async () => {
    const { context } = mockWorkspace();
    const turns = Array.from({ length: 12 }, (_, index) => ({
      id: `t${index + 1}`,
      question: `q${index + 1}`,
      answer: `a${index + 1}`,
      citations: [] as DocsConversationState["turns"][number]["citations"],
    }));
    await saveDocsConversation(context, ROOT, { turns, draft: "" });
    expect(loadDocsConversation(context, ROOT).turns).toHaveLength(12);
  });

  it("keeps each turn's locale and target so a refresh asks the original question", async () => {
    const { context } = mockWorkspace();
    const state: DocsConversationState = {
      turns: [
        {
          id: "t1",
          question: "q",
          answer: "a",
          citations: [],
          locale: "en",
          target: { kind: "guide", path: "concepts.md", locale: "en" },
        },
      ],
      draft: "",
    };
    await saveDocsConversation(context, ROOT, state);
    expect(loadDocsConversation(context, ROOT)).toEqual(state);
  });

  it("keeps a customize turn's mode but never its proposal", async () => {
    const { context } = mockWorkspace();
    await saveDocsConversation(context, ROOT, {
      turns: [
        {
          id: "t1",
          question: "q",
          answer: "a",
          citations: [],
          mode: "customize",
          proposal: { changes: [] },
        } as DocsConversationState["turns"][number],
      ],
      draft: "",
    });
    expect(loadDocsConversation(context, ROOT).turns).toEqual([
      { id: "t1", question: "q", answer: "a", citations: [], mode: "customize" },
    ]);
    expect(parseDocsConversation({ turns: [{ ...loadDocsConversation(context, ROOT).turns[0], mode: "x" }] }).turns).toEqual([]);
  });

  it("drops turns whose locale or target is malformed", () => {
    expect(
      parseDocsConversation({
        turns: [
          { id: "t1", question: "q", answer: "a", citations: [], locale: "fr" },
          { id: "t2", question: "q", answer: "a", citations: [], target: { kind: "x" } },
          { id: "t3", question: "q", answer: "a", citations: [] },
        ],
        draft: "d",
      }),
    ).toEqual({ turns: [{ id: "t3", question: "q", answer: "a", citations: [] }], draft: "d" });
  });

  it("returns an empty conversation when nothing is stored", () => {
    const { context } = mockWorkspace();
    expect(loadDocsConversation(context, ROOT)).toEqual({ turns: [], draft: "" });
  });
});
