import { expect, mock, test } from "claude-code/testing";
import type { On } from "claude-code";

const PANE = {
  plugin: "aidlc-stage-pane",
  component: "Pane",
  requestId: "aidlc-stages",
  props: {
    title: "AI-DLC ステージ",
    isFocused: false,
    bodyColumns: 40,
    placement: "dock",
    scroll: { offset: 0, bodyRows: 24 },
    view: {},
  },
  viewport: { columns: 80, rows: 40 },
} as const;

const FIXTURE = `# AI-DLC State Tracking

## Project Information
- **Project**: ドキュメントのAIに質問機能について現在のような回答の表示ではなく質問をしたらチャット形式の画面に遷移してそこで繰り返し質問ができるようにしたいです。
- **Scope**: classic
- **State Version**: 8

## Scope Configuration
- **Depth**: Standard

## Phase Progress
- **Initialization**: Verified
- **Ideation**: Skipped
- **Inception**: Verified
- **Construction**: Verified
- **Operation**: Skipped

## Stage Progress
### INITIALIZATION PHASE
- [x] workspace-scaffold — EXECUTE
- [x] workspace-detection — EXECUTE
- [x] state-init — EXECUTE

### IDEATION PHASE
- [ ] intent-capture — SKIP
- [ ] market-research — SKIP
- [ ] feasibility — SKIP
- [ ] scope-definition — SKIP
- [ ] team-formation — SKIP
- [ ] rough-mockups — SKIP
- [ ] approval-handoff — SKIP

### INCEPTION PHASE
- [x] reverse-engineering — EXECUTE
- [x] practices-discovery — EXECUTE
- [x] requirements-analysis — EXECUTE
- [x] user-stories — EXECUTE
- [x] refined-mockups — EXECUTE
- [S] domain-design — EXECUTE
- [x] units-generation — EXECUTE
- [S] contract-design — EXECUTE
- [x] delivery-planning — EXECUTE

### CONSTRUCTION PHASE
Per unit: [TBD]
- [x] functional-design — EXECUTE
- [x] nfr-requirements — EXECUTE
- [x] nfr-design — EXECUTE
- [x] infrastructure-design — EXECUTE
- [x] code-generation — EXECUTE
- [x] build-and-test — EXECUTE
- [ ] ci-pipeline — SKIP

### OPERATION PHASE
- [ ] deployment-pipeline — SKIP
- [ ] environment-provisioning — SKIP
- [ ] deployment-execution — SKIP
- [ ] observability-setup — SKIP
- [ ] incident-response — SKIP
- [ ] performance-validation — SKIP
- [ ] feedback-optimization — SKIP

## Current Status
- **Lifecycle Phase**: CONSTRUCTION
- **Current Stage**: build-and-test
- **Next Stage**: none
- **Status**: Completed
- **Last Updated**: 2026-09-25T01:58:13Z

## Session Resume Point
- **Next Action**: Workflow complete
`;

const INTENT = "docs-qa";
const STATE_PATH = `aidlc/spaces/default/intents/${INTENT}/aidlc-state.md`;

function dir(name: string) {
  return { name, kind: "dir" as const, size: 0, mtimeMs: 0, isLink: false };
}

function mockEngine(
  on: On,
  files: Record<string, string>,
  dirs: Record<string, ReturnType<typeof dir>[]>,
) {
  on("command.register", () => ({ value: { command: "aidlc-pane" } }));
  on("ui.open", () => ({ value: { isPlaced: true } }));
  mock.clock(on);
  on("session.start", (_, e) => ({ cwd: e.cwd }));
  on("tool.call", () => ({ result: {} }));
  on("fs.exists", (_, e) => ({
    value: lookup(files, e.path) !== undefined || lookup(dirs, e.path) !== undefined,
  }));
  on("fs.read", (_, e) => {
    const text = lookup(files, e.path);
    if (text === undefined) throw new Error(`fs.read failed: ENOENT ${e.path}`);
    return { value: text };
  });
  on("fs.list", (_, e) => {
    const entries = lookup(dirs, e.path);
    if (!entries) throw new Error(`fs.list failed: ENOENT ${e.path}`);
    return { value: entries };
  });
  on("fs.stat", (_, e) => {
    const text = lookup(files, e.path);
    if (text === undefined) throw new Error(`fs.stat failed: ENOENT ${e.path}`);
    return {
      value: {
        kind: "file",
        size: text.length,
        mtimeMs: 1,
        isLink: false,
      },
    };
  });
}

