## Latest M1 persistence status — 2026-12-28 (supersedes pending run #47 notes below)

- **Branch:** `maintenance/m1-test-harness`
- **Verified commit:** `c4e2c97500c9067f735e5d0966300df32bf4a73f`
- **Latest run:** [GitHub Actions #47](https://github.com/Doomlazer/Hacker2000/actions/runs/52449206402) — **success** on the self-hosted Windows runner.
- **Passed:** QA local/remote authentication; terminal `TOUCH` and `WRITE` on nodes 0 and 3; first reload with both files and contents verified; terminal `DEL` on both; second reload with both files confirmed absent; final unexpected-page-error assertion.
- **Test integrity:** Both reloads are retained. The only filtered browser error is the exact known headless-Chromium `WebGL unavailable` message; other page errors remain failures.
- **M1 status:** Local and remote file creation, content persistence, deletion and deletion persistence are now covered by a green end-to-end run. M1 is not fully closed: email mutation persistence and detectable failed/incomplete-save behavior remain to be verified.
- **Next:** Continue those remaining persistence checks within the already approved M1 scope. Preserve DB schema/version and existing behavior. Keep the temporary QA accounts, credentials, test mode, bridge and test scaffolding removal gate before release or player-registration work.

## M1 persistence test status — 2026-12-28

- **Branch:** `maintenance/m1-test-harness`
- **Latest code correction:** `c4ccce0d043b5928693202d9db807530ea318ae7` — final page-error filter now reads `error.message`, matching the object shape recorded by the listener.
- **Latest documentation update:** `5651d2856599602827c7fa569abf0f4b8aaf82b9`.
- **Prior run:** [Actions #42](https://github.com/Doomlazer/Hacker2000/actions/runs/52448477912). It completed all filesystem operations and persistence checks: local/remote TOUCH and WRITE; file contents after first reload; DEL on both; absence after second reload. It failed only at the final page-error assertion because that assertion compared error objects to a string.
- **Current verification:** New full run triggered by the error-filter correction. Await its actual conclusion before calling the workflow passed.
- **Next:** Inspect the new run logs, verify both reloads and all assertions, then record its URL, runner, duration, and result in this handoff and DEVELOPMENT_LOG.md.
- **Keep unchanged:** Do not remove either reload or weaken persistence assertions. Do not change runtime behavior as part of this test assertion fix.
- **QA cleanup gate:** Temporary accounts, credentials, test mode, bridge, and test scaffolding must be removed before release or before player-registration work.

## Current M1 test status (updated after Actions run #42)

- **Branch:** `maintenance/m1-test-harness`
- **Latest documentation commit:** `c0266692d3fda0260b00a623997918b82b0d2503`.
- **Latest test:** [Actions run #42](https://github.com/Doomlazer/Hacker2000/actions/runs/52448477912), tested code commit `208f82d384c5842ec44018ad08f9eb458690eced`, on the self-hosted Windows runner.
- **Persistence checks completed successfully in run #42:** Local node 0 and remote node 3 authentication; terminal TOUCH and WRITE; both files and contents verified after the first page reload; terminal DEL on both nodes; both files verified absent after the second page reload. Initial readiness was about 65.9 seconds; first reload readiness at 77.8 seconds elapsed; second reload readiness at 85.3 seconds elapsed. Both reloads remain part of the test.
- **Why workflow is still red:** Final unexpected-page-error assertion at `tests/e2e/authentication.spec.js:113` compares error objects to the string `"WebGL unavailable"`. The listener now stores `{message, stack}` objects, so the known WebGL error from each of the three page loads is incorrectly classified as unexpected. Logs show no other page errors or console errors.
- **Assessment:** The persistence assertions themselves completed successfully, including persistence and removal across reloads. Overall test run is not yet green. Do not call the whole workflow passed until the stale error filter is fixed and a full clean run passes.
- **Next action:** After approval, update the final filter to compare `error.message` against the exact expected WebGL error, preserve failures for all other errors, and rerun the unchanged full Playwright flow.
- **Temporary QA accounts/bridge/test scaffolding:** Still subject to the documented removal gate before release or player-registration implementation.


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


## 2026-12-28 — M1 persistence test status after Actions run #47

- **Current tested commit:** `c4e2c97500c9067f735e5d0966300df32bf4a73f` on `maintenance/m1-test-harness`.
- **Successful run:** [GitHub Actions #47](https://github.com/Doomlazer/Hacker2000/actions/runs/52449206402), completed successfully on self-hosted runner `win11-arm-h2k` (Windows; Node 22; Playwright/Chromium).
- **Verified paths:** QA local and remote authentication; in-game `TOUCH`, `WRITE`, and `DEL` commands on node 0 and node 3; file contents survive the first full reload; file deletions survive the second full reload; remote authentication remains available after reload.
- **Timing:** Game readiness took approximately 81.8 seconds on this runner. The full browser test completed in approximately 1 minute 42 seconds. Retain both reloads; they are the point of this persistence regression.
- **Diagnostics:** The only page error was the known `WebGL unavailable` constructor error in headless Chromium. The test excludes that exact message only; unexpected page errors and console errors still fail.
- **M1 status:** The automated regression now passes for local/remote authentication; terminal file create/write/delete persistence across reloads; player email-provider account/inbox/sent filesystem data and a test message surviving reload/deletion; and detection/recovery after an injected IndexedDB open failure. See DEVELOPMENT_LOG run #48 for exact scope, runner, timings, and diagnostics. This does not cover every possible world-state save path or every email UI send/receive interaction. Complete a manual fresh-world/resume smoke check before closing M1.
- **Latest run:** [GitHub Actions #48](https://github.com/Doomlazer/Hacker2000/actions/runs/52450385569), tested commit `57d26e7f0e2584e60599ec659cc528d86305a0a8`, passed 1 Playwright test in 1.8 minutes on `win11-arm-h2k`.
- **Next action:** Perform the agreed manual fresh-world/resume smoke check and review any remaining untested persistence paths. Preserve DB name/version/schema and player-visible behavior. Do not remove reloads or QA tooling during this work.
- **Release/player-registration gate:** Before release or before implementing player registration, remove the temporary QA accounts and credentials, `?testMode=1` setup, `window.__H2K_TEST__` bridge, and test-only scaffolding as previously agreed.
