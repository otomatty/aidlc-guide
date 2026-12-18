import type {
  IntentSource,
  ParsedPhase,
  ParsedStage,
  ParsedState,
  PhaseStatus,
  StageAction,
  StageMark,
} from "../types";

import { STAGE_LABELS } from "./stage-labels";

const PHASE_ORDER = [
  "INITIALIZATION",
  "IDEATION",
  "INCEPTION",
  "CONSTRUCTION",
  "OPERATION",
] as const;

const PHASE_STATUS = new Set<string>(["Pending", "Active", "Verified", "Skipped"]);
const STAGE_MARKS = new Set<string>([" ", "-", "?", "R", "x", "S"]);
const STAGE_ACTIONS = new Set<string>(["EXECUTE", "SKIP"]);

export function normalizeNewlines(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function resolveSpace(raw: string | undefined): string {
  const trimmed = (raw ?? "").trim();
  return /^[a-z][a-z0-9-]*$/.test(trimmed) ? trimmed : "default";
}

export function listIntentNames(entries: readonly { name: string; kind?: string }[]): string[] {
  return entries
    .filter((entry) => !entry.name.startsWith("."))
    .filter((entry) => entry.kind === undefined || entry.kind === "dir")
    .map((entry) => entry.name)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

export function electIntent(
  names: readonly string[],
  cursor: string | undefined,
  withState: readonly string[],
  pin: string | null | undefined,
): { dirName: string | null; source: IntentSource } {
  const listed = [...names];
  const pinned = (pin ?? "").trim();
  if (pinned !== "" && pinned !== "auto" && listed.includes(pinned)) {
    return { dirName: pinned, source: "pinned" };
  }

  const cursorName = (cursor ?? "").trim();
  if (cursorName !== "" && listed.includes(cursorName)) {
    return { dirName: cursorName, source: "cursor" };
  }

  if (listed.length === 1) {
    const only = listed[0];
    if (only !== undefined) return { dirName: only, source: "only" };
  }

  const stateSet = new Set(withState);
  for (let i = listed.length - 1; i >= 0; i--) {
    const name = listed[i];
    if (name !== undefined && stateSet.has(name)) {
      return { dirName: name, source: "latest" };
    }
  }

  return { dirName: null, source: "none" };
}

export function truncateProject(text: string, max = 80): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}…`;
}

export function stageTask(slug: string): string {
  return STAGE_LABELS[slug]?.task ?? slug;
}

export function stageCheck(slug: string): string | undefined {
  return STAGE_LABELS[slug]?.check;
}

export function relativeTime(iso: string, nowMs: number): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then) || !Number.isFinite(nowMs)) return "";
  const delta = Math.max(0, nowMs - then);
  const minutes = Math.floor(delta / 60_000);
  if (minutes < 1) return "たった今";
  if (minutes < 60) return `${minutes}分前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}時間前`;
  const date = new Date(then);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function emptyState(): ParsedState {
  return { phases: [], planned: 0, done: 0, skipped: 0 };
}

function sectionBody(text: string, heading: string): string {
  const lines = text.split("\n");
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`);
  if (start < 0) return "";
  const body: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (line.startsWith("## ")) break;
    body.push(line);
  }
  return body.join("\n");
}

function fieldValue(body: string, label: string): string | undefined {
  const re = new RegExp(`^- \\*\\*${escapeRegExp(label)}\\*\\*:[ \\t]*(.*)$`, "m");
  const match = body.match(re);
  if (!match) return undefined;
  const value = (match[1] ?? "").trim();
  return value === "" ? undefined : value;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parsePhaseProgress(body: string): Map<string, PhaseStatus> {
  const out = new Map<string, PhaseStatus>();
  for (const line of body.split("\n")) {
    const match = line.match(/^- \*\*([^*]+)\*\*:\s*(\S+)\s*$/);
    if (!match) continue;
    const name = (match[1] ?? "").trim();
    const status = (match[2] ?? "").trim();
    if (name !== "" && PHASE_STATUS.has(status)) {
      out.set(name.toUpperCase(), status as PhaseStatus);
    }
  }
  return out;
}

function parseStageLine(line: string): ParsedStage | undefined {
  const match = line.match(/^- \[([^\]]*)\]\s+(\S+)\s+(?:—|-)\s+(EXECUTE|SKIP)\s*$/);
  if (!match) return undefined;
  const markRaw = match[1] ?? "";
  const slug = match[2] ?? "";
  const action = match[3] ?? "";
  const mark = markRaw === "" ? " " : markRaw;
  if (!STAGE_MARKS.has(mark) || !STAGE_ACTIONS.has(action) || slug === "") {
    return undefined;
  }
  return { slug, mark: mark as StageMark, action: action as StageAction };
}

