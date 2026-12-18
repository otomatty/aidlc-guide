import { atom, read, update } from "claude-code";
import type { EngineInterface, Register } from "claude-code";

import type {
  IntentSource,
  PaneSnapshot,
  ParsedPhase,
  ParsedStage,
  ParsedState,
  StageMark,
} from "../types";

import {
  electIntent,
  findStage,
  listIntentNames,
  parseAidlcState,
  phaseCounts,
  plannedStages,
  relativeTime,
  resolveSpace,
  stageCheck,
  stageTask,
  truncateProject,
} from "./parse";

const PANE = "aidlc-stages";
const TITLE = "AI-DLC ステージ";

const EMPTY: PaneSnapshot = {
  intent: null,
  source: "none",
  space: "default",
  path: null,
  mtimeMs: null,
  parsed: null,
};

const pinAtom = atom({ plugin: "aidlc-stage-pane", key: "pin" } as const, null, {
  shape: "v1",
});
const snapshotAtom = atom({ plugin: "aidlc-stage-pane", key: "snapshot" } as const, EMPTY, {
  shape: "v1",
});
const tickAtom = atom({ plugin: "aidlc-stage-pane", key: "tick" } as const, 0, {
  shape: "v1",
});

let generation = 0;

const PHASE_ORDER = [
  "INITIALIZATION",
  "IDEATION",
  "INCEPTION",
  "CONSTRUCTION",
  "OPERATION",
] as const;

const PHASE_JA: Record<string, string> = {
  INITIALIZATION: "初期化",
  IDEATION: "構想",
  INCEPTION: "方向づけ",
  CONSTRUCTION: "構築",
  OPERATION: "運用",
};

type Dollar = EngineInterface;
type ThemeColor = "success" | "warning" | "claude" | "error" | "promptBorder" | "inactive" | "text";

type PhaseTone = "done" | "current" | "skipped" | "todo";

type CardKind = "awaiting" | "running" | "revising" | "next" | "complete";

async function safe<T>(fn: () => Promise<T>): Promise<T | undefined> {
  try {
    return await fn();
  } catch {
    return undefined;
  }
}

async function readText($: Dollar, path: string): Promise<string | undefined> {
  return safe(async () => {
    const exists = await $.fs.exists(path);
    if (!exists) return undefined;
    return await $.fs.read(path);
  });
}

async function firstLine($: Dollar, path: string): Promise<string | undefined> {
  const text = await readText($, path);
  if (text === undefined) return undefined;
  return text.split(/\r?\n/, 1)[0]?.trim();
}

function statePath(space: string, intent: string): string {
  return `aidlc/spaces/${space}/intents/${intent}/aidlc-state.md`;
}

async function listIntentDirs($: Dollar, space: string): Promise<string[]> {
  const listed = await safe(() => $.fs.list(`aidlc/spaces/${space}/intents`));
  if (!listed) return [];
  return listIntentNames(listed);
}

async function dirsWithState(
  $: Dollar,
  space: string,
  names: readonly string[],
): Promise<string[]> {
  const found: string[] = [];
  for (const name of names) {
    const exists = await safe(() => $.fs.exists(statePath(space, name)));
    if (exists) found.push(name);
  }
  return found;
}

async function chooseIntent($: Dollar): Promise<{
  space: string;
  dirName: string | null;
  source: IntentSource;
}> {
  const spaceRaw = await readText($, "aidlc/active-space");
  const space = resolveSpace(spaceRaw);
  const names = await listIntentDirs($, space);
  const cursor = await firstLine($, `aidlc/spaces/${space}/intents/active-intent`);
  const withState = await dirsWithState($, space, names);
  const pin = await read($, pinAtom);
  const elected = electIntent(names, cursor, withState, pin);
  return { space, ...elected };
}

