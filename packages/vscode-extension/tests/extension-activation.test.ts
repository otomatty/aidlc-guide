import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ExtensionContext } from "vscode";

const mocks = vi.hoisted(() => ({
  register: vi.fn(),
  setup: vi.fn(),
  inspect: vi.fn(),
  cleanup: vi.fn(),
  updatePrompt: vi.fn(),
  refresh: vi.fn(),
  status: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  folders: vi.fn(),
  trust: vi.fn(),
  closeSessions: vi.fn(),
  execute: vi.fn(),
  startOnboarding: vi.fn(),
  updateNotice: vi.fn(),
  warn: vi.fn(),
  workspace: {
    workspaceFolders: undefined as { uri: { fsPath: string } }[] | undefined,
    isTrusted: true,
  },
}));
vi.mock("vscode", () => ({
  commands: { registerCommand: mocks.register, executeCommand: mocks.execute },
  window: { showErrorMessage: mocks.error, showInformationMessage: mocks.info },
  workspace: Object.assign(mocks.workspace, {
    onDidChangeWorkspaceFolders: mocks.folders,
    onDidGrantWorkspaceTrust: mocks.trust,
  }),
}));
vi.mock("../src/dashboard-panel.ts", () => ({ openDashboardPanel: vi.fn() }));
vi.mock("../src/onboarding.ts", () => ({
  extensionVersion: () => "0.35.0",
  startOnboarding: mocks.startOnboarding,
  updateNotice: mocks.updateNotice,
  WHATS_NEW_ACTION: "更新情報を見る",
}));
vi.mock("../src/guide-session.ts", () => ({
  disposeAllSessions: vi.fn(),
  closeAllSessions: mocks.closeSessions,
}));
vi.mock("../src/mcp-cleanup.ts", () => ({
  cleanupRetiredMcp: mocks.cleanup,
}));
vi.mock("../src/setup-panel.ts", () => ({
  maybePromptSetup: mocks.setup,
  openSetupPanel: vi.fn(),
}));
vi.mock("../src/setup-state.ts", () => ({
  inspectSetup: mocks.inspect,
  needsSetup: (state: { incomplete: boolean }) => state.incomplete,
  setupStateKey: (root: string) => root,
}));
vi.mock("../src/status-bar.ts", () => ({
  createStatusBar: mocks.status,
  startStatusBarRefresh: mocks.refresh,
}));
vi.mock("../src/workflows-update-panel.ts", () => ({
  maybePromptWorkflowsUpdate: mocks.updatePrompt,
  openWorkflowsUpdatePanel: vi.fn(),
  UPDATE_WORKFLOWS_COMMAND: "andon.updateWorkflows",
}));

import { activate, deactivate } from "../src/extension.ts";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.workspace.workspaceFolders = undefined;
  mocks.workspace.isTrusted = true;
  mocks.setup.mockResolvedValue(true);
  mocks.inspect.mockResolvedValue({ incomplete: true });
  mocks.cleanup.mockResolvedValue({ removed: false });
  mocks.refresh.mockReturnValue({ dispose: vi.fn() });
  mocks.closeSessions.mockResolvedValue(undefined);
  mocks.startOnboarding.mockResolvedValue({
    record: { version: "0.35.0", welcome: "done", seenNews: [], dismissedTips: [] },
    updated: false,
  });
  mocks.updateNotice.mockReturnValue(null);
  mocks.execute.mockResolvedValue(undefined);
});

