---
status: completed
title: Scaffold, config loader, and read-only files API
type: backend
complexity: medium
dependencies: []
---

# Task 1: Scaffold, config loader, and read-only files API

## Overview

Bootstrap the single-package project (Bun + Hono server, React + Vite client skeleton, shared types) and deliver the complete server half: a config loader for `plan-viewer.config.json` and the two read-only API endpoints that list and serve Markdown files from the watched directory. This is the foundation every other task builds on — after it, `bun run dev` starts a working server and the API contract is frozen for the frontend.

<critical>
- ALWAYS READ the PRD and TechSpec before starting
- REFERENCE TECHSPEC for implementation details — do not duplicate here
- FOCUS ON "WHAT" — describe what needs to be accomplished, not how
- MINIMIZE CODE — show code only to illustrate current structure or problem areas
- TESTS REQUIRED — every task MUST include tests in deliverables
</critical>

<requirements>
1. The repository MUST follow the single-package layout from ADR-007: `src/server/`, `src/client/`, `src/shared/`, one `package.json`, with `tsconfig.json` paths exposing `@shared/*` to both halves.
2. `bun run dev` MUST start the Bun + Hono server and the Vite dev server with `/api/*` proxied to Bun; `bun run start` MUST serve the production Vite build from `dist/client` (ADR-005).
3. The server MUST read `plan-viewer.config.json` (shape `{ "directories": ["/abs/path"] }`) at startup and use `directories[0]` only (ADR-003, ADR-004). A missing or malformed config MUST NOT crash the server.
4. `GET /api/files` MUST return `200 { directory, files: PlanFileMeta[] }` listing only `*.md` files sorted by `mtimeMs` descending; when no directory is configured it MUST return `200 { error: "no-directory-configured" }` as a UI state, not a failure.
5. `GET /api/files/:name` MUST return `200 PlanFileContent` (raw Markdown + mtime); it MUST return `400` when `:name` is not a plain `*.md` basename or resolves outside the configured directory, and `404` when the file does not exist.
6. The server MUST be read-only with respect to the watched directory — no write, rename, or delete code paths may exist.
7. `src/shared/types.ts` MUST define `PlanFileMeta` and `PlanFileContent` exactly as specified in the TechSpec "Core Interfaces" section.
8. The server SHOULD emit structured console logging: startup config summary, per-request line, and path-validation rejections including the offending input (TechSpec "Monitoring and Observability").
</requirements>

## Subtasks

- [x] 1.1 Scaffold the single package: `package.json` with `dev`/`start`/`test` scripts, `tsconfig.json` with `@shared/*` paths, Vite config rooted at `src/client`, and a stub React page that the Hono server serves.
- [x] 1.2 Define the shared API payload types (`PlanFileMeta`, `PlanFileContent`) in `src/shared/types.ts`.
- [x] 1.3 Implement the config loader: parse `plan-viewer.config.json`, expose `directories[0]`, and degrade missing/invalid config to a structured "no directory configured" state.
- [x] 1.4 Implement `GET /api/files` with `*.md` filtering and `mtimeMs` descending sort.
- [x] 1.5 Implement `GET /api/files/:name` with basename + resolved-path validation rejecting traversal, absolute paths, encoded separators, and non-`.md` names.
- [x] 1.6 Add structured console logging for startup, requests, and validation rejections.
- [x] 1.7 Write the `bun test` server suite against real temp directories (`fs.mkdtemp`), covering config states, listing/sort, validation, and error codes.

## Implementation Details

Greenfield — every file is created from scratch. Follow the TechSpec "System Architecture → Server" and "API Endpoints" sections for the component responsibilities and response contracts, and the "Development Sequencing" steps 1–2 for scope. The path-validation guarantee lives in application code so it is explicit and testable (see ADR-005, Deno alternative rationale).

### Relevant Files

- `package.json` — single package with `dev`, `start`, and `test` scripts (create)
- `tsconfig.json` — `@shared/*` path mapping for both halves (create)
- `vite.config.ts` — Vite rooted at `src/client`, dev proxy for `/api/*` (create)
- `plan-viewer.config.json` — local config consumed by the loader (create; sample finalized in task_04)
- `src/server/index.ts` — Hono app entry: API routes + static serving of `dist/client` (create)
- `src/server/config.ts` — config loader with graceful failure (create)
- `src/server/files.ts` — directory listing, file reading, path validation (create)
- `src/shared/types.ts` — `PlanFileMeta`, `PlanFileContent` (create)
- `src/server/*.test.ts` — `bun test` suites for config, listing, and validation (create)
- `src/client/index.html`, `src/client/main.tsx` — stub page proving the dev/prod serving path (create)

### Dependent Files

- `src/client/**` (tasks 02–04) — the entire frontend consumes `/api/files` and `/api/files/:name` and imports `@shared/types`; the contracts frozen here cannot change without touching them.

### Related ADRs

- [ADR-003: Watched directories via config file](adrs/adr-003.md) — config format and validation responsibility
- [ADR-004: MVP scope — single directory first](adrs/adr-004.md) — server reads `directories[0]` only
- [ADR-005: Runtime and server — Bun + Hono single process](adrs/adr-005.md) — runtime, framework, serving model
- [ADR-007: Single-package layout](adrs/adr-007.md) — repository structure and shared types

## Deliverables

- Running scaffold: `bun run dev` (Vite + API proxy) and `bun run start` (production serving) both work.
- Config loader with structured no-directory-configured degradation.
- `GET /api/files` and `GET /api/files/:name` implemented per the TechSpec contract, with path validation.
- `src/shared/types.ts` with the API payload types.
- Unit tests with 80%+ coverage **(REQUIRED)**
- Integration tests for the API endpoints against real temp directories **(REQUIRED)**

## Tests

- Unit tests:
  - [x] Config loader: valid file returns the first directory; missing file yields the no-directory-configured state; malformed JSON yields the same state without throwing.
  - [x] Listing: a temp dir with `a.md` (older) and `b.md` (newer) returns both sorted `mtimeMs` descending; `.txt` and extensionless files are excluded.
  - [x] Path validation rejects: `../escape.md`, `/etc/passwd`, `..%2Fescape.md`, `sub/dir.md`, and `notes.txt` — each with `400`.
- Integration tests:
  - [x] `GET /api/files` with no config returns `200 { error: "no-directory-configured" }`.
  - [x] `GET /api/files` against a populated temp dir returns `directory` and the sorted `files` array.
  - [x] `GET /api/files/plan.md` returns the exact raw Markdown content and the file's `mtimeMs`.
  - [x] `GET /api/files/missing.md` returns `404`.
- Test coverage target: >=80%
- All tests must pass

## Success Criteria

- All tests passing
- Test coverage >=80%
- `bun run dev` serves the stub page and proxies `/api/*`; `bun run start` serves the production build.
- No request can read a file outside the configured directory (validated by the traversal test matrix).
- The API responses match the TechSpec contract exactly, enabling frontend tasks to start from `@shared/types` alone.
