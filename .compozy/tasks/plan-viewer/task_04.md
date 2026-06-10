---
status: completed
title: Revision prompt export, copy-to-clipboard, and final polish
type: frontend
complexity: medium
dependencies:
  - task_03
---

# Task 4: Revision prompt export, copy-to-clipboard, and final polish

## Overview

Close the review loop: assemble every comment into the formatted revision prompt and copy it to the clipboard in one click with clear confirmation — the action the whole product exists for. Then finish the MVP polish pass: remaining empty states, the sample config, and the README, so the tool is usable end-to-end by a fresh checkout.

<critical>
- ALWAYS READ the PRD and TechSpec before starting
- REFERENCE TECHSPEC for implementation details — do not duplicate here
- FOCUS ON "WHAT" — describe what needs to be accomplished, not how
- MINIMIZE CODE — show code only to illustrate current structure or problem areas
- TESTS REQUIRED — every task MUST include tests in deliverables
</critical>

<requirements>
1. PromptBuilder MUST be a pure function from `Comment[]` to the revision prompt string, following the exact format in the TechSpec "API Endpoints" section (numbered items, section heading, block-quoted passage, note), addressing the plan by file name.
2. The copy button MUST call `navigator.clipboard.writeText` with the assembled prompt and show a clear confirmation that the clipboard was populated (PRD UX requirement); it MUST be prominent in the UI.
3. The copy action MUST work from comment data alone — it MUST NOT depend on highlights being painted (ADR-002 / TechSpec re-anchoring note).
4. The button SHOULD be disabled or hidden when there are no comments, and the drawer MUST show a "no comments yet" empty state.
5. The repository MUST ship a sample `plan-viewer.config.json` and a README covering install, configuration, `dev`/`start` usage, and the version-scoped comment behavior (comments clear when a plan is regenerated — copy before regenerating).
6. All PRD MVP empty states MUST be present and styled: "no directory configured", "no files found", "no comments yet".
</requirements>

## Subtasks

- [x] 4.1 Implement the pure PromptBuilder: ordering, numbering, heading/quote/note formatting, plan-name salutation, and edge handling (empty note, multi-line quotes, special characters).
- [x] 4.2 Add the prominent "Copy revision prompt" button with clipboard write and visible confirmation (toast/confirmation state), disabled when no comments exist.
- [x] 4.3 Add the "no comments yet" drawer empty state and sweep the remaining MVP empty states for consistency.
- [x] 4.4 Write the sample config and README (install, config, run, comment-lifetime caveat).
- [x] 4.5 Run the end-to-end MVP acceptance check from the PRD: review a real Claude plan, comment, copy, and paste the prompt back to Claude.

## Implementation Details

PromptBuilder is pure string assembly under `src/client/prompt/`; the copy affordance lives with the CommentDrawer from task 03. Clipboard access needs no permission handling — `localhost` is a secure context (TechSpec "Integration Points"). Reference the TechSpec prompt-format block verbatim rather than restating it.

### Relevant Files

- `src/client/prompt/buildPrompt.ts` — pure `Comment[]` → prompt string (create)
- `src/client/prompt/CopyButton.tsx` — clipboard write + confirmation + disabled state (create)
- `src/client/prompt/*.test.{ts,tsx}` — Vitest + RTL suites (create)
- `plan-viewer.config.json` — finalized sample config (modify)
- `README.md` — setup, configuration, usage, comment-lifetime caveat (create)

### Dependent Files

- `src/client/comments/CommentDrawer.tsx` — hosts the copy button and the "no comments yet" empty state (modify)
- `src/client/comments/useComments.ts` — source of the `Comment[]` fed to PromptBuilder.
- `src/client/FileListPane.tsx` — empty-state consistency sweep may touch its copy/styling (modify)

### Related ADRs

- [ADR-001: Product approach — Minimal Review Surface](adrs/adr-001.md) — copy-prompt is the final layer of the minimal loop
- [ADR-002: Comment model — text-selection anchoring, file-version scoped](adrs/adr-002.md) — export independence from painting; copy-before-regenerate messaging

## Deliverables

- Pure PromptBuilder producing the TechSpec-specified prompt format.
- Prominent copy button with clipboard integration and confirmation feedback.
- "No comments yet" empty state and consistent MVP empty-state sweep.
- Sample `plan-viewer.config.json` and README.
- Unit tests with 80%+ coverage **(REQUIRED)**
- Integration tests for the copy flow with a mocked clipboard **(REQUIRED)**

## Tests

- Unit tests (Vitest):
  - [x] Three comments produce a prompt with items numbered 1–3 in comment order, each containing its section heading, block-quoted passage, and note.
  - [x] The prompt opens by addressing the plan's file name per the TechSpec format.
  - [x] A comment with an empty note renders its quote without a dangling blank note line.
  - [x] Quotes containing `>`, backticks, and newlines survive into the prompt without breaking the block-quote structure.
  - [x] A comment with an empty heading (content before the first heading) renders a sensible section reference.
- Integration tests (Vitest + React Testing Library + jsdom):
  - [x] Clicking the copy button calls a mocked `navigator.clipboard.writeText` exactly once with the exact expected prompt string.
  - [x] After a successful copy, the confirmation feedback appears.
  - [x] With zero comments the button is disabled and the drawer shows "no comments yet".
- Test coverage target: >=80%
- All tests must pass

## Success Criteria

- All tests passing
- Test coverage >=80%
- PRD MVP acceptance met: a real Claude plan reviewed end-to-end — open, read, comment, one-click copy, paste into Claude — faster than the raw-file workflow.
- A fresh checkout following only the README reaches a working app pointed at the user's plans directory.
- All three MVP empty states render correctly.
