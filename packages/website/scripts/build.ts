import { fileURLToPath } from "node:url";
import { cp, rm, mkdir } from "node:fs/promises";
import { documentHTML } from "../src/document";
import { siteHeaders } from "../src/headers";

const dir = new URL("../dist/", import.meta.url);
const root = new URL("../", import.meta.url);
const asset = (name: string) => Bun.file(new URL(name, root));
const script = await Bun.build({
  entrypoints: [fileURLToPath(new URL("src/client.ts", root))],
  target: "browser",
  format: "iife",
  minify: true,
  throw: true,
});
const [sprite, js, css] = await Promise.all([
  asset("src/icons.svg").text(),
  script.outputs[0]!.text(),
  asset("src/style.css").text(),
]);
const doc = documentHTML(sprite);
const headers = [
  "/*",
  ...Object.entries(siteHeaders).map(([key, value]) => `  ${key}: ${value}`),
  "",
].join("\n");
await rm(dir, { recursive: true, force: true });
await mkdir(dir, { recursive: true });
await cp(new URL("public/", root), dir, { recursive: true });
await Promise.all(
  Object.entries({ "index.html": doc, "guide.js": js, "style.css": css, _headers: headers }).map(
    ([k, v]) => Bun.write(new URL(k, dir), v),
  ),
);
console.log(`Built ${doc.match(/data-id=/g)?.length} pages in dist/`);
if (Bun.argv.includes("--standalone")) {
  const credits = await asset("public/third-party.txt").text();
  const paths = [
    ...new Set([...(doc + css).matchAll(/\.\/(?:img\/[\w.-]+|mark.svg)/g)].map((m) => m[0])),
  ];
  const files = new Map(
    await Promise.all(
      paths.map(async (p) => {
        const f = asset("public/" + p.slice(2));
        return [
          p,
          `data:${f.type.split(";")[0]};base64,${Buffer.from(await f.arrayBuffer()).toString("base64")}`,
        ] as const;
      }),
    ),
  );
  const html = doc
    .replace(
      "</body>",
      () =>
        '<template id="license">' +
        credits.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
        "</template></body>",
    )
    .replace('<link rel="stylesheet" href="./style.css">', () => `<style>${css}</style>`)
    .replace(/\.\/(?:img\/[\w.-]+|mark.svg)/g, (p) => files.get(p)!)
    .replace(
      '<script src="./guide.js"></script>',
      () => `<script>${js.replace(/<\/script/gi, "<\\/script")}</script>`,
    );
  await Bun.write(new URL("offline.html", root), html);
}
