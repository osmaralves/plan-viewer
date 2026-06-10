import { readdir, readFile, stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import type { PlanFileContent, PlanFileMeta } from "@shared/types";

/**
 * List `*.md` files in `directory`, sorted by mtime descending (newest first).
 */
export async function listFiles(directory: string): Promise<PlanFileMeta[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const metas: PlanFileMeta[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
    const info = await stat(resolve(directory, entry.name));
    metas.push({ name: entry.name, mtimeMs: info.mtimeMs });
  }

  metas.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return metas;
}

/**
 * Validate a requested file name and resolve it within `directory`.
 *
 * Rejects anything that is not a plain `*.md` basename or that resolves outside
 * the configured directory: traversal (`../`), absolute paths, path separators
 * (incl. encoded ones, since the value is decoded before validation), and
 * non-`.md` names. Returns the absolute path on success, or null on rejection.
 */
export function resolveSafePath(directory: string, name: string): string | null {
  // Must be a plain basename ending in .md with no separators.
  if (
    !name ||
    !name.endsWith(".md") ||
    name === ".md" ||
    name.includes("/") ||
    name.includes("\\") ||
    name.includes("\0") ||
    name === "." ||
    name === ".." ||
    name.includes("..")
  ) {
    return null;
  }

  const base = resolve(directory);
  const target = resolve(base, name);

  // Defense in depth: the resolved path must live directly under the directory.
  if (!target.startsWith(base + sep)) {
    return null;
  }

  return target;
}

/**
 * Read a single Markdown file's raw content plus its mtime.
 * Returns null when the file does not exist.
 */
export async function readFileContent(
  directory: string,
  name: string,
  safePath: string,
): Promise<PlanFileContent | null> {
  try {
    const info = await stat(safePath);
    if (!info.isFile()) return null;
    const markdown = await readFile(safePath, "utf8");
    return { name, mtimeMs: info.mtimeMs, markdown };
  } catch {
    return null;
  }
}
