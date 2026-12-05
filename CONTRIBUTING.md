# Contributing

Thanks for taking the time to contribute. This plugin exists to make DeepSeek Harness a better
place to keep notes, and small, careful patches are very welcome.

## Ways to contribute

- **Report a bug** — open an issue using the bug report template.
- **Request a feature** — open an issue using the feature request template. Describe the problem you
  are trying to solve, not only the solution you have in mind.
- **Improve the docs** — README, `CHANGELOG.md`, and code comments are all fair game.
- **Send a patch** — see the workflow below.

If you are planning anything larger than a focused fix, please open an issue first so we can agree on
the approach before you spend time on it.

## Development setup

There is **no build step and no runtime dependency**. You need Node.js 20 or newer, and nothing else.

```sh
git clone https://github.com/Saifulpantho/deepseek-harness-sticky-notes.git
cd deepseek-harness-sticky-notes
npm test
```

To try your changes inside DSH, install the working copy with **Plugins → Add plugin** and point it
at your clone (see the README).

## Project structure

| Path | Role |
| --- | --- |
| `index.js` | Host half — Cordis plugin: config schema, CSV store, HTTP routes, agent tools, `/note` command, approval gate |
| `client.js` | Browser half — the sidebar panel, board, drawer, composer, settings view, chat bridge |
| `cordis.patch.yml` | Bundle patch that inserts the plugin row |
| `locale/*.json` | Plugin-list title and description |
| `test/` | Node test suite (development only, not shipped) |

Two rules keep this codebase maintainable:

1. **The host owns data and policy; the browser owns presentation.** They share no memory and talk
   over the JSON routes under `/api/sticky-notes`. Keep it that way — the browser-fallback mode
   depends on it.
2. **No runtime dependencies.** The plugin must keep working in a stock DSH install. If you think a
   dependency is unavoidable, open an issue before adding it.

## Coding guidelines

- Match the surrounding code. The existing style is two-space indentation, single quotes, semicolons,
  trailing commas, and ES modules.
- Prefer a small, well-named helper over a clever inline expression, especially in the CSV and
  persistence paths.
- Any user-visible string goes through the translation function, with an entry in **both** the English
  and Simplified Chinese tables.
- Add a comment only where the *reason* is not obvious from the code. Explaining a non-obvious
  workaround is valuable; restating what a line does is not.
- Never hardcode an absolute path, a username, or a machine-specific value.

### Data-handling rules

These are not style preferences — a patch that breaks them will be rejected:

- Writes to the Master CSV go through the atomic write path. Do not call `fs.writeFile` on the CSV
  directly.
- Never treat an empty, truncated, or unparseable file as "the user deleted everything". Preserve,
  back up, and report instead.
- Anything the AI can trigger goes through the approval gate.
- Deletes are tombstones, not removals.

## Tests

Run the suite before opening a pull request:

```sh
npm test
```

**Every behaviour fix needs a test.** The suite is built so that it exercises the shipped code rather
than a copy of it: `test/harness.mjs` extracts the real declarations out of `index.js` and
`client.js` and evaluates exactly that source, then the test files assert against it.

Practically, that means:

- **Host:** a top-level function or class in `index.js` is available to tests once its name is listed
  in `HOST_EXPORTS` in `test/harness.mjs`. The real CSV store is instantiated against a temporary
  directory via `createTempStore()`.
- **Client:** a pure function in `client.js` is available once its name is listed in
  `CLIENT_FUNCTIONS`. It must not depend on component state or the DOM; extract the decision into a
  small pure helper if it does — that is usually better code anyway.

Prefer testing the *observable contract* (round-trips, recovery from malformed input, policy
outcomes) over implementation details.

## Pull requests

1. Fork the repository and create a branch: `fix/short-description` or `feat/short-description`.
2. Keep the change focused. One concern per pull request.
3. Run `npm test` and make sure it passes.
4. Add an entry under **Unreleased** in `CHANGELOG.md`, in the appropriate section.
5. Open the pull request and fill in the template.

Write commit messages in the imperative mood with a short summary line, for example:

```
Fix CSV parser folding rows after a stray quote
```

Please do not commit a real `sticky-notes.csv`, a `.state/` directory, or any personal note content.
The `.gitignore` covers these; if you have added something that should be ignored, say so in the PR.

## Licensing of contributions

This project is licensed under **GPL-2.0-only**; see [LICENSE](LICENSE). By opening a pull request you
confirm that you wrote the contribution, or that you otherwise have the right to submit it, and you
agree that it is licensed under the same terms as the project.

## Reporting security issues

Do not open a public issue for a security problem. Follow [SECURITY.md](SECURITY.md) instead.

## Code of conduct

By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
