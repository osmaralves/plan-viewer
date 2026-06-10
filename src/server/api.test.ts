import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PlanFileContent } from "@shared/types";
import { createApp } from "./index";

const made: string[] = [];

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "pv-api-"));
  made.push(dir);
  return dir;
}

afterEach(async () => {
  while (made.length) await rm(made.pop()!, { recursive: true, force: true });
});

describe("GET /api/files", () => {
  test("no config -> 200 no-directory-configured", async () => {
    const app = createApp({ error: "no-directory-configured" });
    const res = await app.request("/api/files");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ error: "no-directory-configured" });
  });

  test("populated dir -> directory + sorted files", async () => {
    const dir = await tempDir();
    await writeFile(join(dir, "a.md"), "# a");
    await writeFile(join(dir, "b.md"), "# b");
    const old = new Date(2020, 0, 1);
    const recent = new Date(2024, 0, 1);
    await utimes(join(dir, "a.md"), old, old);
    await utimes(join(dir, "b.md"), recent, recent);

    const app = createApp({ directory: dir });
    const res = await app.request("/api/files");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { directory: string; files: { name: string }[] };
    expect(body.directory).toBe(dir);
    expect(body.files.map((f) => f.name)).toEqual(["b.md", "a.md"]);
  });
});

describe("GET /api/files/:name", () => {
  test("returns raw markdown and mtime", async () => {
    const dir = await tempDir();
    const md = "# Plan\n\ncontent\n";
    await writeFile(join(dir, "plan.md"), md);
    const app = createApp({ directory: dir });
    const res = await app.request("/api/files/plan.md");
    expect(res.status).toBe(200);
    const body = (await res.json()) as PlanFileContent;
    expect(body.markdown).toBe(md);
    expect(body.name).toBe("plan.md");
    expect(typeof body.mtimeMs).toBe("number");
  });

  test("missing file -> 404", async () => {
    const dir = await tempDir();
    const app = createApp({ directory: dir });
    const res = await app.request("/api/files/missing.md");
    expect(res.status).toBe(404);
  });

  test("traversal attempt -> 400", async () => {
    const dir = await tempDir();
    const app = createApp({ directory: dir });
    const res = await app.request("/api/files/" + encodeURIComponent("../escape.md"));
    expect(res.status).toBe(400);
  });

  test("non-.md name -> 400", async () => {
    const dir = await tempDir();
    const app = createApp({ directory: dir });
    const res = await app.request("/api/files/notes.txt");
    expect(res.status).toBe(400);
  });

  test("no config -> 400", async () => {
    const app = createApp({ error: "no-directory-configured" });
    const res = await app.request("/api/files/plan.md");
    expect(res.status).toBe(400);
  });
});
