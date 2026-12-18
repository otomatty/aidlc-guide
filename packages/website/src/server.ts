import { Hono } from "hono";
import { serveStatic } from "@hono/bun";
import { resolve } from "node:path";

const app = new Hono();
app.use("*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "no-referrer");
  c.header(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'",
  );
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
