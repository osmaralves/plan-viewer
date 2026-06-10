# TechSpec: Plan Viewer

## Executive Summary

Plan Viewer is a single-package local web app: a **Bun + Hono** server exposing a two-endpoint read-only API over the configured plans directory, and a **React + Vite** client that parses Markdown with the **unified/remark** pipeline, wraps each heading into a collapsible `<section>`, and layers selection-anchored comments on top using the CSS Custom Highlight API. Comments live entirely in `localStorage`, keyed by file path + mtime, and feed a one-click clipboard export that assembles a revision prompt. There is no database, no build step for the server, and no write path to the watched files.

The primary trade-off: the rendered document is injected as a sanitized HTML string into a container React does not re-render, rather than as a React component tree. This guarantees the stable DOM that text selections, Ranges, and painted highlights require, at the cost of imperative (effect-based) wiring for section collapse and selection listeners instead of idiomatic declarative React.

## System Architecture

### Component Overview

**Server (`src/server/`)** — one Bun process, three responsibilities:

- **Config loader** — reads `plan-viewer.config.json` at startup; exposes `directories[0]` (MVP, per ADR-004). Missing/invalid config does not crash the server; the API reports a structured error so the UI can show the "no directory configured" state.
- **Plans API** — lists `*.md` files with mtimes, returns a file's raw Markdown + mtime. Validates every requested name against the configured directory (no traversal, basenames only).
- **Static serving** — serves the Vite production build from `dist/client`. In dev, Vite's server proxies `/api/*` to Bun.

**Client (`src/client/`)** — React app, four units:

- **FileListPane** — fetches the file list, sorts newest-first, shows name + relative modified time, drives selection.
- **DocumentView** — fetches raw Markdown, runs the unified pipeline (`remark-parse` → `remark-gfm` → `remark-rehype` → `rehypeSections` (custom) → `rehype-sanitize` → `rehype-stringify`), injects the HTML once per file version. Owns collapse state (applied as a class per section, never unmounting — keeps comment Ranges valid) and the selection listener that raises the floating "Add comment" button.
- **CommentSystem** — `useComments` store backed by `localStorage` keyed by `path::mtimeMs`; stale keys for the same path are purged on load (ADR-002). Paints highlights via `CSS.highlights`. Renders the CommentDrawer (list, delete, jump-to-anchor via scroll).
- **PromptBuilder** — pure function from `Comment[]` → formatted revision prompt string; copy button calls `navigator.clipboard.writeText` and confirms.

**Shared (`src/shared/`)** — TypeScript types for API payloads and the comment model, imported by both halves.

Data flow: FileListPane → (file name) → DocumentView → (rendered sections + selections) → CommentSystem → (comments) → PromptBuilder → clipboard.

## Implementation Design

### Core Interfaces

```typescript
// src/shared/types.ts
export interface PlanFileMeta {
  name: string;        // basename, e.g. "auth-refactor.md"
  mtimeMs: number;
}

export interface PlanFileContent extends PlanFileMeta {
  markdown: string;    // raw file content
}

export interface Comment {
  id: string;          // crypto.randomUUID()
  fileKey: string;     // `${name}::${mtimeMs}` — version scoping (ADR-002)
  heading: string;     // nearest section heading text ("" if before first heading)
  quote: string;       // exact selected text
  occurrence: number;  // Nth occurrence of quote within the section, for re-anchoring
  note: string;
  createdAt: string;   // ISO timestamp
}
```

```typescript
// src/client/comments/useComments.ts — store contract
export interface CommentStore {
  comments: Comment[];                       // for the currently open file version
  add(anchor: { heading: string; quote: string; occurrence: number }, note: string): void;
  remove(id: string): void;
  clear(): void;
}
// Errors: localStorage quota/parse failures degrade to an empty in-memory store; never crash the view.
```

Highlight re-anchoring after reload: find the `occurrence`-th index of `quote` in the section's `textContent`, rebuild a `Range`, register it in `CSS.highlights`. Same mtime ⇒ same text, so this is exact, not fuzzy; on a miss the highlight is skipped but the comment (heading/quote/note) is intact — export never depends on painting.

### Data Models

- **Config** — `plan-viewer.config.json`: `{ "directories": ["/abs/path"] }` (ADR-003). MVP reads index 0.
- **Comment storage** — `localStorage["plan-viewer:comments:" + fileKey]` → `Comment[]`. On opening a file, every key for the same `name` with a different `mtimeMs` is deleted.
- **Theme** — `localStorage["plan-viewer:theme"]` → `"light" | "dark" | "system"` (default `"system"`, via `prefers-color-scheme`).

### API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/files` | List Markdown files in the watched directory |
| GET | `/api/files/:name` | Raw content + mtime of one file |

- `GET /api/files` → `200 { directory: string, files: PlanFileMeta[] }`, sorted `mtimeMs` desc. Config missing/invalid → `200 { error: "no-directory-configured" }` (a UI state, not a failure).
- `GET /api/files/:name` → `200 PlanFileContent`. `400` if `:name` is not a plain `*.md` basename or resolves outside the configured directory; `404` if absent.

Revision prompt format (PromptBuilder output):

```text
Please revise the plan "<name>" based on this feedback:

1. In section "<heading>":
   > <quote>
   <note>

2. ...
```

## Integration Points

None — the app is fully local with no external services. (Clipboard access uses the standard browser API; `localhost` is a secure context, so no permission issues.)

