import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Comment } from "@shared/types";
import { CommentDrawer } from "./CommentDrawer";

function comment(over: Partial<Comment>): Comment {
  return {
    id: "id",
    fileKey: "doc.md::1",
    heading: "Intro",
    quote: "some quote",
    occurrence: 0,
    note: "a note",
    createdAt: "2026-06-09T00:00:00.000Z",
    ...over,
  };
}

describe("CommentDrawer", () => {
  it("shows the empty state when there are no comments", () => {
    render(<CommentDrawer comments={[]} planName="doc.md" onDelete={vi.fn()} onJump={vi.fn()} />);
    expect(screen.getByText(/No comments yet/i)).toBeInTheDocument();
  });

  it("renders heading, quote, and note in creation order", () => {
    const comments = [
      comment({ id: "1", heading: "First", quote: "q1", note: "n1" }),
      comment({ id: "2", heading: "Second", quote: "q2", note: "n2" }),
    ];
    render(<CommentDrawer comments={comments} planName="doc.md" onDelete={vi.fn()} onJump={vi.fn()} />);

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByText("First")).toBeInTheDocument();
    expect(within(items[0]!).getByText("q1")).toBeInTheDocument();
    expect(within(items[0]!).getByText("n1")).toBeInTheDocument();
    // Creation order preserved.
    expect(within(items[1]!).getByText("Second")).toBeInTheDocument();
  });

  it("calls onDelete with the comment id", async () => {
    const onDelete = vi.fn();
    render(
      <CommentDrawer comments={[comment({ id: "42" })]} planName="doc.md" onDelete={onDelete} onJump={vi.fn()} />,
    );
    await userEvent.click(screen.getByRole("button", { name: /delete/i }));
    expect(onDelete).toHaveBeenCalledWith("42");
  });

  it("invokes the jump handler with the comment as the anchor target", async () => {
    const onJump = vi.fn();
    const c = comment({ id: "7" });
    render(<CommentDrawer comments={[c]} planName="doc.md" onDelete={vi.fn()} onJump={onJump} />);
    await userEvent.click(screen.getByRole("button", { name: /jump to text/i }));
    expect(onJump).toHaveBeenCalledWith(c);
  });
});
