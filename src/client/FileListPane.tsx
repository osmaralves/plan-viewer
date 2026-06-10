import { useEffect, useState } from "react";
import type { PlanFileMeta } from "@shared/types";

type FilesResponse =
  | { directory: string; files: PlanFileMeta[] }
  | { error: "no-directory-configured" };

type LoadState =
  | { status: "loading" }
  | { status: "error"; kind: "no-directory" | "fetch-failed" }
  | { status: "ready"; files: PlanFileMeta[] };

/** Human-readable "modified N ago" string from an mtime in ms. */
export function relativeTime(mtimeMs: number, now: number = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - mtimeMs) / 1000));
  const units: Array<[label: string, secs: number]> = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [label, secs] of units) {
    const value = Math.floor(seconds / secs);
    if (value >= 1) return `${value} ${label}${value === 1 ? "" : "s"} ago`;
  }
  return "just now";
}

export interface FileListPaneProps {
  selectedName: string | null;
  onSelect: (name: string) => void;
}

export function FileListPane({ selectedName, onSelect }: FileListPaneProps) {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/files");
        const data = (await res.json()) as FilesResponse;
        if (cancelled) return;
        if ("error" in data) {
          setState({ status: "error", kind: "no-directory" });
          return;
        }
        // Defensive: order newest-first regardless of server ordering.
        const files = [...data.files].sort((a, b) => b.mtimeMs - a.mtimeMs);
        setState({ status: "ready", files });
      } catch {
        if (!cancelled) setState({ status: "error", kind: "fetch-failed" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <nav className="file-list" aria-label="Plans">
      <h2 className="file-list__title">Plans</h2>
      {state.status === "loading" && <p className="file-list__empty">Loading…</p>}

      {state.status === "error" && state.kind === "no-directory" && (
        <p className="file-list__empty" role="status">
          No directory configured. Set <code>directories</code> in{" "}
          <code>plan-viewer.config.json</code>.
        </p>
      )}

      {state.status === "error" && state.kind === "fetch-failed" && (
        <p className="file-list__empty" role="status">
          Could not load files.
        </p>
      )}

      {state.status === "ready" && state.files.length === 0 && (
        <p className="file-list__empty" role="status">
          No files found.
        </p>
      )}

      {state.status === "ready" && state.files.length > 0 && (
        <ul className="file-list__items">
          {state.files.map((file) => (
            <li key={file.name}>
              <button
                type="button"
                className="file-list__item"
                aria-current={file.name === selectedName ? "true" : undefined}
                onClick={() => onSelect(file.name)}
              >
                <span className="file-list__name">{file.name}</span>
                <span className="file-list__time">{relativeTime(file.mtimeMs)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
