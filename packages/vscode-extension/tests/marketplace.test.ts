import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { listFiles, PackageManager } from "@vscode/vsce";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const manifest = JSON.parse(read("package.json"));

function expectPng(file: string, minimumWidth: number) {
  const bytes = readFileSync(path.join(root, file));
  expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  expect(width).toBeGreaterThanOrEqual(minimumWidth);
  expect(height).toBeGreaterThan(0);
  return { width, height };
}

describe("Marketplace listing", () => {
  it("keeps the extension identity and exposes only the consolidated commands", () => {
    expect(manifest.displayName).toBe("AI-DLC Guide");
    expect(`${manifest.publisher}.${manifest.name}`).toBe("otomatty.andon-for-aidlc");
    const commands = manifest.contributes.commands as { command: string; category: string }[];
    expect(commands.map(({ command }) => command)).toEqual([
      "andon.open", "andon.setup", "andon.showWelcome", "andon.showWhatsNew",
      "andon.registerMcp", "andon.updateWorkflows",
    ]);
    for (const command of commands) expect(command.category).toBe(manifest.displayName);
  });

  it("only starts automatically for relevant workspaces", () => {
    expect(manifest.activationEvents).toContain("workspaceContains:aidlc/");
    expect(manifest.activationEvents).not.toContain("onStartupFinished");
    expect(manifest.activationEvents).not.toContain("*");
    expect(manifest.capabilities.virtualWorkspaces).toBe(false);
    expect(manifest.capabilities.untrustedWorkspaces.supported).toBe(false);
  });

  it("includes discovery, support and licensing information and a square product icon", () => {
    expect(manifest.description).toContain("aidlc-workflows");
    expect(manifest.keywords).toContain("ai-dlc");
    expect(manifest.keywords.length).toBeLessThanOrEqual(30);
    expect(manifest.bugs.url).toMatch(/^https:\/\//);
    expect(manifest.homepage).toMatch(/^https:\/\//);
    expect(manifest.license).toBe("MIT");
    expect(read("LICENSE")).toContain("Permission is hereby granted, free of charge");
    const icon = expectPng(manifest.icon, 128);
    expect(icon.width).toBe(icon.height);
  });

  it("ships the runtime, notices, help and plugin metadata without source maps or local files", async () => {
    // Build output does not exist yet in a clean PR checkout. Exercise the
    // actual vsce file collector on a small, representative extension tree.
    const cwd = mkdtempSync(path.join(tmpdir(), "aidlc-vsce-"));
    try {
      const required = [
        "package.json", manifest.icon, "README.md", "CHANGELOG.md", "LICENSE", "THIRD_PARTY_NOTICES.md",
        "dist/extension.js", "dist/aidlc-docs.mjs", "dist/aidlc-mcp.mjs", "dist/THIRD_PARTY_NOTICES.txt",
        "dist/plugins/focus/claude/.claude-plugin/plugin.json",
        "media/dashboard/THIRD_PARTY_NOTICES.md", "media/dashboard/index.html",
        "media/dashboard/assets/index.js", "media/dashboard/assets/style.css", "media/dashboard/assets/stage.webp",
        "media/andon-docs/SKILL.md", "media/official-docs/docs/guides/getting-started.md",
        "media/official-docs/docs/official-docs.index.json",
      ] as string[];
      const excluded = [
        ".vscodeignore", ".env", "old.vsix", "src/extension.ts", "tests/private.test.ts",
        "data/fixture.json", "dist/extension.js.map", "dist/aidlc-docs.mjs.map",
        "media/dashboard/assets/app.js.map", "media/unused.png",
      ];
      for (const file of [...required, ...excluded]) {
        const destination = path.join(cwd, file);
        mkdirSync(path.dirname(destination), { recursive: true });
        writeFileSync(destination, file === "package.json" || file === ".vscodeignore" ? read(file) : "");
      }
      const files = await listFiles({ cwd, packageManager: PackageManager.None });
      expect(files.map(file => file.replaceAll("\\", "/")).sort()).toEqual(required.sort());
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  });

  it("ships a standalone guide with meaningful alt text and public images from this monorepo", () => {
    const readme = read("README.md");
    expect(readme).toContain("# AI-DLC Guide");
    expect(readme).toContain("AI-DLC Guide: Open");
    expect(readme).toContain("AI-DLC Guide: Setup");
    const images = [...readme.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)];
    expect(images.length).toBeGreaterThanOrEqual(3);
    const raw = "https://raw.githubusercontent.com/otomatty/andon-for-aidlc/main/";
    for (const [, description, url] of images) {
      expect(description?.trim()).toBeTruthy();
      expect(url?.startsWith(raw)).toBe(true);
      expectPng(`../../${url?.slice(raw.length)}`, 1000);
    }
    expect(read("CHANGELOG.md")).toContain("AI-DLC Guide");
  });
});
