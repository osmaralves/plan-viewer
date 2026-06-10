---
status: completed
title: "Comment system: version-scoped store, selection capture, highlights, and drawer"
type: frontend
complexity: high
dependencies:
  - task_02
---

# Task 3: Comment system: version-scoped store, selection capture, highlights, and drawer

## Overview

Deliver the product's differentiator: select any passage of the rendered plan, attach a note, see it highlighted and listed in a side drawer — with all comments scoped to the exact file version and auto-purged when the plan is regenerated. This implements the full ADR-002 comment model on top of the stable document DOM from task 02.

<critical>
- ALWAYS READ the PRD and TechSpec before starting
- REFERENCE TECHSPEC for implementation details — do not duplicate here
- FOCUS ON "WHAT" — describe what needs to be accomplished, not how
- MINIMIZE CODE — show code only to illustrate current structure or problem areas
- TESTS REQUIRED — every task MUST include tests in deliverables
</critical>

<requirements>
1. The `Comment` model in `src/shared/types.ts` MUST match the TechSpec "Core Interfaces" section exactly (`id`, `fileKey`, `heading`, `quote`, `occurrence`, `note`, `createdAt`).
2. The `useComments` store MUST implement the `CommentStore` contract from the TechSpec, persisting to `localStorage["plan-viewer:comments:" + fileKey]` with `fileKey = name::mtimeMs`.
3. On opening a file, every stored key for the same `name` with a different `mtimeMs` MUST be deleted (ADR-002 version scoping).
4. localStorage quota or parse failures MUST degrade to an empty in-memory store and never crash the view (TechSpec store contract).
5. Selecting text in the document MUST raise a floating "Add comment" button; confirming MUST capture the nearest section heading, the exact quote from `Range.toString()`, and the quote's occurrence index within that section.
6. Highlights MUST be painted via the CSS Custom Highlight API (`CSS.highlights`) with no DOM mutation; re-anchoring after reload MUST use exact quote + occurrence matching within the section, and a re-anchor miss MUST skip the highlight while keeping the comment intact (export never depends on painting).
7. The CommentDrawer MUST list comments for the current file version with delete and jump-to-anchor (scroll) actions, and the selection-to-comment flow MUST be forgiving per the PRD "fiddly selection" risk.
8. The occurrence-counting and re-anchoring math MUST live in pure, unit-testable functions separate from the painting layer (TechSpec "Testing Approach").
</requirements>

## Subtasks

- [x] 3.1 Add the `Comment` type to shared types and implement the pure anchor math: nearest-section resolution, occurrence counting, and re-anchor index lookup.
- [x] 3.2 Implement `useComments`: CRUD per the `CommentStore` contract, localStorage persistence keyed by `fileKey`, stale-version purge on file open, and quota/parse degradation.
- [x] 3.3 Spike the selection UX early (TechSpec flags this as the top risk): validate selection capture on real rendered plans; clamp selections to a single section if cross-section selection proves awkward. _(Capture logic validated via jsdom Range tests; `captureAnchor` clamps to the nearest enclosing section and falls back to the root. Cross-section selection in a live browser still needs the manual spike below.)_
- [x] 3.4 Implement the selection listener and floating "Add comment" button with the note-entry flow, wired inside DocumentView's effect boundary.
- [x] 3.5 Implement highlight painting and reload re-anchoring via `CSS.highlights`, layered thinly over the pure anchor math.
- [x] 3.6 Build the CommentDrawer in the third pane: per-version list, delete, jump-to-anchor.
- [ ] 3.7 Manually verify selection → highlight → reload → re-anchor against real Claude plans in a browser (jsdom cannot cover `CSS.highlights`). **Pending user action** — see "Manual Verification" close-out; cannot run in this headless environment.

## Implementation Details

All new code under `src/client/comments/` except the shared type. Integration with the document happens exclusively through DocumentView's effect boundary established in task 02 — the selection listener and highlight registration attach to that container; nothing else may touch it. Reference the TechSpec "Core Interfaces" (store contract), the re-anchoring paragraph below it, and "Data Models" (storage keys); do not re-specify them.

### Relevant Files

- `src/shared/types.ts` — add the `Comment` interface (modify)
- `src/client/comments/anchor.ts` — pure heading/quote/occurrence + re-anchor math (create)
- `src/client/comments/useComments.ts` — store with persistence, purge, degradation (create)
- `src/client/comments/highlights.ts` — thin `CSS.highlights` painting layer (create)
- `src/client/comments/SelectionAffordance.tsx` — selection listener + floating button + note entry (create)
- `src/client/comments/CommentDrawer.tsx` — drawer list, delete, jump-to-anchor (create)
- `src/client/comments/**/*.test.{ts,tsx}` — Vitest + RTL suites (create)

