import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Comment } from "@shared/types";
import { CopyButton } from "./CopyButton";
import { buildPrompt } from "./buildPrompt";

function comment(over: Partial<Comment>): Comment {
  return {
    id: "id",
    fileKey: "plan.md::1",
    heading: "Overview",
    quote: "some quote",
    occurrence: 0,
    note: "a note",
    createdAt: "2026-06-09T00:00:00.000Z",
    ...over,
  };
}

function mockClipboard() {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
    writable: true,
  });
  return writeText;
}

describe("CopyButton", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("writes the exact assembled prompt to the clipboard exactly once", async () => {
    const writeText = mockClipboard();
    const comments = [
      comment({ id: "1", heading: "Goals", quote: "ship fast", note: "too vague" }),
      comment({ id: "2", heading: "Risks", quote: "could fail", note: "mitigate" }),
    ];
    render(<CopyButton planName="plan.md" comments={comments} />);

    await userEvent.click(screen.getByRole("button", { name: /copy revision prompt/i }));

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(buildPrompt("plan.md", comments));
  });

  it("shows confirmation feedback after a successful copy", async () => {
    mockClipboard();
    render(<CopyButton planName="plan.md" comments={[comment({})]} />);

    expect(screen.queryByText(/copied to clipboard/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /copy revision prompt/i }));
    expect(screen.getByText(/copied to clipboard/i)).toBeInTheDocument();
  });

  it("is disabled with zero comments and does not touch the clipboard", async () => {
    const writeText = mockClipboard();
    render(<CopyButton planName="plan.md" comments={[]} />);

    const button = screen.getByRole("button", { name: /copy revision prompt/i });
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(writeText).not.toHaveBeenCalled();
  });
});