async function refresh($: Dollar): Promise<void> {
  const mine = ++generation;
  try {
    const chosen = await chooseIntent($);
    const prev = await read($, snapshotAtom);

    if (chosen.dirName === null) {
      if (prev.source !== "none" || prev.intent !== null || prev.parsed !== null) {
        if (mine !== generation) return;
        await update($, snapshotAtom, () => ({
          ...EMPTY,
          space: chosen.space,
        }));
      }
      return;
    }

    const path = statePath(chosen.space, chosen.dirName);
    const stat = await safe(() => $.fs.stat(path));
    if (!stat) {
      if (mine !== generation) return;
      await update($, snapshotAtom, () => ({
        intent: chosen.dirName,
        source: chosen.source,
        space: chosen.space,
        path,
        mtimeMs: null,
        parsed: null,
      }));
      return;
    }

    const sameIntent =
      prev.path === path && prev.intent === chosen.dirName && prev.source === chosen.source;
    if (sameIntent && prev.mtimeMs === stat.mtimeMs && prev.parsed !== null) {
      return;
    }

    const text = await readText($, path);
    const parsed = text === undefined ? null : parseAidlcState(text);
    if (mine !== generation) return;
    await update($, snapshotAtom, () => ({
      intent: chosen.dirName,
      source: chosen.source,
      space: chosen.space,
      path,
      mtimeMs: stat.mtimeMs,
      parsed,
    }));
  } catch {
    // fs and state failures stay inside the hook
  }
}

function sourceChip(source: IntentSource): string | undefined {
  if (source === "latest") return "最新の案件を表示中";
  if (source === "pinned") return "この案件に固定中";
  return undefined;
}

function phaseLabel(name: string): string {
  return PHASE_JA[name] ?? name;
}

function paneComplete(parsed: ParsedState): boolean {
  if (parsed.status === "Completed") return true;
  return parsed.nextStage === "none" && parsed.planned > 0 && parsed.done === parsed.planned;
}

function currentPhaseOf(parsed: ParsedState): ParsedPhase | undefined {
  if (parsed.currentStage) {
    const found = parsed.phases.find((phase) =>
      phase.stages.some((stage) => stage.slug === parsed.currentStage),
    );
    if (found) return found;
  }
  const lifecycle = (parsed.lifecyclePhase ?? "").toUpperCase();
  return parsed.phases.find((phase) => phase.name === lifecycle);
}

function orderedPhases(parsed: ParsedState): ParsedPhase[] {
  const byName = new Map(parsed.phases.map((phase) => [phase.name, phase]));
  return PHASE_ORDER.map((name) => byName.get(name) ?? { name, stages: [] });
}

function phaseTone(phase: ParsedPhase, currentName: string | undefined): PhaseTone {
  const counts = phaseCounts(phase);
  if (counts.planned === 0) return "skipped";
  if (counts.done === counts.planned) return "done";
  if (phase.name === currentName) return "current";
  return "todo";
}

function toneColor(tone: PhaseTone): ThemeColor {
  if (tone === "done") return "success";
  if (tone === "current") return "claude";
  if (tone === "skipped") return "inactive";
  return "promptBorder";
}

function percentOf(parsed: ParsedState): number {
  if (parsed.planned <= 0) return 0;
  return Math.round((parsed.done / parsed.planned) * 100);
}

function cardKind(parsed: ParsedState, current: ParsedStage | undefined): CardKind {
  if (paneComplete(parsed)) return "complete";
  if (current?.mark === "?") return "awaiting";
  if (current?.mark === "-") return "running";
  if (current?.mark === "R") return "revising";
  return "next";
}

function cardBorder(kind: CardKind): ThemeColor {
  if (kind === "awaiting") return "warning";
  if (kind === "running") return "claude";
  if (kind === "revising") return "error";
  if (kind === "complete") return "success";
  return "promptBorder";
}

function cardBadge(kind: CardKind): string {
  if (kind === "awaiting") return "承認待ち";
  if (kind === "running") return "作業中";
  if (kind === "revising") return "差し戻し対応中";
  if (kind === "complete") return "完了";
  return "次のステージ";
}

function cardBadgeColor(kind: CardKind): ThemeColor {
  if (kind === "awaiting") return "warning";
  if (kind === "running") return "claude";
  if (kind === "revising") return "error";
  if (kind === "complete") return "success";
  return "promptBorder";
}

function stageIndexInPhase(
  phase: ParsedPhase | undefined,
  slug: string | undefined,
): { index: number; planned: number } {
  const stages = phase ? plannedStages(phase) : [];
  const found = slug ? stages.findIndex((stage) => stage.slug === slug) : -1;
  return {
    index: found >= 0 ? found + 1 : 0,
    planned: stages.length,
  };
}

