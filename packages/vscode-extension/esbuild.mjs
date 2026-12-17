import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import * as esbuild from "esbuild";
import { extensionBuildOptions } from "./esbuild-options.mjs";

const watch = process.argv.includes("--watch");

// Installed VSIXs have no sibling workspace packages or node_modules.
// Ship runnable MCP/CLI bundles beside extension.js.
const tools = await esbuild.build({
  entryPoints: {
    "aidlc-mcp": "../mcp-server/src/index.ts",
    "aidlc-docs": "../official-docs/src/cli.ts",
  },
  bundle: true,
  platform: "node",
  target: "node20",
  format: "esm",
  metafile: true,
  outdir: "dist",
  outExtension: { ".js": ".mjs" },
  logLevel: "info",
});

if (watch) {
  const ctx = await esbuild.context(extensionBuildOptions);
  await ctx.watch();
  console.log("watching extension…");
} else {
  const host = await esbuild.build({ ...extensionBuildOptions, metafile: true, sourcemap: false });
  writeNotices([host.metafile, tools.metafile]);
}

/** Collect the actual bundled packages, not the workspace's build-time dependencies. */
function writeNotices(metafiles) {
  const packages = new Set();
  for (const metafile of metafiles) {
    for (const input of Object.keys(metafile.inputs)) {
      // esbuild uses forward slashes. The last node_modules is the real package
      // inside Bun's isolated linker, including the scope for scoped packages.
      const match = /^(.*\bnode_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(input);
      if (match) packages.add(match[1]);
    }
  }

  const notices = Array.from(packages, (dir) => {
    const read = (file) => readFileSync(path.join(dir, file), "utf8").trim();
    const { name, version } = JSON.parse(read("package.json"));
    const license = readdirSync(dir).find((file) => /^licen[cs]e(?:\.(?:md|txt))?$/i.test(file));
    if (!license) throw new Error(`Missing license for ${name}@${version}`);
    return `${name}@${version}\n\n${read(license)}`;
  });
  writeFileSync("dist/THIRD_PARTY_NOTICES.txt", `${notices.sort().join("\n\n")}\n`);
}
