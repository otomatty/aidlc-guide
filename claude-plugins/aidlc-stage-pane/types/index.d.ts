export type StageMark = " " | "-" | "?" | "R" | "x" | "S";

export type StageAction = "EXECUTE" | "SKIP";

export type PhaseStatus = "Pending" | "Active" | "Verified" | "Skipped";

export type IntentSource = "cursor" | "only" | "latest" | "pinned" | "none";

export type ParsedStage = {
  slug: string;
  mark: StageMark;
  action: StageAction;
};

export type ParsedPhase = {
  name: string;
  status?: PhaseStatus;
  stages: ParsedStage[];
};

export type ParsedState = {
  project?: string;
  scope?: string;
  stateVersion?: string;
  depth?: string;
  phases: ParsedPhase[];
  lifecyclePhase?: string;
  currentStage?: string;
  nextStage?: string;
  status?: string;
  lastUpdated?: string;
  nextAction?: string;
  planned: number;
  done: number;
  skipped: number;
};

export type PaneSnapshot = {
  intent: string | null;
  source: IntentSource;
  space: string;
  path: string | null;
  mtimeMs: number | null;
  parsed: ParsedState | null;
};

declare module "claude-code" {
  interface PluginState {
    "aidlc-stage-pane": {
      pin: Shaped<string | null>;
      snapshot: Shaped<PaneSnapshot>;
      tick: Shaped<number>;
    };
  }
}
