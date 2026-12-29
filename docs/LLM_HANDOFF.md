## Current M1 test status (2026-12-28)

- Branch: `maintenance/m1-test-harness`.
- Code commit: `47704cf8bc4293209c91cb498fc82e729de9c3c8`.
- Latest run: [52447388479](https://github.com/Doomlazer/Hacker2000/actions/runs/52447388479). Startup and authentication completed; the first TOUCH assertion failed because the test bridge returned `win.text` instead of terminal output in `win.displayLines`. This is a test-harness capture defect, not evidence of a filesystem persistence failure.
- Corrected `runTerminalCommand()` to return newly appended display lines after awaiting the filesystem save promise.
- Still unverified: terminal TOUCH/WRITE/DEL behavior and persistence through both reloads.
- Next: run the full Playwright regression on the self-hosted Windows runner; preserve both reloads and record the actual result here and in DEVELOPMENT_LOG.md.
- Keep QA accounts, bridge, credentials and test scaffolding temporary; remove before release/player registration.

# LLM / Developer Handoff

This document is the shortest reliable resume point for a new developer or LLM.

## 1. Read these first

1. [GAME_BIBLE.md](GAME_BIBLE.md) — understand the game and its current state.
2. [FEATURES.md](FEATURES.md) — distinguish implemented source from verified behavior.
3. [ROADMAP.md](ROADMAP.md) — current priorities and unresolved decisions.
4. [ARCHITECTURE.md](ARCHITECTURE.md) — know where code lives and how it runs.
5. [TECHNICAL_REFERENCE.md](TECHNICAL_REFERENCE.md) — commands, data and persistence.
6. [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) — latest milestone and next step.
7. [PLAYER_REFERENCE.md](PLAYER_REFERENCE.md) — player-facing commands and gameplay guide.

## 2. Repository baseline

- Repository: https://github.com/Doomlazer/Hacker2000
- Default branch: `main`
- Audit baseline commit: `b74927e51fe15c71cf84590aa0143ae0f4ecd78b`
- Game URL: https://doomlazer.github.io/Hacker2000/
- State: playable alpha; bugs/missing features; persistence work in progress.
- Main stack: plain JavaScript, HTML Canvas, IndexedDB and browser APIs.
- No build pipeline or automated test suite was identified in the audit.

Before changing code, check the live branch and read the latest commits. The baseline SHA above is historical context, not a pin to develop against.

## 3. Non-negotiable project understanding

- The game is a fictional local hacking simulation, not a tool for connecting to or attacking real systems.
- The README explicitly identifies remote audio streaming as real external network activity. Preserve clear disclosure if this behavior changes.
- The active UI/render path is Canvas 2D. Do not assume the WebGL renderer is active.
- The CanvasBrowser code is experimental and not wired into the current startup.
- The app uses classic scripts and shared globals. Be careful with script load order and global naming.
- IndexedDB save/load is fragile enough that the README documents a full database deletion workaround. Never casually alter persistence schema.
- The in-game Mal90 manual is a useful feature map but can be stale; verify command behavior in source and runtime.

## 4. Design-first development policy

**Do not begin editing code immediately when a new feature or substantial change is proposed.** First discuss the design goals with the project owner and agree on the intended player experience, scope, constraints, acceptance criteria and out-of-scope behavior. Record the agreed decision in the Game Bible or relevant design reference before implementation. If the design is still undecided, keep the work in discussion/planning and do not silently choose a direction.

For small bug fixes, still confirm the expected behavior and regression boundaries before editing when those are ambiguous.

## 5. Safe development workflow

1. Inspect current branch, working tree and latest commit before editing.
2. Identify the relevant subsystem and trace its callers/state ownership.
3. Avoid unrelated refactors; keep changes small and reversible.
4. For persistence changes, inspect both `ArrayStorage` and `FileSystem`, record current schema/version, and plan migration/backup behavior.
5. Run from a local HTTP server, not a `file://` URL, because world datasets are fetched by relative URL.
6. Test both clean first-run initialization and existing-save resume.
7. Test the changed feature plus nearby regression paths.
8. Do not claim a feature is complete until test steps and outcomes are recorded.

## 6. Required documentation update for every milestone

Before considering a milestone complete:

- Update [FEATURES.md](FEATURES.md) if feature status, behavior or known limitations changed.
- Update [ROADMAP.md](ROADMAP.md) to check off completed work or add newly discovered work.
- Append a dated entry to [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) with commit SHA, changes, tests and regressions.
- Update [ARCHITECTURE.md](ARCHITECTURE.md) when system ownership, data flow, lifecycle or integration changes.
- Update [TECHNICAL_REFERENCE.md](TECHNICAL_REFERENCE.md) when commands, data formats, APIs, configuration or persistence behavior changes.
- Update [GAME_BIBLE.md](GAME_BIBLE.md) when high-level design or project state changes.
- Update [PLAYER_REFERENCE.md](PLAYER_REFERENCE.md) when player-visible controls, commands or gameplay instructions change.
- Keep [docs/README.md](README.md) as the navigation index.

Documentation is part of the milestone, not optional cleanup to defer indefinitely.

## 7. First recommended task

Do not immediately add a new gameplay system. First run the P0 baseline in [ROADMAP.md](ROADMAP.md): clean boot, reload/resume, terminal input/window behavior, SCAN/SSH/filesystem loop, email and audio. Replace source-only assumptions in [FEATURES.md](FEATURES.md) with tested results.

## 8. Reporting format for future work

For each task, report:
- Goal and acceptance criteria.
- Files changed and why.
- Important implementation decisions.
- Tests run (browser/version/device and exact steps).
- Results and known failures.
- Save-data/schema impact.
- Documentation files updated.
- Next concrete task.


## Temporary QA tooling — removal required

The branch `maintenance/m1-test-harness` adds temporary test accounts behind `?testMode=1` and Playwright browser tests. These are development-only. Before release or before player registration is implemented, remove the QA account setup, credentials, `window.__H2K_TEST__` bridge, Playwright package/config/tests, and QA docs. Never treat the QA accounts as the player-registration design or ship them as normal game accounts. The initial Playwright authentication/reload test passed in GitHub Actions run `52427073806` (Ubuntu 24.04 / Chromium 141). This does not establish full gameplay or persistence coverage; expand tests incrementally.
