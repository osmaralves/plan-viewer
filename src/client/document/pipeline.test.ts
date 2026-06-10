import { describe, expect, it } from "vitest";
import { renderMarkdown } from "./pipeline";

describe("renderMarkdown pipeline", () => {
  it("renders a GFM table to table elements", () => {
    const html = renderMarkdown(["| A | B |", "| - | - |", "| 1 | 2 |"].join("\n"));
    expect(html).toContain("<table>");
    expect(html).toContain("<th>A</th>");
    expect(html).toContain("<td>1</td>");
  });

  it("renders a GFM task list with checkbox inputs", () => {
    const html = renderMarkdown(["- [x] done", "- [ ] todo"].join("\n"));
    expect(html).toContain('type="checkbox"');
    expect(html).toMatch(/<input[^>]*checked/);
  });

  it("renders a fenced code block as pre > code", () => {
    const html = renderMarkdown(["```js", "const x = 1;", "```"].join("\n"));
    expect(html).toContain("<pre>");
    expect(html).toContain("<code");
    expect(html).toContain("const x = 1;");
  });

  it("renders headings, lists, and wraps them in sections", () => {
    const html = renderMarkdown(["# Title", "- one", "- two"].join("\n"));
    expect(html).toContain('<section data-heading="title">');
    expect(html).toContain("<h1>Title</h1>");
    expect(html).toContain("<li>one</li>");
  });

  it("strips raw <script> tags via sanitization", () => {
    const html = renderMarkdown("# Safe\n\n<script>alert('xss')</script>\n\nafter");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("alert('xss')");
    expect(html).toContain("after");
  });
});
