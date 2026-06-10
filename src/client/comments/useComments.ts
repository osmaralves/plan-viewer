// Version-scoped comment store (ADR-002): comments persist in localStorage keyed
// by `${name}::${mtimeMs}`, survive reloads/file switches, and are purged when
// the file's mtime changes (a regeneration). Storage quota or parse failures
// degrade to an in-memory store and never crash the view (TechSpec store contract).

import { useEffect, useState } from "react";
import type { Comment } from "@shared/types";
import type { Anchor } from "./anchor";

const PREFIX = "plan-viewer:comments:";

export interface CommentStore {
  comments: Comment[]; // for the currently open file version
  add(anchor: Anchor, note: string): void;
  remove(id: string): void;
  clear(): void;
}

/** Build the version-scoped file key from a file name and its mtime. */
export function fileKeyFor(name: string, mtimeMs: number): string {
  return `${name}::${mtimeMs}`;
}

/** Split a fileKey back into name + mtime; mtime is the segment after the last "::". */
export function parseFileKey(fileKey: string): { name: string; mtimeMs: string } {
  const sep = fileKey.lastIndexOf("::");
  if (sep === -1) return { name: fileKey, mtimeMs: "" };
  return { name: fileKey.slice(0, sep), mtimeMs: fileKey.slice(sep + 2) };
}

// In-memory mirror of every key we write. Reads fall back to it whenever
// localStorage is unavailable, corrupted, or throwing.
const memFallback = new Map<string, Comment[]>();

function storageKey(fileKey: string): string {
  return PREFIX + fileKey;
}

function readComments(fileKey: string): Comment[] {
  const key = storageKey(fileKey);
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    // Storage unavailable: degrade to the in-memory mirror.
    return memFallback.get(key) ?? [];
  }
  // A missing key is genuinely "no comments", not a failure.
  if (raw == null) return [];
  try {
    const parsed = JSON.parse(raw) as Comment[];
    return Array.isArray(parsed) ? parsed : memFallback.get(key) ?? [];
  } catch {
    // Corrupted JSON: degrade to the in-memory mirror (empty if none).
    return memFallback.get(key) ?? [];
  }
}

function writeComments(fileKey: string, comments: Comment[]): void {
  const key = storageKey(fileKey);
  // Mirror first so the in-memory copy survives even if persistence throws.
  memFallback.set(key, comments);
  try {
    localStorage.setItem(key, JSON.stringify(comments));
  } catch {
    // QuotaExceededError or unavailable storage: keep the in-memory copy only.
  }
}

/**
 * Delete every stored comments key for `name` whose mtime differs from the open
 * version (ADR-002 stale-version purge). Other files' keys are untouched.
 */
export function purgeStaleVersions(name: string, mtimeMs: string): void {
  const keepKey = storageKey(fileKeyFor(name, Number(mtimeMs)));
  const versionPrefix = `${PREFIX}${name}::`;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(versionPrefix) && k !== keepKey) toRemove.push(k);
    }
    for (const k of toRemove) {
      localStorage.removeItem(k);
      memFallback.delete(k);
    }
  } catch {
    // Storage unavailable: nothing to purge.
  }
}

/**
 * Comment store for the currently open file version. Pass `null` when no file is
 * open. Loading a version first purges stale versions of the same file.
 */
export function useComments(fileKey: string | null): CommentStore {
  const [comments, setComments] = useState<Comment[]>([]);

  useEffect(() => {
    if (!fileKey) {
      setComments([]);
      return;
    }
    const { name, mtimeMs } = parseFileKey(fileKey);
    purgeStaleVersions(name, mtimeMs);
    setComments(readComments(fileKey));
  }, [fileKey]);

  const persist = (next: Comment[]): void => {
    setComments(next);
    if (fileKey) writeComments(fileKey, next);
  };

  return {
    comments,
    add(anchor: Anchor, note: string): void {
      if (!fileKey) return;
      const comment: Comment = {
        id: crypto.randomUUID(),
        fileKey,
        heading: anchor.heading,
        quote: anchor.quote,
        occurrence: anchor.occurrence,
        note,
        createdAt: new Date().toISOString(),
      };
      persist([...comments, comment]);
    },
    remove(id: string): void {
      persist(comments.filter((c) => c.id !== id));
    },
    clear(): void {
      persist([]);
    },
  };
}
