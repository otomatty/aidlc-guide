import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cleanupRetiredMcp } from "../src/mcp-cleanup.ts";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function workspace() {
  const root = await mkdtemp(path.join(tmpdir(), "aidlc-mcp-cleanup-"));
  roots.push(root);
  return root;
}

const digest = (text: string) => createHash("sha256").update(text).digest("hex");

function ownedSkill(source: string): string {
  return `${source}\n<!-- andon-managed:${digest(source)} -->\n`;
}

function generatedAndon(root: string, version = "1.0.1") {
  return {
    command: "bun",
    args: [
      "run",
      path
        .join(root, `extensions/otomatty.andon-for-aidlc-${version}/dist/aidlc-mcp.mjs`)
        .replace(/\\/g, "/"),
    ],
    cwd: root.replace(/\\/g, "/"),
  };
}

async function writeJson(file: string, value: unknown) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`);
}

describe("retired MCP cleanup", () => {
  it("removes only generated andon entries and owned docs Skills", async () => {
    const root = await workspace();
    const source = "---\nname: andon-docs\ndescription: documentation lookup\n---\nRead and cite.\n";
    const generated = generatedAndon(root);
    await writeJson(path.join(root, ".mcp.json"), {
      mcpServers: { andon: generated, other: { command: "other" } },
      preserved: true,
    });
    await writeJson(path.join(root, ".cursor/mcp.json"), {
      mcpServers: { andon: generated, keep: { command: "keep" } },
    });
    for (const harness of [".claude", ".cursor"]) {
      const dir = path.join(root, harness, "skills/andon-docs");
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, "SKILL.md"), ownedSkill(source));
    }

    expect(await cleanupRetiredMcp(root)).toEqual({ removed: true });

    const claude = JSON.parse(await readFile(path.join(root, ".mcp.json"), "utf8"));
    const cursor = JSON.parse(await readFile(path.join(root, ".cursor/mcp.json"), "utf8"));
    expect(claude).toEqual({
      mcpServers: { other: { command: "other" } },
      preserved: true,
    });
    expect(cursor).toEqual({ mcpServers: { keep: { command: "keep" } } });
    expect(existsSync(path.join(root, ".claude/skills/andon-docs"))).toBe(false);
    expect(existsSync(path.join(root, ".cursor/skills/andon-docs"))).toBe(false);
  });

  it("keeps handwritten andon entries, edited Skills, and other servers", async () => {
    const root = await workspace();
    const handwritten = {
      command: "bun",
      args: ["run", "packages/custom/server.ts"],
      cwd: root.replace(/\\/g, "/"),
    };
    const customOptions = {
      ...generatedAndon(root),
      env: { CUSTOM: "yes" },
    };
    await writeJson(path.join(root, ".mcp.json"), {
      mcpServers: { andon: handwritten, other: { command: "other" } },
    });
    await writeJson(path.join(root, ".cursor/mcp.json"), {
      mcpServers: { andon: customOptions, other: { command: "keep" } },
    });
    const edited = `${ownedSkill("original skill\n")}User edits.\n`;
    for (const harness of [".claude", ".cursor"]) {
      const dir = path.join(root, harness, "skills/andon-docs");
      await mkdir(dir, { recursive: true });
      await writeFile(path.join(dir, "SKILL.md"), edited);
    }
    const beforeClaude = await readFile(path.join(root, ".mcp.json"), "utf8");
    const beforeCursor = await readFile(path.join(root, ".cursor/mcp.json"), "utf8");

    expect(await cleanupRetiredMcp(root)).toEqual({ removed: false });

    expect(await readFile(path.join(root, ".mcp.json"), "utf8")).toBe(beforeClaude);
    expect(await readFile(path.join(root, ".cursor/mcp.json"), "utf8")).toBe(beforeCursor);
    expect(await readFile(path.join(root, ".claude/skills/andon-docs/SKILL.md"), "utf8")).toBe(
      edited,
    );
    expect(await readFile(path.join(root, ".cursor/skills/andon-docs/SKILL.md"), "utf8")).toBe(
      edited,
    );
  });

  it("preserves surrounding JSON formatting when removing a generated entry", async () => {
    const root = await workspace();
    const generated = generatedAndon(root, "0.9.0");
    const raw = `{
  "mcpServers": {
    "other": { "command": "other" },
    "andon": ${JSON.stringify(generated)}
  },
  "preserved": true
}
`;
    await writeFile(path.join(root, ".mcp.json"), raw);

    expect(await cleanupRetiredMcp(root)).toEqual({ removed: true });

    const next = await readFile(path.join(root, ".mcp.json"), "utf8");
    expect(next).toContain('"other": { "command": "other" }');
    expect(next).toContain('"preserved": true');
    expect(next).not.toContain('"andon"');
    expect(JSON.parse(next)).toEqual({
      mcpServers: { other: { command: "other" } },
      preserved: true,
    });
  });

  it("does not follow junctions outside the workspace", async () => {
    const root = await workspace();
    const outside = await workspace();
    await writeJson(path.join(outside, "mcp.json"), {
      mcpServers: { andon: generatedAndon(root) },
    });
    await symlink(outside, path.join(root, ".cursor"), "junction");

    expect(await cleanupRetiredMcp(root)).toEqual({ removed: false });
    expect(JSON.parse(await readFile(path.join(outside, "mcp.json"), "utf8")).mcpServers.andon).toEqual(
      generatedAndon(root),
    );
  });

  it("leaves unmarked Skills and missing files untouched", async () => {
    const root = await workspace();
    await mkdir(path.join(root, ".claude/skills/andon-docs"), { recursive: true });
    await writeFile(path.join(root, ".claude/skills/andon-docs/SKILL.md"), "hand written\n");

    expect(await cleanupRetiredMcp(root)).toEqual({ removed: false });
    expect(await readFile(path.join(root, ".claude/skills/andon-docs/SKILL.md"), "utf8")).toBe(
      "hand written\n",
    );
    expect(existsSync(path.join(root, ".mcp.json"))).toBe(false);
  });

  it("does not throw when a config file is unreadable JSON", async () => {
    const root = await workspace();
    await writeFile(path.join(root, ".mcp.json"), "{broken");
    await expect(cleanupRetiredMcp(root)).resolves.toEqual({ removed: false });
    expect(await readFile(path.join(root, ".mcp.json"), "utf8")).toBe("{broken");
  });

  it("removes a generated entry when the following comma starts the next line", async () => {
    const root = await workspace();
    const generated = generatedAndon(root);
    const raw = `{
  "mcpServers": {
    "andon": ${JSON.stringify(generated)}
    , "other": { "command": "other" }
  }
}
`;
    await writeFile(path.join(root, ".mcp.json"), raw);

    expect(await cleanupRetiredMcp(root)).toEqual({ removed: true });

    const next = await readFile(path.join(root, ".mcp.json"), "utf8");
    expect(JSON.parse(next)).toEqual({
      mcpServers: { other: { command: "other" } },
    });
    expect(next).toContain('"other": { "command": "other" }');
    expect(next).not.toContain('"andon"');
  });

  it("leaves the file unchanged when andon or mcpServers is duplicated", async () => {
    const root = await workspace();
    const generated = generatedAndon(root);
    const handwritten = {
      command: "bun",
      args: ["run", "packages/custom/server.ts"],
      cwd: root.replace(/\\/g, "/"),
    };
    const duplicateAndon = `{
  "mcpServers": {
    "andon": ${JSON.stringify(handwritten)},
    "andon": ${JSON.stringify(generated)},
    "other": { "command": "other" }
  }
}
`;
    const duplicateServers = `{
  "mcpServers": { "andon": ${JSON.stringify(generated)} },
  "mcpServers": { "keep": { "command": "keep" } }
}
`;
    await writeFile(path.join(root, ".mcp.json"), duplicateAndon);
    await mkdir(path.join(root, ".cursor"), { recursive: true });
    await writeFile(path.join(root, ".cursor/mcp.json"), duplicateServers);

    expect(await cleanupRetiredMcp(root)).toEqual({ removed: false });
    expect(await readFile(path.join(root, ".mcp.json"), "utf8")).toBe(duplicateAndon);
    expect(await readFile(path.join(root, ".cursor/mcp.json"), "utf8")).toBe(duplicateServers);
  });

  it("still removes a unique generated andon entry", async () => {
    const root = await workspace();
    await writeJson(path.join(root, ".mcp.json"), {
      mcpServers: { andon: generatedAndon(root), other: { command: "other" } },
    });

    expect(await cleanupRetiredMcp(root)).toEqual({ removed: true });
    expect(JSON.parse(await readFile(path.join(root, ".mcp.json"), "utf8"))).toEqual({
      mcpServers: { other: { command: "other" } },
    });
  });

  it("keeps entries that point at the development MCP source", async () => {
    const root = await workspace();
    const cwd = root.replace(/\\/g, "/");
    const cursorDev = {
      command: "bun",
      args: ["run", "c:/Users/x/.cursor/extensions/mcp-server/src/index.ts"],
      cwd,
    };
    const repoDev = {
      command: "bun",
      args: ["run", "/repo/packages/mcp-server/src/index.ts"],
      cwd,
    };
    await writeJson(path.join(root, ".mcp.json"), {
      mcpServers: { andon: cursorDev, other: { command: "other" } },
    });
    await writeJson(path.join(root, ".cursor/mcp.json"), {
      mcpServers: { andon: repoDev, keep: { command: "keep" } },
    });
    const beforeClaude = await readFile(path.join(root, ".mcp.json"), "utf8");
    const beforeCursor = await readFile(path.join(root, ".cursor/mcp.json"), "utf8");

    expect(await cleanupRetiredMcp(root)).toEqual({ removed: false });
    expect(await readFile(path.join(root, ".mcp.json"), "utf8")).toBe(beforeClaude);
    expect(await readFile(path.join(root, ".cursor/mcp.json"), "utf8")).toBe(beforeCursor);
  });

  it("keeps andon entries whose script path or keys are not the generated shape", async () => {
    const root = await workspace();
    const cwd = root.replace(/\\/g, "/");
    const otherPath = {
      command: "bun",
      args: ["run", "/repo/other/src/index.ts"],
      cwd,
    };
    const extraKeys = {
      command: "bun",
      args: ["run", "/repo/packages/mcp-server/src/index.ts"],
      cwd,
      env: { CUSTOM: "yes" },
    };
    await writeJson(path.join(root, ".mcp.json"), {
      mcpServers: { andon: otherPath, other: { command: "other" } },
    });
    await writeJson(path.join(root, ".cursor/mcp.json"), {
      mcpServers: { andon: extraKeys, keep: { command: "keep" } },
    });
    const beforeClaude = await readFile(path.join(root, ".mcp.json"), "utf8");
    const beforeCursor = await readFile(path.join(root, ".cursor/mcp.json"), "utf8");

    expect(await cleanupRetiredMcp(root)).toEqual({ removed: false });
    expect(await readFile(path.join(root, ".mcp.json"), "utf8")).toBe(beforeClaude);
    expect(await readFile(path.join(root, ".cursor/mcp.json"), "utf8")).toBe(beforeCursor);
  });
  it("keeps entries with a relative bundle path and removes absolute ones", async () => {
    const root = await workspace();
    const cwd = root.replace(/\\/g, "/");
    const rel = (script: string) => ({ command: "bun", args: ["run", script], cwd });
    await writeJson(path.join(root, ".mcp.json"), {
      mcpServers: {
        andon: rel("./vendor/otomatty.andon-for-aidlc-1.0.1/dist/aidlc-mcp.mjs"),
        other: { command: "other" },
      },
    });
    await writeJson(path.join(root, ".cursor/mcp.json"), {
      mcpServers: {
        andon: rel("vendor/otomatty.andon-for-aidlc-1.0.1/dist/aidlc-mcp.mjs"),
        keep: { command: "keep" },
      },
    });
    const beforeClaude = await readFile(path.join(root, ".mcp.json"), "utf8");
    const beforeCursor = await readFile(path.join(root, ".cursor/mcp.json"), "utf8");

    expect(await cleanupRetiredMcp(root)).toEqual({ removed: false });
    expect(await readFile(path.join(root, ".mcp.json"), "utf8")).toBe(beforeClaude);
    expect(await readFile(path.join(root, ".cursor/mcp.json"), "utf8")).toBe(beforeCursor);

    for (const script of [
      "/home/u/.vscode/extensions/otomatty.andon-for-aidlc-1.0.1/dist/aidlc-mcp.mjs",
      "C:/Users/u/.vscode/extensions/otomatty.andon-for-aidlc-1.0.1/dist/aidlc-mcp.mjs",
      "C:\\Users\\u\\.vscode\\extensions\\otomatty.andon-for-aidlc-1.0.1\\dist\\aidlc-mcp.mjs",
    ]) {
      await writeJson(path.join(root, ".mcp.json"), { mcpServers: { andon: rel(script) } });
      await writeJson(path.join(root, ".cursor/mcp.json"), { mcpServers: {} });
      expect(await cleanupRetiredMcp(root), script).toEqual({ removed: true });
      expect(JSON.parse(await readFile(path.join(root, ".mcp.json"), "utf8")).mcpServers).toEqual({});
    }
  });
});