describe("deactivation", () => {
  it.each([false, true])(
    "returns the pending session shutdown, including failure=%s",
    async (fails) => {
      let finish = () => {};
      const failure = new Error("AI shutdown timed out");
      const closing = new Promise<void>((resolve, reject) => {
        finish = () => (fails ? reject(failure) : resolve());
      });
      mocks.closeSessions.mockReturnValue(closing);
      const deactivated = deactivate();
      expect(deactivated).toBe(closing);
      const result = fails
        ? expect(deactivated).rejects.toBe(failure)
        : expect(deactivated).resolves.toBeUndefined();
      finish();
      await result;
    },
  );
});
describe("first-run activation", () => {
  it.each(["andon.open", "andon.setup", "andon.updateWorkflows"])(
    "offers to open a folder for %s in an empty window",
    async (command) => {
      mocks.info.mockResolvedValueOnce("フォルダーを開く");
      await activate({ subscriptions: [] } as unknown as ExtensionContext);
      await mocks.register.mock.calls.find(([name]) => name === command)?.[1]();
      expect(mocks.info).toHaveBeenCalledWith(
        expect.stringContaining("AI-DLC Guide"),
        "フォルダーを開く",
      );
      expect(mocks.execute).toHaveBeenCalledExactlyOnceWith("vscode.openFolder");
      expect(mocks.setup).not.toHaveBeenCalled();
    },
  );

  it("keeps an empty window untouched when the folder prompt is dismissed", async () => {
    mocks.info.mockResolvedValueOnce(undefined);
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    await mocks.register.mock.calls.find(([name]) => name === "andon.open")?.[1]();
    expect(mocks.info).toHaveBeenCalledOnce();
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("opens setup for an explicitly selected open workspace and rejects other roots", async () => {
    const { openSetupPanel } = await import("../src/setup-panel.ts");
    mocks.workspace.workspaceFolders = [
      { uri: { fsPath: "first" } },
      { uri: { fsPath: "second" } },
    ];
    const context = {
      subscriptions: [],
      extensionPath: "extension",
    } as unknown as ExtensionContext;
    await activate(context);
    const setup = mocks.register.mock.calls.find((call) => call[0] === "andon.setup")?.[1];
    setup("second");
    expect(openSetupPanel).toHaveBeenCalledExactlyOnceWith(context, "second");
    setup("removed");
    setup({ root: "second" });
    expect(openSetupPanel).toHaveBeenCalledTimes(1);
    expect(mocks.error).toHaveBeenCalledTimes(2);
  });
  it("keeps setup closed on startup and after trust is granted", async () => {
    const { openSetupPanel } = await import("../src/setup-panel.ts");
    const { openDashboardPanel } = await import("../src/dashboard-panel.ts");
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "new-project" } }];
    mocks.workspace.isTrusted = false;
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    expect(mocks.cleanup).not.toHaveBeenCalled();
    expect(mocks.info).not.toHaveBeenCalled();
    mocks.workspace.isTrusted = true;
    mocks.trust.mock.calls[0]?.[0]();
    await vi.waitFor(() => expect(mocks.inspect).toHaveBeenCalled());
    expect(mocks.setup).not.toHaveBeenCalled();
    expect(openSetupPanel).not.toHaveBeenCalled();
    expect(openDashboardPanel).not.toHaveBeenCalled();
    expect(mocks.refresh).toHaveBeenCalled();
    expect(mocks.cleanup).toHaveBeenCalledTimes(1);
    expect(mocks.updatePrompt).not.toHaveBeenCalled();
    expect(mocks.info).not.toHaveBeenCalled();
  });
  it.each([true, false])(
    "cleans retired MCP registrations before inspecting setup without opening a panel: incomplete=%s",
    async (incomplete) => {
      const { openSetupPanel } = await import("../src/setup-panel.ts");
      const { openDashboardPanel } = await import("../src/dashboard-panel.ts");
      mocks.workspace.workspaceFolders = [{ uri: { fsPath: "project" } }];
      mocks.cleanup.mockResolvedValue({ removed: true });
      mocks.inspect.mockResolvedValue({ incomplete });
      await activate({
        subscriptions: [],
        extensionPath: "extension-v2",
      } as unknown as ExtensionContext);
      await vi.waitFor(() => expect(mocks.inspect).toHaveBeenCalled());
      expect(mocks.cleanup).toHaveBeenCalledWith("project");
      expect(mocks.cleanup.mock.invocationCallOrder[0]).toBeLessThan(
        Number(mocks.inspect.mock.invocationCallOrder[0]),
      );
      expect(mocks.setup).not.toHaveBeenCalled();
      expect(openSetupPanel).not.toHaveBeenCalled();
      expect(openDashboardPanel).not.toHaveBeenCalled();
      expect(mocks.info).toHaveBeenCalledExactlyOnceWith(
        "AI-DLC Guide: 廃止した MCP 連携の設定を削除しました。AI セッションを再起動してください。",
      );
    },
  );
  it("stops startup after a pending MCP cleanup when the folder is removed", async () => {
    let finish = () => {};
    mocks.cleanup.mockReturnValueOnce(
      new Promise<{ removed: boolean }>((resolve) => {
        finish = () => resolve({ removed: true });
      }),
    );
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "project" } }];
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    mocks.workspace.workspaceFolders = undefined;
    mocks.folders.mock.calls[0]?.[0]();
    finish();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(mocks.inspect).not.toHaveBeenCalled();
    expect(mocks.updatePrompt).not.toHaveBeenCalled();
    expect(mocks.setup).not.toHaveBeenCalled();
    expect(mocks.info).toHaveBeenCalledExactlyOnceWith(
      "AI-DLC Guide: 廃止した MCP 連携の設定を削除しました。AI セッションを再起動してください。",
    );
  });
  it("still asks to restart AI sessions when cleanup removes registrations after the generation changes", async () => {
    let finish = () => {};
    mocks.cleanup.mockReturnValueOnce(
      new Promise<{ removed: boolean }>((resolve) => {
        finish = () => resolve({ removed: true });
      }),
    );
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "project" } }];
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "other-project" } }];
    mocks.folders.mock.calls[0]?.[0]();
    finish();
    await vi.waitFor(() =>
      expect(mocks.info).toHaveBeenCalledWith(
        "AI-DLC Guide: 廃止した MCP 連携の設定を削除しました。AI セッションを再起動してください。",
      ),
    );
  });
  it("does not notify when retired MCP registrations were not removed", async () => {
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "project" } }];
    mocks.cleanup.mockResolvedValue({ removed: false });
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    await vi.waitFor(() => expect(mocks.inspect).toHaveBeenCalled());
    expect(mocks.info).not.toHaveBeenCalled();
  });
  it("keeps activating when retired MCP cleanup fails", async () => {
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "project" } }];
    mocks.cleanup.mockRejectedValue(new Error("cleanup failed"));
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    await vi.waitFor(() => expect(mocks.inspect).toHaveBeenCalled());
    expect(mocks.error).not.toHaveBeenCalled();
    expect(mocks.info).not.toHaveBeenCalled();
  });
  it.each([true, false])(
    "opens setup or dashboard only on the Open command: incomplete=%s",
    async (incomplete) => {
      const { openDashboardPanel } = await import("../src/dashboard-panel.ts");
      mocks.workspace.workspaceFolders = [{ uri: { fsPath: "project" } }];
      mocks.setup.mockResolvedValue(incomplete);
      const context = { subscriptions: [] } as unknown as ExtensionContext;
      await activate(context);
      expect(mocks.setup).not.toHaveBeenCalled();
      const open = mocks.register.mock.calls.find((call) => call[0] === "andon.open")?.[1];
      await open();
      expect(mocks.setup).toHaveBeenCalledWith(context, "project", expect.any(Function));
      expect(openDashboardPanel).toHaveBeenCalledTimes(incomplete ? 0 : 1);
    },
  );
  it("opens setup explicitly from the Setup command", async () => {
    const { openSetupPanel } = await import("../src/setup-panel.ts");
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "project" } }];
    const context = { subscriptions: [] } as unknown as ExtensionContext;
    await activate(context);
    expect(openSetupPanel).not.toHaveBeenCalled();
    const setup = mocks.register.mock.calls.find((call) => call[0] === "andon.setup")?.[1];
    setup();
    expect(openSetupPanel).toHaveBeenCalledWith(context, "project");
  });
  it("opens updates for the requested open folder and rejects unknown roots", async () => {
    const { openWorkflowsUpdatePanel } = await import("../src/workflows-update-panel.ts");
    mocks.workspace.workspaceFolders = [
      { uri: { fsPath: "primary" } },
      { uri: { fsPath: "dashboard-project" } },
    ];
    const context = { subscriptions: [] } as unknown as ExtensionContext;
    await activate(context);
    const update = mocks.register.mock.calls.find(
      (call) => call[0] === "andon.updateWorkflows",
    )?.[1];
    update("dashboard-project");
    update();
    expect(openWorkflowsUpdatePanel).toHaveBeenNthCalledWith(1, context, "dashboard-project");
    expect(openWorkflowsUpdatePanel).toHaveBeenNthCalledWith(2, context, "primary");
    update("closed-project");
    expect(openWorkflowsUpdatePanel).toHaveBeenCalledTimes(2);
    expect(mocks.error).toHaveBeenCalled();
  });
  it("registers commands without opening setup when a folder is added", async () => {
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    expect(mocks.register).toHaveBeenCalledWith("andon.setup", expect.any(Function));
    expect(mocks.setup).not.toHaveBeenCalled();
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "new-project" } }];
    mocks.folders.mock.calls[0]?.[0]();
    await vi.waitFor(() =>
      expect(mocks.inspect).toHaveBeenCalledWith(expect.anything(), "new-project"),
    );
    expect(mocks.setup).not.toHaveBeenCalled();
    expect(mocks.updatePrompt).not.toHaveBeenCalled();
  });
  it("only prompts for updates after completed setup", async () => {
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "ready" } }];
    mocks.inspect.mockResolvedValue({ incomplete: false });
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    await vi.waitFor(() =>
      expect(mocks.updatePrompt).toHaveBeenCalledWith(
        expect.anything(),
        "ready",
        expect.any(Function),
      ),
    );
  });
  it("does not start workspace readers in restricted mode", async () => {
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "untrusted" } }];
    mocks.workspace.isTrusted = false;
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    expect(mocks.refresh).not.toHaveBeenCalled();
    expect(mocks.setup).not.toHaveBeenCalled();
    expect(mocks.inspect).not.toHaveBeenCalled();
  });
  it("does not open the workflows update panel in restricted mode", async () => {
    const { openWorkflowsUpdatePanel } = await import("../src/workflows-update-panel.ts");
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "untrusted" } }];
    mocks.workspace.isTrusted = false;
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    const update = mocks.register.mock.calls.find(
      (call) => call[0] === "andon.updateWorkflows",
    )?.[1];
    update();
    expect(openWorkflowsUpdatePanel).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalled();
  });
  it("does not register side-loading or duplicate entry points", async () => {
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    for (const id of ["andon.installWorkflows", "andon.openPlugins", "andon.checkUpdate"]) {
      expect(mocks.register.mock.calls.map(([name]) => name)).not.toContain(id);
    }
  });
  it("invalidates pending startup when the primary folder changes or is removed", async () => {
    let finishA: (value: { incomplete: boolean }) => void = () => {};
    mocks.inspect.mockReturnValueOnce(
      new Promise<{ incomplete: boolean }>((resolve) => {
        finishA = resolve;
      }),
    );
    mocks.inspect.mockResolvedValue({ incomplete: false });
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "a" } }];
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    await vi.waitFor(() => expect(mocks.inspect).toHaveBeenCalledTimes(1));
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "b" } }];
    mocks.folders.mock.calls[0]?.[0]();
    finishA({ incomplete: false });
    await vi.waitFor(() => expect(mocks.updatePrompt).toHaveBeenCalledTimes(1));
    expect(mocks.updatePrompt).toHaveBeenCalledWith(expect.anything(), "b", expect.any(Function));
    const isCurrentB = mocks.updatePrompt.mock.calls[0]?.[2];
    expect(isCurrentB()).toBe(true);
    mocks.workspace.workspaceFolders = undefined;
    mocks.folders.mock.calls[0]?.[0]();
    expect(isCurrentB()).toBe(false);
  });
});

