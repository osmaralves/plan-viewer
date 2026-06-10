import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { loadConfig } from "./config";

const made: string[] = [];

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "pv-config-"));
  made.push(dir);
  return dir;
}

afterEach(async () => {
  while (made.length) await rm(made.pop()!, { recursive: true, force: true });
});

describe("loadConfig", () => {
  test("valid config returns the first directory (resolved absolute)", async () => {
    const dir = await tempDir();
    const cfg = join(dir, "plan-viewer.config.json");
    await writeFile(cfg, JSON.stringify({ directories: ["/some/plans", "/ignored"] }));
    expect(loadConfig(cfg)).toEqual({ directory: resolve("/some/plans") });
  });

  test("leading ~ expands to the home directory", async () => {
    const dir = await tempDir();
    const cfg = join(dir, "plan-viewer.config.json");
    await writeFile(cfg, JSON.stringify({ directories: ["~/.claude/plans"] }));
    expect(loadConfig(cfg)).toEqual({ directory: join(homedir(), ".claude/plans") });
  });

  test("missing file degrades to no-directory-configured", async () => {
    const dir = await tempDir();
    expect(loadConfig(join(dir, "does-not-exist.json"))).toEqual({
      error: "no-directory-configured",
    });
  });

  test("malformed JSON degrades without throwing", async () => {
    const dir = await tempDir();
    const cfg = join(dir, "plan-viewer.config.json");
    await writeFile(cfg, "{ not json");
    expect(loadConfig(cfg)).toEqual({ error: "no-directory-configured" });
  });

  test("empty directories array degrades", async () => {
    const dir = await tempDir();
    const cfg = join(dir, "plan-viewer.config.json");
    await writeFile(cfg, JSON.stringify({ directories: [] }));
    expect(loadConfig(cfg)).toEqual({ error: "no-directory-configured" });
  });

  test("non-string first entry degrades", async () => {
    const dir = await tempDir();
    const cfg = join(dir, "plan-viewer.config.json");
    await writeFile(cfg, JSON.stringify({ directories: [42] }));
    expect(loadConfig(cfg)).toEqual({ error: "no-directory-configured" });
  });
});
