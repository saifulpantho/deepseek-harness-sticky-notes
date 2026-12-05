<p align="center">
  <img src="assets/banner.svg" alt="Sticky Notes &amp; Project Tasks for DeepSeek Harness" width="900">
</p>

# Sticky Notes & Project Tasks for DeepSeek Harness

<p align="center">
  <b>A right-docked Markdown notes and task panel for <a href="https://github.com/deepseek-ai/deepseek-harness">DeepSeek Harness</a> (DSH) — local-first, CSV-backed, and safe to let an AI write to.</b>
</p>

<p align="center">
  <img alt="License: GPL-2.0" src="https://img.shields.io/badge/license-GPL--2.0-blue.svg">
  <img alt="DeepSeek Harness 0.2.2-rc.5+" src="https://img.shields.io/badge/DeepSeek%20Harness-0.2.2--rc.5%2B-4f46e5.svg">
  <img alt="Node 20 or newer" src="https://img.shields.io/badge/node-%E2%89%A520-339933.svg">
  <img alt="Tests passing" src="https://img.shields.io/badge/tests-passing-2ea44f.svg">
  <img alt="Local-first" src="https://img.shields.io/badge/data-local--first-8b5cf6.svg">
  <img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg">
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#installation">Install</a> ·
  <a href="#usage">Usage</a> ·
  <a href="#configuration">Configuration</a> ·
  <a href="#data--privacy">Privacy</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="#contributing">Contributing</a>
</p>

---

## Overview

**sticky-notes** is a DeepSeek Harness plugin that adds a sticky-note and task board to the DSH
sidebar. Capture notes and project tasks in Markdown, give them due dates and one of five paper
priority tiers, and keep everything in a single human-readable CSV you own.

It is built for people who work **alongside an AI agent**: the panel is a normal UI you drive
yourself, while the bundled `sticky_notes_*` tools let the model read and propose changes — behind
an approval gate you control.

- **Local-first.** Your notes live in one CSV on your disk. No account, no telemetry, no server.
- **Human-readable storage.** Open the file in Excel, Numbers, or a text editor. Diff it. Back it up.
- **Cloud-folder friendly.** Point the CSV at Google Drive, OneDrive, or Dropbox to sync devices.
- **AI-aware, not AI-controlled.** Every AI write can be staged as a draft for your approval.

> **Keywords:** DeepSeek Harness plugin · DSH plugin · AI agent notes · Markdown sticky notes ·
> CSV task manager · local-first notes · offline task board · sidebar notes panel for DSH.

---

## Features

### Notes and tasks that stay out of your way

- **Right-docked panel + left-sidebar toggle.** A dedicated right-sidebar tab, opened from a
  keyboard shortcut or the sidebar button.
- **Unified composer** for notes *and* tasks, with an optional `YYYY-MM-DD` due date and
  Overdue / Today badges.
- **Five paper priority tiers** — Critical (canary yellow, pinned with a pushpin),
  High (soft coral), Normal (warm peach), Low (pale sky), Subtle (soft lavender) — in both light
  and dark themes.
- **Projects, accordions, and a focused project drawer** for boards with more than a few items.
- **Month filter, date sorting, and `All / Tasks / Notes` segments**, applied consistently in both
  the main board and the project drawer.

### Storage you can trust

- **One Master CSV** — strict RFC 4180, UTF-8 with BOM, CRLF line endings, 16 documented columns.
- **Atomic writes** — every save goes to a temp file and is renamed into place, with retry and
  backoff for locked files.
- **Rolling snapshots** — the last 15 versions are kept in `.backups/`.
- **Crash- and sync-resistant** — a journal cache, SHA-256 change detection, a debounced directory
  watcher, and tombstone-based deletes mean a torn cloud write or an emptied file cannot silently
  erase your board.
- **Legacy migration** — one-time import from the v0.2 `.md` folder layout and from the old
  `localStorage` store.

### Safe AI collaboration

- **Approval gate.** By default the model cannot touch `sticky-notes.csv`. It stages a *Pending AI
  Draft* in the panel; you review, edit, and click **Approve & Save**.
- **Direct mode with a chat prompt.** Prefer speed? Switch it off and each AI write asks for
  confirmation in the conversation instead.
- **Block background and subagent writes** so scheduled, background, or delegated runs cannot inject
  notes behind your back.
- **Bidirectional chat bridge** — insert a note into the chat composer, send open tasks with project
  and due-date context, or save a chat message / highlighted snippet straight to the board.

### Keyboard-first

| Shortcut | Action |
| --- | --- |
| `Ctrl+Shift+N` / `Cmd+Shift+N` | Open the panel and focus the composer |
| `Alt+Shift+N` (configurable) | Secondary shortcut, for browsers that reserve `Ctrl+Shift+N` |
| `Ctrl+Enter` | Add the current note or task |
| `Escape` | Close settings, the project drawer, or the overlay |

