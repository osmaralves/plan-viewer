import { describe, expect, it } from "vitest";
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import rehypeSections from "./rehypeSections";

// Render through parse → rehype → sections → stringify so we can assert on the
// produced section structure without sanitization in the way.
function toHtml(markdown: string): string {
  return String(
    unified()
      .use(remarkParse)
      .use(remarkRehype)
      .use(rehypeSections)
      .use(rehypeStringify)
      .processSync(markdown),
  );
}

describe("rehypeSections", () => {
  it("nests h1/h2/h3 headings into sections with expected slugs", () => {
    const html = toHtml(["# Top", "intro", "## Middle", "body", "### Deep", "leaf"].join("\n\n"));

    // Each heading produces a section with a data-heading slug.
    expect(html).toContain('<section data-heading="top">');
    expect(html).toContain('<section data-heading="middle">');
    expect(html).toContain('<section data-heading="deep">');

    // h2 nests inside h1, h3 nests inside h2 (deep appears before middle closes).
    const topIdx = html.indexOf('data-heading="top"');
    const middleIdx = html.indexOf('data-heading="middle"');
    const deepIdx = html.indexOf('data-heading="deep"');
    expect(topIdx).toBeLessThan(middleIdx);
    expect(middleIdx).toBeLessThan(deepIdx);

    // The whole document is one top-level section (h1), so exactly one section
    // closes at the very end after the others.
    expect(html.startsWith('<section data-heading="top">')).toBe(true);
  });

  it("closes sibling sections at the same level", () => {
    const html = toHtml(["## One", "a", "## Two", "b"].join("\n\n"));
    // Two sibling sections, neither nested in the other.
    const one = html.indexOf('data-heading="one"');
    const two = html.indexOf('data-heading="two"');
    expect(one).toBeGreaterThanOrEqual(0);
    expect(two).toBeGreaterThan(one);
    // "One" section must be closed before "Two" opens (no nesting).
    const closeBeforeTwo = html.slice(one, two);
    expect(closeBeforeTwo).toContain("</section>");
  });

  it("wraps content before the first heading in an empty-heading section", () => {
    const html = toHtml(["preamble text", "# Heading", "body"].join("\n\n"));
    expect(html).toContain('<section data-heading="">');
    // The empty-heading section comes first and contains the preamble.
    const leadIdx = html.indexOf('<section data-heading="">');
    const headingIdx = html.indexOf('<section data-heading="heading">');
    expect(leadIdx).toBeLessThan(headingIdx);
    expect(html.slice(leadIdx, headingIdx)).toContain("preamble text");
  });

  it("produces distinct slugs for duplicate heading text", () => {
    const html = toHtml(["# Setup", "x", "# Setup", "y"].join("\n\n"));
    expect(html).toContain('<section data-heading="setup">');
    expect(html).toContain('<section data-heading="setup-1">');
  });
});
