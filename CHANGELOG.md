# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.1]

A correctness and data-integrity release. Roughly two dozen defects were found in an audit of the
0.3.0 sources and fixed; the test suite in `test/` was added to lock them down.

### Fixed

**Data integrity**

- CSV parsing: a double quote is now only treated as opening a quoted field at the start of that
  field. A single stray quote (a hand edit, or a torn cloud write) previously folded every following
  row into one field, destroying the rest of the file on the next save.
- CSV parsing: cells beyond the header column count are folded into the last column instead of being
  silently dropped, and column mismatches are reported.
- Startup: the previous file is always snapshotted before being replaced, including on the first
  load of a session.
- Startup: a truncated file no longer replaces in-memory records wholesale. A file with fewer rows
  than memory is treated as a torn or stale write, and the missing records are preserved.
- Startup: a zero-byte CSV now recovers from the journal cache instead of wiping it.
- An externally emptied CSV no longer triggers an unbounded reload loop; retries are capped and
  backed off, and the remaining state files still load on each attempt.
- Serialization can no longer throw on an unusable timestamp (`RangeError: Invalid time value`),
  which previously wedged every subsequent save.
- Journal cache entries are validated through the same normaliser as CSV rows.
- Writes now record their on-disk hash only after the write succeeds, so a failed write is no longer
  mistaken for a completed one.
- Legacy `.md` files that cannot be read are queued and retried on later starts instead of being
  dropped permanently.
- Temp files left behind by an interrupted write are swept at startup.
- The revision/updatedAt conflict rule no longer lets a newer timestamp override a strictly higher
  revision.

**Item cap**

- The browser-fallback cap now uses the same policy as the host — critical first, then starred, then
  newest — instead of trimming by array position while reporting that a non-critical item was
  removed.
- Batch creation protects every item in the batch, not just the first.

**AI approval and policy**

- `blockBackgroundAiWrites` now detects nested and subagent tool dispatch. It previously tested three
  properties that do not exist on a DSH agent, so the setting never fired.
- The approval decision is captured once per tool call and read back, so flipping the setting between
  the pre-execute hook and the tool body can no longer skip the gate.
- Approving a draft whose target no longer exists discards the draft and explains why, instead of
  leaving an Approve button that failed on every click.

**Correctness**

- Workspace auto-tagging resolves the working directory through DSH's `workingDirectory` service;
  it previously read a property that does not exist, so the column was always empty.
- The `__NONE__` month sentinel is now case-insensitive; a differently cased value returned every
  item instead of undated ones only.

**Security**

- CSV exports neutralise spreadsheet formula injection (`=`, `+`, `@`, and formula-shaped `-`). The
  stored Master CSV is deliberately left byte-faithful so Markdown bullets and round-tripping are
  preserved.
- Paths containing Windows shell metacharacters are refused rather than passed to `cmd.exe`.
- Export filename slugs strip path separators, quotes, control characters, and leading/trailing dots.
- A request-target that fails to parse is answered with an error response instead of escaping the
  handler; a late error after headers were sent no longer attempts a second response.

**Interface**

- Shortcuts require at least one modifier. A stored value such as `n` previously matched every plain
  `n` keystroke and, because the handler runs in the capture phase, stopped that letter from working
  anywhere in DSH.
- Shortcuts are suppressed while typing in a field unless Ctrl/Meta is held, so they cannot swallow
  a typed character.
- Shortcut matching prefers the physical key code, so `Alt+Shift+1` and non-Latin keyboard layouts
  work.
- `Ctrl+Alt+Shift+N` no longer triggers the primary shortcut.
- The month dropdown resets when the selected month no longer has items, instead of showing a blank
  selection while filtering to nothing.
- The "copied to clipboard" toast is only shown when the copy actually succeeded.
- The star toggle is consistent on critical items; the icon follows the starred flag.
- The panel reacts to DSH theme changes instead of keeping the previous palette.
- Host API URLs are built from the origin, so the panel no longer breaks when the GUI is served
  under a sub-path.
- Chat insertion targets the current conversation only, and will not guess when several composers are
  mounted.
- Falling back to `setDraft` no longer overwrites an unsent chat draft it could not read.
- "Save to Sticky Notes" prefers the message it was clicked on over a stale page selection.
- In browser-fallback mode, the shortcut and both AI-safety settings are persisted, and the panel
  reports "saved locally" rather than a save that would not survive a reload.
- Exported plugin metadata describes the Critical tier as canary yellow, matching the UI.

### Changed

- `engines.dsh` is now `>=0.2.2-rc.5 <0.3.0`. The previous range (`>=0.2.0-rc.1 <0.3.0`) did not
  satisfy `0.2.2-rc.5` under SemVer prerelease rules, so it excluded the release it was built for.
- In-panel settings that shadow a plugin setting now say so in the setting description.

### Added

- `test/` — a dependency-free Node test suite that exercises the shipped code rather than a copy, and
  an `npm test` script.

## [0.3.0]

### Added

- Right-docked sticky-notes panel with a left-sidebar toggle and a compact overlay fallback.
- Unified note and task composer with optional `YYYY-MM-DD` due dates and Overdue/Today badges.
- Five paper priority tiers, with a pinned, tilted Critical card that straightens on hover.
- Project accordions and a focused project drawer, with per-project `All / Tasks / Notes` segments.
- Dynamic month filter and date sorting in both the main board and the drawer.
- Master CSV storage: strict RFC 4180, UTF-8 BOM, atomic writes, a journal cache, rolling backups,
  and `fs.watch`-based external-change recovery.
- Per-project CSV export (all, tasks only, notes only).
- `/note` command for capturing notes and tasks from chat without a model call.
- `sticky_notes_list`, `sticky_notes_add`, `sticky_notes_update`, and `sticky_notes_delete` agent
  tools with an AI draft approval gate.
- Bidirectional chat bridge: insert into the composer, send open tasks with context, and save chat
  messages or highlighted snippets to the board.
- In-panel settings view covering capture defaults, storage, AI safety, and maintenance.
- One-time migration from the v0.2 `.md` folder layout and the legacy `localStorage` store.
- English and Simplified Chinese localisation.

[Unreleased]: https://github.com/Saifulpantho/deepseek-harness-sticky-notes/commits/main
[0.3.1]: https://github.com/Saifulpantho/deepseek-harness-sticky-notes/releases/tag/v0.3.1
[0.3.0]: https://github.com/Saifulpantho/deepseek-harness-sticky-notes/releases/tag/v0.3.0
