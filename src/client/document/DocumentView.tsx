import { useEffect, useRef, useState } from "react";
import type { Comment, PlanFileContent } from "@shared/types";
import { renderMarkdown } from "./pipeline";
import { SelectionAffordance } from "../comments/SelectionAffordance";
import { clearHighlights, paintComments, scrollToComment } from "../comments/highlights";
import type { Anchor } from "../comments/anchor";

type DocState =
  | { status: "empty" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; version: string; html: string };

const HEADING_SELECTOR = "h1, h2, h3, h4, h5, h6";
const SECTION_SELECTOR = "section[data-heading]";
const COLLAPSED_CLASS = "section--collapsed";

export interface DocumentViewProps {
  /** Selected file basename, or null when nothing is open. */
  name: string | null;
  /** Comments for the open version, painted as highlights. */
  comments?: Comment[];
  /** Commit a captured selection anchor + note to the store. */
  onAddComment?: (anchor: Anchor, note: string) => void;
  /** Reports the open file version (`name::mtimeMs`) to the parent store. */
  onVersionChange?: (fileKey: string | null) => void;
  /** Receives a jump-to-anchor handler so the drawer can scroll the document. */
  jumpRef?: React.MutableRefObject<((comment: Comment) => void) | null>;
}

/**
 * Renders the selected plan. The sanitized HTML is injected exactly once per
 * file version (`name::mtimeMs`) into a container React never reconciles
 * (ADR-006). All raw-DOM access — injection, heading-click collapse wiring, and
 * the collapsed-class sync — is confined to this component's effects so the
 * document DOM stays byte-stable for task_03's selection/highlight machinery.
 */
export function DocumentView({
  name,
  comments = [],
  onAddComment,
  onVersionChange,
  jumpRef,
}: DocumentViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<DocState>({ status: "empty" });
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const version = doc.status === "ready" ? doc.version : null;

  // Fetch + render whenever the selected file changes.
  useEffect(() => {
    if (!name) {
      setDoc({ status: "empty" });
      return;
    }
    let cancelled = false;
    setDoc({ status: "loading" });
    (async () => {
      try {
        const res = await fetch(`/api/files/${encodeURIComponent(name)}`);
        if (!res.ok) {
          if (!cancelled) {
            setDoc({ status: "error", message: "Could not open this file." });
          }
          return;
        }
        const data = (await res.json()) as PlanFileContent;
        if (cancelled) return;
        setCollapsed(new Set());
        setDoc({
          status: "ready",
          version: `${data.name}::${data.mtimeMs}`,
          html: renderMarkdown(data.markdown),
        });
      } catch {
        if (!cancelled) setDoc({ status: "error", message: "Could not open this file." });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [name]);

  // Inject the rendered HTML once per version. React never touches the inner
  // nodes after this point.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (doc.status === "ready") {
      el.innerHTML = doc.html;
    } else {
      el.innerHTML = "";
    }
    // Keyed by version so re-renders from collapse state never re-inject.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  // Delegated heading clicks toggle the nearest section's collapsed slug.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !version) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      const heading = target?.closest(HEADING_SELECTOR);
      if (!heading || !el.contains(heading)) return;
      const section = heading.closest(SECTION_SELECTOR);
      const slug = section?.getAttribute("data-heading");
      if (!section || !slug) return;
      setCollapsed((prev) => {
        const next = new Set(prev);
        if (next.has(slug)) next.delete(slug);
        else next.add(slug);
        return next;
      });
    };
    el.addEventListener("click", onClick);
    return () => el.removeEventListener("click", onClick);
  }, [version]);

  // Sync collapse state onto the section elements as a class (never unmount).
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.querySelectorAll<HTMLElement>(SECTION_SELECTOR).forEach((section) => {
      const slug = section.getAttribute("data-heading") ?? "";
      const isCollapsed = collapsed.has(slug);
      section.classList.toggle(COLLAPSED_CLASS, isCollapsed);
      const heading = section.querySelector<HTMLElement>(HEADING_SELECTOR);
      if (heading && heading.parentElement === section) {
        heading.setAttribute("aria-expanded", String(!isCollapsed));
      }
    });
  }, [collapsed, version]);

  // Report the open file version up to the parent comment store.
  useEffect(() => {
    onVersionChange?.(version);
  }, [version, onVersionChange]);

  // Repaint highlights whenever the document or its comments change. Declared
  // after the injection effect so the HTML is present before painting.
  useEffect(() => {
    if (!version) {
      clearHighlights();
      return;
    }
    paintComments(containerRef.current, comments);
    return () => clearHighlights();
  }, [version, comments]);

  // Expose a jump-to-anchor handler; scrolling stays inside this effect boundary.
  useEffect(() => {
    if (!jumpRef) return;
    jumpRef.current = (comment: Comment) => scrollToComment(containerRef.current, comment);
    return () => {
      jumpRef.current = null;
    };
  }, [jumpRef]);

  return (
    <article className="document">
      {doc.status === "ready" && onAddComment && (
        <SelectionAffordance rootRef={containerRef} version={version} onAdd={onAddComment} />
      )}
      {doc.status === "empty" && (
        <p className="document__empty">Select a plan to start reading.</p>
      )}
      {doc.status === "loading" && <p className="document__empty">Loading…</p>}
      {doc.status === "error" && (
        <p className="document__empty" role="status">
          {doc.message}
        </p>
      )}
      <div
        ref={containerRef}
        className="document__body"
        data-testid="document-body"
        hidden={doc.status !== "ready"}
      />
    </article>
  );
}