function updatedDesktop(rel: string): string {
  if (rel === "") return "";
  if (rel === "たった今") return "たった今更新";
  if (/^\d{4}-\d{2}-\d{2}$/.test(rel)) return `${rel} に更新`;
  return `${rel}に更新`;
}

function markIcon(mark: StageMark): string {
  if (mark === "x") return "✓";
  if (mark === "?") return "!";
  if (mark === "-") return "▶";
  if (mark === "R") return "↺";
  return "○";
}

function markColor(mark: StageMark): ThemeColor | undefined {
  if (mark === "x") return "success";
  if (mark === "?") return "warning";
  if (mark === "-") return "claude";
  if (mark === "R") return "error";
  return undefined;
}

export const register: Register = (on) => {
  on("session.start", async ($, e, next) => {
    try {
      await $.command.register({
        name: "aidlc-pane",
        description: "AI-DLC のステージ進捗パネルを開く(引数に案件名で固定、auto で解除)",
      });
      const hasAidlc = await safe(() => $.fs.exists("aidlc"));
      if (hasAidlc) {
        await $.ui.open({ id: PANE, title: TITLE });
      }
      await refresh($);
      let sinceTick = 0;
      $.clock.every(5000, () => {
        void refresh($);
        sinceTick += 5000;
        if (sinceTick >= 60_000) {
          sinceTick = 0;
          void update($, tickAtom, (n) => n + 1);
        }
      });
    } catch {
      // never let session.start throw
    }
    return next(e);
  });

  on("command.run", { command: "aidlc-pane" }, async ($, e) => {
    try {
      const arg = (e.args ?? "").trim();
      if (arg === "auto") {
        await update($, pinAtom, () => null);
      } else if (arg !== "") {
        const spaceRaw = await readText($, "aidlc/active-space");
        const space = resolveSpace(spaceRaw);
        const names = await listIntentDirs($, space);
        if (!names.includes(arg)) {
          await $.ui.open({ id: PANE, title: TITLE });
          await refresh($);
          const candidates = names.slice(0, 10).join(", ");
          return {
            text: `案件が見つかりません: ${arg}(候補: ${candidates})`,
          };
        }
        await update($, pinAtom, () => arg);
      }
      await $.ui.open({ id: PANE, title: TITLE });
      await refresh($);
      if (arg === "auto") return { text: "案件の固定を解除しました。" };
      if (arg !== "") return { text: `案件を固定しました: ${arg}` };
      return { text: "AI-DLC ステージパネルを開きました。" };
    } catch {
      return { text: "AI-DLC ステージパネルを開けませんでした。" };
    }
  });

  on("tool.call", async ($, e, next) => {
    const result = await next(e);
    void refresh($);
    return result;
  });

  on("ui.render", { component: "Pane", requestId: PANE }, async ($, e) => {
    try {
      const { Box, Text, Progress } = $.ui.resolve(e);
      await read($, tickAtom);
      const snap = await read($, snapshotAtom);
      const rows = e.viewport?.rows ?? e.props.scroll.bodyRows ?? 24;
      const outside = e.surface !== "terminal";
      const gap = outside ? 1 : 0;
      const nowMs = (await safe(() => $.clock.now())) ?? 0;

      if (snap.source === "none" || snap.intent === null || snap.parsed === null) {
        return (
          <Box flexDirection="column" gap={gap}>
            <Text>AI-DLC の記録が見つかりません。`/aidlc` で始めてください</Text>
          </Box>
        );
      }

      const parsed = snap.parsed;
      const complete = paneComplete(parsed);
      const current = findStage(parsed, parsed.currentStage);
      const phase = currentPhaseOf(parsed);
      const kind = cardKind(parsed, current);
      const phases = orderedPhases(parsed);
      const currentName = phase?.name;
      const pct = percentOf(parsed);
      const project = parsed.project ? truncateProject(parsed.project, 80) : undefined;
      const rel = parsed.lastUpdated ? relativeTime(parsed.lastUpdated, nowMs) : "";
      const nextTask =
        parsed.nextStage && parsed.nextStage !== "none" ? stageTask(parsed.nextStage) : undefined;
      const phaseStages = phase ? plannedStages(phase) : [];
      const pos = stageIndexInPhase(phase, parsed.currentStage);
      const check = parsed.currentStage ? stageCheck(parsed.currentStage) : undefined;
      const taskName = parsed.currentStage ? stageTask(parsed.currentStage) : "";

      const headerRows = outside ? (project ? 3 : 1) : project ? 2 : 1;
      const progressRows = 2;
      const cardRows = kind === "complete" ? 3 : kind === "awaiting" ? 6 : 4;
      const footerRows = outside ? 2 : 1;
      const stepperRows = 2;
      const listHeadRows = complete ? 0 : 1;
      const must = headerRows + progressRows + cardRows + footerRows;
      let remain = Math.max(0, rows - must);
      let showStepper = remain >= stepperRows;
      if (showStepper) remain -= stepperRows;
      let visibleStages: ParsedStage[] = [];
      if (!complete && remain >= listHeadRows) {
        remain -= listHeadRows;
        visibleStages = phaseStages.slice(0, remain);
      }
      if (!complete && visibleStages.length === 0 && showStepper && remain < 1) {
        showStepper = false;
      }

      const progressColor = complete ? "success" : "claude";
      const progressMax = Math.max(parsed.planned, 1);

      const stepper = showStepper ? (
        outside ? (
          <Box flexDirection="row" gap={1} width="100%">
            {phases.map((item) => {
              const tone = phaseTone(item, currentName);
              const color = toneColor(tone);
              return (
                <Box flexDirection="column" width="20%" alignItems="center" gap={0}>
                  <Box width="100%" height={0.3} backgroundColor={color} />
                  <Text
                    size="caption"
                    bold={tone === "current"}
                    color={tone === "current" ? "claude" : undefined}
                    dimColor={tone !== "current" && tone !== "done"}
                  >
                    {phaseLabel(item.name)}
                  </Text>
                </Box>
              );
            })}
          </Box>
        ) : (
          <Box flexDirection="column">
            <Box flexDirection="row" gap={1}>
              {phases.map((item) => {
                const tone = phaseTone(item, currentName);
                return <Text color={toneColor(tone)}>{tone === "skipped" ? "┄┄┄┄" : "━━━━"}</Text>;
              })}
            </Box>
            <Box flexDirection="row" gap={1}>
              {phases.map((item) => {
                const tone = phaseTone(item, currentName);
                return (
                  <Text
                    size="caption"
                    bold={tone === "current"}
                    color={tone === "current" ? "claude" : undefined}
                    dimColor={tone !== "current"}
                  >
                    {phaseLabel(item.name)}
                  </Text>
                );
              })}
            </Box>
          </Box>
        )
      ) : undefined;

      const badge = (
        <Text bold inverse backgroundColor={cardBadgeColor(kind)}>
          {` ${cardBadge(kind)} `}
        </Text>
      );

      const cardBody = complete ? (
        <Box flexDirection="column" gap={outside ? 1 : 0}>
          <Box flexDirection="row" justifyContent="space-between" width="100%">
            <Text bold>ワークフロー完了</Text>
            {badge}
          </Box>
          <Text dimColor wrap="truncate-end">
            最後のステージ: {taskName}
          </Text>
        </Box>
      ) : (
        <Box flexDirection="column" gap={outside ? 1 : 0}>
          {outside ? (
            <Box flexDirection="row" justifyContent="space-between" width="100%">
              <Text dimColor size="caption">
                {phaseLabel(phase?.name ?? "")} · {pos.index} / {pos.planned}
              </Text>
              {badge}
            </Box>
          ) : (
            <Box flexDirection="row" gap={1}>
              {badge}
              <Text dimColor>
                {phaseLabel(phase?.name ?? "")} {pos.index}/{pos.planned}
              </Text>
            </Box>
          )}
          <Text bold size={outside ? "heading" : undefined} wrap="truncate-end">
            {taskName}
          </Text>
          {kind === "awaiting" &&
            check !== undefined &&
            (outside ? (
              <Text wrap="wrap">
                <Text bold color="warning">
                  確認すること
                </Text>
                {` ${check}`}
              </Text>
            ) : (
              <Text wrap="wrap">
                <Text color="warning">確認:</Text>
                {` ${check}`}
              </Text>
            ))}
          {kind === "awaiting" && (
            <Text dimColor size="caption">
              チャットで承認するか、差し戻してください
            </Text>
          )}
          {kind === "running" && (
            <Text dimColor size="caption">
              終わると承認を求められます
            </Text>
          )}
        </Box>
      );

      const card = outside ? (
        <Box flexDirection="column" borderStyle="round" borderColor={cardBorder(kind)} padding={1}>
          {cardBody}
        </Box>
      ) : (
        cardBody
      );

      const showList = !complete && phase !== undefined && visibleStages.length > 0;
      const stageList =
        showList && phase ? (
          <Box flexDirection="column">
            {outside && (
              <Text dimColor size="caption">
                {phaseLabel(phase.name)}のステージ
              </Text>
            )}
            {visibleStages.map((stage) => {
              const icon = markIcon(stage.mark);
              const color = markColor(stage.mark);
              const name = stageTask(stage.slug);
              const waiting = stage.mark === "?";
              const running = stage.mark === "-";
              const done = stage.mark === "x";
              return (
                <Box flexDirection="row" gap={1}>
                  <Text color={color} dimColor={stage.mark === " " || stage.mark === "S"}>
                    {icon}
                  </Text>
                  <Text
                    wrap="truncate-end"
                    dimColor={done}
                    bold={waiting || running}
                    color={waiting ? "warning" : undefined}
                  >
                    {name}
                  </Text>
                </Box>
              );
            })}
          </Box>
        ) : undefined;

      if (!outside) {
        const meta = [snap.intent, parsed.scope, parsed.depth]
          .filter((part): part is string => Boolean(part))
          .join(" · ");
        const footParts: string[] = [];
        if (nextTask !== undefined) footParts.push(`次: ${nextTask}`);
        if (rel !== "") footParts.push(rel);
        return (
          <Box flexDirection="column">
            {project !== undefined && (
              <Text bold wrap="truncate-end">
                {project}
              </Text>
            )}
            <Text dimColor wrap="truncate-end">
              {meta}
            </Text>
            <Box flexDirection="row" gap={1}>
              <Text bold>{`${pct}%`}</Text>
              <Progress
                label="ステージ進捗"
                value={parsed.done}
                max={progressMax}
                valueText={`${parsed.done} / ${parsed.planned} 完了`}
                color={progressColor}
              />
            </Box>
            {stepper}
            {card}
            {stageList}
            {footParts.length > 0 && (
              <Text dimColor wrap="truncate-end">
                {footParts.join(" · ")}
              </Text>
            )}
          </Box>
        );
      }

      const chips: string[] = [snap.intent];
      if (parsed.scope) chips.push(parsed.scope);
      if (parsed.depth) chips.push(parsed.depth);
      const note = sourceChip(snap.source);
      if (note) chips.push(note);

      return (
        <Box flexDirection="column" gap={gap}>
          <Box flexDirection="column">
            {project !== undefined && (
              <Text bold maxLines={2} wrap="wrap">
                {project}
              </Text>
            )}
            <Box flexDirection="row" gap={1} flexWrap="wrap">
              {chips.map((chip) => (
                <Box borderStyle="round" borderColor="promptBorder" paddingX={1}>
                  <Text dimColor size="caption">
                    {chip}
                  </Text>
                </Box>
              ))}
            </Box>
          </Box>
          <Box flexDirection="column">
            <Box flexDirection="row" justifyContent="space-between" width="100%">
              <Text bold size="heading">{`${pct}%`}</Text>
              <Text dimColor>{`${parsed.done} / ${parsed.planned} ステージ完了`}</Text>
            </Box>
            <Progress
              label="ステージ進捗"
              value={parsed.done}
              max={progressMax}
              valueText={`${parsed.done} / ${parsed.planned} 完了`}
              color={progressColor}
            />
          </Box>
          {stepper}
          {card}
          {stageList}
          <Box flexDirection="column">
            {nextTask !== undefined && <Text wrap="truncate-end">{`次: ${nextTask}`}</Text>}
            {rel !== "" && <Text dimColor>{updatedDesktop(rel)}</Text>}
          </Box>
        </Box>
      );
    } catch {
      const { Text } = $.ui.resolve(e);
      return <Text>AI-DLC の記録が見つかりません。`/aidlc` で始めてください</Text>;
    }
  });
};
