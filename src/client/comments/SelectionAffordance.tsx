// Selection capture UI: watches for a text selection inside the document
// container, raises a floating "Add comment" button near the selection, and runs
// a small note-entry flow. The captured anchor (heading/quote/occurrence) is
// committed to the comment store on save. Rendered by DocumentView so that all
// document-DOM access stays within DocumentView's effect boundary (ADR-006).

import { useEffect, useRef, useState } from "react";
import { captureAnchor, type Anchor } from "./anchor";

export interface SelectionAffordanceProps {
  /** The document container whose selections we observe. */
  rootRef: React.RefObject<HTMLElement>;
  /** Resets pending UI when the open file version changes. */
  version: string | null;
  /** Commit a captured anchor + note to the store. */
  onAdd: (anchor: Anchor, note: string) => void;
}

interface Pending {
  anchor: Anchor;
  x: number;
  y: number;
}

export function SelectionAffordance({ rootRef, version, onAdd }: SelectionAffordanceProps) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [entering, setEntering] = useState(false);
  const [note, setNote] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Clear any in-progress capture when the document changes.
  useEffect(() => {
    setPending(null);
    setEntering(false);
    setNote("");
  }, [version]);

  // Observe selections inside the document container.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || !version) return;

    const onMouseUp = (): void => {
      // Defer so the browser finalizes the selection first.
      queueMicrotask(() => {
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
          return;
        }
        const range = selection.getRangeAt(0);
        if (!root.contains(range.commonAncestorContainer)) return;
        const anchor = captureAnchor(range, root);
        if (!anchor) return;
        const rect =
          typeof range.getBoundingClientRect === "function"
            ? range.getBoundingClientRect()
            : { left: 0, width: 0, bottom: 0 };
        setEntering(false);
        setNote("");
        setPending({ anchor, x: rect.left + rect.width / 2, y: rect.bottom });
      });
    };

    root.addEventListener("mouseup", onMouseUp);
    return () => root.removeEventListener("mouseup", onMouseUp);
  }, [rootRef, version]);

  useEffect(() => {
    if (entering) textareaRef.current?.focus();
  }, [entering]);

  if (!pending) return null;

  const dismiss = (): void => {
    setPending(null);
    setEntering(false);
    setNote("");
  };

  const save = (): void => {
    onAdd(pending.anchor, note.trim());
    dismiss();
    window.getSelection()?.removeAllRanges();
  };

  return (
    <div
      className="comment-affordance"
      style={{ left: pending.x, top: pending.y }}
      // Keep clicks inside from clearing the selection-driven UI.
      onMouseDown={(e) => e.preventDefault()}
    >
      {!entering ? (
        <button
          type="button"
          className="comment-affordance__add"
          onClick={() => setEntering(true)}
        >
          Add comment
        </button>
      ) : (
        <div className="comment-affordance__form">
          <p className="comment-affordance__quote">“{pending.anchor.quote}”</p>
          <textarea
            ref={textareaRef}
            className="comment-affordance__note"
            value={note}
            placeholder="Add a note…"
            onChange={(e) => setNote(e.target.value)}
            rows={3}
          />
          <div className="comment-affordance__actions">
            <button type="button" onClick={dismiss}>
              Cancel
            </button>
            <button type="button" className="comment-affordance__save" onClick={save}>
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
