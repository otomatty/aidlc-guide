import { render, screen } from "@tests/render.tsx";
import { describe, expect, it } from "vitest";
import { Button } from "./button.tsx";

describe("link buttons", () => {
  it("leaves room for Japanese glyphs and wraps the actual Mantine label inside a narrow column", () => {
    render(
      <Button variant="link" className="text-left">
        プロダクトエージェント
      </Button>,
    );
    const button = screen.getByRole("button", { name: "プロダクトエージェント" });
    expect([...button.classList]).toEqual(
      expect.arrayContaining(["h-auto", "max-w-full", "text-left"]),
    );
    // Mantine applies white-space directly to the label, overriding inherited wrapping.
    const label = screen.getByText("プロダクトエージェント");
    expect([...label.classList]).toEqual(
      expect.arrayContaining(["leading-normal", "whitespace-normal", "wrap-anywhere"]),
    );
  });

  it("preserves the single-line layout of normal actions", () => {
    render(<Button>ステージ一覧へ</Button>);
    expect(screen.getByText("ステージ一覧へ").classList.contains("whitespace-normal")).toBe(false);
  });
});