Shortcuts require at least one modifier and are ignored while you are typing in a text field, so
they never swallow a character.

### Internationalised

English and Simplified Chinese UI strings ship in the box. The plugin icon, title, and description
are localised for the DSH plugin list.

---

## Installation

**sticky-notes** is distributed as a DSH bundle. DSH installs bundles from a **local package
directory**, so you clone the repository and point DSH at the folder.

### 1. Get the code

```sh
git clone https://github.com/Saifulpantho/deepseek-harness-sticky-notes.git
```

Or download and unzip the repository — the package root is the repository root, so no subfolder
hunting is needed.

### 2. Add it to DSH

Open **Plugins → Add plugin**, then select the folder you just cloned (the one containing
`package.json`).

### 3. Verify

Open a new session and confirm the **Sticky Notes** row in **Plugins**, then press
`Ctrl+Shift+N` (`Cmd+Shift+N` on macOS). The panel should slide in on the right.

### Requirements

| Requirement | Version |
| --- | --- |
| DeepSeek Harness | `>= 0.2.2-rc.5` and `< 0.3.0` (declared in `engines.dsh`) |
| Node.js | Only needed to run the test suite (Node 20+) — the plugin itself has no runtime dependencies |

### Updating

```sh
git pull
```

Then reload DSH. Because DSH links a local install, the plugin picks up the new files directly.

### Uninstalling

Remove the plugin from **Plugins**, then optionally delete the data folder shown below. Removing
the plugin never deletes your notes.

---

## Usage

### The panel

Create notes and tasks from the composer, drag nothing, and use the `All / Tasks / Notes` segments
and the month dropdown to narrow the board. Each card supports editing, starring, converting between
note and task, completing, and deleting.

### The `/note` command

Capture a note or task from chat without invoking the model:

```
/note !critical [Backend] Rotate staging keys
/note task @2026-11-30 !high [Frontend] Fix dark-mode contrast
/note list Backend
```

Syntax: `/note [task|note] [@YYYY-MM-DD] [critical|!high|!normal|!low|!subtle] [*] [Project] <text>`

### Agent tools

| Tool | Purpose |
| --- | --- |
| `sticky_notes_list` | Read notes and tasks; filter by kind, project, importance, completion, star, due date, month, or keyword |
| `sticky_notes_add` | Propose a new note or task |
| `sticky_notes_update` | Propose an edit, due-date change, completion toggle, or note/task conversion |
| `sticky_notes_delete` | Propose a deletion |

Each mutating tool honours the approval setting described above.

### Export

Export the current project (or everything) as CSV — **Export All**, **Export Tasks Only**, or
**Export Notes Only**. Exported files are neutralised against spreadsheet formula injection; the
stored Master CSV is left byte-faithful.

---

## Configuration

Configure the plugin in **DSH → Settings → Plugins → Sticky Notes**, or use the in-panel `⚙`
settings view.

| Setting | Default | Description |
| --- | --- | --- |
| `csvFilePath` | `~/.dsh/sticky-notes/sticky-notes.csv` | Master CSV location. Point it at a cloud folder to sync. |
| `maxNotes` | `200` | Active item cap (10–5000). Oldest non-critical, non-starred items are trimmed. |
| `wallWidthPx` | `360` | Width of the fallback overlay drawer. |
| `secondaryShortcut` | `Alt+Shift+N` | Secondary shortcut; must include at least one modifier. |
| `requireDraftApproval` | `true` | Stage AI writes as pending drafts instead of writing immediately. |
| `blockBackgroundAiWrites` | `true` | Refuse mutations from background, scheduled, and subagent runs. |

In-panel settings additionally cover default item kind, project auto-fill, default sort order,
critical-section visibility, and card density. Values saved from the panel take precedence over the
identically named plugin settings.

### Where your data lives

```
~/.dsh/sticky-notes/
├── sticky-notes.csv          # your notes and tasks (the Master CSV)
├── .state/
│   ├── journal.json          # recovery cache
│   ├── drafts.json           # pending AI drafts
│   ├── settings.json         # in-panel settings
│   └── meta.json             # migration bookkeeping
└── .backups/                 # the 15 most recent snapshots
```

### CSV schema

`id, kind, project, importance, starred, color, text, due_date, completed, completed_at,
created_at, updated_at, revision, deleted, workspace, source_session_id`

Timestamps are ISO 8601. `revision` drives conflict resolution when the same file is edited on more
than one machine.

---

## Data & Privacy

- **Nothing leaves your machine.** The plugin makes no network requests of its own, contains no
  analytics, and requires no account.
