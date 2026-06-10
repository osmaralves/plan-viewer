import { afterEach, describe, expect, it, vi } from "vitest";
import { useRef } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Anchor } from "./anchor";
import { SelectionAffordance } from "./SelectionAffordance";

afterEach(() => {
  vi.restoreAllMocks();
});

// Renders the affordance over a fixed document container and exposes a helper to
// select text inside it. jsdom supports Selection/Range well enough for capture;
// only the actual highlight painting is excluded (manual verification).
function Harness({ onAdd }: { onAdd: (a: Anchor, note: string) => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  return (
    <div>
      <div ref={rootRef} data-testid="root">
        <section data-heading="intro">
          <h2>Intro</h2>
          <p data-testid="para">select the API here</p>
        </section>
      </div>
      <SelectionAffordance rootRef={rootRef} version="doc.md::1" onAdd={onAdd} />
    </div>
  );
}

function selectQuote(quote: string) {
  const para = screen.getByTestId("para");
  const text = para.firstChild as Text;
  const start = text.data.indexOf(quote);
  const range = document.createRange();
  range.setStart(text, start);
  range.setEnd(text, start + quote.length);
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  return screen.getByTestId("root");
}

describe("SelectionAffordance", () => {
  it("raises the Add comment button after a selection and commits a note", async () => {
    const onAdd = vi.fn();
    render(<Harness onAdd={onAdd} />);

    const root = selectQuote("the API");
    root.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));

    const addButton = await screen.findByRole("button", { name: /add comment/i });
    await userEvent.click(addButton);

    const textarea = await screen.findByPlaceholderText(/add a note/i);
    await userEvent.type(textarea, "needs detail");
    await userEvent.click(screen.getByRole("button", { name: /save/i }));

    expect(onAdd).toHaveBeenCalledTimes(1);
    const [anchor, note] = onAdd.mock.calls[0]!;
    expect(anchor.quote).toBe("the API");
    expect(anchor.heading).toBe("Intro");
    expect(note).toBe("needs detail");
  });

  it("does not raise the button for a collapsed selection", async () => {
    const onAdd = vi.fn();
    render(<Harness onAdd={onAdd} />);

    const selection = window.getSelection()!;
    selection.removeAllRanges();
    screen.getByTestId("root").dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));

    await new Promise((r) => queueMicrotask(r as () => void));
    expect(screen.queryByRole("button", { name: /add comment/i })).not.toBeInTheDocument();
  });

  it("can be cancelled without committing", async () => {
    const onAdd = vi.fn();
    render(<Harness onAdd={onAdd} />);

    const root = selectQuote("the API");
    root.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    await userEvent.click(await screen.findByRole("button", { name: /add comment/i }));
    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));

    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.queryByPlaceholderText(/add a note/i)).not.toBeInTheDocument();
  });
});
