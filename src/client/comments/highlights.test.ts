import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Comment } from "@shared/types";
import { paintComments, rangeAtOffset, resolveCommentRange } from "./highlights";

// jsdom implements neither CSS.highlights nor Highlight; install minimal stubs so
// the painting layer's success path is exercised. Tests that want the "API
// unavailable" branch delete these.
class FakeHighlight {
  ranges: Range[] = [];
  add(range: Range) {
    this.ranges.push(range);
  }
}

beforeEach(() => {
  vi.stubGlobal("Highlight", FakeHighlight);
  const map = new Map<string, unknown>();
  vi.stubGlobal("CSS", { highlights: map });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function buildDoc(html: string): HTMLElement {
  const root = document.createElement("div");
  root.innerHTML = html;
  document.body.appendChild(root);
  return root;
}

function comment(over: Partial<Comment>): Comment {
  return {
    id: "id",
    fileKey: "doc.md::1",
    heading: "Intro",
    quote: "the API",
    occurrence: 0,
    note: "",
    createdAt: "2026-06-09T00:00:00.000Z",
    ...over,
  };
}

const HTML = `<section data-heading="intro"><h2>Intro</h2><p>use the API and the API again</p></section>`;

describe("rangeAtOffset", () => {
  it("builds a range covering the text at the given offset", () => {
    const root = buildDoc(HTML);
    const section = root.querySelector("section")!;
    const text = section.textContent ?? "";
    const start = text.indexOf("the API");
    const range = rangeAtOffset(section, start, "the API".length)!;
    expect(range.toString()).toBe("the API");
  });

  it("returns null when the offset is out of range", () => {
    const root = buildDoc(HTML);
    expect(rangeAtOffset(root.querySelector("section")!, 9999, 5)).toBeNull();
  });
});

describe("resolveCommentRange", () => {
  it("resolves the correct occurrence within the section", () => {
    const root = buildDoc(HTML);
    const range = resolveCommentRange(root, comment({ occurrence: 1 }))!;
    expect(range).not.toBeNull();
    expect(range.toString()).toBe("the API");
    // Second occurrence starts later than the first.
    const first = resolveCommentRange(root, comment({ occurrence: 0 }))!;
    expect(range.startOffset).toBeGreaterThan(first.startOffset);
  });

  it("returns null for a quote absent from the section (re-anchor miss)", () => {
    const root = buildDoc(HTML);
    expect(resolveCommentRange(root, comment({ quote: "not present" }))).toBeNull();
  });
});

describe("paintComments", () => {
  it("paints resolvable comments and counts misses without dropping comments", () => {
    const root = buildDoc(HTML);
    const comments = [
      comment({ id: "a", occurrence: 0 }),
      comment({ id: "b", quote: "missing" }), // re-anchor miss: skipped, survives
    ];
    const result = paintComments(root, comments);
    expect(result).toEqual({ painted: 1, missed: 1 });
    // The input array is untouched — export never depends on painting.
    expect(comments).toHaveLength(2);
  });

  it("is a no-op (all missed) when the Highlight API is unavailable", () => {
    vi.unstubAllGlobals();
    const root = buildDoc(HTML);
    const result = paintComments(root, [comment({})]);
    expect(result).toEqual({ painted: 0, missed: 1 });
  });

  it("reports all missed when there is no root", () => {
    expect(paintComments(null, [comment({}), comment({})])).toEqual({ painted: 0, missed: 2 });
  });
});
