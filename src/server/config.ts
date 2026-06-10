import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export type ConfigResult =
  | { directory: string }
  | { error: "no-directory-configured" };

const DEFAULT_CONFIG_PATH = resolve(process.cwd(), "plan-viewer.config.json");

/**
 * Expand a leading `~` to the user's home directory. Other paths (absolute or
 * relative) are returned unchanged so `resolve()` keeps its existing behavior.
 */
function expandTilde(p: string): string {
  if (p === "~") return homedir();
  if (p.startsWith("~/")) return join(homedir(), p.slice(2));
  return p;
}

/**
 * Load the watched directory from plan-viewer.config.json.
 *
 * Reads only `directories[0]` (ADR-004, MVP single directory). A missing file,
 * malformed JSON, or an empty/invalid `directories` array degrades to the
 * structured no-directory-configured state — it never throws.
 */
export function loadConfig(configPath: string = DEFAULT_CONFIG_PATH): ConfigResult {
  let raw: string;
  try {
    raw = readFileSync(configPath, "utf8");
  } catch {
    console.warn(`[config] no config file at ${configPath}; no directory configured`);
    return { error: "no-directory-configured" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.warn(`[config] malformed JSON at ${configPath}; no directory configured`);
    return { error: "no-directory-configured" };
  }

  const directories = (parsed as { directories?: unknown })?.directories;
  if (
    !Array.isArray(directories) ||
    directories.length === 0 ||
    typeof directories[0] !== "string" ||
    directories[0].trim() === ""
  ) {
    console.warn(`[config] no valid directories[0] in ${configPath}; no directory configured`);
    return { error: "no-directory-configured" };
  }

  const directory = resolve(expandTilde(directories[0]));
  console.log(`[config] watching directory: ${directory}`);
  return { directory };
}
