import type { ReactNode } from "react";
import { type LiveStatusView, liveStatusView } from "@/store/live-status-view.ts";
import type { LiveSlice } from "@/store/state.ts";

function liveStatusText(view: LiveStatusView): string {
  switch (view.kind) {
    case "connecting":
      return "接続中…";
    case "reconnecting":
      return "切断・再接続中…";
    case "degraded":
      return view.reason === "" ? "更新が止まっています" : `更新が止まっています（${view.reason}）`;
    case "live":
      return "自動更新オン";
    default: {
      const _exhaustive: never = view;
      return _exhaustive;
    }
  }
}

export function LiveStatus({ live }: { live: LiveSlice }): ReactNode {
  const view = liveStatusView(live);
  return (
    <span
      className="live"
      title={liveStatusText(view)}
      role="status"
      aria-live="polite"
      data-state={view.kind}
      data-testid="live-status"
    >
      <span className="live__dot" aria-hidden="true" />
      <span className={view.kind === "live" ? "max-sm:sr-only" : undefined}>
        {liveStatusText(view)}
      </span>
    </span>
  );
}
