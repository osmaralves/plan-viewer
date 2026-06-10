import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DocumentView } from "./DocumentView";

function mockContent(markdown: string, mtimeMs = 1) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ name: "doc.md", mtimeMs, markdown }),
    } as Response),
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("DocumentView", () => {
  it("injects rendered HTML for the selected file", async () => {
    mockContent("# Hello\n\nworld");
    render(<DocumentView name="doc.md" />);
    await waitFor(() => expect(screen.getByText("Hello")).toBeInTheDocument());
    expect(screen.getByText("world")).toBeInTheDocument();
  });

  it("collapsing a section adds the collapsed class without removing child nodes", async () => {
    mockContent("# Section A\n\nbody paragraph");
    const { container } = render(<DocumentView name="doc.md" />);

    const heading = await screen.findByText("Section A");
    const section = container.querySelector<HTMLElement>('section[data-heading="section-a"]')!;
    expect(section).toBeTruthy();
    const childCountBefore = section.childNodes.length;

    await userEvent.click(heading);

    await waitFor(() => expect(section.classList.contains("section--collapsed")).toBe(true));
    // Children are hidden by class, never unmounted (keeps comment Ranges valid).
    expect(section.childNodes.length).toBe(childCountBefore);
    expect(section.querySelector("p")?.textContent).toBe("body paragraph");

    // Clicking again expands.
    await userEvent.click(heading);
    await waitFor(() => expect(section.classList.contains("section--collapsed")).toBe(false));
  });
});
