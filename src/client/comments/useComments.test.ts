import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { Comment } from "@shared/types";
import {
  fileKeyFor,
  parseFileKey,
  purgeStaleVersions,
  useComments,
} from "./useComments";

const KEY = (fk: string) => `plan-viewer:comments:${fk}`;

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("fileKeyFor / parseFileKey", () => {
  it("builds and splits a version-scoped key", () => {
    expect(fileKeyFor("plan.md", 200)).toBe("plan.md::200");
    expect(parseFileKey("plan.md::200")).toEqual({ name: "plan.md", mtimeMs: "200" });
  });
});

describe("purgeStaleVersions", () => {
  it("deletes other mtimes of the same file but keeps the open version", () => {
    localStorage.setItem(KEY("plan.md::100"), "[]");
    localStorage.setItem(KEY("plan.md::200"), "[]");

    purgeStaleVersions("plan.md", "200");

    expect(localStorage.getItem(KEY("plan.md::100"))).toBeNull();
    expect(localStorage.getItem(KEY("plan.md::200"))).toBe("[]");
  });

  it("leaves other files' keys untouched", () => {
    localStorage.setItem(KEY("plan.md::100"), "[]");
    localStorage.setItem(KEY("other.md::100"), "[]");

    purgeStaleVersions("plan.md", "200");

    expect(localStorage.getItem(KEY("other.md::100"))).toBe("[]");
  });
});

describe("useComments degradation", () => {
  it("falls back to an empty store on corrupted JSON without throwing", () => {
    localStorage.setItem(KEY("plan.md::1"), "{ this is not json");
    const { result } = renderHook(() => useComments("plan.md::1"));
    expect(result.current.comments).toEqual([]);
  });

  it("keeps working when setItem throws QuotaExceededError", () => {
    const { result } = renderHook(() => useComments("plan.md::1"));
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });

    act(() => result.current.add({ heading: "H", quote: "q", occurrence: 0 }, "note"));

    // The view still reflects the comment from the in-memory mirror.
    expect(result.current.comments).toHaveLength(1);
    expect(result.current.comments[0]?.note).toBe("note");
  });
});

describe("useComments CRUD", () => {
  it("add() populates id, fileKey, and ISO createdAt; remove() and clear() work", () => {
    const { result } = renderHook(() => useComments("plan.md::1"));

    act(() => result.current.add({ heading: "Intro", quote: "hello", occurrence: 0 }, "n1"));
    act(() => result.current.add({ heading: "Intro", quote: "world", occurrence: 0 }, "n2"));

    expect(result.current.comments).toHaveLength(2);
    const first = result.current.comments[0]!;
    expect(first.id).toBeTruthy();
    expect(first.fileKey).toBe("plan.md::1");
    expect(first.heading).toBe("Intro");
    expect(new Date(first.createdAt).toISOString()).toBe(first.createdAt);

    const removeId = first.id;
    act(() => result.current.remove(removeId));
    expect(result.current.comments).toHaveLength(1);
    expect(result.current.comments[0]!.note).toBe("n2");

    act(() => result.current.clear());
    expect(result.current.comments).toEqual([]);
  });

  it("persists comments to localStorage under the file key", () => {
    const { result } = renderHook(() => useComments("plan.md::1"));
    act(() => result.current.add({ heading: "H", quote: "q", occurrence: 0 }, "note"));

    const stored = JSON.parse(localStorage.getItem(KEY("plan.md::1"))!) as Comment[];
    expect(stored).toHaveLength(1);
    expect(stored[0]!.quote).toBe("q");
  });

  it("purges stale versions when a file opens", () => {
    localStorage.setItem(KEY("plan.md::100"), JSON.stringify([{ id: "x" }]));
    renderHook(() => useComments("plan.md::200"));
    expect(localStorage.getItem(KEY("plan.md::100"))).toBeNull();
  });
});
