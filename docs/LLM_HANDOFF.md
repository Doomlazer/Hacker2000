# Current pickup — verify complete DELETEALL persistence wipe (2026-12-29)

- **Owner clarification:** DELETEALL must be verified as a complete saved-game wipe, not merely a brute-job cleanup. The required persisted scope is the entire IndexedDB database: both `arrays` and `filesystems` object stores.
- **Implementation:** `8c02b1d` stops/drains brute checkpoint writes before database deletion and clears active in-memory brute jobs. Fresh-world startup also deletes an orphaned `bruteJobs` key.
- **Expanded regression:** `83266cf` invokes the real `DELETEALL` command, verifies `indexedDB.databases()` no longer lists `VirtualFileSystemDB` before reload, then starts a new world and asserts the arrays store contains exactly the ten expected fresh-world records (no extra keys such as `bruteJobs`) and the filesystems store contains exactly one fresh record per generated node. It also asserts no brute windows are restored.
- **Earlier run:** Actions [#236](https://github.com/Doomlazer/Hacker2000/actions/runs/52478433587) passed the narrower brute-only regression at the prior test revision; it does **not** verify the full wipe and is superseded.
- **Current verification:** Actions [#237](https://github.com/Doomlazer/Hacker2000/actions/runs/52478723113) is in progress for `83266cf`. Per owner instruction, do not poll; wait for owner to report completion.
- **Status:** IMPLEMENTED — UNVERIFIED pending #237. Do not call DELETEALL fully verified until the full-database deletion and fresh-world store assertions pass.
- **Branch:** `maintenance/m1-test-harness`; PR #1 open and unmerged; `main` untouched. No merge without explicit owner approval.

---

# Current pickup — DELETEALL brute-checkpoint cleanup (2026-12-29)

- **User-reported regression:** starting a new game, creating two brute-force windows, then refreshing restored two windows from the prior game.
- **Source-audited cause:** brute-force checkpoints are stored in the standalone `bruteJobs` arrays-store key. `DELETEALL` requested whole-database deletion, but the live animation loop could continue queuing checkpoint writes while deletion was in flight; a later write could recreate the database/key. Fresh-world startup also had no explicit orphan-key cleanup.
- **Fix/test code:** `8c02b1d` disables brute checkpoint writes, clears live brute jobs, and drains any queued checkpoint before `DELETEALL` requests database deletion. Fresh-world startup explicitly deletes any orphaned `bruteJobs` key. Regression commit: `e0a7395`.
- **Status:** IMPLEMENTED — UNVERIFIED. Actions run [#236](https://github.com/Doomlazer/Hacker2000/actions/runs/52478433587) was pending when recorded. Per owner instruction, do not poll; wait for owner to report completion.
- **Regression scenario:** create at least two active brute jobs, invoke the real terminal `DELETEALL` command, refresh into a fresh world, and assert zero restored windows and no `bruteJobs` record.
- **Scope:** preserves the existing one-second brute checkpoint cadence and saved-world resume behavior. Does not change IndexedDB schema/version/object stores.
- **Branch:** `maintenance/m1-test-harness`; PR #1 remains open and unmerged; `main` untouched. No merge without explicit owner approval.

---

# Current pickup — M1 acceptance review (2026-12-28)

- **Branch:** `maintenance/m1-test-harness`; latest docs commit follows the verified code/test HEAD `bd2bbf20bf66f373a2150bf6a9d35153f8e917ae`.
- **VERIFIED:** Actions [#233](https://github.com/Doomlazer/Hacker2000/actions/runs/52476375786) passed on self-hosted `win11-arm-h2k`; one Playwright regression passed in 59.6 seconds.
- **M1 disposition:** agreed persistence acceptance paths are automated-VERIFIED: local/remote filesystem changes across real reloads, email-provider mailbox data, player/world/DNS state, game-clock continuity, exact brute-force checkpoint restoration, terminal transcript ordering, direct mailbox access, representative save-failure recovery, and atomic world-array rollback.
- **Owner decision:** human repetition of filesystem persistence tests is deferred. Do not imply human verification or universal durability.
- **Not automatic M1 blockers:** full email UI send/receive, active nuclear-event persistence, per-callsite save failure injection, reader/card/audio/Minesweeper child-window lifecycle, audio behavior and general UI interaction coverage. These remain separate backlog items.
- **Optional closeout check:** ordinary-browser smoke test of fresh startup/resume and primary terminal/mail/brute interactions, excluding filesystem persistence retests. If owner defers it, record the limitation.
- **Known deferred issue:** clicking inside email body changes selected email (OBSERVED / USER-REPORTED); no mail overhaul during M1 unless it blocks direct mailbox access.
- **PR #1:** open and unmerged; `main` untouched. Do not merge without explicit owner approval.
- **QA cleanup gate:** retain test accounts/credentials, `?testMode=1`, `window.__H2K_TEST__` and Playwright scaffold until agreed validation is complete; remove before release or player-registration implementation.

---

# Current pickup — M1 brute checkpoint and direct mailbox verified (2026-12-28)

- **Code/test HEAD:** `bd2bbf20bf66f373a2150bf6a9d35153f8e917ae` on `maintenance/m1-test-harness`.
- **VERIFIED:** Actions [#233](https://github.com/Doomlazer/Hacker2000/actions/runs/52476375786) completed successfully on self-hosted `win11-arm-h2k`; one Playwright regression passed in 59.6 seconds.
- **Brute-force checkpoint:** regression captured the persisted checkpoint before reload and verified the restored password index and loop count exactly before advancing the job. Owner accepts up to roughly one second of repeated work after reload; restarting from the beginning is not acceptable.
- **Direct mailbox:** normal `MAIL` terminal command opened the player's assigned mailbox without credential prompts; provider, host, Inbox and Sent were asserted.
- **Regression:** local/remote filesystem changes and deletion, email probe, DNS/world state, game clock, terminal transcript, save-failure recovery and atomic rollback all passed across actual reloads.
- **Filesystem verification boundary:** covered filesystem persistence is automated-VERIFIED; human repetition is explicitly deferred by owner. Do not imply universal durability or human verification.
- **Known deferred issue:** user reports clicking inside the email body unexpectedly changes the current email selection. Record as OBSERVED / USER-REPORTED; do not overhaul mail UI during M1 unless it blocks acceptance.
- **Next M1 work:** review remaining P0 acceptance gaps and distinguish true blockers from explicitly deferred/manual-only coverage. User's manual file-persistence retest remains deferred. Keep the email-body selection issue for follow-up.
- **Branch:** `maintenance/m1-test-harness`; PR #1 remains open and unmerged; `main` untouched. Do not merge without explicit owner approval.
- **Release cleanup gate:** retain temporary QA accounts, credentials, `?testMode=1`, `window.__H2K_TEST__`, and Playwright scaffolding until agreed validation is complete; remove before release or player-registration implementation.

---

# Current pickup — brute-force and mail access follow-up (2026-12-28)

- **Latest code/test HEAD:** `bd2bbf20bf66f373a2150bf6a9d35153f8e917ae` on `maintenance/m1-test-harness`.
- **Actions:** run [#233](https://github.com/Doomlazer/Hacker2000/actions/runs/52476375786) was found for that code revision and was pending when checked. Per owner instruction, do not poll; wait for the owner to report completion.

- **Branch:** `maintenance/m1-test-harness`; PR #1 remains open and unmerged; `main` is untouched.
- **Owner decision:** manual file-persistence retesting is deferred. Automated persistence evidence is sufficient for current M1 status, but docs must say automated VERIFIED and human verification NOT PERFORMED/deferred.
- **Automated persistence evidence:** Actions [#222](https://github.com/Doomlazer/Hacker2000/actions/runs/52474256598) passed on `win11-arm-h2k`; includes local/remote file create/write/delete across real reloads, email-provider FS/message persistence, and representative save-failure/atomicity checks. Do not overstate this as universal durability or human verification.
- **User-reported brute-force defect:** window reappears after reload but password search restarts from the beginning. Previous test only asserted rehydration and advancement, not exact saved progress. Current implementation adds a separate `bruteJobs` checkpoint in the existing IndexedDB arrays store, throttled to one save per second plus immediate start/close saves. New regression asserts the exact saved password index and loop count before advancing. **IMPLEMENTED — UNVERIFIED** pending Actions.
- **Mail access:** `MAIL` now resolves the player's assigned email account/provider and opens Inbox/Sent directly without credential entry. Existing mail UI/storage retained; no overhaul. FileSystem handle kept non-enumerable/transient. Normal terminal-command regression asserts direct access. **IMPLEMENTED — UNVERIFIED** pending Actions.
- **Next:** inspect code diff for the two changes, wait for owner to report the Actions result (do not poll), then update statuses accurately. Manual file persistence tests are not a current request. Remaining useful human checks can focus on ordinary startup/resume behavior and the two reported features if needed.
- **Release cleanup gate:** retain temporary QA accounts, `?testMode=1`, `window.__H2K_TEST__`, and Playwright scaffolding until agreed validation is complete; remove them before release or player-registration implementation.
- **Do not merge PR #1** without explicit owner approval. No changes to `main`.

# Current pickup — Edge-based CI regression verified (2026-12-29)

- **Branch:** `maintenance/m1-test-harness`; latest change: `81e85ffb5b7a8eaf463637165ab6aadfd062cb0b` (run Edge in normal CI). Documentation update follows this change.
- **VERIFIED:** Actions #222 ([run](https://github.com/Doomlazer/Hacker2000/actions/runs/52474256598)) passed on self-hosted `win11-arm-h2k`. Job log confirms `H2K_BROWSER_CHANNEL: msedge`; full Playwright regression: 1 test passed in 35.0 seconds.
- **Important distinction:** only automated CI now uses installed Edge. The game does not force the player's browser. Playwright Chromium is still installed by the workflow; the install step has not been removed.
- **Next M1 priority:** owner-run manual fresh-world/resume test and normal-browser smoke check. Then address remaining coverage gaps in the DEVELOPMENT_LOG. Keep PR #1 open; do not merge without explicit authorization. # Current pickup — browser startup diagnosis (2026-12-29)

- **Branch:** `maintenance/m1-test-harness`; PR #1 remains open and unmerged; `main` is untouched.
- **VERIFIED:** Actions [#220](https://github.com/Doomlazer/Hacker2000/actions/runs/52472223779) passed on the self-hosted Windows runner, including bundled Chromium headless/headed, installed Edge headless, and the normal persistence regression.
- **Fresh-world first-frame timings:** bundled Chromium headless 83.1 s; bundled Chromium headed 77.5 s; installed Edge headless 13.8 s. Browser launch and navigation were all below 3 seconds.
- **Bundled Chromium headless phase split:** 9,986 filesystem generation 8.7 s; IndexedDB persistence 71.9 s; map/DNS about 0.1 s; email population plus provider persistence about 0.9 s.
- **Conclusion:** browser/runtime-specific IndexedDB write performance dominates the slow bundled-Chromium run; filesystem object generation itself is not the dominant measured phase. This is a diagnosis of the automation environment, not proof of a universal Edge/Chromium difference. Owner-reported normal Edge startup remains under 10 s.
- **CI:** one-off benchmark invocations have been removed from routine Actions after the comparison. Normal Playwright persistence regression remains. Diagnostic spec/config can still be invoked deliberately for future profiling.
- **Do not:** optimize world generation based on bundled-Chromium timing alone, change IndexedDB persistence semantics without an approved design, or merge PR #1 without explicit authorization.
- **Next M1 priority:** complete the owner-run fresh-world/resume and normal-browser smoke checks; then review the remaining documented M1 gaps and ask before merging. Temporary QA accounts/test mode/test bridge remain under the previously agreed cleanup gate.

---

## Current performance investigation pickup point — browser comparison pending

- **Branch:** `maintenance/m1-test-harness`; PR #1 remains open. `main` is untouched.
- **Latest diagnostic code/workflow commits:** browser configuration `2bc59e9`; startup diagnostic test `3a7f86a` / correction `24824e8`; phase instrumentation `33f8e65`; CI comparison workflow `5d0671d`. Documentation commits follow these.
- **Known baseline:** prior Actions timing reported about 90.9 seconds fresh-world first frame; the phase breakdown attributed about 69.1 seconds to generating and persisting 9,986 filesystems. JSON loading was under one second and email population/persistence about 0.9 seconds. Resume filesystem restoration was about 9.2 seconds. Owner-reported normal startup is about 7 seconds locally and under 10 seconds in Edge on the runner.
- **Diagnostic runs added:** bundled Chromium headless, bundled Chromium headed, and installed Microsoft Edge headless, all on self-hosted runner `win11-arm-h2k`. Each uses a fresh Playwright context / isolated IndexedDB state.
- **Measurements:** browser launch, navigation, browser version/user agent, JSON fetches, world-record preparation, aggregate filesystem generation time, aggregate filesystem IndexedDB persistence time, email population/persistence, map/DNS setup, and first frame. Startup phase diagnostics are QA-mode-only. The startup-only spec is excluded from `npm run test:e2e`, so the ordinary persistence regression does not repeat the fresh-world benchmark.
- **Status:** IMPLEMENTED — UNVERIFIED. The workflow is committed; no result is claimed. Diagnostic steps continue on browser-mode failure so the normal M1 regression still runs. A failed headed or Edge launch is an environment limitation, not a timing result.
- **Next action:** Wait for the owner to report the Actions result; do not poll. Compare the three reports before proposing any performance optimization. No game-generation algorithm, persistence behavior, schema, or batch size has been changed.
- **Documentation:** see the latest `DEVELOPMENT_LOG.md` entry and the “Controlled browser startup comparison” section in `ROADMAP.md`.

---

## Current pickup point — M1 automation verified (2026-12-29)

- **Branch/HEAD tested:** `maintenance/m1-test-harness` at `cd40aad704b4f00940df998855ccca3c51ea934e`.
- **Latest Actions:** [#52466063471](https://github.com/Doomlazer/Hacker2000/actions/runs/52466063471) — SUCCESS on self-hosted runner `win11-arm-h2k`; one Playwright test passed in 1.8 minutes.
- **VERIFIED in this run:** a real terminal command entered through the Enter handler is saved and restored after reload without a separate manual save; the restored command output precedes “Welcome back...”; startup diagnostics report 10,000/10,000 filesystems loaded before the welcome event; active brute-force work is rehydrated and continues. The broader filesystem, email, DNS, world-state, clock, and save-failure checks also pass.
- **Important test improvement:** this run closes the earlier marker-only test gap. The earlier test manually inserted a transcript marker and called `saveWorld()`; it did not test normal command-triggered durability or startup ordering. Do not use that older result as evidence for these two behaviors.
- **Still required:** owner-run manual fresh-world startup, saved-world resume, and normal-browser interaction smoke test. Automated headless timing is not representative of the owner's normal Edge/local timings.
- **PR #1:** remains open; `main` is untouched. Do not merge without explicit owner authorization.
- **Temporary QA cleanup gate:** remove test accounts/credentials, `?testMode=1`, `window.__H2K_TEST__`, Playwright QA scaffolding and temporary test documentation before release or player-registration implementation. Keep them for manual validation.

---

## Current M1 persistence status — 2026-12-29 (authoritative summary)

**Current pickup point:** branch `maintenance/m1-test-harness`, latest documented HEAD before this documentation cleanup: `e046003ef724f7f8eb4b16f6cea00cd2b405dc8a`. PR #1 is open and mergeable; `main` is untouched. The latest full regression, [Actions #52464050008](https://github.com/Doomlazer/Hacker2000/actions/runs/52464050008), passed on `win11-arm-h2k` (1 Playwright test, 2.2 minutes). Automated M1 coverage is green. Owner-run manual fresh-world/resume and normal-browser smoke checks remain pending; do not mark M1 fully closed until those are reported. Do not merge without explicit owner authorization.


### Player activity and terminal session reload — VERIFIED (Actions #52464050008)

- Saved-world loading now rehydrates each valid saved brute window with `aniRect.prototype`, reattaches it to `cast`, and keeps it in `player.bruteWindow`. The saved job's own search fields (target, account index, candidate index, loop count, elapsed-time origin, and visible text/state) remain intact, allowing `doBrute()` to continue after reload.
- **Current correction (VERIFIED by Actions #52466063471):** command dispatch now awaits the world-array save after output is appended, and the Enter-key handler awaits command dispatch. This is intended to make ordinary command output durable before the Enter handler completes; the existing `gUsers[3]` string-encoded transcript format is unchanged. The earlier marker-only test did not cover this path.
- The prior Playwright transcript probe manually inserted a marker and explicitly called `saveWorld()`, so it did not prove ordinary command-triggered persistence. The revised probe types a unique unknown command through `keyHandler`, awaits its command save, reloads without an intervening manual world save, and verifies the resulting error output is restored. It also checks that the welcome-back startup event follows filesystem restoration and reports every node loaded.
- **Status:** the brute-job restoration was verified in Actions #52464050008; the stronger command-driven transcript and filesystem-before-welcome checks are verified in Actions #52466063471.
- Reader/card/audio/Minesweeper window restoration remains separate and unresolved; this change does not clear or rehydrate those fields.

### Background save rejection handling — VERIFIED by Actions #52464050008
- Added `handleBackgroundPersistence()` in `js/main.js`. It catches rejected background save promises and logs a contextual `[Hacker2000]` error; QA mode also retains structured diagnostics.
- Routed `commandHandler()` world-state saves, brute-force authentication-log saves and `doCleanLogs()` filesystem saves through the helper.
- Follow-up audit routed TOUCH/WRITE/DEL saves, SSH connect/disconnect logs, failed-authentication logs, email deletion/read-state saves and nuclear-state saves through the same helper. SSH connect/disconnect now persist both filesystems they mutate; failed-authentication logs now explicitly save their filesystem.
- Playwright injects an ArrayStorage open failure while invoking the actual `help` command through `commandHandler()`, checks the captured diagnostic and verifies a later awaited world save succeeds. Existing direct FileSystem/ArrayStorage failure probes remain. Individual failure injection for every newly routed call site is not yet covered.
- The full Actions #52464050008 regression passed after this follow-up call-site audit. Individual failure injection for every newly routed call site is still not covered.
- No schema, retry policy, command semantics or visible save UI changes.

- **Branch:** `maintenance/m1-test-harness`
- **Base commit before this iteration:** `d7955013fc17aff492eb59e884e7beead2c7d620`.
- **Historical expanded test run:** [Actions #48](https://github.com/Doomlazer/Hacker2000/actions/runs/52450385569), tested code commit `57d26e7f0e2584e60599ec659cc528d86305a0a8`. The latest full regression is Actions #52464050008.
- **Already verified:** local/remote QA authentication; terminal TOUCH/WRITE/DEL on nodes 0 and 3; file content survives the first reload and deletion survives the second; player email provider password/inbox/sent data; synthetic inbox message creation, reload persistence, deletion and deletion persistence; injected IndexedDB open failure is reported and the save queue recovers.
- **DNS persistence correction and coverage:** `saveAllArrays()` previously wrote the `DNSServers` array to the `DNSKeys` key and then overwrote it with the actual DNS key object. The save key and backward-compatible load fallback were corrected. The QA world-state probe snapshots both `DNSServers` and `DNSKeys`. Playwright temporarily replaces the DNS server list with a non-default test list, verifies that exact value survives the first reload, then restores the original list and verifies that restoration survives the second reload. It also compares `DNSKeys` across the first reload. An earlier revision of the probe omitted DNS despite the log describing an assertion; this follow-up closes that coverage gap.
- **Broader state paths:** `gUsers[0]` stores the player object; `map` stores the map feature array; `nukes` stores nuclear-event objects; `gUsers[1]` stores the game-clock origin. Commit `d2bf68d` adds a read-only player/map/nuke snapshot and DNS assertion to the Playwright regression. Run #53 was started for that commit; the owner will report when it finishes, so do not poll it. An empty nuke list only verifies preservation of the empty state; it does not prove persistence of an active nuclear event.
- **Additional targeted probes added:** Playwright now compares the game clock's elapsed time with wall-clock elapsed time across the first full reload and injects an IndexedDB open failure into `ArrayStorage`/`saveAllArrays()`, then verifies a subsequent global save succeeds. This supplements the existing `FileSystem.save()` failure test. It exercises the awaited `saveAllArrays()` API directly; it does not fix or establish safe rejection handling for the fire-and-forget `saveAllArrays()` call in `commandHandler()`.
- **Remaining separate source-audit gap:** Reader/card/audio/Minesweeper window state is not restored by this M1 change. Their semantics differ, so do not clear or rehydrate them as a blanket operation. Brute-force restoration remains VERIFIED by Actions #52464050008. The new command-driven transcript persistence and filesystem-before-welcome corrections are VERIFIED by Actions #52466063471.
- **Manual verification still required:** fresh-world startup and ordinary saved-world resume in a normal browser profile. Use the checklist in `docs/DEVELOPMENT_LOG.md`; do not delete an existing valued save to perform the clean-start test. The agent cannot truthfully claim this user-browser check has been performed.
- **Preserve:** existing IndexedDB database name/version/stores/record format; both full reloads in Playwright; normal player-visible behavior. No nuclear launch should be triggered solely to create test data.
- **QA cleanup gate:** temporary accounts/credentials, `?testMode=1`, `window.__H2K_TEST__`, Playwright QA tooling and temporary docs must be removed before release or player-registration implementation.

---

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


## 2026-12-29 — Additional persistence-path audit (source-only)

- **Branch:** `maintenance/m1-test-harness`; audit based on commit `d2bf68dc1bb6429039b476b3144e0b0f170b5cec`.
- **Historical gap, corrected in current branch:** `commandHandler()` previously launched `saveAllArrays()` without awaiting it. It now awaits the shared rejection handler before the Enter-key handler completes. The existing injected-failure test continues to exercise and verify the shared error-reporting path; the new ordinary-command reload regression is pending.
- **Player transient state:** `Player` contains arrays that hold live window objects, including proxy, reader, card and brute-force windows. The resume path explicitly clears `proxyWindow` and resets `mailWindow`, but does not visibly normalize the reader/card/brute arrays. This is a source-level risk requiring a focused reload test or lifecycle decision; no runtime defect is claimed and no code was changed.
- **Clock coverage:** the game-clock origin is saved in `gUsers[1]` and restored into `GameTimer`, but the new snapshot assertion does not yet compare formatted game time across reload.
- **Scope decision:** no save schema, queue, player serialization or window lifecycle changes were made. These paths need focused acceptance criteria before implementation because changing save orchestration could affect command behavior and persistence ordering.
- **Automation status:** the DNS/world-state assertions are part of Actions run [#53](https://github.com/Doomlazer/Hacker2000/actions/runs/52451376258). Per the owner's instruction, do not poll the run; wait for the owner to report its result.
- **Manual fresh-world/resume check:** still pending user execution; use the checklist above.


## 2026-12-29 — Global array-save and game-clock regression probes added

- **Branch/base:** `maintenance/m1-test-harness`, starting at `b1ba3fe34d79d5f1d1a9347003508ccda982793c`.
- **Game-clock test:** the QA bridge exposes the formatted game clock and its wall-clock sample. Playwright samples immediately before the first save/reload and after the game is ready again, then checks that in-game elapsed time tracks wall-clock elapsed time within three seconds. This verifies the persisted `gUsers[1]` clock origin and reload restoration.
- **Global save failure test:** injects a controlled failure into `ArrayStorage.openDatabase()`, awaits `saveAllArrays()` and asserts that the failure is surfaced; restores the real database opener and verifies a subsequent full array save succeeds. The existing `FileSystem.save()` failure/recovery test remains separate.
- **Historical boundary:** the earlier direct-await probe did not cover command dispatch. The current branch changes command dispatch to await persistence; the expanded Playwright regression now exercises that actual path. The existing IndexedDB atomic batch and separate filesystem transaction boundaries remain unchanged.
- **Still open:** player transient window-reference arrays need focused lifecycle verification; the manual fresh-world/resume smoke test remains pending; active nuclear-event persistence is not exercised unless a test world already contains an event.
- **Verification:** new Actions run is triggered by this commit. Per owner instruction, report the run link and do not poll or wait for completion.


## Latest startup regression fix — intro dismissal keypress

- On a fresh game, dismissing the intro could also pass the same keypress to the focused terminal. If that key was Enter, the terminal received an empty command and displayed `SYNTAX ERROR: No command` instead of leaving the initial `mal-90` text visible.
- Fixed in `js/control.js`: `doKeyDown()` now clears `player.intro` and returns immediately while the intro is active, consuming the dismissal key.
- Narrow input-routing fix only; no parser or startup changes.
- Manual confirmation still needed: launch fresh, dismiss intro, verify the `mal-90` startup text remains visible and the terminal does not show the empty-command syntax error.
- Browser regression workflow was triggered by the change. Per owner instruction, do not poll; wait for the owner to report its result.


## Startup timing diagnostics — 2026-12-29

- Added QA-mode-only startup timing marks and Playwright reporting on `maintenance/m1-test-harness`.
- Fresh-world marks separate script/init and IndexedDB detection, JSON asset loading, node preparation, filesystem generation from IndexedDB writes, map/DNS setup, email population from provider-FS writes, and first game frame.
- Resume marks separate array-record loading from per-computer filesystem restoration.
- Playwright additionally reports browser navigation milestones and JS/data resource durations/sizes for initial startup and both reloads.
- Existing readiness signal, 10-second heartbeat, two full reloads and all persistence assertions are unchanged. No gameplay or startup sequence changes were made.
- The first diagnostic run should identify which phase accounts for the runner's startup delay; wait for the owner to report its Actions result rather than polling.


## Latest M1 startup diagnostics and test correction (2026-12-29)

- Actions run [#56](https://github.com/Doomlazer/Hacker2000/actions/runs/52455242588) completed with a test failure after the first reload.
- Timing data shows fresh-world startup reaches the first frame at about 70.9 s. The dominant phase is generation and IndexedDB persistence of 9,986 computer filesystems (about 69.1 s). JSON assets load in under a second. Email population/persistence is about 0.9 s.
- Resume is much faster: array records restore in about 0.15 s, then 10,000 filesystems restore in about 9.2 s.
- The failure was a test baseline issue: world state was snapshotted before the test authenticated to QA nodes, but those logins intentionally append their IPs to `player.compromisedComputers`. The after-reload state correctly included those entries.
- Fixed the test by capturing its world-state baseline after QA authentication and terminal file operations, just before saving and reloading. No game behavior or persistence code changed.
- This correction is committed on `maintenance/m1-test-harness`; the regression needs another run. Continue waiting for the owner to report Actions completion; do not poll.
- Do not optimize first-world generation yet. Preserve correctness and profile generation versus IndexedDB write costs independently before proposing changes. Keep both full reloads and readiness checks.
 

## Intro input routing correction

- `doKeyDown()` returns immediately after clearing `player.intro`, so the dismissal key is consumed rather than delivered to the active window. `doMouseDown()` retains its original behavior; mouse dismissal was already working and is not part of this fix.
- The unrelated empty-terminal Enter guard was removed. Empty commands retain their original terminal behavior; the intro dismissal fix prevents the dismissal key from generating one in the first place.
- Playwright now dispatches real `keydown` events for Enter and an ordinary character while the intro is active, asserting that the intro closes but terminal input/output remains unchanged. Mouse dismissal is unchanged and intentionally not part of this regression.
- Manual title-screen confirmation in the user's normal browser remains useful.


## Historical M1 status snapshot — superseded by Actions #52464050008

### Status vocabulary

- **VERIFIED:** supported by a successful named automated run or an explicitly reported manual test. State the exact evidence and tested commit/scope.
- **IMPLEMENTED — UNVERIFIED:** source/test changes are committed, but the relevant automated run or manual check has not passed or been reported.
- **OBSERVED / SOURCE-AUDITED:** directly observed in source or a reproducible report, but not runtime-verified.
- **PROPOSED / SPECULATIVE:** an idea or inferred risk, not an implemented change or confirmed defect.
- **DEFERRED:** intentionally out of current scope; do not implement without a new design/approval step.
- Historical log entries are chronological. Later correction entries supersede earlier mistaken findings; do not treat superseded statements as current status.

### Current branch pickup point

- **Branch:** maintenance/m1-test-harness
- **Current branch HEAD:** `37719ac2fcf020a96326677861340e213f9fda4d` (verified from PR #1). The keyboard-only source/test corrections, atomic world-array batch implementation, abort regression and status documentation are included.
- **Base:** main remains unchanged; PR #1 is open and must not be merged without owner authorization.
- **Last VERIFIED full M1 regression:** Actions #102 passed on self-hosted runner win11-arm-h2k, 1 Playwright test in 2.1 minutes, against commit 71c0e25c64e3ef2a11c8ccf1f33f49d85c28de7b. This proves the persistence suite at that commit, not later intro-test revisions.
- **IMPLEMENTED — UNVERIFIED:** keyboard-only intro correction and revised Playwright test. doKeyDown() consumes the dismissal key. The test dispatches actual Enter and ordinary-key events and asserts terminal input/output are unchanged. The latest mouse-path correction restores original doMouseDown() behavior; mouse was already working and is not a changed/fixed behavior. A passing Actions run for this final revision has not yet been confirmed.
- **VERIFIED at #102:** local/remote authentication; terminal TOUCH/WRITE/DEL; filesystem content/deletion across two real reloads; email-provider filesystem and synthetic inbox message persistence; DNS server/key persistence; player/map/nuclear-state snapshot persistence; game-clock continuity; representative FileSystem, ArrayStorage and command-dispatch save-failure reporting/recovery.
- **Known test limitations:** no active nuclear event is generated; not every background save call site is independently failure-injected; partial multi-record commit recovery is not tested; synthetic email coverage does not replace normal email UI send/receive testing.
- **Manual checks NOT YET REPORTED:** fresh-world startup, saved-world resume, ordinary email UI interactions, and title-screen dismissal using Enter and an ordinary key on the published GitHub Pages build.
- **Performance evidence:** headless Playwright measured about 92.5 seconds fresh-world initialization and 9.1–9.6 seconds for resume. Owner-reported measurements are about 7 seconds locally and under 10 seconds in Edge on the runner. These are differing environments; do not infer a game performance defect or optimize from headless timing alone.
- **Release cleanup gate — DEFERRED:** remove temporary QA accounts/credentials, ?testMode=1, window.__H2K_TEST__, and temporary test scaffolding before release or before player registration implementation, but not before the agreed human validation.
- **Latest known Actions run:** [#52463086458](https://github.com/Doomlazer/Hacker2000/actions/runs/52463086458) was queued for the code/test revision at `e39fd41c31aafa192bfc8fa71d007dc0f34f3ac0`, which includes the current atomic-save implementation and regression. The branch then advanced with documentation-only commits to `37719ac2fcf020a96326677861340e213f9fda4d`; no separate run was returned for that docs-only tip. The code/test content is unchanged. Per owner instruction, do not poll; inspect run #52463086458 when the owner reports completion.
- **Next M1 priority after this run:** resolve expected saved-world behavior for active player activities/windows. The source audit identified serialized window/task objects with different semantics; do not blanket-clear them. Define expected behavior and test the affected activities before changing their reload lifecycle. Cross-store atomicity between global arrays and per-node filesystems is also not provided and must remain an explicit limitation unless separately designed.
- If the current Actions run passes, update the exact verification evidence, review remaining M1 gaps, then obtain explicit merge authorization. Do not merge autonomously.


## M1 global array-save atomicity — VERIFIED by Actions #52464050008

- `ArrayStorage.saveMany(entries)` serializes all values before opening IndexedDB and writes the named records in one `arrays`-store readwrite transaction.
- `saveAllArrays()` now builds its full world snapshot and submits the ten existing keys together: map, locations, passwords, cities, nodes, emailProviders, DNSServers, DNSKeys, gUsers and nukes.
- Existing database name/version, object stores, keys and JSON record formats are unchanged.
- The Playwright QA bridge injects an abort after the second queued put, then checks that neither record changed; the test removes its temporary probe keys afterward.
- **Status:** VERIFIED by Actions #52464050008; the abort/rollback regression passed.
- **Boundary:** atomicity applies to the named records within the `arrays` object store only. Per-computer filesystem records remain separate transactions in the `filesystems` store; there is no cross-store/world-plus-filesystem transaction.
- **Potential concurrency note:** IndexedDB serializes readwrite transactions on the same object store. The new batch reduces interleaving between global snapshots compared with the previous ten independent writes.

## Player window-reference reload audit — OBSERVED / SOURCE-AUDITED

- `loadAllArrays()` restores `player` from `gUsers[0]`, recreates the main terminal, and explicitly resets `player.proxyWindow = []` and `player.mailWindow = 0`.
- Other serialized fields include `readerWindow`, `cardWindow`, `bruteWindow`, `audioPlayer`, and a dynamically assigned `minesweeperWindow`.
- Their semantics differ: reader/card/audio fields primarily reference UI windows; `bruteWindow` is also used by `doBrute()` every frame; Minesweeper's window object contains board state. Clearing them indiscriminately could discard active work/game state; leaving plain deserialized objects may retain stale references to windows that are not reattached to `cast`.
- **No runtime defect is confirmed and no code change has been made for these fields.** This remains an M1 lifecycle verification gap requiring explicit expected reload behavior and focused tests before normalization.


### Current pickup update — atomic batch save

- **Current PR head:** `37719ac2fcf020a96326677861340e213f9fda4d`.
- **Verification:** Superseded by successful Actions run [#52464050008](https://github.com/Doomlazer/Hacker2000/actions/runs/52464050008), which passed the atomic rollback and reload restoration checks.
- **Verified:** atomic `saveAllArrays()` batch via `ArrayStorage.saveMany()`, plus a QA abort/rollback probe passed.
- **Next priority:** player activity/window reload lifecycle audit; distinguish disposable UI references from active work/game state before deciding any code changes.


## Player activity/window persistence — current implementation status

- **Brute-force jobs:** VERIFIED by Actions #52464050008. Saved brute windows are restored as live `aniRect` instances and reattached to `cast`; `player.bruteWindow` remains the active simulation list. A focused Playwright test exercises a resumed job after reload.
- **Terminal transcript correction:** VERIFIED by Actions #52466063471. `commandHandler()` and the Enter-key handler now await command-triggered world saves; the test types a real command and reloads without a manual save. The existing `gUsers[3]` format is retained. The resume announcement now follows all filesystem loads and compatibility saves; a startup diagnostic/test asserts this order.
- **Other child windows:** Reader/card/audio/Minesweeper restoration remains unresolved and out of scope for this change. Their state semantics differ; do not blanket-reset them.
- **Verification:** Actions run #52464050008 passed on `win11-arm-h2k`; the new reload checks are runtime-verified.


## Latest pickup update — startup keyboard input guard (2026-12-29)

- **Branch:** maintenance/m1-test-harness; current source head at verification: `7046a200412e53f5a6619aecc267099a508e45c6`.
- **User report:** Enter pressed during fresh-world generation skipped the intro once generation completed.
- **VERIFIED:** `doKeyDown()` discards all keyboard input while `H2K_GAME_READY` is false; no key is buffered for later. Paste input is gated identically. Readiness begins on the first game frame. Existing intro dismissal after readiness remains unchanged.
- **Regression evidence:** [Actions #208](https://github.com/Doomlazer/Hacker2000/actions/runs/52469021608) passed on self-hosted runner `win11-arm-h2k`, one Playwright test in 2.0 minutes. The test dispatches Enter and an ordinary key during the startup gate, asserts intro/terminal state is unchanged, then verifies normal post-startup intro dismissal.
- **Scope:** Mouse behavior and post-startup input behavior are unchanged. The paste guard is implemented; the regression's direct startup input assertions focus on keyboard events.
- **CI concurrency:** push run #207 was cancelled and PR run #208 completed for the same source head, demonstrating that the shared source-branch concurrency group now coalesces the two event types.
- **Remaining manual validation:** owner-run fresh-world/resume and normal-browser smoke checks are still pending. Do not merge PR #1 without explicit authorization; `main` remains untouched.
- **Release cleanup gate:** keep temporary QA accounts and test harness for planned manual validation, then remove them before release or player-registration implementation.


## CI concurrency correction — 2026-12-29

- Push and pull-request runs from the same source branch now use a shared concurrency group: `browser-tests-${{ github.event.pull_request.head.ref || github.ref_name }}`.
- Older runs on that branch are cancelled when a newer run starts, regardless of whether the event is `push` or `pull_request`. This prevents duplicate event types from separately occupying the single self-hosted runner.
- CI-only change; no gameplay or test implementation changed. Do not poll the resulting Actions run; wait for the owner to report completion.


## Latest verified regression result — Actions #208 (2026-12-29)

- [Actions #208](https://github.com/Doomlazer/Hacker2000/actions/runs/52469021608) passed on `win11-arm-h2k`, testing source head `7046a200412e53f5a6619aecc267099a508e45c6`; one Playwright test passed in 2.0 minutes.
- Startup keyboard input guard is now **VERIFIED**, not merely implemented: Enter and an ordinary character sent while the game is not ready are discarded and do not alter the intro or terminal; post-startup intro dismissal still works.
- Existing M1 persistence suite also passed, including both full reloads, all 10,000 filesystems restored before welcome-back, terminal transcript and active brute-job resumption, email/filesystem/world-state persistence, game clock, save failure recovery, and atomic array-batch rollback.
- CI concurrency behavior was observed as intended: same-head push run #207 cancelled; PR run #208 completed successfully.
- **Next priority:** owner-run manual fresh-world/resume smoke test and normal-browser check. Remaining known coverage gaps are listed in the latest DEVELOPMENT_LOG entry. Keep PR #1 open and do not merge without authorization.

## Current pickup — 2026-12-29

- **Branch:** `maintenance/m1-test-harness`; PR #1 remains open. Do not merge or modify `main` without explicit authorization.
- **Latest known code/test revision:** `bd2bbf20bf66f373a2150bf6a9d35153f8e917ae`.
- **Pending verification:** Actions [#233](https://github.com/Doomlazer/Hacker2000/actions/runs/52476375786) was pending at the last lookup. Do not poll; the owner will report when it completes. If the owner says `k`/`ok`, treat that as a possible completion signal and inspect the run.
- **IMPLEMENTED — UNVERIFIED:** brute-force checkpoint persistence now records search progress about once per second, immediately on start/close; the regression compares the exact persisted password index and loop count before and after reload. The owner accepts the possible repetition of roughly the last second of work, but not a restart from zero.
- **IMPLEMENTED — UNVERIFIED:** `MAIL` opens the player's assigned mailbox directly without provider/account/password prompts; current UI/storage are retained.
- **OBSERVED / USER-REPORTED, DEFERRED:** clicking in the email body area unexpectedly changes the current email. Keep this as a known mail UI issue for later follow-up; do not overhaul the mail app during M1 unless this blocks the current acceptance path.
- **VERIFIED by automation only:** covered local/remote filesystem create/write/delete and reload persistence, email-provider filesystem/message persistence, and representative save-failure/atomicity paths passed Actions #222. The owner explicitly deferred manual repetition; do not claim human verification or universal storage durability.
- **M1 direction:** finish the current pending verification, then use the roadmap to close remaining M1 acceptance gaps. Do not ask the owner to repeat the covered filesystem tests. Keep QA credentials/test mode/bridge and Playwright scaffolding behind the existing pre-release/player-registration cleanup gate.
- **Deferred:** mail-app overhaul, DNS gameplay/infrastructure redesign, cryptography/decryption gameplay, player registration, and unrelated child-window lifecycle changes remain outside the approved scope.


## Current pickup update — DELETEALL full wipe VERIFIED (2026-12-29)

- **Latest verified code/test commit:** `67ae0959fbeeabcef1a9b14995fbd04d70b242bc` on `maintenance/m1-test-harness`.
- **Actions #242 PASSED:** [run details](https://github.com/Doomlazer/Hacker2000/actions/runs/52480720193), self-hosted regression runner; one Playwright test passed.
- **User-reported stale brute windows after starting a new game:** addressed by gating storage-layer persistence writes/deletes during `DELETEALL`, clearing and draining brute checkpoint writes, then deleting the entire existing IndexedDB database.
- **Complete wipe is VERIFIED by automation:** test confirms the DB is absent before fresh-world startup; after reload, arrays contains exactly the ten expected fresh-world records, filesystems contains exactly the 9,986 location-backed filesystem IDs (not 10,000 nodes), and no old brute windows/checkpoint record returns.
- **Why 9,986:** `nodes` has 10,000 entries but `createAllFS()` iterates `locations`, which has 9,986. The earlier failing assertion incorrectly used `nodes.length`; corrected test now checks the exact expected filesystem IDs.
- **No schema changes:** DB version, stores, and record formats remain unchanged.
- **Other M1 evidence remains:** automated filesystem/email/world-state persistence, brute checkpoint resume, direct MAIL access, save-failure recovery and atomic array rollback have passed. Owner deferred human repetition of file-persistence tests; label these automated-VERIFIED only.
- **Next:** review the current roadmap for any remaining agreed M1 blocker; do not repeat file persistence manually. Keep PR #1 open and do not merge without explicit authorization. Keep temporary QA accounts/test mode/bridge and test scaffolding behind the pre-release/player-registration cleanup gate.
