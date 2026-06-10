// PromptBuilder (TechSpec "API Endpoints" → revision prompt format): a pure
// function from the current file version's Comment[] to the clipboard-ready
// revision prompt. Export depends only on comment data (heading/quote/note),
// never on painted highlights (ADR-002 / TechSpec re-anchoring note).

import type { Comment } from "@shared/types";

// Indent aligning continuation lines under the "N. " list marker.
const INDENT = "   ";

/** Block-quote a (possibly multi-line) quote, prefixing every line with "> ". */
function blockQuote(quote: string): string {
  // Split on any newline style so "> " survives multi-line selections and a
  // literal ">" inside the quote never breaks the block-quote structure.
  return quote
    .split(/\r\n|\r|\n/)
    .map((line) => `${INDENT}> ${line}`)
    .join("\n");
}

/** Section reference for a comment; falls back sensibly when there is no heading. */
function sectionReference(heading: string): string {
  return heading ? `In section "${heading}":` : "In the opening section:";
}

/** Render one numbered feedback item: reference, block-quoted passage, optional note. */
function renderItem(comment: Comment, index: number): string {
  const lines = [`${index + 1}. ${sectionReference(comment.heading)}`, blockQuote(comment.quote)];
  // Skip the note line entirely when empty so there is no dangling blank line.
  if (comment.note.trim() !== "") lines.push(`${INDENT}${comment.note}`);
  return lines.join("\n");
}

/**
 * Assemble the revision prompt for a plan from its comments, in comment order.
 * Returns an empty string when there are no comments (the copy affordance is
 * disabled in that state, so this is never sent to the clipboard).
 */
export function buildPrompt(planName: string, comments: Comment[]): string {
  if (comments.length === 0) return "";
  const header = `Please revise the plan "${planName}" based on this feedback:`;
  const items = comments.map(renderItem);
  return [header, ...items].join("\n\n");
}
