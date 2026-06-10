import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import { loadConfig, type ConfigResult } from "./config";
import { listFiles, readFileContent, resolveSafePath } from "./files";

export function createApp(config: ConfigResult = loadConfig()): Hono {
  const app = new Hono();

  // Structured per-request logging.
  app.use("*", async (c, next) => {
    const start = performance.now();
    await next();
    const ms = (performance.now() - start).toFixed(1);
    console.log(`[req] ${c.req.method} ${c.req.path} -> ${c.res.status} (${ms}ms)`);
  });

  app.get("/api/files", async (c) => {
    if ("error" in config) {
      return c.json({ error: config.error });
    }
    const files = await listFiles(config.directory);
    return c.json({ directory: config.directory, files });
  });

  app.get("/api/files/:name", async (c) => {
    if ("error" in config) {
      return c.json({ error: config.error }, 400);
    }
    const name = c.req.param("name");
    const safePath = resolveSafePath(config.directory, name);
    if (!safePath) {
      console.warn(`[validation] rejected file request: ${JSON.stringify(name)}`);
      return c.json({ error: "invalid-name" }, 400);
    }
    const content = await readFileContent(config.directory, name, safePath);
    if (!content) {
      return c.json({ error: "not-found" }, 404);
    }
    return c.json(content);
  });

  // Production: serve the built client. Harmless in dev (Vite proxies /api).
  app.use("/*", serveStatic({ root: "./dist/client" }));
  app.get("/*", serveStatic({ path: "./dist/client/index.html" }));

  return app;
}

// Only start a listening server when run directly, not when imported by tests.
if (import.meta.main) {
  const config = loadConfig();
  if ("error" in config) {
    console.log("[startup] no directory configured — API will report no-directory-configured");
  } else {
    console.log(`[startup] serving plans from ${config.directory}`);
  }
  const port = Number(process.env.PORT ?? 3000);
  const app = createApp(config);
  console.log(`[startup] listening on http://localhost:${port}`);
  Bun.serve({ port, fetch: app.fetch });
}
