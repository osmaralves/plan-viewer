import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listFiles, readFileContent, resolveSafePath } from "./files";

const made: string[] = [];

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "pv-files-"));
  made.push(dir);
  return dir;
}

afterEach(async () => {
  while (made.length) await rm(made.pop()!, { recursive: true, force: true });
});

describe("listFiles", () => {
  test("returns only .md files sorted by mtime descending", async () => {
    const dir = await tempDir();
    await writeFile(join(dir, "a.md"), "# a");
    await writeFile(join(dir, "b.md"), "# b");
    await writeFile(join(dir, "notes.txt"), "text");
    await writeFile(join(dir, "README"), "no ext");
    // a.md older, b.md newer
    const old = new Date(2020, 0, 1);
    const recent = new Date(2024, 0, 1);
    await utimes(join(dir, "a.md"), old, old);
    await utimes(join(dir, "b.md"), recent, recent);

    const files = await listFiles(dir);
    expect(files.map((f) => f.name)).toEqual(["b.md", "a.md"]);
    expect(files[0]!.mtimeMs).toBeGreaterThan(files[1]!.mtimeMs);
  });

  test("empty directory yields empty list", async () => {
    const dir = await tempDir();
    expect(await listFiles(dir)).toEqual([]);
  });
});

describe("resolveSafePath", () => {
  const dir = "/plans";

  test.each([
    ["../escape.md"],
    ["/etc/passwd"],
    ["..%2Fescape.md"],
    ["sub/dir.md"],
    ["notes.txt"],
    ["..\\win.md"],
    [".md"],
    [""],
  ])("rejects %p", (name) => {
    expect(resolveSafePath(dir, name)).toBeNull();
  });

  test("accepts a plain .md basename", () => {
    expect(resolveSafePath(dir, "plan.md")).toBe("/plans/plan.md");
  });
});

describe("readFileContent", () => {
  test("returns raw markdown and mtime for an existing file", async () => {
    const dir = await tempDir();
    const md = "# Title\n\nbody text\n";
    await writeFile(join(dir, "plan.md"), md);
    const safe = resolveSafePath(dir, "plan.md")!;
    const content = await readFileContent(dir, "plan.md", safe);
    expect(content).not.toBeNull();
    expect(content!.markdown).toBe(md);
    expect(content!.name).toBe("plan.md");
    expect(typeof content!.mtimeMs).toBe("number");
  });

  test("returns null for a missing file", async () => {
    const dir = await tempDir();
    const safe = resolveSafePath(dir, "missing.md")!;
    expect(await readFileContent(dir, "missing.md", safe)).toBeNull();
  });
});
