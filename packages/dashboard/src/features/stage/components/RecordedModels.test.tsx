import { render, screen, waitFor } from "@tests/render.tsx";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchStageModels } from "@/services/api.ts";
import { RecordedModels } from "./RecordedModels.tsx";
vi.mock("@/services/api.ts", () => ({ fetchStageModels: vi.fn() }));
beforeEach(() => vi.mocked(fetchStageModels).mockReset());
const usage = (models: string[] | null) => ({
  ok: true as const,
  value: {
    harnesses: [],
    observed: models === null ? null : { "code-generation": models, "other-stage": ["other"] },
  },
});

describe("recorded stage usage", () => {
  it.each([usage(null), usage([]), { error: true as const, reason: "unavailable" as const }])(
    "omits missing, withheld or failed usage without empty badges",
    async (result) => {
      vi.mocked(fetchStageModels).mockResolvedValue(result);
      const view = render(<RecordedModels slug="code-generation" refresh={0} />);
      await waitFor(() => expect(fetchStageModels).toHaveBeenCalled());
      expect(view.container.textContent).toBe("");
    },
  );
  it("shows only recorded names from the selected stage and refreshes on ledger changes", async () => {
    vi.mocked(fetchStageModels)
      .mockResolvedValueOnce(usage(["first", "second"]))
      .mockResolvedValueOnce(usage(["latest"]))
      .mockResolvedValueOnce(usage(null));
    const view = render(<RecordedModels slug="code-generation" refresh={0} />);
    expect(await screen.findByText("first、second")).toBeDefined();
    expect(view.container.textContent).not.toMatch(/other|個別記録なし|補助|レビュワー/);
    view.rerender(<RecordedModels slug="code-generation" refresh={1} />);
    expect(await screen.findByText("latest")).toBeDefined();
    expect(screen.queryByText("first、second")).toBeNull();
    view.rerender(<RecordedModels slug="code-generation" refresh={2} />);
    await waitFor(() => expect(view.container.textContent).toBe(""));
  });
});