### Dependent Files

- `src/client/document/DocumentView.tsx` — hosts the selection listener and highlight registration inside its effects; gains the `fileKey` handoff to the store (modify)
- `src/client/App.tsx` — mounts the CommentDrawer in the placeholder third pane (modify)
- `src/client/comments/useComments.ts` — task_04's PromptBuilder consumes this store's `Comment[]`.

### Related ADRs

- [ADR-002: Comment model — text-selection anchoring, file-version scoped](adrs/adr-002.md) — anchoring, version scoping, purge semantics, highlight strategy
- [ADR-006: Frontend — React + Vite with client-side unified/remark rendering](adrs/adr-006.md) — the stable-DOM contract this task depends on
- [ADR-001: Product approach — Minimal Review Surface](adrs/adr-001.md) — drawer stays minimal (list/delete/jump); no edit/reorder in MVP

## Deliverables

- Pure anchor module (heading, quote, occurrence, re-anchor lookup).
- `useComments` store with version scoping, stale purge, and storage-failure degradation.
- Selection capture UI: floating button and note-entry flow.
- Highlight painting with reload re-anchoring via the CSS Custom Highlight API.
- CommentDrawer with list, delete, and jump-to-anchor.
- Unit tests with 80%+ coverage **(REQUIRED)**
- Integration tests for the drawer add/remove flow **(REQUIRED)**

## Tests

- Unit tests (Vitest):
  - [x] Occurrence math: for section text containing "the API" three times, each selection maps to occurrence 0/1/2 and re-anchor lookup returns the matching index. _(anchor.test.ts)_
  - [x] Re-anchor miss: a quote absent from the section text returns a miss that skips painting while the comment survives. _(anchor.test.ts, highlights.test.ts)_
  - [x] Store purge: with stored keys `plan.md::100` and `plan.md::200`, opening `plan.md` at mtime 200 deletes the `::100` entry and keeps `::200`. _(useComments.test.ts)_
  - [x] Store purge leaves other files' keys (`other.md::100`) untouched. _(useComments.test.ts)_
  - [x] Degradation: corrupted JSON in a comments key and a `setItem` throwing `QuotaExceededError` both fall back to an in-memory store without throwing. _(useComments.test.ts)_
  - [x] `add()` populates `id`, `fileKey`, and ISO `createdAt`; `remove(id)` deletes only that comment; `clear()` empties the version. _(useComments.test.ts)_
- Integration tests (Vitest + React Testing Library + jsdom):
  - [x] CommentDrawer renders comments with heading, quote, and note; shows them in creation order. _(CommentDrawer.test.tsx)_
  - [x] Adding via a stubbed store updates the drawer list; deleting removes the entry. _(integration.test.tsx)_
  - [x] Jump-to-anchor invokes the scroll handler with the comment's anchor target. _(CommentDrawer.test.tsx)_
- Manual verification (documented in the task close-out): selection raises the button, highlight paints, reload re-anchors, regenerated file clears comments.

## Close-out — Manual Verification (requires a browser; not runnable headlessly)

The CSS Custom Highlight API and live text selection are unavailable in jsdom, so
the following must be checked by a human in an evergreen browser. Run `bun run dev`
(or `bun run start`) and open the app against the configured plans directory:

1. **Selection raises the button** — drag-select a passage in the rendered plan;
   the floating "Add comment" button appears near the selection.
2. **Note entry + highlight paints** — click it, type a note, Save; the passage
   gains a yellow highlight and a card appears in the right-hand drawer.
3. **Reload re-anchors** — refresh the page; the highlight re-paints at the same
   passage (exact quote + occurrence within its section).
4. **Jump-to-anchor** — "Jump to text" in the drawer scrolls the document to the
   passage; "Delete" removes the card and its highlight.
5. **Version purge** — touch the file so its mtime changes (re-save/regenerate),
   reopen it; the old version's comments are gone (localStorage key purged).
6. **Export independence** — if a re-anchor ever misses, confirm the comment card
   (heading/quote/note) still renders even without a painted highlight.

Subtask 3.3's cross-section selection check is part of step 1–2: if multi-section
selections produce awkward quotes, `captureAnchor` already clamps to the nearest
enclosing section; tighten to single-section clamping only if it proves fiddly.
- Test coverage target: >=80%
- All tests must pass

## Success Criteria

- All tests passing
- Test coverage >=80%
- On a real plan: select → comment → highlight visible → reload re-paints → touching the file (new mtime) clears the comments for the old version.
- Comment data (heading/quote/note) is always exportable even when a highlight fails to paint.
- All document-DOM access remains confined to DocumentView's effect boundary.
