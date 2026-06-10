import { describe, expect, it } from "vitest";
import type { Comment } from "@shared/types";
import { buildPrompt } from "./buildPrompt";

function comment(over: Partial<Comment>): Comment {
  return {
    id: "id",
    fileKey: "auth-refactor.md::1",
    heading: "Overview",
    quote: "some quote",
    occurrence: 0,
    note: "a note",
    createdAt: "2026-06-09T00:00:00.000Z",
    ...over,
  };
}

describe("buildPrompt", () => {
  it("numbers items 1–N in comment order, each with heading, quote, and note", () => {
    const comments = [
      comment({ heading: "Goals", quote: "ship fast", note: "too vague" }),
      comment({ heading: "Risks", quote: "could fail", note: "list mitigations" }),
      comment({ heading: "Plan", quote: "do the thing", note: "split into steps" }),
    ];
    const prompt = buildPrompt("auth-refactor.md", comments);

    expect(prompt).toContain('1. In section "Goals":');
    expect(prompt).toContain("   > ship fast");
    expect(prompt).toContain("   too vague");
    expect(prompt).toContain('2. In section "Risks":');
    expect(prompt).toContain('3. In section "Plan":');
    // Ordering: item 1 precedes item 2 precedes item 3.
    expect(prompt.indexOf("1. In")).toBeLessThan(prompt.indexOf("2. In"));
    expect(prompt.indexOf("2. In")).toBeLessThan(prompt.indexOf("3. In"));
  });

  it("opens by addressing the plan's file name per the TechSpec format", () => {
    const prompt = buildPrompt("auth-refactor.md", [comment({})]);
    expect(prompt.startsWith('Please revise the plan "auth-refactor.md" based on this feedback:')).toBe(
      true,
    );
  });

  it("renders a quote with an empty note without a dangling blank note line", () => {
    const prompt = buildPrompt("plan.md", [comment({ heading: "Scope", quote: "the line", note: "" })]);
    expect(prompt).toContain("   > the line");
    // The item is the quote with no trailing blank/indented note line.
    expect(prompt).toBe(
      'Please revise the plan "plan.md" based on this feedback:\n\n1. In section "Scope":\n   > the line',
    );
  });

  it("preserves >, backticks, and newlines without breaking block-quote structure", () => {
    const quote = "use > carefully\nand `code` too";
    const prompt = buildPrompt("plan.md", [comment({ heading: "Detail", quote, note: "" })]);
    // Every quote line is block-quoted, so an embedded ">" stays inside the quote.
    expect(prompt).toContain("   > use > carefully");
    expect(prompt).toContain("   > and `code` too");
  });

  it("renders a sensible section reference when the heading is empty", () => {
    const prompt = buildPrompt("plan.md", [comment({ heading: "", quote: "intro text", note: "fix" })]);
    expect(prompt).toContain("1. In the opening section:");
    expect(prompt).not.toContain('section ""');
  });

  it("returns an empty string when there are no comments", () => {
    expect(buildPrompt("plan.md", [])).toBe("");
  });
});
