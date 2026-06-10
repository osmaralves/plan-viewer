// Comment drawer for the third pane: lists the current file version's comments
// in creation order, each with its section heading, quoted text, and note, plus
// delete and jump-to-anchor actions. Stays minimal per ADR-001 — no edit or
// reorder in the MVP.

import type { Comment } from "@shared/types";
import { CopyButton } from "../prompt/CopyButton";

export interface CommentDrawerProps {
  comments: Comment[];
  /** Plan file name, used for the revision-prompt salutation. */
  planName: string | null;
  onDelete: (id: string) => void;
  /** Scroll the document to the comment's anchor. */
  onJump: (comment: Comment) => void;
}

export function CommentDrawer({ comments, planName, onDelete, onJump }: CommentDrawerProps) {
  return (
    <div className="drawer">
      <h2 className="drawer__title">Comments</h2>
      <CopyButton planName={planName ?? ""} comments={comments} />
      {comments.length === 0 ? (
        <p className="drawer__placeholder">
          No comments yet. Select text in the plan to add one.
        </p>
      ) : (
        <ul className="drawer__list">
          {comments.map((comment) => (
            <li key={comment.id} className="drawer__item">
              {comment.heading && (
                <p className="drawer__heading">{comment.heading}</p>
              )}
              <blockquote className="drawer__quote">{comment.quote}</blockquote>
              {comment.note && <p className="drawer__note">{comment.note}</p>}
              <div className="drawer__actions">
                <button
                  type="button"
                  className="drawer__jump"
                  onClick={() => onJump(comment)}
                >
                  Jump to text
                </button>
                <button
                  type="button"
                  className="drawer__delete"
                  onClick={() => onDelete(comment.id)}
                  aria-label="Delete comment"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