describe("onboarding entry points", () => {
  it.each([
    ["andon.showWelcome", "welcome"],
    ["andon.showWhatsNew", "whats-new"],
  ])("%s opens the dashboard on %s after setup", async (command, view) => {
    const { openDashboardPanel } = await import("../src/dashboard-panel.ts");
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "project" } }];
    mocks.setup.mockResolvedValue(false);
    const context = { subscriptions: [] } as unknown as ExtensionContext;
    await activate(context);
    const run = mocks.register.mock.calls.find((call) => call[0] === command)?.[1];
    await run();
    expect(openDashboardPanel).toHaveBeenCalledExactlyOnceWith(context, "project", { open: view });
  });

  it("opens setup instead of the requested view while setup is incomplete", async () => {
    const { openDashboardPanel } = await import("../src/dashboard-panel.ts");
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "project" } }];
    mocks.setup.mockResolvedValue(true);
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    const run = mocks.register.mock.calls.find(
      (call) => call[0] === "andon.showWelcome",
    )?.[1];
    await run();
    expect(openDashboardPanel).not.toHaveBeenCalled();
  });

  it("records the running version and announces an update with a link to the changes", async () => {
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "project" } }];
    const start = {
      record: { version: "0.35.0", welcome: "done", seenNews: [], dismissedTips: [] },
      updated: true,
    };
    mocks.startOnboarding.mockResolvedValue(start);
    mocks.updateNotice.mockReturnValue("AI-DLC Guide を 0.35.0 に更新しました。");
    mocks.info.mockResolvedValue("更新情報を見る");
    const context = { subscriptions: [] } as unknown as ExtensionContext;
    await activate(context);
    await vi.waitFor(() =>
      expect(mocks.execute).toHaveBeenCalledWith("andon.showWhatsNew"),
    );
    expect(mocks.startOnboarding).toHaveBeenCalledExactlyOnceWith(context, "0.35.0");
    expect(mocks.updateNotice).toHaveBeenCalledWith(start, "0.35.0");
    expect(mocks.info).toHaveBeenCalledWith(
      "AI-DLC Guide を 0.35.0 に更新しました。",
      "更新情報を見る",
    );
  });

  it("does not open anything when the update notice is dismissed", async () => {
    mocks.workspace.workspaceFolders = [{ uri: { fsPath: "project" } }];
    mocks.updateNotice.mockReturnValue("AI-DLC Guide を 0.35.0 に更新しました。");
    mocks.info.mockResolvedValue(undefined);
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    await vi.waitFor(() => expect(mocks.info).toHaveBeenCalled());
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("does not announce an update without an open folder to show it in", async () => {
    mocks.updateNotice.mockReturnValue("AI-DLC Guide を 0.35.0 に更新しました。");
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    await vi.waitFor(() => expect(mocks.startOnboarding).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(mocks.info).not.toHaveBeenCalled();
  });

  it("keeps activating when onboarding storage fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    mocks.startOnboarding.mockRejectedValue(new Error("storage unavailable"));
    await activate({ subscriptions: [] } as unknown as ExtensionContext);
    await vi.waitFor(() => expect(warn).toHaveBeenCalled());
    expect(mocks.register).toHaveBeenCalledWith("andon.open", expect.any(Function));
    expect(mocks.error).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
