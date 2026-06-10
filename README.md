# Plan Viewer

A local web app for reviewing Claude-generated plan documents and feeding
revisions back to the AI. It lists a watched directory's Markdown files
newest-first, renders the selected plan with collapsible sections, lets you
select text to attach inline comments, and copies all your comments as a
ready-made revision prompt with one click.

It is a **Minimal Review Surface**: read → comment → copy feedback → paste back
into Claude. Nothing more.

## Requirements

- [Bun](https://bun.sh) installed locally (the only infrastructure requirement).
- An evergreen browser (Chrome, Edge, Firefox, Safari) — comment highlights use
  the CSS Custom Highlight API.

## Install

```bash
bun install
```

## Configuration

Plan Viewer reads `plan-viewer.config.json` in the project root at startup:

```json
{
  "directories": ["/absolute/path/to/your/plans"]
}
```

- `directories` is a list of absolute paths; the MVP reads the **first** entry.
- Point it at the directory where your Claude plans live (for example
  `~/.claude/plans`, written as an absolute path).
- If the file is missing or invalid, the app does not crash — it shows a
  "No directory configured" state until you fix the config.

## Usage

Development (hot-reloading server + Vite client):

```bash
bun run dev
```

Production (builds the client, then serves API + static build from one Bun
process):

```bash
bun run start
```

Then open the URL printed in the terminal, pick a plan from the list, read it,
select text to add comments, and click **Copy revision prompt** to put the
assembled feedback on your clipboard — ready to paste into Claude.

## How comments work (read this)

Comments are anchored to the exact text you select and stored in your browser's
`localStorage`, scoped to a specific **file version** (file name + last-modified
time).

- They survive page reloads and switching between files.
- They are **automatically cleared when the plan is regenerated** (its
  modified time changes). Plan Viewer does not try to re-attach comments to
  rewritten text.

**Copy your revision prompt before you regenerate the plan.** Once Claude
rewrites the file, the comments for the old version are gone — that is by
design (the quoted text and headings in your copied prompt are what Claude
needs anyway).

## Testing

```bash
bun run test            # server (bun test) + client (vitest)
bun run test:coverage   # client coverage report
```
