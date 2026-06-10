import GithubSlugger from "github-slugger";
import type { Element, ElementContent, Root, RootContent } from "hast";

const HEADING_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);

function headingLevel(node: RootContent): number | null {
  if (node.type !== "element") return null;
  if (!HEADING_TAGS.has(node.tagName)) return null;
  return Number(node.tagName.slice(1));
}

/** Collect the visible text of a hast node, for slug generation. */
function textOf(node: ElementContent | RootContent): string {
  if (node.type === "text") return node.value;
  if (node.type === "element") {
    return node.children.map(textOf).join("");
  }
  return "";
}

function makeSection(dataHeading: string): Element {
  return {
    type: "element",
    tagName: "section",
    properties: { dataHeading },
    children: [],
  };
}

/**
 * Wrap every heading and the content that follows it in a
 * `<section data-heading="slug">` element. Headings nest: a deeper heading
 * (larger level number) becomes a child section of the nearest shallower one.
 * Content appearing before the first heading is collected into a leading
 * section whose `data-heading` is the empty string.
 *
 * Pure tree transform — deterministic given the same input and unit-testable in
 * isolation. Slugs are unique within a document (duplicate heading text gets a
 * `-1`, `-2`, … suffix via github-slugger).
 */
export default function rehypeSections() {
  return (tree: Root): void => {
    const slugger = new GithubSlugger();
    const output: RootContent[] = [];
    // Stack of open sections paired with the heading level that opened them.
    const stack: Array<{ level: number; section: Element }> = [];
    let leading: Element | null = null;

    const appendContent = (node: ElementContent): void => {
      if (stack.length > 0) {
        stack[stack.length - 1]!.section.children.push(node);
        return;
      }
      // Before the first heading: collect into a leading empty-heading section.
      if (!leading) {
        leading = makeSection("");
        output.push(leading);
      }
      leading.children.push(node);
    };

    for (const node of tree.children) {
      const level = headingLevel(node);
      if (level === null) {
        // Non-element root content (text/comment/doctype) and non-heading
        // elements are section content.
        appendContent(node as ElementContent);
        continue;
      }

      // A heading closes every open section at an equal or deeper level.
      while (stack.length > 0 && stack[stack.length - 1]!.level >= level) {
        stack.pop();
      }

      const slug = slugger.slug(textOf(node) || "section");
      const section = makeSection(slug);
      section.children.push(node as ElementContent);

      if (stack.length > 0) {
        stack[stack.length - 1]!.section.children.push(section);
      } else {
        output.push(section);
      }
      stack.push({ level, section });
    }

    tree.children = output;
  };
}
