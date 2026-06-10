// Pure anchor math + DOM capture for the comment system (ADR-002).
//
// The occurrence-counting and re-anchor lookup are pure string functions with no
// DOM dependency so they are unit-testable in isolation (TechSpec "Testing
// Approach"). The DOM-reading capture helpers build on them but never mutate the
// document — painting lives entirely in `highlights.ts`.

const SECTION_SELECTOR = "section[data-heading]";
const HEADING_SELECTOR = "h1, h2, h3, h4, h5, h6";

export interface Anchor {
  heading: string; // nearest section heading text ("" before the first heading)
  quote: string; // exact selected text (Range.toString())
  occurrence: number; // Nth occurrence of `quote` within the section's text
}

/**
 * Count how many times `quote` appears in `text` strictly before `startOffset`.
 * That count is the zero-based occurrence index of the selection at that offset.
 * Steps by one character so overlapping matches are counted consistently with
 * {@link findOccurrenceIndex}.
 */
export function occurrenceOf(text: string, quote: string, startOffset: number): number {
  if (!quote) return 0;
  let count = 0;
  let from = 0;
  for (;;) {
    const idx = text.indexOf(quote, from);
    if (idx === -1 || idx >= startOffset) break;
    count++;
    from = idx + 1;
  }
  return count;
}

/**
 * Return the character index of the `occurrence`-th (zero-based) match of
 * `quote` in `text`, or `null` if there is no such match. A `null` result is a
 * re-anchor miss: the caller skips painting but keeps the comment intact.
 */
export function findOccurrenceIndex(
  text: string,
  quote: string,
  occurrence: number,
): number | null {
  if (!quote) return null;
  let from = 0;
  let n = 0;
  for (;;) {
    const idx = text.indexOf(quote, from);
    if (idx === -1) return null;
    if (n === occurrence) return idx;
    n++;
    from = idx + 1;
  }
}

/** The text content of a node as the selection layer sees it (matches Range.toString()). */
export function sectionText(section: Element): string {
  return section.textContent ?? "";
}

/** Walk up from `node` to the nearest enclosing `section[data-heading]` within `root`. */
export function nearestSection(node: Node | null, root: Element): Element | null {
  let el: Element | null =
    node == null
      ? null
      : node.nodeType === Node.ELEMENT_NODE
        ? (node as Element)
        : node.parentElement;
  while (el && el !== root) {
    if (el.matches(SECTION_SELECTOR)) return el;
    el = el.parentElement;
  }
  return null;
}

/** The heading text owned directly by `section` ("" for the leading section). */
export function headingTextOf(section: Element): string {
  for (const child of Array.from(section.children)) {
    if (child.matches(HEADING_SELECTOR)) return (child.textContent ?? "").trim();
  }
  return "";
}

/**
 * Capture an {@link Anchor} from a live selection Range. Resolves the nearest
 * section (falling back to `root`), reads the exact selected quote, and computes
 * its occurrence index within that section. Returns `null` for empty/whitespace
 * selections so the caller can ignore them.
 */
export function captureAnchor(range: Range, root: Element): Anchor | null {
  const quote = range.toString();
  if (!quote.trim()) return null;

  const section = nearestSection(range.commonAncestorContainer, root) ?? root;

  // Measure the start offset in the same text space as `sectionText` by walking
  // from the section start to the selection start.
  const pre = (section.ownerDocument ?? document).createRange();
  pre.selectNodeContents(section);
  try {
    pre.setEnd(range.startContainer, range.startOffset);
  } catch {
    // Boundary outside the section (cross-section selection): clamp to start.
  }
  const startOffset = pre.toString().length;
  const occurrence = occurrenceOf(sectionText(section), quote, startOffset);
  const heading = section === root ? "" : headingTextOf(section);

  return { heading, quote, occurrence };
}
