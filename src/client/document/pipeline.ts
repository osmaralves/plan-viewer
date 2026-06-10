import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import rehypeSections from "./rehypeSections";

// Extend the GitHub sanitization schema so the wrapper sections produced by
// rehypeSections survive sanitization: allow the <section> tag plus its
// data-heading attribute and a className/id (used by collapse affordances).
const schema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "section"],
  attributes: {
    ...defaultSchema.attributes,
    section: ["dataHeading", "className", "id"],
  },
};

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype)
  .use(rehypeSections)
  .use(rehypeSanitize, schema)
  .use(rehypeStringify);

/**
 * Render raw Markdown to a sanitized HTML string with each heading wrapped in a
 * collapsible `<section data-heading>`. Pure `markdown → HTML` transform
 * (ADR-006): no DOM access, deterministic, unit-testable.
 */
export function renderMarkdown(markdown: string): string {
  return String(processor.processSync(markdown));
}
