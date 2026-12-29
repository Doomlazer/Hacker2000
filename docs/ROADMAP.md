# Roadmap and Outstanding Work

This roadmap separates repository-confirmed limitations from proposed work. The owner controls gameplay, visual direction and roadmap priorities; the assistant owns routine engineering execution within the agreed direction.

## Current release posture

**Playable alpha.** The repository README says bugs and missing features remain and persistence is a work in progress. The source audit did not run the game, so no feature should be promoted to "verified stable" solely from code inspection.

## P0 — Establish a reliable baseline

- [x] **Automated fresh-world and saved-world persistence regression — VERIFIED.** The merged M1 suite passed in Actions [#242](https://github.com/Doomlazer/Hacker2000/actions/runs/52480720193) on self-hosted `win11-arm-h2k`. Coverage includes local/remote filesystem mutations over real reloads, email-provider mailbox data, player/world/DNS state, game-clock continuity, terminal transcript restoration, exact brute-force checkpoint continuation, representative save-failure recovery, atomic array-batch rollback, and complete `DELETEALL` plus clean fresh-world database reconstruction. This is automated verification of covered paths, not human verification or a universal durability guarantee. The owner has deferred manual repetition of filesystem persistence tests.
- [ ] **Periodic ordinary-browser QA (optional checkpoint, not a routine development gate).** The checklist in [ORDINARY_BROWSER_SMOKE_TEST.md](ORDINARY_BROWSER_SMOKE_TEST.md) is available for occasional human validation. The owner has explicitly declined frequent manual smoke testing; use automated regression for routine verification and request human testing only when a result genuinely requires human observation or judgment.
- [ ] Reproduce and document persistence failures; define backup/reset behavior before changing the storage schema.
- [ ] Verify active nuclear-event persistence; the M1 regression checks nuclear-state snapshots but does not create and resume an active event.
- [ ] Verify full email UI send/receive behavior. Automated coverage of provider data and synthetic messages does not exercise the complete UI workflow.
- [ ] Independently inject failures at remaining background-save call sites; current regression verifies representative failure reporting/recovery, not every call site.
- [ ] Define reload policy and tests for reader, card, audio and Minesweeper child windows.
- [ ] Verify audio startup and user-provided URL behavior, including browser autoplay restrictions and failure handling.

- [x] Route identified background save call sites through a shared diagnostic handler and verify representative failures/recovery. Individual call sites are not each independently failure-injected.

## Foundation restructuring — active direction

- [x] Add explicit fatal-startup diagnostics to the saved-world existence check, fresh-world cleanup and initialization, and saved-world restore paths. PRs #29–#31 are merged; fresh-world failure points and the remaining persistence boundaries are failure-injected through `init()`, and saved-world reload is covered by the full browser suite. All three PRs passed full Playwright regression on `win11-arm-h2k` (Actions #346, #349 and #354). No retry/recovery UI is added; fatal failures retain the existing incomplete-startup behavior.


The owner has redirected post-M1 work toward major foundation restructuring and future-proofing. Use incremental, behavior-preserving changes backed by the automated browser regression; do not make owner-run smoke tests a gate for routine work. The assistant owns routine engineering delivery, including merging completed and validated refactors within agreed scope.

- [ ] Reduce persistence/global-state/script-order coupling in measured slices; avoid a broad rewrite.
- [ ] Continue extracting cohesive runtime responsibilities from `main.js` while preserving classic-script compatibility.
- [x] **World persistence orchestration extraction — VERIFIED and merged (PR #7).** Save/load snapshots, brute-force checkpoints and background-save diagnostics moved from `main.js` to `js/persistence/worldPersistence.js`; classic-script integration and public function names are preserved. Actions [#256](https://github.com/Doomlazer/Hacker2000/actions/runs/52486223570) passed on `win11-arm-h2k`.
- [x] **Shared IndexedDB transaction boundary — VERIFIED and merged (PR #5).** `H2KIndexedDB` owns database opening, existing-store setup, transaction completion/error/abort handling and connection closure for both `ArrayStorage` and `FileSystem`. Actions [#250](https://github.com/Doomlazer/Hacker2000/actions/runs/52484744563) passed on `win11-arm-h2k`. The v2 database schema and stored record formats are unchanged.

**Latest verified batch — AUTOMATED-VERIFIED and MERGED (PR #10):** the virtual-computer generation boundary moved from `js/computer/computerUtils.js` into `js/computer/computerGeneration.js`. The six generation functions retain their global names and current algorithms. The existing Playwright scenario checks generated account/node metadata, standard filesystem layout and commands, provider/DNS host mapping, DNS filesystems, mailbox folder/password consistency and the special Mal90 computer. No additional fresh-world boot was added. Actions [#52490630515](https://github.com/Doomlazer/Hacker2000/actions/runs/52490630515) passed on self-hosted `win11-arm-h2k` for application-code revision `5cf667d9824fe7a037171da00a32f7adda020c98`. PR #10 merged to `main` at `02c8a4e999a33659a85fc13055170516733382ed`.

## P1 — Resolve known integration and usability debt

- [ ] Fix or remove stale JSON script tags in `index.html`; retain the actual `fetch()` data-loading path.
- [ ] Document and test window focus/priority behavior.
- [ ] Improve terminal tab completion and update the in-game manual when behavior changes.
- [ ] Decide whether the CanvasBrowser prototype is intended. If yes, integrate its files consistently, load the correct modules and add tests; otherwise label/archive it as experimental.
- [ ] Decide whether WebGL is a real rendering target. If not, remove misleading unused initialization; if yes, define a migration plan and benchmark against Canvas.
- [ ] Audit the destructive `DELETEALL` path and add a safer confirmation/reset UX if it remains player-accessible.
- [ ] Add a repeatable way to export/backup and restore a saved world.

## P2 — Product/game design decisions

These are candidate design topics, not confirmed commitments:

- [ ] Define the core player objective and progression loop.
- [ ] Decide whether missions, contracts, factions, reputation, unlocks or a narrative campaign are part of the intended game.
- [ ] Define how cash and crypto are earned, spent and balanced; determine whether these fields are legacy scaffolding or core systems.
- [ ] Decide the intended role and player controls for nuclear/world simulation.
- [ ] Define the intended depth of phone, email, BBS and social-engineering interactions.
- [ ] Decide whether a functional in-game web browser is a core feature or a discarded experiment.
- [ ] Define supported browsers, minimum device capabilities and mobile/touch expectations.

## P3 — Engineering quality

- [ ] Add automated static checks or lightweight tests for deterministic helpers and data shape validation.
- [ ] Add data schema/version documentation for `locations.json`, `cities.json`, `nodes.json`, `map.json` and password data.
- [ ] Add IndexedDB migration tests before changing DB_VERSION or stored structures.
- [ ] Add diagnostic logging that can be enabled without flooding normal play.
- [ ] Reduce startup memory/time pressure from large world datasets; profile before optimizing.
- [ ] Audit external asset/audio licensing and document attribution/redistribution requirements.
- [ ] Establish a release/milestone versioning convention.

## Immediate next work

- **PR #25 — AUTOMATED-VERIFIED and MERGED:** network session and telephone handlers `sshCommand()`, `hangupCommand()` and `dialCommand()` now live in `js/computer/networkCommands.js`; classic-script loading and global command names are preserved. The complete Playwright regression passed in Actions [#52574947682](https://github.com/Doomlazer/Hacker2000/actions/runs/52574947682) on self-hosted `win11-arm-h2k`; PR #25 was squash-merged as `4d1ea4c65416f5054c2ba49ab05dd6d61c6eed2f`.
- **Chained SSH regression — IMPLEMENTED, AWAITING VERIFICATION (PR #33):** calls the actual `sshCommand()` twice, checks player → intermediate → third computer stack/active-node/authentication context, then verifies each `EXIT` restores the preceding node and local `EXIT` closes the terminal. This is an existing gameplay capability, not a new feature. No SSH session save/reload expectation is assumed. The full Playwright regression passed in Actions [#365](https://github.com/Doomlazer/Hacker2000/actions/runs/52590144367) against tested code revision `51268557ba929f6e14145eb1d62b9f92a67e2b16`.
- [x] **Terminal filesystem attachment reference — AUTOMATED-VERIFIED.** `attachNode()` now assigns the terminal's filesystem from `node.fileSystem`, the authoritative per-node instance. The existing local and remote QA terminal paths no longer overwrite the attachment and assert exact object identity after attachment. Verified in PR #35, merged as `350b2791c217720c8bb1dbaf16976a66f43d7ed8`; full Playwright Actions run #375 (`52592504319`) passed on tested head `857e8d643b813d75f01079cfdeb7bb8096a331cc`. This reuses the existing world boot and filesystem persistence scenario; it does not add a duplicate persistence test.

## Priority policy

P0 is reliability and regression baseline. The automated browser suite is the routine verification path; periodic human testing is not a prerequisite for every change. Foundation restructuring proceeds incrementally without changing established gameplay. P1 addresses known rough edges and unfinished integration. P2 requires design-owner decisions. P3 is engineering hardening.


## Post-M1 direction — 2026-12-29

M1 is **CLOSED / MERGED** in `main` at `7d095c84721e08c79f1fb6ac517fd9cc2f01f7cc` (PR #1). Actions #242 is the last verified full regression before merge. No post-merge Actions result is claimed.

The owner has redirected the next phase toward foundation restructuring; routine owner-run smoke testing is not a development gate. The automated browser regression remains the normal verification path. QA accounts, credentials, `?testMode=1`, `window.__H2K_TEST__` and Playwright scaffolding remain intentionally in place until the agreed cleanup gate: before release or player-registration implementation.

## Temporary development tasks

- [x] VERIFIED at the tested revision: keyboard-only intro dismissal, atomic world-array rollback, and brute-job reload continuation passed Actions #52464050008. The transcript/startup-ordering gap was closed and verified by Actions #52466063471.
- [x] Expand automated coverage to filesystem mutations, email persistence, DNS/world state, game clock, save-failure recovery and reload/resume.
- [ ] Remove all temporary QA accounts, credentials, test-mode hooks, test tooling and related documentation before release / player-registration implementation.


- [x] VERIFIED in Actions #52464050008: keyboard input used to dismiss the intro is consumed; actual Enter and ordinary-key events do not reach or execute in the terminal. Mouse-dismissal behavior is unchanged. Manual fresh-start confirmation remains pending.
- [x] VERIFIED in Actions #52464050008: `saveAllArrays()` commits its named world-array records in one IndexedDB readwrite transaction. The QA regression aborts after the second queued write and confirms the prior snapshot remains intact. Filesystem records remain separate transactions.


- [x] Add QA-only startup timing instrumentation to distinguish browser navigation/assets, fresh-world filesystem generation and writes, email population, and saved-world filesystem restoration. Analyze the next reported Actions run before considering performance changes.


### M1 startup timing findings

- [x] Instrument QA startup and resume phases. The first diagnostic run shows fresh-world initialization spends about 69.1 seconds generating and persisting 9,986 filesystems; JSON loading is under a second and email population/persistence is about 0.9 seconds. Resume restores 10,000 filesystems in about 9.2 seconds after array loading.
- [x] Do not optimize based on headless Playwright startup timing. Run #52464050008 measured about 90.9 seconds for fresh-world initialization and 11.0 / 8.6 seconds for resume, while the owner reports about 7 seconds locally and under 10 seconds in Edge on the runner. The existing phase breakdown attributed about 69.1 seconds to generating and persisting 9,986 filesystems; JSON loading was under one second and email population/persistence about 0.9 seconds. A controlled browser comparison is now IMPLEMENTED — UNVERIFIED; see below.

### M1 reload restoration — active brute jobs and terminal session

- **VERIFIED in Actions #52464050008:** On saved-world load, active brute-force window records are rehydrated with `aniRect.prototype` and reattached to `cast`, while remaining in `player.bruteWindow` so `doBrute()` continues from the saved search state. Invalid target/account references are skipped with a diagnostic rather than being attached as broken windows.
- **Prior test limitation discovered:** Actions #52464050008 verified a manually inserted marker after an explicit `saveWorld()` call, not transcript persistence from an ordinary Enter-key command. Manual testing showed ordinary command output could be lost on refresh. Resume also appended/spoke `Welcome back...` before the filesystem-load loop. Both fixes and the stronger regression are now VERIFIED by Actions #52466063471; the new test types a real command through `keyHandler`, relies on its awaited save without a separate saveWorld call, and asserts the resume announcement follows completion of every filesystem load.
- **Regression added:** Playwright creates an active QA brute job and a recognizable terminal-output marker, reloads, verifies the marker precedes the welcome-back message, checks the brute window is a live `aniRect` in `cast`, and exercises a further brute-search step.
- **Verification:** Actions #52464050008 passed the previous suite. The command-driven transcript and filesystem-before-welcome assertions passed in Actions #52466063471 on `win11-arm-h2k` (one Playwright test, 1.8 minutes).
- **Remaining separate lifecycle gap:** Reader, card, audio and Minesweeper windows have different state semantics and are not part of this change. Their reload policy remains unresolved; no blanket reset or restoration is implied.


### Latest M1 verification — Actions #52466063471

- **VERIFIED:** ordinary terminal command output survives reload through the real Enter-key command path, without a separate manual `saveWorld()` call.
- **VERIFIED:** resume diagnostics show all 10,000/10,000 filesystems restored before `resume-welcome-back`; the welcome message (and TTS) is emitted only after filesystem restoration and compatibility migrations.
- **VERIFIED:** active brute-force work resumes and advances after reload; the complete existing persistence/save-failure suite also passed.
- **Evidence:** [Actions #52466063471](https://github.com/Doomlazer/Hacker2000/actions/runs/52466063471), success on `win11-arm-h2k`, tested HEAD `cd40aad704b4f00940df998855ccca3c51ea934e`, one Playwright test passed in 1.8 minutes.
- **Still outstanding:** owner-run manual fresh-world/resume and normal-browser smoke checks. Do not merge until explicitly authorized. QA accounts and harness remain temporary and must be removed before release/player registration.


### Startup input during world generation/loading — IMPLEMENTED, awaiting verification

- **User-reported behavior:** Enter pressed during fresh-world generation could dismiss the intro before the game became interactive, making the intro appear to be skipped when startup completed.
- **Change on the maintenance branch:** doKeyDown() now discards all keyboard events while H2K_GAME_READY is false. It does not buffer or replay them. The paste handler applies the same startup gate. The gate opens on the first game frame, after fresh-world generation/email setup or saved-world restoration has scheduled the game loop.
- **Regression added:** Playwright forces the startup state, dispatches Enter and an ordinary character key, and asserts the intro, terminal input, and transcript remain unchanged. It then verifies the existing post-startup intro-dismissal behavior still consumes the key.
- **Status:** IMPLEMENTED — UNVERIFIED pending the next Actions run. This does not change mouse/title-screen behavior or intro dismissal after startup.


### Latest M1 verification — Actions #208 (2026-12-29)

- **VERIFIED:** startup keyboard events are discarded while `H2K_GAME_READY` is false; Enter and an ordinary key do not dismiss the intro or enter terminal input. Normal post-startup intro dismissal still works.
- **VERIFIED:** the complete existing Playwright persistence regression passed, including local/remote authentication, terminal file create/write/delete over two real reloads, email-provider data, world/DNS state, game-clock continuity, brute-force job resume, terminal transcript restoration before welcome-back, save-failure recovery, and atomic array-batch rollback.
- **Resume ordering:** both reloads restored 10,000/10,000 filesystems before the welcome-back announcement.
- **Evidence:** [Actions #208](https://github.com/Doomlazer/Hacker2000/actions/runs/52469021608), self-hosted `win11-arm-h2k`, source head `7046a200412e53f5a6619aecc267099a508e45c6`, one Playwright test passed in 2.0 minutes.
- **CI scheduling:** push run #207 was cancelled while the same-head PR run #208 completed, confirming the shared push/PR concurrency group behavior.
- **Still outstanding:** owner-run manual fresh-world/resume and normal-browser smoke checks; email UI send/receive; active nuclear-event persistence; independent failure injection at every background save call site; reader/card/audio/Minesweeper child-window lifecycle. PR #1 remains open; no merge without explicit authorization. QA account/test-harness removal remains a pre-release/player-registration gate.


### Controlled browser startup comparison — IMPLEMENTED, awaiting Actions

- A QA-only startup diagnostic now measures browser launch separately from page navigation and game readiness.
- It reports JSON fetches, world-record preparation, total filesystem-generation time, total IndexedDB filesystem-persistence time, email population/persistence, map/DNS setup, and first-frame timing.
- CI compares bundled Chromium headless, bundled Chromium headed, and installed Microsoft Edge headless on the same self-hosted runner. Each diagnostic invocation uses a fresh browser context and isolated IndexedDB state. The startup-only spec is excluded from the normal `npm run test:e2e` persistence regression, so the normal suite does not pay for an extra fresh-world generation.
- Diagnostic steps continue even if a browser mode cannot launch, so the ordinary M1 regression still runs. A failed diagnostic mode must be interpreted as unavailable/inconclusive, not as a performance result.
- **Status:** IMPLEMENTED — UNVERIFIED. Wait for the owner to report the Actions result. Do not poll. No performance optimization is authorized or justified until the comparison identifies the slow phase and browser-specific difference.


## Browser startup comparison — VERIFIED diagnostic evidence

Actions #220 compared fresh-world startup in bundled Chromium headless/headed and installed Edge headless. First-frame times were 83.1 s, 77.5 s and 13.8 s respectively. In bundled Chromium headless, filesystem generation took 8.7 s while IndexedDB persistence took 71.9 s for 9,986 filesystems. This points to browser/runtime-specific IndexedDB write performance in the test environment; it does not prove an inherent world-generation algorithm problem. Do not optimize generation from Chromium-only timings. The one-off benchmark steps have been removed from routine CI; the normal persistence regression remains.


### CI browser selection — VERIFIED (Actions #222)

The regular Playwright regression suite now runs in installed Microsoft Edge via `H2K_BROWSER_CHANNEL: msedge`. **VERIFIED:** Actions #222 ran on `win11-arm-h2k`; logs confirm the Edge channel and the full suite passed (1 test, 35.0 s). This changes only the CI test browser, not the browser used by players. Chromium remains available for deliberate comparison. Note: the workflow still installs Playwright Chromium; removing that install is a separate cleanup and has not been done.


## M1 persistence verification clarification and follow-up — 2026-12-28

- Latest code/test revision: `bd2bbf20bf66f373a2150bf6a9d35153f8e917ae`; Actions [#233](https://github.com/Doomlazer/Hacker2000/actions/runs/52476375786) pending at last lookup. Wait for owner-reported completion; do not poll.

- **Automated filesystem persistence: VERIFIED.** Actions #222 passed local/remote file creation, writing, deletion and reload checks, plus email-provider filesystem/message persistence and save-failure/atomicity probes. The owner has deferred manual repetition of those file-persistence tests. This is automated verification only, not human verification or a guarantee against all browser/device/storage failure modes.
- **Brute-force progress:** a manual reload test reported that the window returned but search progress restarted. The prior automated check verified window restoration/advancement but did not assert the exact checkpoint; it was insufficient. A separate `bruteJobs` checkpoint record and exact-index/loop-count regression are **IMPLEMENTED — UNVERIFIED** pending CI.
- **Mail access:** `MAIL` is being changed to open the player's assigned mailbox directly without provider/account/password entry. Existing UI and message storage are retained; overhaul remains deferred. Implementation and normal-command regression are **IMPLEMENTED — UNVERIFIED** pending CI.


## Known issue recorded during M1 — email body click changes selection

- **OBSERVED / USER-REPORTED:** clicking in the email body/content area changes the current email selection unexpectedly.
- **Disposition:** record for follow-up; do not expand current M1 direct-mailbox access into a mail UI overhaul. Reassess after M1 unless it blocks acceptance of the current mail access path.
- **M1 priority:** verify the pending brute-force checkpoint and direct-mailbox changes, then address remaining M1 acceptance gaps. The owner accepts up to approximately one second of repeated brute-force work after reload; restarting from the beginning is not acceptable.
- Filesystem persistence remains **VERIFIED by automated tests only** for the covered paths; human repetition is explicitly deferred.


### M1 latest verification — Actions #233 (2026-12-28)

- [x] **VERIFIED:** brute-force search checkpoint survives reload. The regression asserts the exact persisted password index and loop count before the restored job advances. Owner accepts up to approximately one second of repeated search work; restarting from the beginning is not acceptable.
- [x] **VERIFIED:** normal terminal `MAIL` command opens the player's assigned mailbox without credential prompts; provider filesystem and Inbox/Sent are checked. Existing mail UI/storage remain; overhaul is not part of M1.
- [x] **VERIFIED:** complete Playwright regression passed on self-hosted `win11-arm-h2k`, Actions [#233](https://github.com/Doomlazer/Hacker2000/actions/runs/52476375786), tested HEAD `bd2bbf20bf66f373a2150bf6a9d35153f8e917ae`; one test passed in 59.6 seconds. Includes local/remote file mutations and deletion across real reloads, email data, DNS/world state, game-clock continuity, terminal transcript restoration, save-failure recovery and atomic batch rollback.
- **Filesystem verification boundary:** covered filesystem persistence is automated-VERIFIED. Owner deferred human repetition; do not describe it as human-verified or universally durable.
- **OBSERVED / USER-REPORTED:** clicking inside the email body unexpectedly changes the selected email. Deferred for follow-up; do not expand M1 into a mail UI overhaul unless this blocks acceptance of direct mailbox access.
- **Still outstanding / classify before closure:** normal-browser fresh-world/resume smoke test; full email UI send/receive; active nuclear-event persistence; per-callsite background-save failure injection; reader/card/audio/Minesweeper child-window reload lifecycle. These are not all automatically M1 blockers; compare each against the agreed M1 acceptance criteria before deciding. QA accounts and test hooks remain a pre-release/player-registration cleanup gate.


## M1 acceptance review — 2026-12-28

**Disposition: the agreed M1 persistence acceptance criteria are covered by passing automated regression.** Actions [#233](https://github.com/Doomlazer/Hacker2000/actions/runs/52476375786) passed on self-hosted `win11-arm-h2k` against `bd2bbf20bf66f373a2150bf6a9d35153f8e917ae`. Verified paths include player/remote filesystem mutation and reload persistence, email-provider mailbox data, player/world/DNS state, game-clock continuity, exact brute-force checkpoint restoration, terminal transcript ordering, direct mailbox access, representative save-failure reporting/recovery, and atomic world-array rollback.

The owner explicitly deferred human repetition of filesystem persistence tests; automated verification is the accepted evidence for those covered paths. Do not describe them as human-verified or universally durable.

**Not M1 blockers by themselves:** full email UI send/receive coverage, active nuclear-event persistence, independent failure injection at every background-save callsite, reader/card/audio/Minesweeper child-window lifecycle, audio autoplay/URL behavior, and general focus/drag/scroll/map interaction coverage. These remain broader P0 baseline or follow-up items and should be handled as separately scoped work, not silently added to M1.

**Remaining practical closeout check:** a short ordinary-browser smoke test of fresh startup/resume and the primary terminal/mail/brute interactions is useful to catch browser/UI integration issues not represented by Playwright. It must not repeat filesystem persistence test cases. If the owner elects to defer this smoke check, document that limitation rather than claiming manual validation.

**Known deferred issue:** clicking inside the email body unexpectedly changes the selected email (OBSERVED / USER-REPORTED). Keep out of M1 unless it blocks the newly verified direct-mailbox access path. Do not start a mail-app overhaul.

**Temporary QA cleanup:** test accounts, credentials, `?testMode=1`, `window.__H2K_TEST__`, and Playwright scaffolding remain intentionally in place for validation. Remove them before release or player-registration implementation, as previously agreed.


### DELETEALL and fresh-game brute checkpoint isolation — IMPLEMENTED, awaiting verification

- **User-reported:** brute-force windows from a previous game reappeared after starting a new game and refreshing.
- **Source-audited:** the standalone `bruteJobs` checkpoint could be written by the still-running frame loop while `DELETEALL` was deleting IndexedDB; fresh-world startup also lacked explicit orphan-key cleanup.
- **Implemented on `maintenance/m1-test-harness`:** stop and drain brute checkpoint writes before whole-database deletion; clear in-memory jobs; delete any orphaned `bruteJobs` key on fresh-world startup.
- **Regression added:** create two active jobs, execute the real `DELETEALL` terminal command, reload into a new world, assert no old jobs/windows return.
- **Status:** IMPLEMENTED — UNVERIFIED pending Actions [#236](https://github.com/Doomlazer/Hacker2000/actions/runs/52478433587). Do not mark fixed until the run passes.
- **Preserved:** ordinary saved-world brute progress restoration and one-second checkpoint cadence; no IndexedDB schema changes.


### DELETEALL complete persistence wipe — IMPLEMENTED, awaiting verification

- **Acceptance:** DELETEALL removes the complete saved game, not only brute-force checkpoints.
- **Regression:** verify the database is absent before reload; after fresh-world initialization, assert exactly the ten expected arrays-store keys, no stale extra keys, and a filesystems-store record for every new node; assert no brute windows return.
- **Earlier Actions #236:** passed only the narrower brute-checkpoint test and does not establish complete wipe behavior.
- **Current Actions #237:** pending/in progress for the expanded test at `83266cf`. Status remains IMPLEMENTED — UNVERIFIED until the run passes.


### DELETEALL complete persistence wipe — VERIFIED (2026-12-29)

- [Actions #242](https://github.com/Doomlazer/Hacker2000/actions/runs/52480720193) passed on the self-hosted runner against `67ae0959fbeeabcef1a9b14995fbd04d70b242bc`.
- The regression verifies the entire `VirtualFileSystemDB` is absent immediately after the real `DELETEALL` command and before reload.
- After fresh-world startup, it verifies exactly ten expected arrays-store records, no stale `bruteJobs` record, exactly 9,986 filesystem records matching the expected location indices, and zero restored brute windows.
- The filesystem count is 9,986 because `createAllFS()` iterates the 9,986-entry `locations` dataset; `nodes` has 10,000 entries. The test compares exact expected keys, not just counts.
- Storage-layer guards block queued/background writes and deletes during the wipe. No database schema changes.
- This supersedes the earlier IMPLEMENTED — UNVERIFIED entries for complete DELETEALL verification. Full wipe is automated-VERIFIED; no human verification is claimed.


## 2026-12-29 — CI docs-only pull-request filtering corrected

- **Cause:** the browser workflow excluded documentation paths on `push` but not on `pull_request`; opening a docs-only PR therefore started the full suite.
- **Correction:** added the same `paths-ignore` patterns (`docs/**` and `**/*.md`) to the `pull_request` opened/reopened trigger.
- **Verification:** PR #3 merged at `7b9bbbfeb5e9f3c6f39556a5034ac133bf28bfd9`. Actions [#246](https://github.com/Doomlazer/Hacker2000/actions/runs/52483067923) passed the full browser regression on `win11-arm-h2k`; push run #245 was cancelled by the shared concurrency rule. The docs-only skip is supported by the trigger configuration; it was not separately exercised by a docs-only test PR after the correction.
- **Scope:** workflow configuration only; no game code or test behavior changed.

## Next manual checkpoint

Run [ORDINARY_BROWSER_SMOKE_TEST.md](ORDINARY_BROWSER_SMOKE_TEST.md) in a normal browser context. Use a private/incognito context for clean-world startup so an existing save is not disturbed. The checklist explicitly excludes manual filesystem create/write/delete retests and destructive `DELETEALL` use in the normal profile.


### Player mail window runtime extraction — VERIFIED and MERGED

- PR [#15](https://github.com/Doomlazer/Hacker2000/pull/15) merged at `27a6d3185b01e6de4e7e28d1d587f2133a86e69a`.
- Actions [#52494203488](https://github.com/Doomlazer/Hacker2000/actions/runs/52494203488) passed on self-hosted `win11-arm-h2k`.
- `attachMailFilesystem()`, `loadMailFolders()`, `loadPlayerMailbox()` and `spawnMailWin()` live in `js/computer/mailWindow.js`; global names and call sites are preserved.


## 2026-12-29 — Verified computer runtime extractions

- **PR #15 — Player mail window runtime:** merged at `27a6d3185b01e6de4e7e28d1d587f2133a86e69a`; Actions [#52494203488](https://github.com/Doomlazer/Hacker2000/actions/runs/52494203488) passed on `win11-arm-h2k`. Mail filesystem attachment, mailbox loading and window creation are in `js/computer/mailWindow.js`.
- **PR #16 — Filesystem command handlers:** merged at `d9b4b4b919f38eeaf428a7d990aa189943b1d03e`; Actions [#52495039935](https://github.com/Doomlazer/Hacker2000/actions/runs/52495039935) passed on `win11-arm-h2k`. Shared target resolution and TOUCH/WRITE/DEL/READ/CD/LS/PWD handlers are in `js/computer/filesystemCommands.js`; regression covers navigation and invalid targets.
- Both are AUTOMATED-VERIFIED source-ownership extractions. No intentional gameplay, terminal UI, persistence-format or filesystem-schema changes.


### Map and network-discovery command extraction — AUTOMATED-VERIFIED and MERGED

- **PR:** [#20 — Extract map and network-discovery commands](https://github.com/Doomlazer/Hacker2000/pull/20), merged at `37b5d301c837acf82286103b743c26125aa3aae7`.
- **Implementation:** moved `mapCommand()`, `scanCommand()` and `regCommand()` to `js/computer/mapCommands.js`; command parsing/dispatch and classic-script global handler names remain unchanged.
- **Regression:** Actions [#52496249948](https://github.com/Doomlazer/Hacker2000/actions/runs/52496249948) passed on self-hosted `win11-arm-h2k`. Playwright covered map node/city toggles, centering/reset/zoom, deterministic SCAN discovery and SCAN REG registration output.
- **Compatibility boundary:** extracted function bodies were source-compared with the originals and moved unchanged. Existing shared map/player/world globals and renderer/input ownership remain in place. No intended gameplay, map algorithm, persistence-format or UI change.
- **Status:** AUTOMATED-VERIFIED and MERGED. This supersedes the earlier IMPLEMENTED — UNVERIFIED entry.


## 2026-12-29 — Obvious runtime bug fixes (verification pending)

- **Branch:** `fix/obvious-runtime-bugs`, based on main `9cf034b61d7ccd69d5b3e1f10b40039689050d29`.
- **Implemented — UNVERIFIED:** brute-force processing now skips a nuked target instead of aborting the entire job loop; log cleanup checks the correct array length before joining retained lines; SCAN checks the consistently named `discovered` property and fresh-world node setup initializes it while removing the old typo; generated gibberish now respects the requested output length.
- **Compatibility detail:** gibberish generation retains the existing loop and random-number consumption, then truncates to the requested length. This avoids shifting subsequent world-generation randomness while fixing oversized generated file contents.
- **Regression coverage added:** multiple brute jobs with a nuked first target; 150-line log cleanup retaining the final 100 newline-delimited lines; repeat SCAN avoiding rediscovery/requeue; consistent fresh-world discovery state; requested gibberish lengths with unchanged RNG call counts.
- **Verification:** pending self-hosted Playwright regression. Do not mark these changes verified until the workflow passes.


## Latest verified batch — PR #23 runtime bug fixes (2026-12-29)

- **PR:** [#23 — Fix audited runtime bugs](https://github.com/Doomlazer/Hacker2000/pull/23), merged to `main`.
- **Merge commit / main HEAD at merge:** `8499cbdb52dbfd02dcc8d715a368a1b61eb5ae0b`.
- **Tested application revision:** `396ecfb117d828cacc4dd3bfbd021532d7843862`.
- **Verification:** Actions [#52498980921](https://github.com/Doomlazer/Hacker2000/actions/runs/52498980921) completed successfully; the Playwright browser regression job and all steps passed. Workflow run #305.
- **Fixes:** brute-force processing now skips a nuked target without blocking later jobs; log trimming retains the latest 100 newline-delimited entries; SCAN and fresh-world initialization consistently use `discovered`, including nodes without location records; `generateGiberish(length)` honors requested output length while preserving its random-call sequence.
- **Regression coverage:** job isolation, 150-to-100-line log cleanup, repeat-scan deduplication, all-node discovery initialization, generated lengths and RNG call counts.
- **Status:** AUTOMATED-VERIFIED and MERGED. No intended gameplay, UI, persistence-schema or RNG-sequence change.
- This entry supersedes earlier statements that PR #23 was pending verification.

## 2026-12-29 — Network session and telephone command extraction verified

- PR [#25](https://github.com/Doomlazer/Hacker2000/pull/25) extracts SSH, HANGUP and DIAL handlers into `js/computer/networkCommands.js`, retaining classic-script globals and existing collaborator ownership.
- **AUTOMATED-VERIFIED:** Actions [#52574947682](${runUrl}), run #321, passed the complete Playwright regression on self-hosted `win11-arm-h2k` against `0f8ba7e414de95a226354fe8d2a8ad833eba25ae`.
- Regression covers SSH connection/authentication setup, HANGUP audio/output and DIAL filtering/DTMF, alongside the existing persistence suite. QA-only deterministic scan fixtures and node filesystem binding were corrected as part of test stabilization.
- No intended gameplay, UI, persistence schema or player-facing command behavior changes. PR #25 is merged.


## 2026-12-29 — Brute-force subsystem extraction

- **AUTOMATED-VERIFIED / MERGED:** PR [#26](https://github.com/Doomlazer/Hacker2000/pull/26), squash merge `4c8635defaadf2916670c139111e96fdb8b9d5ba`.
- Extracted the brute-force command and simulation functions into `js/computer/bruteForce.js`, retaining existing global interfaces and collaborator ownership.
- Full Playwright regression passed against final PR head in Actions [#328](https://github.com/Doomlazer/Hacker2000/actions/runs/52576217687).
- No intended gameplay, UI, authentication-policy or persistence-schema changes.

## 2026-12-29 — Computer-generation subsystem audit

- **SOURCE-AUDITED / PROPOSED:** `js/computer/computerGeneration.js` combines generic filesystem construction, account/network identity generation, special authored node content and email-server population.
- Before extraction, map callers and initialization order and characterize random consumption and representative generated/persisted outputs. Avoid changing procedural generation or authored content as part of a structural refactor.
- No code changes have been made; this is an engineering candidate, not an approved gameplay change.


- [x] **Audit correction (2026-12-29):** the computer-generation module was already extracted and verified in PR #10. The later note proposing another extraction of the same functions is superseded; the next review is the distinct `worldInitialization.js` orchestration boundary. No gameplay or persistence behavior changed.


## 2026-12-29 maintenance closeout — PR #27

**VERIFIED / MERGED:** Removed four obsolete inert JSON script tags while retaining the existing explicit dataset-fetch path. Corrected the browser-test runner selector to the registered self-hosted Windows x64 labels. Full Playwright regression passed in [Actions #332](https://github.com/Doomlazer/Hacker2000/actions/runs/52577369096); merged as `32cc968b2b582c1ed28426e2ac41a182afb7a0cb`. No gameplay, visual or persistence changes. The next source-audit target remains `js/world/worldInitialization.js` orchestration.


## World-initialization orchestration — source-audited (2026-12-29)

- **OBSERVED / SOURCE-AUDITED:** `js/world/worldInitialization.js` owns dataset loading, node preparation, 50-item filesystem generation/save batches, map/DNS setup and email population. The generation algorithms are already extracted to `computerGeneration.js`; no duplicate extraction is needed.
- **Risk to investigate:** several async phases are started without being returned/awaited by their caller, leaving filesystem-generation and email-population failures outside a consistent startup error boundary. This is not yet a confirmed runtime defect.
- **Compatibility constraints:** preserve the 9,986-location / 10,000-node distinction, index alignment, phase order, random-call consumption, batch size/concurrency, filesystem contents and persistence formats.
- **Next test task:** extend the existing fresh-world QA probe and Playwright scenario to assert both dataset counts/index boundaries and exercise startup phase failure propagation. Reuse the existing fresh-world boot; do not add another expensive boot. No implementation refactor is authorized by this source audit alone.


## 2026-12-29 — World initialization contract coverage — VERIFIED / MERGED

- **PR #28:** [Lock world initialization contracts](https://github.com/Doomlazer/Hacker2000/pull/28), squash merge `71085702157a3a33f1e8e1d64b50027665cfd813`.
- Full Playwright regression passed in [Actions #336](https://github.com/Doomlazer/Hacker2000/actions/runs/52579472483) against tested head `34d8d016f9b41f3c6fee51989c4fb895064d6e61` on the self-hosted Windows x64 runner.
- Existing fresh-world scenario now asserts 10,000 nodes / 9,986 locations / 14 difference and the ordered startup phase transitions through first frame. Existing expensive boot reused.
- Test-only instrumentation/assertions; no production behavior, gameplay, visuals, persistence schema or generated content changed.
- **Next:** add focused startup error-boundary tests for filesystem generation/persistence, DNS filesystem save, and email population/provider persistence. The detached async transitions remain source-audited risk only; do not describe them as a confirmed runtime defect or change orchestration without test evidence.

## 2026-12-29 — Fresh-world failure propagation — VERIFIED / MERGED

- PR [#29](https://github.com/Doomlazer/Hacker2000/pull/29) merged as `98a962dd6fd79c294228a3f3cb5f373f352b6ed8`; full Playwright passed on tested head `a4713160713eaa295a4a47965e1a1e899ec799bc` in [Actions #346](https://github.com/Doomlazer/Hacker2000/actions/runs/52581837803).
- Failure propagation now spans dataset loader chaining, filesystem generation/persistence, map/DNS setup, email population and provider filesystem persistence. One fresh-world startup boundary records `fresh-world-startup-failed` and logs the originating error.
- Isolated QA probes cover five failure points and restore all patched globals.
- Preserved startup order, batching/concurrency, random-call behavior, generated content, persistence formats and classic-script integration. No gameplay, visual, schema or external-network changes.
- **Next:** continue the foundation audit at another concrete lifecycle/error boundary, reusing existing QA boots and avoiding speculative refactors. No gameplay or visual changes without owner input.


## 2026-12-29 — Startup persistence failure boundaries complete — VERIFIED / MERGED

- [x] **PR #31:** saved-world existence-check failure and fresh-world stale-checkpoint cleanup failure now have explicit diagnostic boundaries. QA injects both through the real `init()` path and asserts their diagnostic markers/messages.
- **Verification:** Full Playwright regression passed on `win11-arm-h2k`, Actions [#354](https://github.com/Doomlazer/Hacker2000/actions/runs/52584596632), tested PR head `afdb8a969ffc859664ecc20d78be3501a829d29a`; all job steps succeeded. Merged as `0e7a7746376c0f9066c57ccf6fb5bbf8b44d1f81`.
- **Combined lifecycle coverage:** PR #29 covers fresh-world generation, persistence, DNS and email failure propagation; PR #30 catches saved-world restore failures; PR #31 covers the initial saved-world existence check and fresh-world cleanup. Resume-specific injected failure is not separately tested, but the catch boundary is implemented; normal saved-world reload remains covered.
- **Limits:** diagnostics only; fatal startup remains incomplete with no retry or recovery UI. No schema, gameplay, visual or network changes.


## Completed — interactive authentication boundary (PR #32)

- **AUTOMATED-VERIFIED / MERGED:** interactive terminal username/password handshake extracted to `js/computer/authentication.js`; `computerCommands.js` retains dispatch and delegates to the helper.
- Full Playwright regression passed against PR head `44f1e891d1864c81eb1757a5783bc69ee7ed8073` on `win11-arm-h2k`, Actions [#360 attempt 2](https://github.com/Doomlazer/Hacker2000/actions/runs/52585905904). Squash merge: `e80c2809f20907f49089c730334f9f09e6afc0c0`.
- Coverage includes wrong-username and wrong-password failure thresholds and successful interactive authentication state. Existing authentication quirks were intentionally preserved.
- **Still outstanding:** explicit chained-SSH regression: connect player → intermediate → third computer, assert active terminal/session stack at each hop, then disconnect one hop and assert restoration of the intermediate session. This remains a test gap, not a missing gameplay feature.


### Chained SSH regression — expanded requirement

The regression must verify the complete unwind sequence, not merely one pop: connect player → intermediate → third computer; `EXIT` from the third computer returns to the intermediate; a second `EXIT` returns to the player machine; and `EXIT` at the local machine retains its existing terminal-close behavior. At every stage assert the connection stack, active terminal/node binding, and restored authentication context. `HANGUP` is the separate phone-call command and is not the SSH close operation. This is test coverage for existing behavior; no networking redesign is requested.


## Regression efficiency review — 2026-12-29

- Preserve the single expensive fresh-world Playwright boot; use the existing scenario for subsystem probes and real reload checks.
- Do not add another remote-filesystem persistence test: M1 already verifies local and remote file create/write/delete across reloads, using the real SSH/authentication route. Its QA helper explicitly binds the remote node filesystem after connecting, so production `attachNode()` filesystem resolution remains a separate, narrower integration boundary.
- Keep the isolated SSH/DIAL/HANGUP command probe for their individual handler contracts, and use one chained-SSH probe for repeated SSH setup plus multi-hop `EXIT` restoration. Avoid a second synthetic stack-only test.
- Remove assertions duplicated by an immediately preceding full snapshot equality check; retain independent assertions that prove separate behavior.
