import { expect, test } from "claude-code/testing";

import {
  electIntent,
  isWorkflowComplete,
  parseAidlcState,
  plannedStages,
  relativeTime,
  stageCheck,
  stageTask,
} from "./parse";

const FIXTURE = `# AI-DLC State Tracking

## Project Information
- **Project**: ドキュメントのAIに質問機能について現在のような回答の表示ではなく質問をしたらチャット形式の画面に遷移してそこで繰り返し質問ができるようにしたいです。
- **Project Description Source**: project-description.json
- **Project Type**: Brownfield
- **Scope**: classic
- **Start Date**: 2026-09-23T15:01:37Z
- **State Version**: 8
- **Active Agent**: aidlc-quality-agent
- **Worktree Path**:
- **Bolt Refs**:
- **Practices Affirmed Timestamp**: 2026-09-24T03:04:56Z

## Scope Configuration
- **Stages to Execute**: 0.1, 0.2, 0.3, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6
- **Stages to Skip**: 1.1 (intent-capture), 1.2 (market-research), 1.3 (feasibility), 1.4 (scope-definition), 1.5 (team-formation), 1.6 (rough-mockups), 1.7 (approval-handoff), 3.7 (ci-pipeline), 4.1 (deployment-pipeline), 4.2 (environment-provisioning), 4.3 (deployment-execution), 4.4 (observability-setup), 4.5 (incident-response), 4.6 (performance-validation), 4.7 (feedback-optimization)
- **Depth**: Standard
- **Test Strategy**: Standard
- **Review Override**: 
- **Guard Policy**: relaxed (from scope classic)
- **Sensors**: on (from scope classic)
- **Learnings**: on (from scope classic)
- **Summary Confirmation**: off (from scope classic)

## Workspace State
- **Project Root**: .
- **Languages**: TypeScript
- **Frameworks**: Unknown
- **Build System**: bun (package.json)

## Execution Plan Summary
- **Total Stages**: 18
- **Completed**: 16
- **In Progress**: none

## Runtime State
- **Revision Count**: 0

- **Unit Ownership**: solo

- **Skeleton Stance**: off





## Phase Progress
<!-- Status values: Pending, Active, Verified, Skipped -->

- **Initialization**: Verified
- **Ideation**: Skipped
- **Inception**: Verified
- **Construction**: Verified
- **Operation**: Skipped

## Stage Progress
<!-- Checkbox states: [ ] not started, [-] in progress, [?] awaiting approval (gate open), [R] revising (user rejected gate), [x] completed, [S] skipped via --stage/--phase jump -->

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
- **Last Completed Stage**: build-and-test
- **Next Action**: Workflow complete
- **Pending Artifacts**: none
`;

test("parses the completed fixture", () => {
  const parsed = parseAidlcState(FIXTURE);
  const construction = parsed.phases.find((phase) => phase.name === "CONSTRUCTION");

  expect(construction?.status).toBe("Verified");
  expect(parsed.currentStage).toBe("build-and-test");
  expect(parsed.planned).toBe(16);
  expect(parsed.done).toBe(16);
  expect(isWorkflowComplete(parsed)).toBe(true);

  const done = construction?.stages.filter((stage) => stage.mark === "x") ?? [];
  expect(done).toHaveLength(6);
  const ci = construction?.stages.find((stage) => stage.slug === "ci-pipeline");
  expect(ci?.action).toBe("SKIP");
  expect(plannedStages(construction!).map((stage) => stage.slug)).not.toContain("ci-pipeline");
});

test("parses CRLF the same as LF", () => {
  const parsed = parseAidlcState(FIXTURE.replace(/\n/g, "\r\n"));
  expect(parsed.planned).toBe(16);
  expect(parsed.done).toBe(16);
  expect(parsed.currentStage).toBe("build-and-test");
});

test("empty Depth and Next Action stay undefined and do not swallow the next line", () => {
  const emptyFields = FIXTURE.replace("- **Depth**: Standard", "- **Depth**:").replace(
    "- **Next Action**: Workflow complete",
    "- **Next Action**:",
  );
  const parsed = parseAidlcState(emptyFields);
  expect(parsed.depth).toBeUndefined();
  expect(parsed.nextAction).toBeUndefined();

  const crlf = parseAidlcState(emptyFields.replace(/\n/g, "\r\n"));
  expect(crlf.depth).toBeUndefined();
  expect(crlf.nextAction).toBeUndefined();
});

test("empty or garbage text does not throw", () => {
  expect(() => parseAidlcState("")).not.toThrow();
  expect(() => parseAidlcState("??? not a state file\n## nope")).not.toThrow();
  const empty = parseAidlcState("");
  expect(empty.planned).toBe(0);
  expect(empty.done).toBe(0);
  expect(empty.phases.length).toBeGreaterThan(0);
});

test("elects the active intent from cursor, only, latest, none, and pin", () => {
  expect(electIntent(["alpha", "beta"], "beta", ["alpha", "beta"], null)).toEqual({
    dirName: "beta",
    source: "cursor",
  });
  expect(electIntent(["solo"], undefined, ["solo"], null)).toEqual({
    dirName: "solo",
    source: "only",
  });
  expect(electIntent(["alpha", "beta", "gamma"], "missing", ["alpha", "gamma"], null)).toEqual({
    dirName: "gamma",
    source: "latest",
  });
  expect(electIntent([], undefined, [], null)).toEqual({
    dirName: null,
    source: "none",
  });
  expect(electIntent(["alpha", "beta"], "alpha", ["alpha", "beta"], "beta")).toEqual({
    dirName: "beta",
    source: "pinned",
  });
});

test("ignores an unlisted pin and still prefers a listed pin over the cursor", () => {
  expect(electIntent(["alpha", "beta"], "missing", ["alpha", "beta"], "../x")).toEqual({
    dirName: "beta",
    source: "latest",
  });
  expect(electIntent(["alpha", "beta"], "missing", ["alpha", "beta"], "nope")).toEqual({
    dirName: "beta",
    source: "latest",
  });
  expect(electIntent(["alpha", "beta"], "alpha", ["alpha", "beta"], "beta")).toEqual({
    dirName: "beta",
    source: "pinned",
  });
});

test("relativeTime returns たった今 / N分前 / N時間前 / date", () => {
  const start = Date.parse("2026-09-25T01:58:13Z");
  expect(relativeTime("2026-09-25T01:58:13Z", start + 30_000)).toBe("たった今");
  expect(relativeTime("2026-09-25T01:58:13Z", start + 3 * 60_000)).toBe("3分前");
  expect(relativeTime("2026-09-25T01:58:13Z", start + 3 * 60 * 60_000)).toBe("3時間前");
  expect(relativeTime("2026-09-25T01:58:13Z", start + 25 * 60 * 60_000)).toBe("2026-09-25");
});

test("stageTask and stageCheck use Japanese labels and fall back to the slug", () => {
  expect(stageTask("code-generation")).toBe("コードとテストを書く");
  expect(stageCheck("code-generation")).toBe(
    "変更するファイル、実装する要件、追加するテストは妥当か。",
  );
  expect(stageTask("mystery-stage")).toBe("mystery-stage");
  expect(stageCheck("mystery-stage")).toBeUndefined();
});
