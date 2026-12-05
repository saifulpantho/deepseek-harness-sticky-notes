# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.3.x | ✅ |
| < 0.3.0 | ❌ |

## Reporting a vulnerability

**Please do not open a public issue for a security problem.**

Report it privately through GitHub's advisory flow: open the **Security** tab of this repository and
choose **Report a vulnerability**. If that is unavailable, contact a maintainer privately.

Please include:

- the affected version,
- a description of the issue and its impact,
- reproduction steps or a proof of concept,
- any suggested fix, if you have one.

You can expect an acknowledgement within a few days. Please give us a reasonable window to ship a fix
before disclosing publicly; we will credit you in the release notes unless you prefer otherwise.

## Scope

This plugin runs **inside the DeepSeek Harness host process** with the privileges of the user running
DSH. Its browser half runs in the DSH web UI. Issues in the following areas are in scope:

- **Command or argument injection** — for example through the "Open CSV", "Open folder", or
  "Open backups" actions, which invoke an OS handler.
- **Arbitrary file read or write** — for example by manipulating `csvFilePath`, the export filename,
  or a promoted legacy-migration path.
- **CSV formula injection** reaching a spreadsheet application.
- **Approval-gate bypass** — any way to make the agent write to the Master CSV without the configured
  user confirmation.
- **Cross-site scripting or HTML injection** in the panel, including through note text, project
  names, or Markdown links.
- **Denial of service** that wedges the store or loses data — for example an unbounded loop, a
  write that corrupts the Master CSV, or a path that discards records.

## Out of scope

- Vulnerabilities in DeepSeek Harness itself — report those to the DSH project.
- Your model provider, account, or API credentials.
- Google Drive, OneDrive, Dropbox, or any other third party you point `csvFilePath` at. The plugin
  treats that path as an ordinary file; the provider's security model is the provider's.
- Anyone with write access to your local files being able to edit your notes. That is the intended
  design — the Master CSV is a plain file you own.
- Social engineering, or physical access to an unlocked machine.

## Security posture

Some properties of the design that are worth knowing when assessing a report:

- The plugin has **no runtime dependencies** and makes **no network requests** of its own.
- AI-initiated mutations are staged as drafts and require explicit approval by default; background and
  subagent runs can be blocked entirely.
- Writes to the Master CSV go through a temp-file-and-rename path, and the previous content is
  snapshotted to `.backups/` before being replaced.
- CSV exports neutralise spreadsheet formula injection. The stored Master CSV is intentionally left
  byte-faithful so that round-tripping and Markdown authors are not corrupted.

Thank you for helping keep users safe.