function lookup<T>(table: Record<string, T>, path: string): T | undefined {
  if (Object.hasOwn(table, path)) return table[path];
  const trimmed = path.replace(/^\.\//, "").replace(/^\//, "");
  if (Object.hasOwn(table, trimmed)) return table[trimmed];
  for (const [key, value] of Object.entries(table)) {
    if (path.endsWith(key) || path.endsWith(`/${key}`)) return value;
  }
  return undefined;
}

function projectFiles(state: string) {
  return {
    files: {
      "aidlc/active-space": "default\n",
      [`aidlc/spaces/default/intents/active-intent`]: `${INTENT}\n`,
      [STATE_PATH]: state,
    },
    dirs: {
      "aidlc/spaces/default/intents": [dir(INTENT)],
    },
  };
}

test("the pane draws the completed workflow on desktop and terminal", async ($, on) => {
  const world = projectFiles(FIXTURE);
  mockEngine(on, world.files, world.dirs);

  await $.session.start({ cwd: "/", surface: "desktop", isInteractive: true });

  for (const surface of ["terminal", "desktop", "vscode", "mobile"] as const) {
    const ui = await $.ui.mount({ ...PANE, surface });
    expect(await ui.find({ type: "Text", text: INTENT })).toBeDefined();
    expect(await ui.find({ text: /ステージ進捗/ })).toBeDefined();
    expect(await ui.find({ type: "Text", text: /ワークフロー完了/ })).toBeDefined();
    expect(await ui.find({ type: "Text", text: /構築/ })).toBeDefined();
    expect(await ui.find({ text: /16 \/ 16 完了/ })).toBeDefined();
    expect(await ui.find({ type: "Text", text: /初期化/ })).toBeDefined();
    expect(await ui.find({ type: "Text", text: /運用/ })).toBeDefined();
    await ui.unmount();
  }
});

test("a stage awaiting approval shows 承認待ち", async ($, on) => {
  const waiting = FIXTURE.replace(
    "- [x] build-and-test — EXECUTE",
    "- [?] build-and-test — EXECUTE",
  )
    .replace("- **Status**: Completed", "- **Status**: In Progress")
    .replace("- **Next Stage**: none", "- **Next Stage**: ci-pipeline");
  const world = projectFiles(waiting);
  mockEngine(on, world.files, world.dirs);

  await $.session.start({ cwd: "/", surface: "desktop", isInteractive: true });

  for (const surface of ["terminal", "desktop", "vscode", "mobile"] as const) {
    const ui = await $.ui.mount({ ...PANE, surface });
    expect(await ui.find({ type: "Text", text: /承認待ち/ })).toBeDefined();
    await ui.unmount();
  }
});

test("the awaiting-approval card shows 承認待ち, コードとテストを書く and the check text 変更するファイル on desktop", async ($, on) => {
  const waiting = FIXTURE.replace(
    "- [x] code-generation — EXECUTE",
    "- [?] code-generation — EXECUTE",
  )
    .replace("- [x] build-and-test — EXECUTE", "- [ ] build-and-test — EXECUTE")
    .replace("- **Current Stage**: build-and-test", "- **Current Stage**: code-generation")
    .replace("- **Status**: Completed", "- **Status**: In Progress")
    .replace("- **Next Stage**: none", "- **Next Stage**: build-and-test");
  const world = projectFiles(waiting);
  mockEngine(on, world.files, world.dirs);

  await $.session.start({ cwd: "/", surface: "desktop", isInteractive: true });

  const ui = await $.ui.mount({ ...PANE, surface: "desktop" });
  expect(await ui.find({ type: "Text", text: /承認待ち/ })).toBeDefined();
  expect(await ui.find({ type: "Text", text: /コードとテストを書く/ })).toBeDefined();
  expect(await ui.find({ type: "Text", text: /変更するファイル/ })).toBeDefined();
  await ui.unmount();
});

test("the complete state shows ワークフロー完了 and 最後のステージ: 全体を組み合わせてテストする", async ($, on) => {
  const world = projectFiles(FIXTURE);
  mockEngine(on, world.files, world.dirs);

  await $.session.start({ cwd: "/", surface: "desktop", isInteractive: true });

  const ui = await $.ui.mount({ ...PANE, surface: "desktop" });
  expect(await ui.find({ type: "Text", text: /ワークフロー完了/ })).toBeDefined();
  expect(
    await ui.find({
      type: "Text",
      text: /最後のステージ: 全体を組み合わせてテストする/,
    }),
  ).toBeDefined();
  await ui.unmount();
});

test("an unknown slug falls back to the slug", async ($, on) => {
  const unknown = FIXTURE.replaceAll("build-and-test", "mystery-stage")
    .replace("- **Status**: Completed", "- **Status**: In Progress")
    .replace("- **Next Stage**: none", "- **Next Stage**: mystery-stage")
    .replace("- [x] mystery-stage — EXECUTE", "- [-] mystery-stage — EXECUTE");
  const world = projectFiles(unknown);
  mockEngine(on, world.files, world.dirs);

  await $.session.start({ cwd: "/", surface: "desktop", isInteractive: true });

  const ui = await $.ui.mount({ ...PANE, surface: "desktop" });
  expect(await ui.find({ type: "Text", text: /mystery-stage/ })).toBeDefined();
  await ui.unmount();
});

test("the stepper labels 初期化 and 運用 are present", async ($, on) => {
  const world = projectFiles(FIXTURE);
  mockEngine(on, world.files, world.dirs);

  await $.session.start({ cwd: "/", surface: "desktop", isInteractive: true });

  const ui = await $.ui.mount({ ...PANE, surface: "desktop" });
  expect(await ui.find({ type: "Text", text: "初期化" })).toBeDefined();
  expect(await ui.find({ type: "Text", text: "運用" })).toBeDefined();
  await ui.unmount();
});

test("the pane draws the empty state when no record exists", async ($, on) => {
  mockEngine(on, {}, {});

  await $.session.start({ cwd: "/", surface: "desktop", isInteractive: true });

  for (const surface of ["terminal", "desktop", "vscode", "mobile"] as const) {
    const ui = await $.ui.mount({ ...PANE, surface });
    expect(
      await ui.find({
        type: "Text",
        text: /AI-DLC の記録が見つかりません/,
      }),
    ).toBeDefined();
    await ui.unmount();
  }
});

test("a slower refresh does not overwrite a newer pinned intent", async ($, on) => {
  const older = "alpha";
  const pinned = "beta";
  const olderPath = `aidlc/spaces/default/intents/${older}/aidlc-state.md`;
  const pinnedPath = `aidlc/spaces/default/intents/${pinned}/aidlc-state.md`;
  const files: Record<string, string> = {
    "aidlc/active-space": "default\n",
    "aidlc/spaces/default/intents/active-intent": `${older}\n`,
    [olderPath]: FIXTURE,
    [pinnedPath]: FIXTURE,
  };
  const dirs = {
    "aidlc/spaces/default/intents": [dir(older), dir(pinned)],
  };
  const mtimes: Record<string, number> = {
    [olderPath]: 1,
    [pinnedPath]: 1,
  };
  let delayOlderRead = false;
  const clock = mock.clock(on);

  on("command.register", () => ({ value: { command: "aidlc-pane" } }));
  on("ui.open", () => ({ value: { isPlaced: true } }));
  on("session.start", (_, e) => ({ cwd: e.cwd }));
  on("tool.call", () => ({ result: {} }));
  on("fs.exists", (_, e) => ({
    value: lookup(files, e.path) !== undefined || lookup(dirs, e.path) !== undefined,
  }));
  on("fs.read", async (_, e) => {
    const text = lookup(files, e.path);
    if (text === undefined) throw new Error(`fs.read failed: ENOENT ${e.path}`);
    if (delayOlderRead && (e.path === olderPath || e.path.endsWith(`/${olderPath}`))) {
      await clock.sleep(1000);
    }
    return { value: text };
  });
  on("fs.list", (_, e) => {
    const entries = lookup(dirs, e.path);
    if (!entries) throw new Error(`fs.list failed: ENOENT ${e.path}`);
    return { value: entries };
  });
  on("fs.stat", (_, e) => {
    const text = lookup(files, e.path);
    if (text === undefined) throw new Error(`fs.stat failed: ENOENT ${e.path}`);
    const path = e.path === olderPath || e.path.endsWith(`/${olderPath}`) ? olderPath : pinnedPath;
    return {
      value: {
        kind: "file",
        size: text.length,
        mtimeMs: mtimes[path] ?? 1,
        isLink: false,
      },
    };
  });

  await $.session.start({ cwd: "/", surface: "desktop", isInteractive: true });

  delayOlderRead = true;
  mtimes[olderPath] = 2;
  await $.tool.call({ tool: "Bash", command: "ls" });
  await clock.settle();

  await $.command.run({
    command: "aidlc-pane",
    args: pinned,
    origin: { kind: "composer" },
    presentation: { isFullscreen: false, columns: 80 },
  });

  const pinnedUi = await $.ui.mount({ ...PANE, surface: "desktop" });
  expect(await pinnedUi.find({ type: "Text", text: pinned })).toBeDefined();
  await pinnedUi.unmount();

  await clock.advance(1000);

  const afterStale = await $.ui.mount({ ...PANE, surface: "desktop" });
  expect(await afterStale.find({ type: "Text", text: pinned })).toBeDefined();
  expect(await afterStale.find({ type: "Text", text: older })).toBeUndefined();
  await afterStale.unmount();
});
