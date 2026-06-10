# PRD: Plan Viewer

## Overview

Plan Viewer is a lightweight local web app for reviewing AI-generated plan
documents. Claude Code writes plans as Markdown files to disk; reading and
critiquing them in a raw editor or terminal is awkward, and there is no
structured way to send point-specific feedback back to the AI.

Plan Viewer watches a configured directory of Markdown files, lists them sorted
by most recently modified, and renders the selected file in a clean, readable
browser view with collapsible sections. The reviewer selects any passage to
attach an inline comment, then clicks one button to copy all comments — each
with its quoted source context — as a ready-to-paste revision request for
Claude.

- **What problem it solves:** reviewing AI plans and feeding back precise revisions is slow and unstructured.
- **Who it is for:** a developer who uses Claude Code and reviews its generated plans (initially the author, single local user).
- **Why it is valuable:** turns ad-hoc prose feedback into a fast, anchored, copy-once review loop that no existing markdown viewer offers.

## Goals

- Let the user open and read any plan in a watched directory within seconds of it being written.
- Make long plans scannable through collapsible sections.
- Capture point-specific feedback by selecting text and commenting.
- Produce a single, paste-ready revision prompt from all comments in one click.
- Keep the tool lightweight, local, and zero-friction (no accounts, no database, no cloud).
- **Timeline:** MVP usable for the author's daily plan reviews as the first milestone.

## User Stories

**Primary persona — Plan Reviewer (the developer using Claude Code):**

- As a reviewer, I want to see my plans listed newest-first so I can jump to the one Claude just generated.
- As a reviewer, I want to read a plan in a clean, formatted view so it is easier to absorb than raw Markdown.
- As a reviewer, I want to collapse and expand sections so I can scan a long plan and focus on one part.
- As a reviewer, I want to select a passage and write a comment on it so my feedback is anchored to a specific point.
- As a reviewer, I want to copy all my comments as a single revision prompt so I can paste it back to Claude and ask for changes.
- As a reviewer, I want to point the tool at whichever directory holds my plans by editing a config file.

**Edge cases:**

- As a reviewer, when a plan is regenerated, I want stale comments cleared so I am not misled by feedback anchored to text that no longer exists.

## Core Features

**1. Watched-directory file list (MVP).**
Reads a directory from a config file and lists its Markdown files sorted by
last-modified (newest first), showing filename and modified time. Selecting an
entry opens it.

**2. Clean Markdown rendering (MVP).**
Renders the selected file as readable, well-typographed content (headings,
lists, code blocks, tables, task lists).

**3. Collapsible sections (MVP).**
Sections are collapsible/expandable by heading so long plans can be scanned as
an outline and drilled into.

**4. Select-text inline comments (MVP).**
Selecting any text creates a comment anchored to that selection; comments appear
in a side drawer aligned to the document. Comments are session-scoped and
auto-cleared when the underlying file changes.

**5. Copy as revision prompt (MVP).**
One button assembles every comment into a single, formatted revision request —
each item including its section heading, the quoted source passage, and the
user's note — copied to the clipboard, ready to paste back to Claude.

**6. Multiple watched directories (Phase 2).**
The config file lists several directories; the UI lets the user switch between
them.

**7. Live auto-reload (Phase 2).**
The list and the open document update automatically when files change on disk.

**Feature interaction:** the file list feeds the renderer; the renderer hosts
selections that create comments; comments feed the copy-prompt action. Each
feature is independently useful and layered.

## User Experience

- **First contact:** the user edits the config file to point at their plans directory and launches the tool, which opens in the browser.
- **Primary flow:** open tool → see newest plan at top of list → click it → read the rendered plan, collapsing sections to scan → select a passage → a floating "Add comment" button appears → type a note → repeat → click "Copy revision prompt" → paste into Claude and ask for changes.
- **UI/UX considerations:** three-pane layout (file list, document, comment drawer); clean readable typography; obvious collapse affordances on headings; light + dark themes following the OS preference with a manual toggle; a prominent copy button with clear confirmation that the clipboard was populated.
- **Onboarding/discoverability:** a sample/default config and clear empty states ("no directory configured", "no files found", "no comments yet").

## High-Level Technical Constraints

- Runs **locally**; reads Markdown files from the local filesystem. No cloud, accounts, or external services required.
- **Read-only** with respect to plan files — the tool never modifies the watched Markdown.
- No server-side datastore; comments live in the browser and are scoped to a file version.
- Reads its watched directories from an editable local config file.
- File reads are restricted to the configured directories.

## Non-Goals (Out of Scope)

- Editing or saving Markdown back to disk (the tool is a viewer, not an editor).
- Re-anchoring comments onto regenerated text, or long-term comment history.
- Multi-user collaboration, sharing, accounts, or hosting on a remote server.
- Direct integration that sends feedback to Claude automatically (the user copies and pastes).
- Multiple watched directories and live auto-reload in the MVP (deferred to Phase 2).
- Rendering extras such as Mermaid/diagram/math support (revisit only if needed).

## Phased Rollout Plan

### MVP (Phase 1)

- Single watched directory from a config file.
- File list sorted by last-modified.
- Clean rendering with collapsible sections and light/dark theme.
- Select-text inline comments, scoped to the file version.
- Copy-all-comments as a ready-made revision prompt with quoted context.
- **Success criteria to proceed:** the user can review a real Claude plan end-to-end and paste useful feedback back into Claude faster than their current workflow.

### Phase 2

- Multiple watched directories managed via the config file, switchable in the UI.
- Live auto-reload of the list and open document on filesystem changes.
- New-plan indicator.
- **Success criteria to proceed:** the user comfortably monitors several plan directories without manual refresh.

### Phase 3

- Quality-of-life: search/filter across plans, richer comment drawer (reorder/edit/jump-to-anchor).
- **Long-term success:** Plan Viewer is the user's default surface for reviewing AI plans.

## Success Metrics

- Time from a plan being generated to the user having pasted feedback back to Claude (faster than the prior raw-file workflow).
- Number of plans reviewed through the tool.
- Comments captured per review session and reliable one-click copy.
- Subjective readability/usefulness — the user prefers it over reading raw Markdown.

## Risks and Mitigations

- **Low differentiation vs. existing read-only viewers** → lean on the unique annotation + copy-feedback loop as the core value; keep the viewer simple.
- **Comments lost if the plan regenerates before copying** → make the copy action prominent and fast; clearly communicate that comments are scoped to the current file version so the user copies before regenerating.
- **Comment selection feels fiddly on rendered content** → keep rendering stable and selection-to-comment interaction obvious and forgiving.
- **Single-user/personal tool with limited reach** → acceptable; scope is intentionally a personal productivity tool, not a product launch.

## Architecture Decision Records

- [ADR-001: Product approach — Minimal Review Surface](adrs/adr-001.md) — Build the smallest viewer+annotate+copy loop rather than a full workspace or editor.
- [ADR-002: Comment model — text-selection anchoring, file-version scoped](adrs/adr-002.md) — Comments attach to selected text and are auto-cleared when the file changes.
- [ADR-003: Watched directories via config file](adrs/adr-003.md) — Directories are configured in an editable file, not a UI or launch flag.
- [ADR-004: MVP scope — single directory first](adrs/adr-004.md) — Ship the loop for one directory before adding multi-directory and auto-reload.

## Open Questions

- Exact visual density/typography of the reading view — to be refined during design.
- Whether the generated revision prompt needs any per-plan customization (e.g. addressing the plan by title vs. filename).
