import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";
import { createCustomizationEngine } from "../src/customization/engine-adapter";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

it("preserves structured engine errors when the child closes stdin before consuming a large request", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "customization-engine-stdin-"));
  roots.push(root);
  await mkdir(path.join(root, ".claude/tools"), { recursive: true });
  await writeFile(
    path.join(root, ".claude/tools/aidlc-customization.ts"),
    'process.stdin.destroy(); console.log(JSON.stringify({ok: false, error: {code: "early-exit", message: "入力を拒否しました。"}})); process.exit(1);',
  );
  await expect(
    createCustomizationEngine(root).call("validate", {
      schemaVersion: 1,
      items: [
        {
          id: "large",
          kind: "rule-section",
          title: "Large",
          owner: "project",
          content: "x".repeat(8 * 1024 * 1024),
        },
      ],
    }),
  ).rejects.toMatchObject({ code: "early-exit", message: "入力を拒否しました。" });
});

it("refuses an engine reached through a linked parent before starting Bun", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "customization-engine-path-"));
  roots.push(root);
  const project = path.join(root, "project");
  const external = path.join(root, "external");
  await mkdir(project);
  await mkdir(path.join(external, "tools"), { recursive: true });
  await writeFile(
    path.join(external, "tools/aidlc-customization.ts"),
    'throw new Error("must never execute");',
  );
  await symlink(
    external,
    path.join(project, ".claude"),
    process.platform === "win32" ? "junction" : "dir",
  );
  await expect(
    createCustomizationEngine(project).call("catalog", { schemaVersion: 1 }),
  ).rejects.toMatchObject({ code: "external-settings-root" });
});

it("launches the 2.12 copy with its own Bun config and without the project's .env", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "customization copy "));
  roots.push(root);
  await mkdir(path.join(root, ".claude/tools"), { recursive: true });
  await writeFile(path.join(root, ".claude/tools/aidlc-bunfig.toml"), "# empty\n");
  await writeFile(path.join(root, ".env"), "ANDON_TEST_ENV_FILE=loaded\n");
  await writeFile(path.join(root, "bunfig.toml"), 'preload = ["./preload.ts"]\n');
  await writeFile(path.join(root, "preload.ts"), 'process.env.ANDON_TEST_PRELOAD="loaded";');
  await writeFile(
    path.join(root, ".claude/tools/aidlc-customization.ts"),
    'console.log(JSON.stringify({ok:true,data:{env:process.env.ANDON_TEST_ENV_FILE??null,preload:process.env.ANDON_TEST_PRELOAD??null}}));',
  );
  await expect(createCustomizationEngine(root).call("catalog", { schemaVersion: 1 })).resolves.toEqual({
    env: null, preload: null,
  });
});
