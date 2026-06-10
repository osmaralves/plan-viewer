// Thin painting layer over the pure anchor math (ADR-002). Highlights are
// painted with the CSS Custom Highlight API — no DOM mutation, so comment Ranges
// and the document DOM stay stable. Re-anchoring is exact (quote + occurrence
// within the section); a miss skips painting while the comment survives, because
// export never depends on painting.

import type { Comment } from "@shared/types";
import { findOccurrenceIndex, headingTextOf, sectionText } from "./anchor";

const HIGHLIGHT_NAME = "plan-viewer-comment";
const SECTION_SELECTOR = "section[data-heading]";

export interface PaintResult {
  painted: number;
  missed: number;
}

/** True when the CSS Custom Highlight API is available (false in jsdom). */
function highlightApiAvailable(): boolean {
  return (
    typeof CSS !== "undefined" &&
    "highlights" in CSS &&
    typeof (globalThis as { Highlight?: unknown }).Highlight === "function"
  );
}

/** All sections whose own heading text matches `heading`, document order. */
function sectionsForHeading(root: Element, heading: string): Element[] {
  const sections = Array.from(root.querySelectorAll<Element>(SECTION_SELECTOR));
  return sections.filter((s) => headingTextOf(s) === heading);
}

/**
 * Build a Range covering `length` characters starting at character offset
 * `start` within `section`'s text, by walking its text nodes. Returns `null`
 * if the offsets fall outside the available text.
 */
export function rangeAtOffset(section: Element, start: number, length: number): Range | null {
  const doc = section.ownerDocument ?? document;
  const walker = doc.createTreeWalker(section, NodeFilter.SHOW_TEXT);
  const end = start + length;
  const range = doc.createRange();
  let consumed = 0;
  let startSet = false;
  let node = walker.nextNode();
  while (node) {
    const len = node.nodeValue?.length ?? 0;
    if (!startSet && start <= consumed + len) {
      range.setStart(node, start - consumed);
      startSet = true;
    }
    if (startSet && end <= consumed + len) {
      range.setEnd(node, end - consumed);
      return range;
    }
    consumed += len;
    node = walker.nextNode();
  }
  return null;
}

/** Resolve a comment to a live Range via exact quote + occurrence matching. */
export function resolveCommentRange(root: Element, comment: Comment): Range | null {
  for (const section of sectionsForHeading(root, comment.heading)) {
    const idx = findOccurrenceIndex(sectionText(section), comment.quote, comment.occurrence);
    if (idx == null) continue;
    const range = rangeAtOffset(section, idx, comment.quote.length);
    if (range) return range;
  }
  return null;
}

/**
 * Repaint every comment's highlight for the current document. Returns how many
 * painted vs. missed. No-op (all missed) when the Highlight API is unavailable.
 */
export function paintComments(root: Element | null, comments: Comment[]): PaintResult {
  if (!root) return { painted: 0, missed: comments.length };
  if (!highlightApiAvailable()) {
    clearHighlights();
    return { painted: 0, missed: comments.length };
  }

  const HighlightCtor = (globalThis as { Highlight: new (...ranges: Range[]) => Highlight })
    .Highlight;
  const highlight = new HighlightCtor();
  let painted = 0;
  let missed = 0;

  for (const comment of comments) {
    const range = resolveCommentRange(root, comment);
    if (!range) {
      missed++;
      continue;
    }
    highlight.add(range);
    painted++;
  }

  CSS.highlights.set(HIGHLIGHT_NAME, highlight);
  return { painted, missed };
}

/** Remove the comment highlight registration entirely. */
export function clearHighlights(): void {
  if (typeof CSS !== "undefined" && "highlights" in CSS) {
    CSS.highlights.delete(HIGHLIGHT_NAME);
  }
}

/** Scroll a comment's anchor into view (jump-to-anchor). Returns true if found. */
export function scrollToComment(root: Element | null, comment: Comment): boolean {
  if (!root) return false;
  const range = resolveCommentRange(root, comment);
  if (!range) {
    // Fall back to the section heading so the jump still lands somewhere useful.
    const section = root.querySelector<Element>(SECTION_SELECTOR);
    section?.scrollIntoView({ behavior: "smooth", block: "center" });
    return false;
  }
  const target =
    range.startContainer.nodeType === Node.ELEMENT_NODE
      ? (range.startContainer as Element)
      : range.startContainer.parentElement;
  target?.scrollIntoView({ behavior: "smooth", block: "center" });
  return true;
}