function parseStageProgress(body: string): ParsedPhase[] {
  const phases: ParsedPhase[] = [];
  let current: ParsedPhase | undefined;
  for (const line of body.split("\n")) {
    const header = line.match(/^###\s+(\S+)\s+PHASE\s*$/);
    if (header) {
      current = { name: (header[1] ?? "").toUpperCase(), stages: [] };
      phases.push(current);
      continue;
    }
    if (!current) continue;
    const stage = parseStageLine(line.trim());
    if (stage) current.stages.push(stage);
  }
  return phases;
}

function isPlanned(stage: ParsedStage): boolean {
  return stage.action === "EXECUTE" && stage.mark !== "S";
}

function countStages(phases: readonly ParsedPhase[]): {
  planned: number;
  done: number;
  skipped: number;
} {
  let planned = 0;
  let done = 0;
  let skipped = 0;
  for (const phase of phases) {
    for (const stage of phase.stages) {
      if (stage.mark === "S" || stage.action === "SKIP") skipped += 1;
      if (!isPlanned(stage)) continue;
      planned += 1;
      if (stage.mark === "x") done += 1;
    }
  }
  return { planned, done, skipped };
}

export function parseAidlcState(text: string): ParsedState {
  try {
    const normalized = normalizeNewlines(text ?? "");
    const projectInfo = sectionBody(normalized, "Project Information");
    const scopeConfig = sectionBody(normalized, "Scope Configuration");
    const phaseProgress = parsePhaseProgress(sectionBody(normalized, "Phase Progress"));
    const stagePhases = parseStageProgress(sectionBody(normalized, "Stage Progress"));
    const current = sectionBody(normalized, "Current Status");
    const resume = sectionBody(normalized, "Session Resume Point");

    const byName = new Map(stagePhases.map((phase) => [phase.name, phase]));
    const phases: ParsedPhase[] = [];
    const seen = new Set<string>();
    for (const name of PHASE_ORDER) {
      const found = byName.get(name);
      phases.push({
        name,
        status: phaseProgress.get(name),
        stages: found?.stages ?? [],
      });
      seen.add(name);
    }
    for (const phase of stagePhases) {
      if (seen.has(phase.name)) continue;
      phases.push({
        name: phase.name,
        status: phaseProgress.get(phase.name),
        stages: phase.stages,
      });
    }
    for (const [name, status] of phaseProgress) {
      if (seen.has(name) || byName.has(name)) continue;
      phases.push({ name, status, stages: [] });
    }

    const counts = countStages(phases);
    return {
      project: fieldValue(projectInfo, "Project"),
      scope: fieldValue(projectInfo, "Scope"),
      stateVersion: fieldValue(projectInfo, "State Version"),
      depth: fieldValue(scopeConfig, "Depth"),
      phases,
      lifecyclePhase: fieldValue(current, "Lifecycle Phase"),
      currentStage: fieldValue(current, "Current Stage"),
      nextStage: fieldValue(current, "Next Stage"),
      status: fieldValue(current, "Status"),
      lastUpdated: fieldValue(current, "Last Updated"),
      nextAction: fieldValue(resume, "Next Action"),
      ...counts,
    };
  } catch {
    return emptyState();
  }
}

export function plannedStages(phase: ParsedPhase): ParsedStage[] {
  return phase.stages.filter(isPlanned);
}

export function phaseCounts(phase: ParsedPhase): { planned: number; done: number } {
  const stages = plannedStages(phase);
  return {
    planned: stages.length,
    done: stages.filter((stage) => stage.mark === "x").length,
  };
}

export function findStage(parsed: ParsedState, slug: string | undefined): ParsedStage | undefined {
  if (!slug) return undefined;
  for (const phase of parsed.phases) {
    const found = phase.stages.find((stage) => stage.slug === slug);
    if (found) return found;
  }
  return undefined;
}

export function isWorkflowComplete(parsed: ParsedState): boolean {
  return parsed.status === "Completed" && parsed.nextStage === "none";
}
