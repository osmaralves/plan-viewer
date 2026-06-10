---
status: completed
title: "Reading experience: file list, Markdown rendering, layout, and theming"
type: frontend
complexity: high
dependencies:
  - task_01
---

# Task 2: Reading experience: file list, Markdown rendering, layout, and theming

## Overview

Build the complete reading surface: the FileListPane that lists plans newest-first, the client-side unified/remark pipeline with the custom `rehypeSections` plugin, the DocumentView that injects the rendered HTML into a React-stable container with collapsible sections, and the three-pane shell with light/dark theming. After this task the user can open the app, pick a plan, and read it comfortably — everything except commenting and export.

<critical>
- ALWAYS READ the PRD and TechSpec before starting
- REFERENCE TECHSPEC for implementation details — do not duplicate here
- FOCUS ON "WHAT" — describe what needs to be accomplished, not how
- MINIMIZE CODE — show code only to illustrate current structure or problem areas
- TESTS REQUIRED — every task MUST include tests in deliverables
</critical>

<requirements>
1. FileListPane MUST fetch `GET /api/files`, render filename plus relative modified time sorted newest-first, drive file selection, and show the "no directory configured" and "no files found" empty states.
2. Markdown MUST be parsed on the client through the unified pipeline in the TechSpec "Component Overview" section: `remark-parse` → `remark-gfm` → `remark-rehype` → `rehypeSections` (custom) → `rehype-sanitize` → `rehype-stringify` (ADR-006).
3. The custom `rehypeSections` plugin MUST wrap each heading and its content in a `<section data-heading>` element with a heading slug, handling nested heading levels and content before the first heading; it MUST be a pure, unit-testable transform.
4. Rendering MUST support GFM constructs the PRD names: headings, lists, code blocks, tables, and task lists.
5. DocumentView MUST inject the sanitized HTML string once per file version into a container React never re-renders; all document-DOM access MUST be confined to DocumentView effects (TechSpec "Known Risks").
6. Section collapse/expand MUST be applied as a class on the `<section>` element keyed by heading slug, never by unmounting, so DOM Ranges inside collapsed sections stay valid (ADR-006 implementation notes).
7. The app shell MUST be a three-pane layout (file list, document, comment drawer placeholder) with clean readable typography.
8. Theming MUST support light/dark/system with `"system"` default via `prefers-color-scheme`, a manual toggle, and persistence in `localStorage["plan-viewer:theme"]`.
</requirements>

## Subtasks

- [x] 2.1 Build FileListPane: data fetching, newest-first ordering, relative-time display, selection state, and both empty states.
- [x] 2.2 Implement the `rehypeSections` plugin as a pure transform producing slugged `<section data-heading>` wrappers for every heading level.
- [x] 2.3 Assemble the full unified pipeline (GFM + sections + sanitize) as a pure `markdown → HTML string` module.
- [x] 2.4 Build DocumentView: fetch `GET /api/files/:name`, inject the rendered HTML once per `name::mtimeMs` version, and confine all raw-DOM access to its effects.
- [x] 2.5 Implement collapse/expand: React state keyed by heading slug, applied as a class with visible affordances on headings.
- [x] 2.6 Build the three-pane shell with document typography and a placeholder drawer pane.
- [x] 2.7 Implement the theme system: system-preference detection, manual toggle, localStorage persistence.

## Implementation Details

All client code lives under `src/client/` per ADR-007. The central design constraint is the React vs. raw-DOM boundary from ADR-006: the document container is rendered via a single `dangerouslySetInnerHTML` and React must never reconcile inside it — task 03's selection and highlight machinery depends on this DOM staying byte-stable. Reference the TechSpec "Component Overview" (FileListPane, DocumentView) and "Data Models" (theme key) sections; do not re-derive the pipeline order.

### Relevant Files

- `src/client/App.tsx` — three-pane shell, selected-file state, theme provider (create)
- `src/client/FileListPane.tsx` — list UI, sorting, empty states (create)
- `src/client/document/pipeline.ts` — pure unified pipeline module (create)
- `src/client/document/rehypeSections.ts` — custom section-wrapping plugin (create)
- `src/client/document/DocumentView.tsx` — injection container, collapse state, effects (create)
- `src/client/theme.ts` — theme state, `prefers-color-scheme`, persistence (create)
- `src/client/styles/*.css` — layout, typography, light/dark tokens, collapse affordances (create)
- `src/client/**/*.test.{ts,tsx}` — Vitest + RTL suites (create)

### Dependent Files

- `src/server/index.ts` — consumed via `/api/files` and `/api/files/:name`; contract fixed by task_01.
- `src/shared/types.ts` — `PlanFileMeta` / `PlanFileContent` imported by the list and document fetchers.
- `src/client/document/DocumentView.tsx` — task_03 attaches selection listeners and highlight painting to the container this task creates; its stability guarantees are load-bearing.

### Related ADRs

- [ADR-006: Frontend — React + Vite with client-side unified/remark rendering](adrs/adr-006.md) — pipeline, injection container, collapse-by-class
- [ADR-007: Single-package layout](adrs/adr-007.md) — client file placement and shared type imports
- [ADR-001: Product approach — Minimal Review Surface](adrs/adr-001.md) — keep the viewer simple; no rendering extras (no Mermaid/math)

## Deliverables

- FileListPane with sorting, relative times, selection, and empty states.
- Pure markdown pipeline module with the `rehypeSections` plugin.
- DocumentView with version-keyed injection and class-based collapsible sections.
- Three-pane layout with light/dark/system theming and manual toggle.
- Unit tests with 80%+ coverage **(REQUIRED)**
- Integration tests for FileListPane and DocumentView component behavior **(REQUIRED)**

## Tests

- Unit tests (Vitest):
  - [x] `rehypeSections`: a document with `#`/`##`/`###` headings produces correctly nested `<section data-heading>` wrappers with expected slugs.
  - [x] `rehypeSections`: content before the first heading is wrapped in a section with an empty heading.
  - [x] `rehypeSections`: duplicate heading texts produce distinct slugs.
  - [x] Pipeline: GFM table, task list, and fenced code block render to the expected HTML elements.
  - [x] Pipeline: a raw `<script>` tag in the Markdown is removed by sanitization.
- Integration tests (Vitest + React Testing Library + jsdom):
  - [x] FileListPane renders files sorted by `mtimeMs` descending given an unsorted API payload.
  - [x] FileListPane shows "no directory configured" on `{ error: "no-directory-configured" }` and "no files found" on an empty list.
  - [x] Clicking a file entry triggers selection with that file's name.
  - [x] Collapsing a section adds the collapsed class without removing the section's child nodes from the DOM.
  - [x] Theme toggle cycles light/dark/system and persists the choice to `localStorage["plan-viewer:theme"]`.
- Test coverage target: >=80%
- All tests must pass

## Success Criteria

- All tests passing
- Test coverage >=80%
- A real Claude plan from the watched directory renders with correct typography, tables, task lists, and code blocks in both themes.
- Long plans are scannable: every section collapses and expands from its heading, and collapsed content remains in the DOM.
- No component other than DocumentView touches the document container (verifiable by review/grep).