- **The only outbound edge** is the DSH host talking to your configured model provider, which is DSH
  behaviour, not this plugin.
- **Cloud sync is opt-in** and is just a file path. If you point the CSV at Google Drive, OneDrive,
  or Dropbox, that provider's terms apply to the file.
- **The AI sees only what the tools return** — note text, project, priority, and dates. Credentials
  are never read.
- **Deletes are tombstoned** for 30 days (soft delete with a revision bump) so an accidental removal
  survives a sync round-trip.

---

## Architecture

```
sticky-notes/
├── index.js              # Host half: Cordis plugin — config schema, CSV store, HTTP routes,
│                         #   agent tools, /note command, approval gate
├── client.js             # Browser half: right-sidebar panel, board, drawer, composer,
│                         #   settings view, chat bridge
├── cordis.patch.yml      # Bundle patch that inserts the plugin row
├── icon.svg              # Plugin icon
├── locale/{en,zh}.json   # Plugin-list title and description
└── test/                 # Node test suite
```

The host half owns persistence and policy; the browser half owns presentation and talks to the host
over a small set of JSON routes under `/api/sticky-notes`. The two halves share no memory, which is
what makes the browser-fallback mode possible when the host route is unavailable.

---

## Development

No dependencies and no build step:

```sh
npm test
# or:
node --test test/host.test.mjs test/client.test.mjs
```

The suite runs the **shipped code**, not a copy. `test/harness.mjs` extracts the real declarations
out of `index.js` — including the actual CSV store, exercised against a temporary directory — and the
pure helpers out of `client.js`, then evaluates exactly that source. Coverage includes CSV round-trip
and malformed-input recovery, date normalisation, sorting, the item cap, draft approval, migration,
export sanitisation, and shortcut matching.

### Repository layout for contributors

`.github/`, `assets/`, and `test/` are development only. They are deliberately excluded from the
`files` array in `package.json`, so they are not part of the installed package.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and [CHANGELOG.md](CHANGELOG.md) for release
history.

---

## Troubleshooting

**The panel does not open.**
Confirm the plugin row is enabled in **Plugins**, then reload DSH. If the browser reserves
`Ctrl+Shift+N`, use the secondary shortcut (`Alt+Shift+N` by default).

**A "host unavailable" banner appears and notes stop saving.**
The browser could not reach the host routes, so the panel fell back to `localStorage` for the
session. Reload DSH; if it persists, check that another plugin is not occupying `/api/sticky-notes`.

**Notes disappeared after a cloud sync.**
Open the `⚙` settings view and use **Open backups** to restore one of the last 15 snapshots. The
plugin refuses to treat an emptied or truncated CSV as a mass delete, so the data is normally still
recoverable.

**An AI change did not appear.**
It is probably sitting in **Pending AI drafts** waiting for **Approve & Save**. That is the default
behaviour — see `requireDraftApproval`.

**The AI says its writes are blocked.**
`blockBackgroundAiWrites` is on and the call came from a background, scheduled, or subagent run.
Ask in the main conversation, or turn the setting off.

---

## FAQ

**Does this upload my notes anywhere?**
No. The plugin has no network code. The only file it touches is the Master CSV you configure.

**Can I sync across devices?**
Yes — point `csvFilePath` at a folder inside Google Drive, OneDrive, or Dropbox. Revision-based
merge and snapshots handle most conflicts.

**Can I use it fully offline?**
Yes.

**Does it work with the AI turned off?**
Yes. The panel, `/note`, CSV export, and all storage features work without any model call.

**What happens to my notes if I uninstall the plugin?**
Nothing. They stay in `~/.dsh/sticky-notes/` until you delete them.

**Why one big CSV instead of a database?**
Because a CSV is inspectable, diffable, and portable. You can read it in any spreadsheet, keep it in
version control, and recover it by hand.

---

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) first, and run `npm test` before opening a PR.

If this plugin is useful to you, a ⭐ helps other DeepSeek Harness users find it.

---

## License

Copyright (C) 2026 **Saiful Pantho**. Licensed under the
[GNU General Public License v2.0](LICENSE) — `GPL-2.0-only`.

This program is free software: you can redistribute it and/or modify it under the terms of the GNU
General Public License as published by the Free Software Foundation, version 2. It is distributed in
the hope that it will be useful, but **without any warranty**, without even the implied warranty of
merchantability or fitness for a particular purpose. See the [LICENSE](LICENSE) file for the full
text.

This is a copyleft license: if you redistribute the plugin, or a modified version of it, you must
also make the complete corresponding source available under GPL-2.0. Using the plugin privately,
including in commercial work, is unrestricted.

DeepSeek Harness is a separate project by DeepSeek; this plugin is an independent, unofficial
extension and is not affiliated with or endorsed by DeepSeek.