## Impact Analysis

| Component | Impact Type | Description and Risk | Required Action |
|-----------|-------------|---------------------|-----------------|
| Entire codebase | new | Greenfield build; no existing code at risk | Scaffold per ADR-007 |
| Watched plans directory | read-only dependency | Tool reads user files; risk of path traversal exposing other files | Basename + resolved-path validation, unit-tested |
| User's browser localStorage | new | Comment data loss if storage cleared; acceptable per ADR-002 (ephemeral by design) | Communicate version-scoping in UI |

## Testing Approach

### Unit Tests

- **Server (`bun test`)**: config loading (valid / missing / malformed), file listing + sort order, path validation (traversal attempts: `../`, absolute paths, non-`.md`, encoded separators), 404/400 behavior. Filesystem boundary: real temp dirs (`fs.mkdtemp`), no mocks.
- **Client pure logic (Vitest)**: `rehypeSections` plugin output (section wrapping, slugs, nesting), prompt assembly from `Comment[]` (ordering, empty-note, special characters in quotes), comment-store version purge (stale `fileKey` cleanup).

### Integration Tests

- **Component (Vitest + React Testing Library + jsdom)**: FileListPane render/sort/empty states; CommentDrawer add/remove flow against a stubbed store; copy button calls a mocked `navigator.clipboard.writeText` with the exact expected prompt string.
- Selection → Range → CSS Custom Highlight painting is **manually verified** (jsdom does not implement `CSS.highlights`); the logic around it (anchor capture, re-anchoring math) is pure and unit-tested.

## Development Sequencing

### Build Order

1. **Scaffold** — package.json, tsconfig (+`@shared/*` paths), Vite config, Hono server skeleton serving a stub page; `dev` and `start` scripts. No dependencies.
2. **Config + files API** — config loader, `/api/files`, `/api/files/:name`, path validation, server tests. Depends on 1.
3. **FileListPane** — list UI, sorting, empty states, file selection state. Depends on 2.
4. **Markdown pipeline + DocumentView** — unified pipeline, `rehypeSections`, sanitization, injection, collapse/expand. Depends on 2 (content endpoint); renders alongside 3.
5. **Theming + layout** — three-pane shell, light/dark with OS preference + toggle. Depends on 3 and 4 (styles their elements).
6. **CommentSystem** — selection listener, floating button, comment creation, `useComments` + localStorage version scoping, highlight painting, drawer. Depends on 4 (stable section DOM).
7. **PromptBuilder + copy** — prompt assembly, clipboard, confirmation toast. Depends on 6.
8. **Polish pass** — remaining empty states ("no comments yet"), sample config, README. Depends on 3–7.

### Technical Dependencies

- Bun installed locally (only infrastructure requirement).
- Browser with CSS Custom Highlight API (all evergreen browsers, 2026).

## Monitoring and Observability

Minimal, fitting a local single-user tool: structured `console` logging on the server (startup config summary, per-request line, path-validation rejections with the offending input). No metrics or alerting. Client errors surface in the UI (error states) rather than silently logging.

## Technical Considerations

### Key Decisions

- **Bun + Hono single process** — native TS, no build step, built-in test runner; gave up Node's larger ecosystem (ADR-005).
- **Client-side unified/remark with string injection** — keeps parse → section-wrap → sanitize → anchor cohesive and the DOM stable for selections; gave up idiomatic React rendering of the document (ADR-006).
- **Single package, `src/server`/`src/client`/`src/shared`** — one install, shared types; gave up hard package boundaries (ADR-007).
- **Exact-match re-anchoring (quote + occurrence within section)** — sufficient because comments only exist for an unchanged mtime; rejected DOM-offset serialization (fragile) and fuzzy matching (explicitly out of scope per ADR-002).

### Known Risks

- **Selection UX on rendered content** (PRD risk): selections spanning collapsed-section boundaries or block elements may produce awkward quotes. Mitigation: normalize the captured quote from `Range.toString()`; clamp selections to a single section in v1 if cross-section proves fiddly. Prototype early (step 6 starts with a spike).
- **jsdom can't test highlight painting**: covered by keeping painting a thin layer over tested pure logic, plus manual verification against real plans.
- **React vs. raw-DOM boundary leaks**: all document-DOM access confined to `DocumentView` effects; reviews enforce that nothing else touches that container.

## Architecture Decision Records

- [ADR-001: Product approach — Minimal Review Surface](adrs/adr-001.md) — Build the smallest viewer+annotate+copy loop.
- [ADR-002: Comment model — text-selection anchoring, file-version scoped](adrs/adr-002.md) — Comments anchor to selections and clear when the file changes.
- [ADR-003: Watched directories via config file](adrs/adr-003.md) — Directories come from `plan-viewer.config.json`.
- [ADR-004: MVP scope — single directory first](adrs/adr-004.md) — One directory in MVP; multi-dir and auto-reload in Phase 2.
- [ADR-005: Runtime and server — Bun + Hono single process](adrs/adr-005.md) — One Bun process serves API and static frontend.
- [ADR-006: Frontend — React + Vite with client-side unified/remark rendering](adrs/adr-006.md) — Client-side pipeline with section-wrapping rehype plugin and a React-stable document container.
- [ADR-007: Single-package layout](adrs/adr-007.md) — `src/server` + `src/client` + `src/shared` in one package.
