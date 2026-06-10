import { describe, expect, it } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Comment } from "@shared/types";
import { CommentDrawer } from "./CommentDrawer";

// A stateful stub store standing in for useComments, exercising the drawer's
// add → list → delete flow end to end.
function Harness() {
  const [comments, setComments] = useState<Comment[]>([]);
  const add = () =>
    setComments((prev) => [
      ...prev,
      {
        id: `c${prev.length}`,
        fileKey: "doc.md::1",
        heading: "Intro",
        quote: `quote ${prev.length}`,
        occurrence: 0,
        note: `note ${prev.length}`,
        createdAt: "2026-06-09T00:00:00.000Z",
      },
    ]);
  const remove = (id: string) => setComments((prev) => prev.filter((c) => c.id !== id));

  return (
    <div>
      <button type="button" onClick={add}>
        seed
      </button>
      <CommentDrawer comments={comments} planName="doc.md" onDelete={remove} onJump={() => {}} />
    </div>
  );
}

describe("CommentDrawer add/remove integration", () => {
  it("adding via the store updates the list and deleting removes the entry", async () => {
    render(<Harness />);
    expect(screen.getByText(/No comments yet/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "seed" }));
    await userEvent.click(screen.getByRole("button", { name: "seed" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("quote 0")).toBeInTheDocument();

    // Delete the first entry.
    await userEvent.click(screen.getAllByRole("button", { name: /delete comment/i })[0]!);
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.queryByText("quote 0")).not.toBeInTheDocument();
    expect(screen.getByText("quote 1")).toBeInTheDocument();
  });
});
