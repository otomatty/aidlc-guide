import { Hono } from "hono";
import { serveStatic } from "@hono/bun";
import { resolve } from "node:path";
import { siteHeaders } from "./headers";

const app = new Hono();
app.use("*", async (c, next) => {
  await next();
  for (const [key, value] of Object.entries(siteHeaders)) c.header(key, value);
});
app.use("*", serveStatic({ root: resolve(import.meta.dir, "../dist") }));
app.notFound((c) => c.text("ページが見つかりません。", 404));

if (import.meta.main) {
  const server = Bun.serve({
    fetch: app.fetch,
    hostname: process.env.HOST ?? "127.0.0.1",
    port: Number(process.env.PORT ?? 3000),
  });
  console.log(`AI-DLC Guide · http://${server.hostname}:${server.port}`);
}
