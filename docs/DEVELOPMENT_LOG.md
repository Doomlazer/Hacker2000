## 2026-12-29 — Terminal filesystem attachment reference correction

- **Branch:** `fix/attach-node-filesystem-reference`.
- **Finding:** source audit showed `attachNode()` assigned `window.fileSystem = FileSystem[node.id]`, although the authoritative per-node instance is held by `node.fileSystem`. The existing QA terminal helper then overwrote the attachment for local and remote targets, masking the production assignment.
- **Change:** `attachNode()` now assigns `node.fileSystem`. The QA helper no longer overwrites the reference and asserts strict identity between the terminal's attached filesystem and its active node's filesystem after both local attachment and real SSH authentication.
- **Regression scope:** reuses the existing single fresh-world Playwright scenario and local/remote terminal commands. No additional world boot or duplicate persistence test. The assertion checks attachment identity, while existing tests continue to cover filesystem commands and reload persistence.
- **Compatibility:** no IndexedDB schema, stored data, command semantics, SSH behavior, gameplay or visual changes intended. `node.fileSystem` remains the source of truth.
- **Verification:** AUTOMATED-VERIFIED. Full Playwright browser regression passed in Actions run #375 (`52592504319`) on tested head `857e8d643b813d75f01079cfdeb7bb8096a331cc`. PR #35 merged to main as `350b2791c217720c8bb1dbaf16976a66f43d7ed8`.

---

# Development Log

This log records auditable milestones. Add an entry whenever a meaningful implementation, test, design or documentation milestone is reached.

## 2026-12-28 — Initial repository audit and Game Bible foundation

- **Repository:** `Doomlazer/Hacker2000`
- **Branch:** `main`
- **Audited commit:** `b74927e51fe15c71cf84590aa0143ae0f4ecd78b`
- **Commit date:** 2026-10-24
- **Audit type:** Static source/repository inspection. No browser runtime or end-to-end tests performed.
- **Work completed:** Mapped root structure, active JavaScript files, data/asset folders, command dispatcher, in-game help, player model, startup/save lifecycle and experimental subsystems.
- **Key findings:** Playable-alpha status; substantial simulated OS/network/filesystem/email/phone/audio/side-game/nuclear systems; IndexedDB persistence flagged as work in progress; known focus/window-priority and tab-completion bugs; browser and WebGL prototypes not integrated into active runtime.
- **Documentation added:** Game Bible, feature inventory, roadmap, architecture, technical reference, development log and LLM handoff.
- **Code changes:** Documentation only; game implementation was not changed.
- **Next milestone:** Run a browser smoke-test and save/load regression pass, then update feature statuses based on observed behavior.

## 2026-12-29 — M1 background persistence failure handling

- **Branch:** `maintenance/m1-test-harness`
- **Goal:** Ensure background saves started by terminal commands, authentication logging and log maintenance report rejected IndexedDB writes rather than creating unhandled promise rejections.
- **Changes:** Added a shared background-persistence rejection handler with contextual console diagnostics. QA mode retains structured diagnostics for regression assertions. Routed the command dispatcher, successful brute-force authentication logging and log-maintenance saves through the handler. This iteration's follow-up audit also routed TOUCH/WRITE/DEL, SSH connect/disconnect logs, failed-authentication logs, email deletion/read-state saves, and nuclear-state saves through the same handler. SSH connect/disconnect now save both filesystem logs that they mutate; failed-authentication logging now explicitly saves its modified filesystem. No retry policy, command timing change, save schema change or player-facing UI was introduced.
- **Verification:** Added a Playwright probe that injects an IndexedDB open failure through the real terminal command dispatcher, asserts the contextual failure is captured, then verifies a subsequent awaited world save succeeds. Existing direct FileSystem and ArrayStorage failure/recovery probes remain.
- **Runtime status:** The full regression passed in [GitHub Actions #94](https://github.com/Doomlazer/Hacker2000/actions/runs/52458160561), testing commit `ceac40b2e99399cee36a2a63aff4853f264363c3`, on self-hosted runner `win11-arm-h2k`: 1 Playwright test passed in 1.6 minutes. This run includes the initial shared-handler implementation and command-path injected failure test; it predates the follow-up audit changes below.
- **Known limitation:** The injected command-path test exercises the shared background handler. Other newly routed filesystem call sites are not each forced to fail independently in this regression. A final run is required for the follow-up audit changes.
- **Documentation updated:** Roadmap and LLM handoff.
- **Next step:** Confirm the full browser regression run, then continue the M1 persistence/source audit and manual fresh-world/resume smoke test.

## 2026-12-29 — Shared IndexedDB transaction boundary merged

- **PR / merge:** [PR #5 — Centralize IndexedDB transaction handling](https://github.com/Doomlazer/Hacker2000/pull/5), merge commit `175ba543e8956d58bd7f7e640c97724c968e3b28`.
- **Implementation:** `H2KIndexedDB` now owns database opening, existing-store setup, transaction completion/error/abort handling and connection closure. `ArrayStorage` and `FileSystem` retain domain-specific APIs and their `openDatabase()` failure-injection seams.
- **Compatibility:** preserved `VirtualFileSystemDB` v2, both object stores, keys, record formats, per-filesystem save serialization, array batch atomicity, and the DELETEALL persistence guard. No gameplay/UI/command changes.
- **Verification:** Actions [#250](https://github.com/Doomlazer/Hacker2000/actions/runs/52484744563) passed the full Playwright regression on self-hosted `win11-arm-h2k` against PR head `a6619bc7b9f2dc8cd77bf68f56517414ce3621f7` (one Playwright job; all steps successful).
- **Architectural value:** persistence operations now share one low-level transaction lifecycle instead of duplicating open/close/error handling in two facades. This is a first incremental boundary, not a complete persistence redesign.
- **Next:** continue the architecture audit and choose the next high-value coupling reduction; prioritize clear subsystem ownership and explicit dependencies while retaining behavior and regression coverage.

## 2026-12-29 — Extract world persistence from the main runtime script

- **Branch / PR:** `refactor/separate-world-persistence`; PR #7 — `Separate world persistence orchestration`.
- **Change:** moved world/player snapshot save and restore (`saveAllArrays`, `loadAllArrays`), brute-force checkpoint save/restore, and background persistence diagnostics into `js/persistence/worldPersistence.js`.
- **Integration:** added the new classic script after the existing runtime/computer scripts in `index.html`. This preserves the current classic-script/global compatibility model; functions are invoked only after all scripts have loaded.
- **Compatibility:** no storage schema, keys, record formats, gameplay, command behavior or UI changes intended. Existing call sites in command handling, brute-force simulation, nuclear state and logging continue to use the same global function names.
- **Status:** IMPLEMENTED — AWAITING AUTOMATED VERIFICATION. Code head `eaf8a61e8b370659f288d841f0e7597e8cde1524`; Actions [#256](https://github.com/Doomlazer/Hacker2000/actions/runs/52486223570) is queued on `win11-arm-h2k`. The source move and script order have been checked; do not mark behavior verified until the Playwright regression passes.
- **Architectural value:** `main.js` no longer owns world persistence orchestration; its responsibilities are narrowed toward startup, world generation and the frame loop. This remains an incremental extraction, not a module-system migration.

## Entry template

### YYYY-MM-DD — Milestone title

- **Commit:** `<SHA>`
- **Goal:**
- **Changes:**
- **Files/systems affected:**
- **Verification:** Include exact test steps, environment and outcome.
- **Regressions/known issues:**
- **Documentation updated:**
- **Next step:**

## Historical context

The repository's most recent commit at the audit baseline is titled `readmail indicator` (2026-10-24). The immediately preceding commit history includes `email still broken` (2026-10-20), indicating email reliability should be included in the first regression pass. Commit messages are context only; they are not proof of current defects.


## 2026-12-28 — Temporary QA accounts and browser-test scaffold

- **Repository:** `Doomlazer/Hacker2000`
- **Branch:** `maintenance/m1-test-harness`
- **Work completed:** Added explicit `?testMode=1` support that assigns temporary known credentials to the player's starting computer (node 0) and a designated QA remote computer (node 3). The game terminal displays the credentials only in test mode. A test-only bridge invokes the existing SSH and command-handler authentication path.
- **Automation:** Added Playwright configuration and an end-to-end test for local/remote authentication and saved-account reload, plus setup documentation.
- **Credentials:** Local `qa-local / H2K-local-2000`; remote `qa-remote / H2K-remote-2000`. Public development-only values; not suitable for real accounts.
- **Verification:** GitHub Actions Playwright run `52427073806` passed on Ubuntu 24.04 / Chromium 141. The test created a fresh world, authenticated to node 0 and node 3 through the existing SSH/command-handler path, saved the world, reloaded it and authenticated to node 3 again. The run also exposed a reload bug: serialized proxy-window objects were mistaken for live `aniRect` instances. Clearing the transient proxy-window array during restore allowed the normal SSH path to recreate it. This verifies the covered QA flow, not the entire persistence system.
- **Release cleanup requirement:** Remove QA account injection, credentials, test bridge, Playwright scaffolding and QA documentation before release or before implementing player registration. Do not merge these accounts into normal game content.
- **Next step:** Run `npm install`, install Playwright Chromium, then `npm run test:e2e` on a clean test browser profile. Record environment and actual result before considering this milestone verified.


## 2026-12-28 — Terminal file-management commands and persistence regression coverage

- **Branch:** `maintenance/m1-test-harness`
- **Goal:** Exercise filesystem persistence through normal player-facing terminal commands instead of direct filesystem API calls in the QA test.
- **Changes:** Added `TOUCH`, `WRITE` and `DEL` to the terminal dispatcher and standard command listings. `TOUCH` refuses to overwrite existing entries; `WRITE` updates an existing file; `DEL` removes files only, not directories. The commands check the target file and parent-directory permissions before mutation and save the affected filesystem.
- **Compatibility:** New worlds install the command entries during filesystem generation. Existing saved worlds receive missing command entries during load without changing the IndexedDB schema or save-record format.
- **Automation:** Updated the Playwright regression to authenticate through SSH, issue the three terminal commands on local node 0 and remote node 3, reload and verify file contents, delete both files through `DEL`, then reload again and verify both files are absent.
- **Verification:** Implementation committed; automated workflow result pending. Do not consider this milestone passed until the self-hosted Windows runner completes the Playwright test.
- **Release cleanup requirement:** QA accounts, test-mode bridge/credentials, Playwright QA scaffolding and related temporary documentation must still be removed before release or player registration.


## 2026-12-28 — QA terminal output capture correction

- **Branch:** `maintenance/m1-test-harness`
- **Starting commit:** `31c1bf67d1311060cf8f202f6d651cd01ee1b1f0`
- **Goal:** Remove a test-harness false failure so the filesystem regression can exercise real terminal commands.
- **Finding:** `aniRect.setText()` appends terminal output to `win.displayLines`; `win.text` contains the window's original text and is not the current terminal transcript. The previous test bridge returned `win.text`, so the test compared the welcome banner instead of the `TOUCH` command response.
- **Change:** `runTerminalCommand()` now snapshots the display-line count before command dispatch and returns only the newly appended lines after the filesystem save promise resolves. No game command behavior, filesystem implementation, persistence schema, or reload sequence was changed.
- **Verification:** Awaiting a new GitHub Actions run on the self-hosted Windows runner. The previous run `52447388479` is not evidence of a filesystem failure; its output assertion read the wrong property. Filesystem creation/content/deletion persistence remains unverified.
- **Next step:** Run the full Playwright flow, including both reloads. Diagnose the next actual failing assertion if any; update this log and the handoff with the run URL, runner, timing, and exact outcome.


## 2026-12-28 — M1 persistence regression run #42

- **Branch/commit tested:** `maintenance/m1-test-harness` at `208f82d384c5842ec44018ad08f9eb458690eced`.
- **Run:** [GitHub Actions #42](https://github.com/Doomlazer/Hacker2000/actions/runs/52448477912), self-hosted Windows runner at `C:\actions-runner-H2k\_work\Hacker2000\Hacker2000`.
- **Startup:** Initial game readiness at approximately 65.9 seconds; first reload readiness at 77.8 seconds elapsed; second reload readiness at 85.3 seconds elapsed. Both reloads were retained.
- **Passed in this run:** QA local and remote authentication; terminal TOUCH and WRITE on node 0 and node 3; save before reload; both files and their contents verified after first reload; terminal DEL on both nodes; both files verified absent after second reload.
- **Failure:** Playwright exited nonzero only at the final unexpected-page-error assertion (`authentication.spec.js:113`). The diagnostic listener now stores objects `{message, stack}`, but the final filter still compares each object directly to the string `"WebGL unavailable"`. Consequently, the known expected WebGL error from each page load is incorrectly included in `unexpectedPageErrors`. The logs show the same known error on initial load and both reloads; no other page errors or console errors were reported.
- **Interpretation:** The filesystem creation, content persistence, deletion, and deletion persistence assertions all completed successfully in this run. The overall workflow is not green yet because of the stale error-filter assertion. This is strong positive test evidence, but do not label the workflow fully passed until the assertion is corrected and a clean rerun completes.
- **Next step:** Correct the final filter to inspect each error object's `.message` field (and continue to fail on all messages other than the exact expected WebGL-unavailable error); rerun the full test with both reloads unchanged.


## 2026-12-28 — QA error-filter correction after M1 run #42

- **Approved work item:** Continue the already-approved M1 persistence test harness and regression workflow without pausing for approval on each narrow test correction.
- **Branch:** `maintenance/m1-test-harness`
- **Prior run:** [Actions #42](https://github.com/Doomlazer/Hacker2000/actions/runs/52448477912), tested code commit `208f82d384c5842ec44018ad08f9eb458690eced`.
- **Finding:** The page-error listener stores objects with `message` and `stack`, but the final assertion compared each object directly with the expected WebGL error string. The filesystem assertions had all completed successfully before this final assertion failed.
- **Change:** In `tests/e2e/authentication.spec.js`, the unexpected-error filter now compares `error.message` to the exact expected `"WebGL unavailable"` message. Other page errors remain test failures.
- **Scope preserved:** No game runtime behavior, filesystem implementation, persistence schema, QA login path, or reload/assertion sequence changed.
- **Verification:** A new full Playwright run is triggered by this commit. Awaiting its result; do not mark the workflow green until the new run completes successfully.
- **Next:** Inspect the complete run logs, record final status and timing, and resolve any further failure within the approved M1 test scope. Keep both reloads intact.


## 2026-12-28 — M1 filesystem persistence regression passed (Actions run #47)

- **Branch/commit tested:** `maintenance/m1-test-harness` at `c4e2c97500c9067f735e5d0966300df32bf4a73f`.
- **Run:** [GitHub Actions #47](https://github.com/Doomlazer/Hacker2000/actions/runs/52449206402); completed successfully on the self-hosted Windows runner.
- **Verification:** The full Playwright browser regression passed. It authenticated the temporary local and remote QA accounts, created and wrote files through the in-game `TOUCH` and `WRITE` commands on nodes 0 and 3, reloaded and verified both files and contents, deleted both through `DEL`, reloaded again and verified both files absent. The final page-error assertion also passed after it was corrected to inspect each error object's `.message`; only the exact known headless-Chromium `WebGL unavailable` error is excluded, while other page errors remain failures.
- **Reload policy:** Both reloads remain in the test and are essential to the persistence proof.
- **Scope:** This establishes the covered local/remote file create, content-write, delete and reload-persistence paths. It does not by itself complete every M1 acceptance criterion: email mutation persistence and detectable failed/incomplete-save behavior still need separate verification.
- **Next:** Extend M1 coverage to the remaining agreed persistence criteria, without changing the DB schema or removing the reload checks. Keep the temporary QA-account/test-harness removal gate in force before release or player-registration work.


## 2026-12-28/29 — M1 persistence regression run #48

- **Tested commit:** `57d26e7f0e2584e60599ec659cc528d86305a0a8` on `maintenance/m1-test-harness`.
- **Result:** [GitHub Actions run #48](https://github.com/Doomlazer/Hacker2000/actions/runs/52450385569) passed: 1 Playwright test, 1.8 minutes, on the `win11-arm-h2k` self-hosted Windows runner.
- **Startup timing:** initial game readiness at 75.6 seconds; first reload ready at 92.5 seconds elapsed; second reload ready at 103.6 seconds elapsed. Keep the full reload cycles.
- **Email provider filesystem:** verified the player's email account password matches the player account; inbox and sent folders contain messages; a synthetic test message created in the provider Inbox survives a full reload with its content intact; deleting that message persists across the following reload. This tests provider filesystem persistence directly, not the email UI's send/receive workflow.
- **Filesystem mutations:** local node 0 and remote node 3 accepted terminal `TOUCH`, `WRITE`, and `DEL`; file contents survived reload and deletions remained absent after the second reload. Remote authentication also remained functional after reload.
- **Save failure handling:** injected a controlled IndexedDB open failure into `FileSystem.save()`; the save promise rejected with the expected error, and a subsequent save succeeded, demonstrating recovery of the per-filesystem save queue.
- **Diagnostics:** no unexpected page or console errors. The exact known `WebGL unavailable` headless-Chromium error remains the only filtered page error. Node emitted a `punycode` deprecation warning; it did not fail the test.
- **M1 status:** the agreed automated acceptance paths for filesystem creation/write/deletion persistence, email-provider filesystem persistence, authentication persistence, and detectable filesystem save failure/recovery now pass in this regression. This does not prove all possible world-state save paths or every email UI operation. Continue a manual fresh-world/resume smoke check before declaring the whole persistence milestone closed.
- **Next:** review the persistence implementation for any remaining untested failure paths, then perform the agreed manual fresh-world/resume smoke check. Keep test credentials and QA bridge behind the documented removal gate before release/player registration.


## 2026-12-29 — M1 broader world-state audit and DNS persistence correction

- **Branch/base:** `maintenance/m1-test-harness`, starting at `d7955013fc17aff492eb59e884e7beead2c7d620`.
- **Audit:** Traced `saveAllArrays()` and `loadAllArrays()`, plus the player model, map and nuclear-event structures.
- **Finding/fix:** The save routine wrote the `DNSServers` array to the `DNSKeys` record and immediately overwrote that record with the actual `DNSKeys` object. Load expected a separate `DNSServers` record. Corrected the save key and made load retain the built-in DNS defaults when an older save has no `DNSServers` record. This does not change the IndexedDB schema or record formats.
- **Regression coverage added:** QA-only read-only snapshot of selected player fields, map feature count/first feature geometry type, and serialized nuclear-event fields; Playwright compares the snapshot before and after its existing first reload. The test does not launch a nuclear event; an empty list only verifies empty-state preservation.
- **Other persistence paths confirmed in source:** player object in `gUsers[0]`; map in `map`; nuclear events in `nukes`; game-clock origin in `gUsers[1]`. Source presence alone is not runtime verification.
- **Manual smoke checklist (still pending user execution):**
  1. Use a separate browser profile or a browser with no existing Hacker2000 IndexedDB data. Do not clear a valued save.
  2. Open the game over HTTP and wait for the initial world generation and player terminal to finish. Record browser/OS and any console errors.
  3. Confirm the starting player identity, home terminal, map and ordinary navigation are present; use normal map controls to change the selected country or visible map layers if those controls are available.
  4. Make one ordinary harmless in-game change that triggers the normal save path (for example, a harmless terminal command), then reload the page.
  5. Confirm the same player/world resumes, the map renders, and the selected player/map state remains as expected. Confirm the terminal and a known filesystem still work.
  6. Reload once more and confirm the same state remains stable.
  7. Do not trigger a nuclear launch just to test persistence. If a saved test world naturally contains a nuclear event, compare its event state before/after reload; otherwise record active-event persistence as not exercised.
- **Verification status at commit preparation:** Prior automated run #48 remains green for its covered scope. The newly added DNS and world-state assertions require a fresh Actions run. The manual clean-start/resume check remains pending.
- **Next:** Inspect the new Actions run, then ask the owner to perform the manual checklist in a separate browser profile. Do not close M1 until both automated results and the required manual check are recorded.
- **QA cleanup gate:** Retain temporary QA tooling only on this maintenance branch; remove it before release or player-registration implementation.



## 2026-12-29 — Additional persistence-path audit (source-only)

- **Branch/commit audited:** `maintenance/m1-test-harness` at `d2bf68dc1bb6429039b476b3144e0b0f170b5cec`.
- **Global array-save path:** `commandHandler()` calls `saveAllArrays()` without awaiting its promise or handling rejection. The function writes several array records through `ArrayStorage.save()`. Current injected save-failure coverage exercises only `FileSystem.save()`; it does not prove that a failure saving global player/map/DNS/nuke records is surfaced or recovered. This is a concrete coverage gap, not yet a confirmed data-loss reproduction.
- **Player/window references:** the player object includes arrays holding live proxy, reader, card and brute-force window objects. Resume explicitly clears proxy-window references and resets the mail window, but the inspected load path does not similarly normalize reader/card/brute arrays. Record as a source-level risk for targeted verification; do not infer a player-visible failure without a reproducing test.
- **Game clock:** `gUsers[1]` persists the game-clock origin and resume restores it, but the current world-state probe does not compare the formatted game time across reload.
- **Changes:** documentation only. No runtime code, IndexedDB schema/version, save format or game behavior changed.
- **Next:** await the owner-reported result of Actions [run #53](https://github.com/Doomlazer/Hacker2000/actions/runs/52451376258) without polling; then decide whether to add narrow tests for global-array save failure and game-clock continuity. Manual fresh-world/resume smoke test remains required.


## 2026-12-29 — Global array-save and game-clock regression probes added

- **Branch/base:** `maintenance/m1-test-harness` at `b1ba3fe34d79d5f1d1a9347003508ccda982793c`.
- **QA bridge additions:** read-only game-clock probe returns the formatted game date plus comparable local timestamps; a controlled array-storage failure helper injects an `ArrayStorage.openDatabase()` rejection, awaits `saveAllArrays()`, restores the real opener, then verifies a subsequent full save succeeds.
- **Playwright coverage:** checks game-clock progression across the first full reload against elapsed wall time (three-second tolerance); checks global array-save rejection and recovery independently of the existing per-filesystem save-failure test. Both existing reloads remain unchanged.
- **Failure-test boundary:** direct awaited `saveAllArrays()` is tested. The fire-and-forget invocation from `commandHandler()` remains unmodified and its rejection handling is not established. A transaction failure after some earlier array records have committed is also not simulated.
- **Scope:** QA-only probes and regression assertions; no production save orchestration, schema, DB version or record format changes.
- **Still outstanding:** targeted verification of transient player window references; user-run fresh-world/resume smoke test; active nuclear-event persistence only if a suitable existing event is available.
- **Verification:** Actions run triggered by this commit; link to be recorded after creation. Do not poll; owner will report when the run finishes.


## 2026-12-29 — Close DNS persistence regression-probe omission

- **Branch/base:** `maintenance/m1-test-harness`, starting at `e7fedc05e48cbf97d5184461c668729e0a9ffe07`.
- **Audit finding:** The DNS save/load defect had been corrected, but the earlier `getWorldStatePersistenceProbe()` returned only player, map and nuclear state. The accompanying log and handoff described a DNS assertion that was not actually present in the code. This is a test/documentation mismatch, not a new runtime defect.
- **Correction:** Added a snapshot of `DNSServers` and a structured clone of `DNSKeys` to the QA probe. Playwright now explicitly compares both values after the existing first reload. This exercises the intended storage key and the DNS key object without changing normal save/load behavior.
- **Scope:** Test-only coverage and documentation correction. No IndexedDB schema, version, record format, production save orchestration or player-visible behavior changed. Both full reloads remain.
- **Verification:** New Actions run triggered by this commit; result is intentionally left for the owner to report. Earlier runs #53/#54 were observed as failed but their logs have not been inspected, per owner instruction.
- **Next:** Review the owner-reported CI result; continue to require manual fresh-world/resume smoke testing before closing M1. QA accounts and bridge remain behind the release/player-registration removal gate.


## 2026-12-29 — Strengthen DNS persistence test with a non-default value

- **Branch:** `maintenance/m1-test-harness`.
- **Reason:** Merely comparing the default DNS server list before and after reload could pass even if the persisted `DNSServers` record were missing, because the backward-compatible load fallback restores the same defaults.
- **Change:** The QA bridge can temporarily set a controlled DNS list. Playwright now saves a non-default pair, verifies that exact pair after the first reload, restores the original list, saves again, and verifies the original list after the second reload. DNS key data is also compared across the first reload.
- **Safety/scope:** This mutation is confined to the isolated Playwright QA world and is restored before the second reload. No normal-game behavior, IndexedDB schema/version, or record format changed. Both full reloads remain.
- **Verification:** New Actions run triggered by the test changes; owner will report when it completes. No waiting or polling.


## 2026-12-29 — Prevent intro-dismissal key from reaching terminal

- **Branch:** `maintenance/m1-test-harness`.
- **Observed behavior:** On a fresh game, dismissing the intro with a keypress (likely Enter) could also deliver that same keypress to the focused terminal. An Enter key with an empty command produces `SYNTAX ERROR: No command`, masking the expected `mal-90` startup text.
- **Change:** `doKeyDown()` now clears `player.intro` and immediately returns when the intro is active. The dismissal key is consumed and is not forwarded to the terminal.
- **Scope:** One-line input-routing correction; no command parser, startup sequence, persistence behavior, or gameplay systems changed.
- **Verification:** Code and documentation committed on the M1 maintenance branch. Browser regression workflow is triggered; owner will report its result. Manual confirmation should include dismissing the intro and checking that the initial `mal-90` text remains visible.


## 2026-12-29 — Add startup timing diagnostics to M1 browser regression

- **Branch:** `maintenance/m1-test-harness`.
- **Goal:** Explain why the self-hosted runner takes roughly 60–75 seconds to reach game readiness when the owner's local browser takes around 10–20 seconds.
- **Instrumentation:** In QA mode only, the game records elapsed startup marks for script evaluation, IndexedDB world detection, fresh-world JSON fetches, world-record preparation, filesystem generation versus filesystem persistence (sampled batches plus totals), map/DNS setup, email population versus provider-filesystem persistence, saved-world array restore versus filesystem restore, and the first game frame.
- **Playwright diagnostics:** Logs navigation response/DOMContentLoaded/load timings, relevant JavaScript and JSON/map resource durations and transfer sizes, and the game's startup timeline after initial startup and each of the two reloads. Existing readiness waits, heartbeats, and persistence assertions remain unchanged.
- **Scope:** Diagnostics only; no startup ordering, generation strategy, readiness condition, persistence behavior, or gameplay behavior changed. Instrumentation is gated by `?testMode=1`.
- **Verification:** Commit triggers the existing browser regression. Await the owner's report of the Actions result; do not poll. Compare fresh-world startup with reload timings to determine whether the dominant cost is asset loading, filesystem generation/writes, email population, or saved-filesystem restoration.


## 2026-12-29 — Analyze first startup timing and correct world-state test baseline

- **Diagnostic run:** [GitHub Actions #56](https://github.com/Doomlazer/Hacker2000/actions/runs/52455242588), tested commit `4c8a1d43639d3bc3f26458f62c799b1fabc7c2fd`, self-hosted runner `win11-arm-h2k` (Windows, Node 22, Playwright/Chromium).
- **Fresh-world timing:** navigation 0.4 s; JSON/data preparation completed within roughly 0.7 s; generation and IndexedDB persistence of 9,986 filesystems took 69.1 s; map/DNS setup about 0.1 s; email-provider population and persistence about 0.9 s; first game frame at about 70.9 s.
- **Resume timing:** array restore about 0.15 s; restoring 10,000 filesystems about 9.2 s; first game frame at about 9.5 s after reload navigation. This confirms that first-run filesystem generation and persistence, rather than Playwright installation or asset download, dominate runner startup.
- **Test failure:** the expanded world-state equality assertion failed because its baseline was captured before the test authenticated to QA computers. Those intentional SSH logins added the two QA computer IPs to `player.compromisedComputers`; the after-reload snapshot therefore correctly contained those changes. This was a test-baseline ordering issue, not evidence of lost persistence.
- **Correction:** moved the world-state baseline capture to after QA authentication and terminal file operations, immediately before the save/reload. This preserves the assertion while including intentional test mutations in the expected state.
- **Scope:** no game startup, filesystem generation, persistence, or gameplay behavior was changed. Both reloads and real readiness checks remain.
- **Next:** rerun the browser regression and inspect the next owner-reported result. Do not optimize generation until the timing data and correctness tests are stable; later performance work should profile the cost of generating and persisting the 9,986 filesystems separately.
 

## 2026-12-28 — Intro click and empty-command terminal input correction

- **Branch:** `maintenance/m1-test-harness`
- **Observed behavior:** On a fresh game, clicking the title screen dismisses the intro. Pressing Enter afterward submits an empty terminal command and prints `SYNTAX ERROR: No command`. Pressing a printable key works normally. The earlier keyboard-dismissal fix correctly consumes the key used while the intro is active; this report exposed the separate mouse-dismissal path and empty-prompt behavior.
- **Changes:** `doMouseDown()` now returns immediately after dismissing the intro, consuming that click rather than allowing it to interact with the game underneath. Terminal Enter now ignores whitespace-only input instead of dispatching an empty command. Non-empty command behavior is unchanged.
- **Automation:** Extended the existing Playwright regression to assert that the intro-dismissal click is consumed and that Enter on an empty prompt leaves terminal output unchanged. Existing full reload and persistence assertions remain intact.
- **Verification:** Commit pushed; GitHub Actions run is pending owner review. Manual confirmation in the user's browser is still useful for the title-screen flow.
- **Scope:** No save-data, IndexedDB schema, command syntax, or gameplay changes.
- **Next step:** Review the Actions result, then repeat the fresh-game title-screen check in the normal browser.


## 2026-12-29 — M1 remaining background-save call-site audit

- **Branch:** `maintenance/m1-test-harness`.
- **Audit:** Re-scanned every JavaScript source file for `saveAllArrays()` and filesystem `.save()` calls, then inspected each un-awaited call in context.
- **Changes:** Routed the TOUCH, WRITE and DEL filesystem saves; SSH connection and disconnection logs; failed-authentication logs; email deletion and read-state saves; and nuclear-state saves through `handleBackgroundPersistence()`. SSH connect/disconnect mutate two different filesystems, so both are now saved rather than only the destination-side filesystem. Failed-authentication log writes now explicitly save their filesystem.
- **Already handled:** command-dispatch world-state saves, brute-force authentication logging and log maintenance were already routed through the helper. Startup generation, email population and explicit QA/save operations await their saves. The remaining apparent `saveAllArrays()` in `frame()` is commented-out legacy autosave code.
- **Verification boundary:** The previous passing run #94 validates the shared helper through the command-dispatch failure probe, but it predates these follow-up call-site changes. The next full Playwright run must validate no regressions. Individual injected failures for every logging/email/nuclear call site are not yet covered.
- **Next:** Confirm the new full regression run, then continue with player transient-window state and remaining save/load consistency checks. Manual fresh-world/resume smoke testing remains outstanding.


## 2026-12-29 — M1 post-audit regression passed (Actions #102)

- **Branch / tested commit:** `maintenance/m1-test-harness` at `71c0e25c64e3ef2a11c8ccf1f33f49d85c28de7b`.
- **Workflow:** [GitHub Actions #102](https://github.com/Doomlazer/Hacker2000/actions/runs/52459570523) completed successfully. The Playwright job ran on the self-hosted Windows runner `win11-arm-h2k`, using Node 22.24.0 and Chromium.
- **Result:** 1 Playwright end-to-end test passed in 2.1 minutes. All authentication, filesystem, email, world-state, game-clock, and save-failure checks passed. This is the first confirmed green run after the full background-save call-site audit.
- **Persistence coverage:** QA authentication to local node 0 and remote node 3; TOUCH/WRITE/DEL through the terminal on both computers; file content survives the first full reload and deletion survives the second; email provider password/inbox/sent data and a synthetic message survive reload; DNS server list and DNS keys survive reload; player/map/nuclear-state snapshots remain consistent; game-clock continuity; injected FileSystem, ArrayStorage, and command-dispatch save failures are reported and subsequent saves recover.
- **Timing diagnostics:** Fresh-world initialization reached the first frame at about 92.5 seconds, including generation and persistence of 9,986 filesystems (about 89.8 seconds). The two saved-world reloads reached the first frame in about 9.1 and 9.6 seconds. These headless Playwright timings differ substantially from the owner's direct observations (about 7 seconds locally and under 10 seconds in Edge on the runner); do not optimize based on the headless result without comparing Edge and Playwright on the same runner.
- **Known coverage boundaries:** The test snapshots nuclear state but does not create an active nuclear event. It does not inject a failure independently at every routed save call site, test partial multi-record commits, or exercise the full email UI send/receive workflow. The synthetic email message is created through the filesystem probe. The intro-key source fix is present, but the current Playwright intro assertion tests mouse dismissal rather than dispatching a real keyboard event.
- **Diagnostics:** Headless Chromium reports the expected `WebGL unavailable` page error, which is filtered exactly; other page errors and console errors remain fatal. A Node `punycode` deprecation warning and a GitHub Actions Node 20 action deprecation warning are non-fatal.
- **M1 status:** Automated regression and the post-audit code verification are green. Remaining owner-run manual checks are fresh-world startup, saved-world resume, ordinary email interactions, and title-screen dismissal using both Enter and an ordinary key. The owner plans to perform these checks against the GitHub Pages build after the maintenance branch is merged.
- **Release cleanup gate:** Keep temporary QA accounts/credentials, `?testMode=1`, `window.__H2K_TEST__`, and Playwright scaffolding until validation is complete; remove them before release or before implementing player registration, as previously agreed.
- **Next step:** Prepare the maintenance branch for the agreed merge after final review; do not change `main` until the owner explicitly authorizes the merge.


## 2026-12-29 — Remove unrelated empty-prompt workaround; test actual intro key routing

- **Finding:** The earlier response to the Enter symptom added a whitespace-only prompt guard in `aniRect.keyHandler()`. That changed ordinary empty-command behavior but did not fix the reported intro-dismissal bug. The actual root cause is the missing early return in `doKeyDown()` on the published `main` branch.
- **Correction:** Removed the unrelated empty-prompt guard. Kept the actual intro keyboard early return in `doKeyDown()` and the separate mouse-dismissal early return in `doMouseDown()`. No command-parser behavior is changed by this correction.
- **Regression improvement:** Replaced the misleading direct `terminal.keyHandler()` empty-prompt check with real `window.dispatchEvent(new KeyboardEvent("keydown", ...))` coverage for Enter and an ordinary character while the intro is active. The test asserts the intro closes and neither key changes terminal input or output. The mouse-dismissal assertion remains.
- **Commits:** `3f09d198f23158d69971658c7099253b70f37d60` (remove workaround); `8a4b55da15c7904a4732e49740a2108249367109` (keyboard-event regression).
- **Verification:** A new Actions run is triggered by the updated test. Await the owner's completion signal; do not poll.


## 2026-12-29 — Remove unrelated mouse-path change

- **Clarification:** The owner confirmed mouse-click intro dismissal was already working; the reported defect concerns keyboard input only.
- **Source comparison:** The original `main` and maintenance versions of `doMouseDown()` both cleared `player.intro` and continued through the existing mouse handler. The earlier maintenance change added an unnecessary early return.
- **Correction:** Restored `doMouseDown()` to its original behavior. Kept only the `doKeyDown()` early return that consumes the intro-dismissal key. Removed the mouse assertion from the intro regression; it now tests only actual Enter and ordinary-key keyboard events.
- **Commits:** `e81fe594d594a3063f33275d1b1e99befa816759` (restore mouse behavior); `d36034ef6d17a9baebdd4e24f8347939158fa3f3` (keyboard-only regression).
- **Verification:** A new Actions run is triggered by these corrections. Await the owner's completion signal; do not poll.

## Documentation status convention (effective 2026-12-29)

All current-status and handoff documentation must distinguish:
- **VERIFIED** — successful named automated run or owner-reported manual test, with tested commit and scope.
- **IMPLEMENTED — UNVERIFIED** — committed source/test changes without a confirmed passing test.
- **OBSERVED / SOURCE-AUDITED** — directly observed report or source fact, not runtime proof.
- **PROPOSED / SPECULATIVE** — idea or inferred risk, not an implemented change or confirmed defect.
- **DEFERRED** — intentionally out of scope until separately approved.

Historical entries remain chronological, but when a later investigation corrects an earlier false lead, the later entry must explicitly say what is superseded and the current handoff/roadmap must state only the corrected status. Never mark an item complete merely because code was committed or a workflow was triggered.

## 2026-12-29 — Status and handoff accuracy convention

- **Owner instruction:** Repository documentation must be an accurate pickup point for another developer/LLM, not merely a chronological record or list of changes.
- **Applied to current M1 status:** Actions #102 is labeled VERIFIED only for its tested commit (71c0e25...). The subsequent keyboard-only intro test and mouse-path restoration are labeled IMPLEMENTED — UNVERIFIED pending a new successful Actions run. The previously working mouse-dismissal path is explicitly described as unchanged, not a fix.
- **Current branch pickup point:** maintenance/m1-test-harness; latest documented commit at this entry: dac21d9d0da7bd58858f3b97e83d1a5c92a6fdac. Verify remote HEAD before the next edit.
- **Next:** Wait for the owner to report the final Actions run; inspect it then update this status with the exact run and tested commit. Do not poll.

## 2026-12-29 — M1 atomic world-array batch persistence (implemented; test pending)

- **Scope:** Strengthen the existing M1 requirement that failed/incomplete world-state saves be detectable, without changing IndexedDB schema or record formats.
- **Source finding:** `saveAllArrays()` previously issued ten independent `ArrayStorage.save()` operations. A later failure could occur after earlier named records had committed, leaving a mixed world-array snapshot. The prior failure regression injected an IndexedDB-open failure before any record was written and did not cover a mid-batch abort.
- **Implementation:** Added `ArrayStorage.saveMany(entries)`. It serializes all records before opening the database and writes them in one readwrite transaction on the existing `arrays` store. `saveAllArrays()` now submits its ten existing named records in one batch.
- **Regression:** Added a QA probe that seeds two temporary keys, injects an abort after the second put is queued, verifies the transaction rejects and both previous values remain unchanged, then deletes the probe keys.
- **Compatibility:** Database name/version, object stores, record keys and JSON formats are unchanged. Filesystem snapshots remain separate per-node writes in the `filesystems` store; no cross-store atomicity is claimed.
- **Status:** IMPLEMENTED — UNVERIFIED. Await the next Actions result; do not mark the batch rollback verified until the run passes.
- **Commits:** `0d5988d50e560eb27ef43ce1e19c7ee51abf2b50` (batch API); `d07b437932ef42ef9273c746db19ca7e72b02c56` (world save integration); `be113da54881623de98ffb5922aeb12cc2aa9ead` (abort/rollback regression).

## 2026-12-29 — Player window-reference reload source audit

- **Scope:** Read-only audit of player fields serialized inside `gUsers[0]` and the saved-world reconstruction path.
- **Observed:** The resume path reconstructs the main terminal and explicitly clears proxy/mail window references. Reader/card/brute/audio/Minesweeper window fields are not similarly normalized. The application does not rebuild these child windows into `cast` on resume.
- **Important distinction:** `bruteWindow` participates in the per-frame brute-force simulation, and the Minesweeper window object contains board state; these are not merely disposable UI handles. Reader/card/audio references have different roles. A blanket reset could alter gameplay.
- **Status:** OBSERVED / SOURCE-AUDITED only. This does not establish a runtime failure or authorize a lifecycle change. Define expected reload behavior and add focused tests before changing these fields.


## 2026-12-29 — Current M1 pickup point after atomic-save work

- **Branch:** `maintenance/m1-test-harness`
- **Current PR head:** `37719ac2fcf020a96326677861340e213f9fda4d` (documentation-only commits after the code/test revision).
- **Latest known Actions:** [#52463086458](https://github.com/Doomlazer/Hacker2000/actions/runs/52463086458) was queued for code/test revision `e39fd41c31aafa192bfc8fa71d007dc0f34f3ac0`; the branch then advanced to documentation-only tip `37719ac2fcf020a96326677861340e213f9fda4d`. No separate run was returned for that docs-only tip. No result is claimed. Per owner instruction, do not poll; wait for the owner to report completion.
- **Implemented — unverified:** keyboard-only intro input regression; atomic global array batch save and its mid-transaction abort/rollback regression.
- **Last verified full M1 regression:** Actions #102 at commit `71c0e25c64e3ef2a11c8ccf1f33f49d85c28de7b`; it predates both latest test revisions.
- **Next source/design priority:** clarify saved-world behavior for player activities whose state contains live window objects. The audit found different semantics for reader/card/audio UI, active brute-force work, and Minesweeper board state. Do not blanket-reset or claim a defect without defining and testing intended reload behavior.


## 2026-12-29 — Deeper player activity/window reload source trace

- **Evidence type:** OBSERVED / SOURCE-AUDITED only; no runtime reproduction yet.
- The saved `gUsers[0]` player object contains nested `aniRect` instances. JSON parsing reconstructs plain objects, not their prototype methods.
- The resume path rebuilds the main terminal but does not re-add child windows to `cast`. It explicitly resets only proxy and mail references.
- Reader/card/audio references are UI-oriented; the card piles themselves are stored in separate player arrays. Brute-force windows are also active simulation jobs: `doBrute()` runs every frame and calls `setText()` when a job cracks. A deserialized active brute object has no such method, creating a plausible crash path if it completes after reload. Minesweeper stores its board state on its window object and is not reattached to `cast`.
- **Not established:** whether the intended behavior is to resume active brute jobs/windows or cancel them on reload; whether Minesweeper should preserve an in-progress board; whether child UI windows should reopen.
- **No implementation change made.** Clearing all references could silently cancel work and discard game state; rehydrating all windows is a wider feature. This needs a design decision and focused runtime regression.


## 2026-12-29 — Restore active brute-force jobs and terminal session on reload

- **Branch:** `maintenance/m1-test-harness`
- **Code commit:** `7cc9043d44587678eb978dfe41a294a0aac5afcb`
- **Regression commit:** `e0e6d3eccffbe5d5118b802d20f29369fcc07deb`
- **Owner-approved behavior:** Reload resumes active brute-force jobs with their windows restored. The previous terminal output remains visible, and `Welcome back...` is appended after that transcript.
- **Implementation:** `restoreBruteForceWindows()` restores each valid saved brute window's `aniRect` prototype and adds it back to `cast`, while preserving the saved job fields and `player.bruteWindow` membership. The existing terminal transcript string format is retained; saved display lines are restored before the welcome-back message is appended.
- **Automation:** Playwright creates a QA brute-force job and a unique terminal output marker before a full reload. After reload it asserts that the marker precedes the welcome-back line, the brute window is a live `aniRect` attached to `cast`, and another brute-search step executes.
- **Scope:** Does not restore or clear reader/card/audio/Minesweeper windows. Their reload behavior remains a separate lifecycle question. No IndexedDB schema, object-store, key or record-format change.
- **Verification:** IMPLEMENTED — UNVERIFIED. The new code/test revision has been committed and triggers the browser workflow. Await the owner's completion signal; do not poll or claim a passing result before it is reported.
- **Next:** Inspect the Actions result when the owner reports completion; fix any regression within this approved scope, then update this status. Keep the branch unmerged until M1 review and explicit merge approval.


## 2026-12-29 — M1 reload restoration regression verified

- **Workflow:** [Browser regression tests, run #52464050008](https://github.com/Doomlazer/Hacker2000/actions/runs/52464050008)
- **Result:** SUCCESS — one Playwright end-to-end test passed in 2.2 minutes on self-hosted runner `win11-arm-h2k`.
- **Covered reload behavior:** A unique terminal transcript marker survived reload and appeared before `Welcome back...`; the active QA brute-force job was restored as a live `aniRect`, reattached to `cast`, and advanced another brute-search step after reload.
- **Broader suite:** Authentication, local/remote filesystem mutations and reload persistence, email provider filesystem and synthetic email persistence/deletion, world/player/map/nuclear state, DNS data, game clock, injected filesystem and array-save failures, atomic multi-record rollback, and command-triggered background save failure recovery all passed.
- **Startup diagnostics:** Fresh-world first frame at approximately 90.9 seconds in this headless Playwright run; resume first frame at approximately 11.0 seconds on first reload and 8.6 seconds on second reload. As previously documented, this headless timing is not representative of the owner's local/Edge startup timing.
- **Expected environment diagnostic:** The exact `WebGL unavailable` page error was filtered as the known headless-browser condition; no unexpected console errors or failed requests were reported.
- **Status update:** Active brute-job restoration and terminal transcript restoration move from IMPLEMENTED — UNVERIFIED to VERIFIED. The overall M1 automation suite is green at this commit. Manual fresh-world/resume testing by the owner remains pending before merge.
- **Branch/merge:** PR #1 remains open on `maintenance/m1-test-harness`; `main` remains untouched.


## 2026-12-29 — Final M1 readiness review

- **Reviewed branch:** `maintenance/m1-test-harness`; PR #1 remains open and mergeable. The branch is 168 commits ahead of `main` and not behind it at this review. No changes were made to `main`.
- **Latest full code/test evidence:** Actions [#52464050008](https://github.com/Doomlazer/Hacker2000/actions/runs/52464050008) passed on `win11-arm-h2k`, including atomic world-array rollback, keyboard-only intro key consumption, brute-force job restoration/continuation, terminal transcript ordering, and the broader persistence suite.
- **Documentation reconciliation:** ROADMAP, LLM_HANDOFF, FEATURES and ARCHITECTURE now distinguish the passing automated regression from outstanding owner-run manual checks. Historical snapshots remain in the dated log/handoff but are superseded by the current pickup summary.
- **Remaining before M1 closure:** Owner-run fresh-world startup, saved-world resume, and normal-browser interaction smoke test. Full email UI send/receive, active nuclear-event persistence, quota/corruption behavior, and independent injected failure coverage for every background save call site are not claimed as verified.
- **Deferred cleanup gate:** QA credentials/accounts, `?testMode=1`, `window.__H2K_TEST__`, Playwright tooling and temporary QA documentation must be removed before release or player-registration implementation. Keep them for the agreed manual validation; do not remove them now.
- **Merge status:** No merge performed. Obtain explicit owner authorization after the manual validation and review.


## 2026-12-29 — Manual reload findings: transcript durability and resume announcement order

- **Owner-reported manual result:** the intro Enter-key issue is fixed. However, ordinary terminal command output did not reliably return after refresh, and the spoken “Welcome back...” occurred before filesystems had finished loading.
- **Root cause 1 — transcript test gap:** the prior Playwright test inserted a marker with `setText()` and explicitly called `saveWorld()` before reload. It therefore proved transcript serialization/restoration only when an explicit awaited save was made; it did not exercise normal command dispatch.
- **Root cause 2 — fire-and-forget command save:** `commandHandler()` called `handleBackgroundPersistence(saveAllArrays(), ...)` without awaiting it. The command output was already appended to `displayLines`, but the Enter handler did not wait for the IndexedDB write to finish.
- **Root cause 3 — resume ordering:** `loadAllArrays()` appended `Welcome back...` (which invokes text-to-speech through `setText()`) before its sequential `FileSystem.load(i)` loop and compatibility migration saves.
- **Implemented — unverified pending Actions:** `commandHandler()` is now async and awaits the shared persistence handler after command/auth output; `aniRect.keyHandler()` awaits command dispatch. QA command helpers now await the dispatcher as well.
- **Implemented — unverified pending Actions:** resume now restores the transcript, loads all node filesystems, completes legacy command-file migrations, restores active brute windows, and only then marks and emits the welcome-back message. The TTS voice setting is restored before that message is spoken.
- **Regression strengthened — unverified pending Actions:** the test now creates the active brute probe, enters a unique command through the real terminal Enter handler, awaits that command's normal save, and reloads without a separate `saveWorld()` call. It asserts the command error output survives, and startup diagnostics prove the filesystem-complete event precedes the welcome-back event with all node filesystems present.
- **Compatibility:** no IndexedDB schema/store/record format changes. Existing `gUsers[3]` transcript format remains unchanged. No title-screen mouse behavior changed.
- **Status:** prior brute-job restoration, intro-key fix, atomic batch save and broader persistence checks remain VERIFIED at Actions #52464050008. The latest command-driven transcript and startup-order corrections were subsequently VERIFIED by Actions #52466063471; see the entry below. The older marker-only assertion remains insufficient evidence on its own.


## 2026-12-29 — Command transcript durability and resume ordering verified

- **Workflow:** [Browser regression tests, run #52466063471](https://github.com/Doomlazer/Hacker2000/actions/runs/52466063471)
- **Result:** SUCCESS — one Playwright end-to-end test passed in 1.8 minutes on self-hosted runner `win11-arm-h2k`.
- **Tested code HEAD:** `cd40aad704b4f00940df998855ccca3c51ea934e` on `maintenance/m1-test-harness`.
- **Transcript durability VERIFIED:** the test typed a real unknown command through the terminal Enter handler, awaited the command's ordinary persistence path, and reloaded without calling a separate manual `saveWorld()`. The resulting terminal output was restored.
- **Resume order VERIFIED:** startup diagnostics showed `resume-filesystem-restore-complete` before `resume-welcome-back`, with `loadedFilesystemCount=10000` and `totalFilesystemCount=10000`. The welcome-back line/TTS now occurs only after all filesystems and compatibility migrations complete.
- **Brute-job continuation VERIFIED:** the active brute-force job was restored as a live window and advanced after reload.
- **Broader regression VERIFIED:** local/remote authentication and filesystem commands; file contents and deletion across reloads; email provider and synthetic-message persistence; DNS server/key state; player/map/nuclear-state snapshots; game-clock continuity; filesystem/global save-failure reporting and recovery; atomic world-array transaction rollback; keyboard-only intro dismissal. One known `WebGL unavailable` page error was filtered; no unexpected console errors or failed requests were reported.
- **Supersedes:** the prior IMPLEMENTED — UNVERIFIED status for the command-driven transcript and filesystem-before-welcome corrections. The older manually inserted transcript marker plus explicit `saveWorld()` test did not establish these behaviors; this run does.
- **Still not claimed:** owner-run manual fresh-world/resume and normal-browser smoke checks; complete email UI send/receive; active nuclear-event persistence; independent failure injection at every background save call site; reader/card/audio/Minesweeper child-window lifecycle.
- **Merge/cleanup:** PR #1 remains open; `main` is untouched. No merge without explicit authorization. Keep temporary QA accounts and test harness for the planned manual validation, then remove them before release or player-registration implementation.


## 2026-12-29 — Discard keyboard input during startup

- **Branch:** maintenance/m1-test-harness
- **User-reported issue:** Pressing Enter during new-world generation caused the intro to be dismissed before the game became ready, so the intro was skipped when startup completed.
- **Source finding:** player.intro is set when the player object is created, before filesystem generation and email population complete. The global keydown handler previously checked the intro flag without checking startup readiness.
- **Implemented:** doKeyDown() now immediately discards keyboard events while H2K_GAME_READY is false. Input is not queued or replayed. Paste input is also discarded during this period. The ready flag becomes true on the first game frame.
- **Regression added:** Playwright simulates Enter and ordinary character input while startup is gated, verifies neither changes the intro or terminal state, then verifies post-startup intro dismissal still works.
- **Status:** IMPLEMENTED — UNVERIFIED. The code and test are committed; awaiting the next self-hosted Actions result. No claim of a verified fix yet.
- **Scope:** No mouse behavior, post-startup keyboard behavior, gameplay, or persistence format changed.


## 2026-12-29 — Browser workflow concurrency correction

- **Branch:** `maintenance/m1-test-harness`.
- **Change:** Push and pull-request events for the same source branch now share one concurrency group, using the PR head branch name when available and `github.ref_name` otherwise. `cancel-in-progress: true` therefore cancels/replaces an older run across event types instead of maintaining separate push and PR queues.
- **Scope:** CI scheduling only; no game source, tests, or runtime behavior changed.
- **Verification:** Workflow configuration committed. A new Actions run is expected; per owner instruction, do not poll. This scheduling change itself is not a test result and does not verify the pending startup-input regression.


## 2026-12-29 — Startup input guard and unified CI concurrency VERIFIED

- **Branch/head tested:** `maintenance/m1-test-harness`, source head `7046a200412e53f5a6619aecc267099a508e45c6` (PR merge ref included this branch head).
- **Run:** [GitHub Actions #208](https://github.com/Doomlazer/Hacker2000/actions/runs/52469021608), pull-request event, completed successfully on self-hosted runner `win11-arm-h2k`. One Playwright end-to-end test passed in 2.0 minutes.
- **Startup input regression VERIFIED:** the browser test sends Enter and an ordinary character while `H2K_GAME_READY` is false and verifies neither is queued into the terminal nor dismisses the intro. It then verifies the normal post-startup intro-dismissal behavior remains intact. Paste remains gated during startup by the same implementation; this test's direct assertions focus on keyboard input.
- **Broader regression VERIFIED in this run:** local/remote QA authentication; TOUCH/WRITE/DEL and contents/deletions across two real reloads; email-provider filesystem and synthetic message persistence; player/map/DNS/nuclear-state checks; game-clock continuity; brute-force job resumption; terminal transcript restoration before the welcome-back message; filesystem/global-array/command save-failure reporting and recovery; and atomic multi-record rollback.
- **Resume diagnostics:** both reloads restored all 10,000 of 10,000 filesystems before the welcome-back announcement. The test retained both reloads.
- **Concurrency correction VERIFIED by observed scheduling:** for the same source head, push run [#207](https://github.com/Doomlazer/Hacker2000/actions/runs/52469015288) was cancelled while PR run #208 completed successfully. This is the intended single-run behavior across push and pull-request events.
- **Known limits remain:** manual fresh-world/resume and normal-browser smoke checks are still pending; synthetic email coverage is not a substitute for full email UI send/receive testing; no active nuclear event is generated; not every background save call site is independently failure-injected; reader/card/audio/Minesweeper child-window reload lifecycle remains unresolved.
- **Next:** owner-run manual fresh-world/resume smoke test, then review remaining M1 gaps. PR #1 remains open; `main` is untouched and must not be merged without explicit authorization. Temporary QA accounts and harness remain a release/player-registration cleanup gate.


## 2026-12-29 — Skip browser regression runs for documentation-only commits

- **Branch:** `maintenance/m1-test-harness`
- **Change:** Added `paths-ignore` filters to both `push` and `pull_request` triggers in `.github/workflows/browser-tests.yml`. Changes limited to `docs/**` and Markdown files (`**/*.md`) no longer start the Playwright workflow.
- **Mixed changes:** GitHub still starts the workflow if a commit also changes any non-ignored file. Changes to game source, tests, package/configuration files, workflow files, and other non-Markdown paths continue to trigger the browser regression suite.
- **Verification status:** Workflow configuration is committed; a workflow-file change itself is not ignored, so this commit should trigger a run and exercise the updated workflow. The result is not yet verified. Per owner instruction, do not poll Actions; wait for the owner to report completion.
- **Scope:** CI scheduling only. No game code or test behavior changed. Documentation-only updates after this commit should not consume the self-hosted Playwright runner.


## 2026-12-29 — Refine documentation-only CI filtering for open PRs

- **Finding:** A pull-request `paths-ignore` filter evaluates the PR's accumulated diff from its base branch. Since the workflow file itself is a non-ignored PR change, later documentation-only PR updates could still start Playwright.
- **Adjustment:** Keep `paths-ignore` on `push`, where it evaluates newly pushed changes. Restrict the pull-request trigger to `opened` and `reopened` for the initial validation; later same-repository branch updates are handled by the push trigger. Thus a docs-only push skips the test, while any mixed/code push starts it.
- **Verification:** Workflow configuration committed; the workflow-file update itself is expected to trigger CI. Result remains pending owner report; do not poll Actions.
- **Limitation:** This relies on the maintenance workflow being updated by pushes to this repository branch, as in the current PR workflow. Fork-based PR update behavior is not covered by this setup.


## 2026-12-28 — Controlled Chromium / Edge startup comparison added

- **Branch:** `maintenance/m1-test-harness`
- **Baseline:** PR #1 branch head before this diagnostic work was `eb3e985d1dd769dc22481159e88f05d640eaebf1`.
- **Reason:** Existing QA timing attributed approximately 69.1 seconds of fresh-world startup to generating and persisting 9,986 filesystems; JSON loading was under one second and email population/persistence about 0.9 seconds. The owner reports normal local startup around 7 seconds and Edge startup under 10 seconds on the self-hosted runner. The headless Playwright result therefore needs a controlled browser comparison before any optimization.
- **Instrumentation:** Expanded QA startup events to report total filesystem-generation time separately from total IndexedDB persistence time across all batches, plus world-record preparation and map/DNS setup durations. These diagnostics remain gated by `?testMode=1`; no gameplay or persistence behavior was intentionally changed.
- **Browser comparisons:** Added a startup-only Playwright diagnostic that measures browser launch, navigation, fresh-world readiness, browser version/user agent, machine-reported concurrency, JSON fetches, world-record preparation, filesystem generation, filesystem persistence, email population/persistence, map/DNS setup, and first-frame timing. Each invocation uses a new Playwright browser context, so it starts with an isolated IndexedDB profile.
- **CI matrix:** The self-hosted workflow now runs three diagnostic variants before the normal regression suite: bundled Chromium headless, bundled Chromium headed, and installed Microsoft Edge headless. Diagnostic steps use `continue-on-error` so a headed-browser or Edge-launch limitation is recorded without preventing the existing persistence regression from running.
- **Code/config commits:** `2bc59e9` (browser launch configuration), `3a7f86a`, `24824e8`, and `d9e7b36` (fresh-world diagnostic test/report), `33f8e65` (startup phase totals), `5d0671d` (CI comparison steps), and `b3cbad9` (keeps the startup-only diagnostic out of the normal persistence regression).
- **Verification status:** IMPLEMENTED — UNVERIFIED. The workflow has been updated and should run on the self-hosted `win11-arm-h2k` runner. No diagnostic result is claimed yet. Per owner instruction, do not poll Actions; the owner will report when the run is complete.
- **Scope:** Diagnostic instrumentation and test orchestration only. No filesystem-generation algorithm, IndexedDB schema, batch size, concurrency, gameplay, or normal-browser startup behavior was intentionally changed.
- **Next:** When the owner reports completion, compare launch/navigation overhead and the measured fresh-world phases across the three browser modes. If the comparison isolates a browser-specific cost, investigate that cause before considering any optimization.


## 2026-12-29 — Controlled browser startup comparison (Actions #220)

- **Run:** [GitHub Actions #220](https://github.com/Doomlazer/Hacker2000/actions/runs/52472223779), successful on the self-hosted Windows runner; all three diagnostic variants and the ordinary Playwright persistence regression completed successfully.
- **Browser launch/navigation:** bundled Chromium headless launched in 0.57 s and navigated in 0.52 s; bundled Chromium headed launched in 2.56 s and navigated in 0.71 s; installed Microsoft Edge headless launched in 0.89 s and navigated in 0.17 s. These are not the source of the long delay.
- **Fresh-world readiness:** bundled Chromium headless reached the first frame in 83.1 s; bundled Chromium headed in 77.5 s; installed Edge headless in 13.8 s. The Edge result is much closer to the owner's reported normal-browser experience.
- **Verified phase breakdown (bundled Chromium headless):** 9,986 filesystem objects generated in 8.7 s and persisted to IndexedDB in 71.9 s. JSON fetches and world-record preparation were each well under one second; map/DNS setup was about 0.1 s; email population and provider-FS persistence together were about 0.9 s.
- **Interpretation, not a verified root cause:** the large difference between bundled Chromium and installed Edge, together with the IndexedDB-heavy phase breakdown, points to browser/runtime-specific IndexedDB write performance in this automation environment. This does not establish that the game's filesystem-generation algorithm is inherently slow. Owner-reported Edge startup remains under 10 s; this controlled headless Edge run measured about 13.8 s, so the environments are not identical.
- **Regression status:** the regular persistence Playwright test also passed in this run, including its full reload checks. No game algorithm or persistence behavior was changed by this diagnostic.
- **CI cleanup:** the three one-off browser benchmark steps have been removed from routine Actions so they do not repeat on every code push. The diagnostic test and environment switches remain available for deliberate manual profiling; the normal persistence regression remains enabled. Documentation-only changes continue to be excluded from Actions.
- **Next performance step:** do not optimize filesystem generation based on the bundled-Chromium timings. If startup work is revisited, profile Edge on the user's normal environment and focus first on the IndexedDB persistence path, with correctness and full reload coverage preserved.


## 2026-12-29 — Run normal browser regression suite in installed Edge (Actions #222)

- **Change:** CI sets `H2K_BROWSER_CHANNEL: msedge` for the regular Playwright regression step. The Playwright configuration already supports selecting a Chromium-family browser channel, so this changes the automated test browser only; it does not force players' browsers or change game runtime behavior.
- **VERIFIED:** [Actions #222](https://github.com/Doomlazer/Hacker2000/actions/runs/52474256598) completed successfully on self-hosted runner `win11-arm-h2k`. Job logs explicitly show `H2K_BROWSER_CHANNEL: msedge`; the full regression completed with 1 test passed in 35.0 seconds.
- **Interpretation:** the earlier Edge diagnostic was followed through into routine CI. This is the intended faster test path. Chromium remains available for deliberate cross-browser diagnostics. The workflow still installs Playwright Chromium, so this change does not yet eliminate that install step.
- **Scope:** CI browser selection only. No game code, persistence behavior, or IndexedDB implementation changed.


## 2026-12-28 — Brute-force checkpoint persistence and direct player mailbox access

- **Latest implementation/test revision:** `bd2bbf20bf66f373a2150bf6a9d35153f8e917ae`; Actions [#233](https://github.com/Doomlazer/Hacker2000/actions/runs/52476375786) was pending at the last lookup. Per owner instruction, do not poll.

- **User-reported manual finding:** after reload, an active brute-force window returned but its password search restarted from the beginning. This contradicts the intended resume behavior. The earlier automated test only proved that the window rehydrated and advanced; it did not compare the saved password index and loop count with the pre-reload checkpoint. Treat that earlier assertion as insufficient for exact progress preservation.
- **IMPLEMENTED — UNVERIFIED:** active brute-force jobs now save a compact snapshot under the existing IndexedDB `arrays` store key `bruteJobs`, independently of the full world snapshot. Progress checkpoints are written at most once per second, with immediate saves when a job starts or closes. On resume, the dedicated checkpoint record takes precedence over the older embedded player copy; old saves without the new key continue using their embedded state. No database version, object store, or existing record format changes.
- **IMPLEMENTED — UNVERIFIED:** the Playwright regression now seeds a nonzero password index and loop count, reads back the exact persisted checkpoint immediately before reload, verifies those exact values after reload, and only then advances the resumed job. This closes the prior test's false confidence about progress preservation.
- **IMPLEMENTED — UNVERIFIED:** the `MAIL` command now opens the mailbox assigned to the player in `locations[0].email`, resolves its provider filesystem, and loads Inbox/Sent directly without prompting for provider, username, or password. The existing mail UI and message storage remain in place; this is not the deferred mail-app overhaul. Filesystem handles on mail windows are non-enumerable transient references so they are not copied into saved player state.
- **IMPLEMENTED — UNVERIFIED:** the browser regression now invokes the normal `MAIL` terminal command and asserts that the window opens with authentication mode disabled and the player's mailbox folders loaded.
- **Filesystem persistence status:** local/remote TOUCH, WRITE, and DEL across real page reloads, email-provider filesystem/message persistence, and representative save-failure/atomicity checks are **VERIFIED by automated testing** in Actions [#222](https://github.com/Doomlazer/Hacker2000/actions/runs/52474256598) on `win11-arm-h2k`. The owner has explicitly deferred repeating the manual file-persistence checks for now. Record this as automated verification, **not human verification**; no claim is made about every browser/device/storage-failure scenario.
- **Current status of the two new changes:** both code paths and their stronger regressions are implemented but remain **UNVERIFIED** until a successful Actions run on this revision. Do not describe the brute-force checkpoint fix or direct mail access as verified before that result.


## 2026-12-29 — Mail body click behavior recorded; M1 remains the priority

- **User-observed issue:** clicking inside the email body/content area unexpectedly changes the currently selected email. This is recorded as a known mail-UI defect for later investigation; it is not being changed as part of the current direct-mailbox-access work.
- **Scope decision:** keep the current mail UI/storage implementation otherwise intact. Do not begin the deferred mail-app overhaul. Revisit this click/selection behavior after the M1 stabilization work, unless it proves to block the agreed M1 acceptance path.
- **Brute-force checkpoint tolerance:** the owner explicitly accepts that a reload may repeat up to roughly the last second of search due to periodic checkpointing. The required behavior is to resume near the saved position rather than restart from the beginning.
- **Verification boundary:** the new brute-force exact-checkpoint and direct-player-mailbox changes remain **IMPLEMENTED — UNVERIFIED** pending Actions #233 at the last known status. Do not promote them to VERIFIED until the owner reports completion and the run is inspected.
- **Next:** finish verification of the current changes, then close remaining M1 gaps using the roadmap. Keep the file-persistence human retest deferred; its covered paths are automated-verified only.


## 2026-12-28 — Brute-force checkpoint and direct mailbox access VERIFIED (Actions #233)

- **Tested code HEAD:** `bd2bbf20bf66f373a2150bf6a9d35153f8e917ae` on `maintenance/m1-test-harness`.
- **Evidence:** [Actions #233](https://github.com/Doomlazer/Hacker2000/actions/runs/52476375786) completed successfully on self-hosted `win11-arm-h2k`; Playwright regression: 1 passed in 59.6 seconds.
- **Brute-force resume — VERIFIED:** test saved a nonzero search checkpoint, captured the persisted password index and loop count immediately before reload, then asserted the restored job matched both values before allowing another search step. The window rehydrated and continued. Owner accepts up to approximately one second of repeated search work due to checkpoint cadence; a restart from the beginning is not acceptable.
- **Direct player mailbox — VERIFIED:** normal terminal `MAIL` command opened the player's assigned mailbox without entering address/provider credentials. Test checked resolved host/user, attached provider filesystem, and Inbox/Sent counts. Existing mail UI/storage retained; overhaul remains out of scope.
- **Regression — VERIFIED:** full suite also passed local/remote authentication and file create/write/delete across two actual reloads, email-provider data/message persistence, DNS restoration, player/map/nuclear snapshot, game-clock continuity, transcript restoration, save failure reporting/recovery, and atomic array-batch rollback.
- **Filesystem boundary:** automated tests establish the covered persistence paths; owner explicitly deferred human repetition. Do not claim human verification or universal durability.
- **Known email UI issue:** owner reports clicking in email body changes the current email unexpectedly. **OBSERVED / USER-REPORTED**, deferred for follow-up; no mail overhaul during M1 unless it blocks the approved direct-access path.
- **Remaining gaps:** ordinary-browser fresh-world/resume smoke test and broader interaction coverage remain distinct from this automated pass. Existing documented gaps include full email UI send/receive, active nuclear-event persistence, independent failure injection at every background save callsite, and reader/card/audio/Minesweeper child-window lifecycle. Review roadmap to determine which are M1 acceptance blockers versus deferred coverage.
- **Branch/PR:** PR #1 remains open and unmerged; `main` untouched. Do not merge without explicit approval.


## 2026-12-28 — M1 acceptance review

- **Disposition:** the agreed M1 persistence acceptance criteria are covered by the passing Actions #233 regression. See the dedicated verification entry above for the exact code revision, runner, test coverage and limitations.
- **M1 covered:** player/remote filesystem mutation and reload persistence; email-provider mailbox data; player/world/DNS state; game-clock continuity; exact brute-force checkpoint restoration; terminal transcript ordering; direct mailbox access; representative save-failure recovery; atomic world-array rollback.
- **Owner decision:** human repetition of filesystem persistence tests is deferred. Automated evidence is accepted for the tested paths; do not claim human verification or universal durability.
- **Broader backlog, not automatic M1 blockers:** full email UI send/receive, active nuclear-event persistence, per-callsite save-failure injection, reader/card/audio/Minesweeper child-window reload lifecycle, audio autoplay/URL behavior, and general UI interaction coverage.
- **Useful optional closeout check:** ordinary-browser smoke test of startup/resume and primary terminal/mail/brute interactions only; do not repeat filesystem persistence cases. If deferred, record that no manual smoke test was performed.
- **Known issue:** email-body click changes selected email (OBSERVED / USER-REPORTED), deferred; no mail overhaul during M1 unless it blocks direct mailbox access.


## 2026-12-29 — Prevent stale brute-force windows after DELETEALL

- **Branch:** `maintenance/m1-test-harness`
- **User-reported defect:** after starting a new game, entering two brute-force test commands and refreshing, two brute windows from the previous game reappeared.
- **Source-audited cause:** brute-force checkpoints are stored independently under the `bruteJobs` key in the existing IndexedDB `arrays` store. The animation loop continued to call `doBrute()` and checkpoint jobs while `DELETEALL` was requesting database deletion. A checkpoint write could therefore recreate the database after the wipe. Fresh-world startup also did not explicitly clear an orphaned checkpoint.
- **Changes:** `DELETEALL` now disables brute checkpoint writes, clears the in-memory job list, waits for any already-queued checkpoint write to settle, then requests database deletion. Fresh-world initialization explicitly removes a leftover `bruteJobs` key before generating a new world.
- **Regression:** extended the Playwright browser test to create at least two active brute windows, invoke the real terminal `DELETEALL` command, reload into a fresh world, and assert that no brute windows or standalone checkpoint record return.
- **Compatibility:** no database schema/version/object-store changes; normal saved-world brute checkpoint resume and its one-second cadence are unchanged.
- **Verification:** IMPLEMENTED — UNVERIFIED at documentation time. Actions [#236](https://github.com/Doomlazer/Hacker2000/actions/runs/52478433587) was pending on self-hosted runner `win11-arm-h2k`; per owner instruction, do not poll. Await owner completion report before marking verified.
- **Commits:** implementation `8c02b1d2a5a9f61a541f4aceef59fb85e5904f06`; command cleanup `edd488acceb28d8ba08b6147aec045a00b8a3eb9`; regression `e0a7395a9da09b9ce1c2e105256ba24b189a6de3`.
- **Next:** wait for the owner to report Actions completion, inspect the result, then update status accurately. No merge; `main` untouched.


## 2026-12-29 — Expand DELETEALL verification to the complete saved game

- **Owner clarification:** DELETEALL must wipe all persistence, not just the newly introduced brute-job checkpoint.
- **Storage audit:** the current database `VirtualFileSystemDB` contains two object stores: `arrays` and `filesystems`. The arrays store contains named world/player records; the filesystems store contains per-node filesystem snapshots.
- **Expanded regression:** after creating two brute jobs and invoking the real terminal `DELETEALL` command, the test asserts the database is absent from `indexedDB.databases()` before reload. After fresh-world startup it checks that the arrays store contains exactly the ten expected baseline records (`map`, `locations`, `passwords`, `cities`, `nodes`, `emailProviders`, `DNSServers`, `DNSKeys`, `gUsers`, `nukes`), with no extra `bruteJobs` record, and that the filesystems store has exactly one record per newly generated node. It also asserts zero restored brute windows.
- **Earlier narrow test:** Actions #236 passed the prior brute-only test but did not prove the entire database was removed; it is superseded for this acceptance criterion.
- **Verification:** IMPLEMENTED — UNVERIFIED pending Actions [#237](https://github.com/Doomlazer/Hacker2000/actions/runs/52478723113), testing `83266cfb7c2518e202a8f111f2eb2e850dba5d3a` on the self-hosted runner. Per owner instruction, do not poll; await owner report.
- **No schema changes:** existing DB name/version and the two object stores are unchanged.


## 2026-12-29 — DELETEALL complete persistence wipe VERIFIED

- **Actions:** [#242](https://github.com/Doomlazer/Hacker2000/actions/runs/52480720193) completed successfully on the self-hosted runner; one Playwright end-to-end test passed (1.3 minutes). Tested commit: `67ae0959fbeeabcef1a9b14995fbd04d70b242bc`.
- **Full database deletion:** the regression created two active brute-force jobs, invoked the real terminal `DELETEALL` command, and confirmed `VirtualFileSystemDB` was absent from `indexedDB.databases()` before any fresh-world initialization.
- **Fresh-world verification:** after reload and full initialization, the test confirmed the arrays store contained exactly the ten baseline keys (`map`, `locations`, `passwords`, `cities`, `nodes`, `emailProviders`, `DNSServers`, `DNSKeys`, `gUsers`, `nukes`) and no stale `bruteJobs` key; the filesystems store contained exactly one record for each expected location-backed filesystem ID (9,986), and no old brute windows were restored.
- **Assertion correction:** the first expanded test incorrectly compared filesystem count to `nodes.length` (10,000). Source inspection confirmed `createAllFS()` iterates `locations`, which has 9,986 entries, while `nodes` has 10,000. The test now compares exact filesystem keys against the 9,986 expected location indices. This was a test expectation correction, not a game-data or generation change.
- **Result:** the full `DELETEALL` wipe and clean fresh-world persistence initialization are **VERIFIED by automation**. This verifies the tested IndexedDB paths; it is not a claim of universal storage durability or human verification.
- **Implementation:** persistence writes and deletes are gated during `DELETEALL` at the storage layer, preventing queued/background persistence operations from recreating the database during deletion. No DB schema, version, object-store, or record-format changes.


## 2026-12-29 — M1 persistence hardening merged

- **Default branch:** `main`
- **Merge commit:** `7d095c84721e08c79f1fb6ac517fd9cc2f01f7cc`
- **Pull request:** [#1 — Complete M1 persistence and regression hardening](https://github.com/Doomlazer/Hacker2000/pull/1), closed and merged with owner approval.
- **Verified test evidence:** Actions [#242](https://github.com/Doomlazer/Hacker2000/actions/runs/52480720193) passed on self-hosted `win11-arm-h2k` before merge. It includes the complete DELETEALL wipe and fresh-world IndexedDB reconstruction in addition to the M1 persistence regression.
- **Disposition:** M1 persistence hardening is closed out. Covered filesystem persistence is automated-VERIFIED; the owner deferred human repetition. Do not imply manual verification or universal durability.
- **Outstanding:** ordinary-browser smoke check and the broader P0 items listed in `ROADMAP.md`. The email-body click/selection issue remains OBSERVED / USER-REPORTED and unfixed.
- **QA cleanup gate:** temporary QA accounts/credentials, test mode, test bridge and Playwright scaffold remain in place until before release or player-registration implementation. No cleanup was performed as part of the merge.
- **Next:** prepare and run an ordinary-browser smoke checklist without repeating the deferred filesystem persistence tests.

## 2026-12-29 — Post-M1 handoff and roadmap refreshed

- **Branch:** `docs/post-m1-merge-handoff`, created from merged `main`.
- **Scope:** documentation only. Updated the LLM pickup point, P0 roadmap status and development log to reflect the merged M1 state and the exact Actions #242 verification boundary.
- **No application code, QA credentials, test hooks, test accounts or Playwright scaffolding were changed.**
- **Next:** ordinary-browser smoke checklist and evidence, then reassess remaining P0 work before new feature development.


## 2026-12-29 — Correct docs-only pull-request workflow filtering

- **Cause:** `.github/workflows/browser-tests.yml` had documentation path exclusions for `push` but not for `pull_request`. As a result, opening a docs-only PR still triggered the full Playwright regression.
- **Fix:** added matching `paths-ignore` patterns for `docs/**` and `**/*.md` to the PR opened/reopened trigger.
- **PR:** [#3 — Skip browser regression for docs-only pull requests](https://github.com/Doomlazer/Hacker2000/pull/3), merged to `main` at `7b9bbbfeb5e9f3c6f39556a5034ac133bf28bfd9`.
- **Verification:** Actions [#246](https://github.com/Doomlazer/Hacker2000/actions/runs/52483067923) passed the full browser regression on self-hosted `win11-arm-h2k`. The concurrent push run #245 was cancelled by the shared concurrency group. The new docs-only PR skip is source-confirmed but has not yet been independently exercised by a docs-only PR after the fix.
- **Scope:** CI workflow configuration only; no game code, test behavior, QA accounts or scaffolding changed.

## 2026-12-29 — Prepare ordinary-browser smoke checklist

- Added `docs/ORDINARY_BROWSER_SMOKE_TEST.md` for the next P0 manual checkpoint.
- Covers fresh-world startup, reload/resume, terminal input, read-only primary network/filesystem loop, direct `MAIL`, brute-window behavior and basic desktop interactions.
- Explicitly excludes manual filesystem create/write/delete persistence retests and destructive `DELETEALL` in the user's normal browser profile.
- **Status:** checklist prepared; no owner-run ordinary-browser results are claimed. See the roadmap for the next step.


## 2026-12-29 — Begin persistence-boundary restructuring

- **Branch / PR:** `refactor/shared-indexeddb-access`, [PR #5 — Centralize IndexedDB transaction handling](https://github.com/Doomlazer/Hacker2000/pull/5).
- **Change:** introduced `H2KIndexedDB` as the shared owner of database opening, existing-store creation, transaction lifecycle and connection closure. `ArrayStorage` and `FileSystem` now route their reads/writes/deletes through the shared transaction helper.
- **Compatibility:** preserved the existing `ArrayStorage.openDatabase()` and `FileSystem.openDatabase()` injection points for automated failure tests. Database name/version (`VirtualFileSystemDB`, v2), object stores, record keys and stored value formats are unchanged. No gameplay/UI/command changes intended.
- **Status:** IMPLEMENTED — AWAITING AUTOMATED VERIFICATION. Do not mark this refactor verified until the Playwright regression passes on `win11-arm-h2k`.
- **Owner direction:** routine human smoke tests are optional periodic QA, not a development gate. Continue future-proofing through incremental, automated-tested restructuring.


## 2026-12-29 — Extract world initialization and development QA harness

- **Branch:** `refactor/separate-world-initialization`
- **Base:** `main` at merged PR #7 commit `cebb2c66cfe20b1b31012a768f22f763516303ec`.
- **Implementation code HEAD:** `e2d9a9ce6d6d73cb4120309051818056392f7093` (documentation commits follow this code revision).
- **Scope:** one cohesive startup-boundary refactor. Moved fresh-world dataset loading, node preparation, map/DNS setup, filesystem generation and email population into `js/world/worldInitialization.js`. Moved temporary QA account setup, credentials display and the `window.__H2K_TEST__` browser bridge into `js/testing/developmentTestHarness.js`. `main.js` now retains runtime globals, the saved/fresh-world startup entry point and frame loop; its source shrank from 949 to 178 lines.
- **Integration:** both files are loaded as classic scripts after their runtime dependencies; QA harness loads before world initialization. Existing global function names, startup sequence, IndexedDB schema/records, game behavior and test bridge API are intended to remain unchanged.
- **Review performed:** extraction boundaries and resulting script order were source-inspected. The world-initialization and QA functions are present in their new modules and no longer declared in `main.js`.
- **Status:** IMPLEMENTED and AUTOMATED-VERIFIED. Actions [#262](https://github.com/Doomlazer/Hacker2000/actions/runs/52488330578) completed successfully on `win11-arm-h2k`; the Playwright browser regression step passed for the PR code revision. Later branch commits changed documentation only.
- **PR:** [#8 — Separate world initialization and development QA harness](https://github.com/Doomlazer/Hacker2000/pull/8), OPEN pending owner merge approval. Actions [#262](https://github.com/Doomlazer/Hacker2000/actions/runs/52488330578) completed successfully for the PR code revision; subsequent branch commits changed documentation only.
- **Deferred:** no ES-module migration, gameplay redesign, persistence schema change, QA harness removal or startup-performance optimization is part of this batch.


## 2026-12-29 — Next-batch architecture research

- **Research only; no code changes:** mapped the current `computerUtils.js` function groups and their dependencies against `worldInitialization.js`, `computerCommands.js`, and the existing Playwright suite.
- **Candidate boundary:** virtual-computer generation currently lives alongside window factories and live gameplay operations. The generation cluster is `generateGiberish()`, `createFS()`, `fsDNS()`, `fsV1d30Dr0m3()`, `createAccounts()`, and `populateEmailServers()`. Startup orchestration calls these through `worldInitialization.js`; email generation uses `EmailGenerator`, while filesystem generation uses the `FileSystem` domain model. Window factories and gameplay operations (mail/brute/audio/proxy windows, brute-force execution, log cleanup, window priority) should remain separate.
- **Proposed next batch:** move the cohesive virtual-computer generation cluster into `js/computer/computerGeneration.js`, keep existing global function names and classic-script loading, and update script order only as required. Avoid splitting it into multiple micro-modules until a stronger boundary is demonstrated.
- **Test coverage:** the regular `npm run test:e2e` suite runs the large authentication/persistence scenario; the startup performance diagnostic is explicitly excluded by the package script. The main regression covers first boot, reload restoration, filesystem and email persistence, DNS/world state, authentication, and storage failure/atomicity probes. Add focused assertions for generated computer filesystem/account/email-host invariants within the existing browser test rather than adding another expensive fresh-world boot.
- **Constraints:** no generation algorithm changes, random-number sequence changes, world data changes, persistence schema changes, or gameplay/UI behavior changes. First finish PR #8 approval/merge, then use this dependency map to scope the next batch.


## 2026-12-29 — PR #8 merged: world initialization and development QA harness

- **PR:** [#8 — Separate world initialization and development QA harness](https://github.com/Doomlazer/Hacker2000/pull/8).
- **Merge commit:** `51e47fb808a13199483667505175f8b7fe2c2ec7` on `main`.
- **Verified application-code revision:** `e2d9a9ce6d6d73cb4120309051818056392f7093`; subsequent PR-branch commits were documentation-only.
- **Verification:** Actions [#262](https://github.com/Doomlazer/Hacker2000/actions/runs/52488330578) completed successfully on the self-hosted `win11-arm-h2k` runner. The Playwright browser regression job and its browser regression step both passed.
- **Result:** the world-initialization and development QA harness extraction is VERIFIED and MERGED. `main.js` retains runtime entry/frame responsibilities; world initialization and the temporary QA bridge live in their dedicated classic-script modules. No gameplay or persistence-format changes were part of this refactor.
- **Next:** proceed with the researched computer-generation boundary as one coherent batch; preserve generation order and randomness, and add inexpensive invariants to the existing Playwright scenario.


## 2026-12-29 — Extract virtual-computer generation boundary

- **Branch/base:** `refactor/extract-computer-generation`, based on merged `main` at `35252caf099ca9cfa34c162c366647817fc7da59` (PR #9 documentation merge).
- **Change:** moved `generateGiberish()`, `createFS()`, `fsDNS()`, `fsV1d30Dr0m3()`, `createAccounts()`, and `populateEmailServers()` from `js/computer/computerUtils.js` into the new `js/computer/computerGeneration.js`. `computerUtils.js` is now focused on interactive/runtime behavior and shrank from 1,039 source lines to 387 lines.
- **Integration:** added the new classic script after the filesystem, phone and email generator dependencies and before command/runtime utilities. Existing global function names and the world-initialization call sequence remain unchanged.
- **Regression coverage:** extended the existing single Playwright fresh-world scenario through the development QA bridge. It checks account/node metadata across all generated locations; representative filesystem roots and standard commands; email-provider host/DNS mappings; DNS service files; mailbox folders/password consistency; and the special Mal90 account/content. No second fresh-world boot was added.
- **Compatibility constraints:** the six function bodies were moved without algorithm edits. No intended change to random-number consumption, world data, filesystem/email formats, IndexedDB schema, or gameplay.
- **Pull request:** [#10 — Separate virtual computer generation](https://github.com/Doomlazer/Hacker2000/pull/10), OPEN; branch tip `674b8b06b76d218bf6510cb7d6287ef3f8f58549` (documentation-only commits follow the app-code revision).
- **Verification:** AUTOMATED-VERIFIED. Actions [#52490630515](https://github.com/Doomlazer/Hacker2000/actions/runs/52490630515) completed successfully on self-hosted `win11-arm-h2k`; the Playwright job and browser regression step passed. The tested application-code revision is `5cf667d9824fe7a037171da00a32f7adda020c98`; subsequent PR commits were documentation-only.
- **PR status:** PR #10 remains OPEN and unmerged pending explicit owner approval.
- **Next:** owner reviews the verified PR and decides whether to merge. After its disposition, re-audit the remaining computer/runtime boundary and plan the next coherent extraction.


## 2026-12-29 — PR #10 merged: separate virtual-computer generation

- **PR:** [#10 — Separate virtual computer generation](https://github.com/Doomlazer/Hacker2000/pull/10).
- **Disposition:** merged to `main`.
- **Merge commit:** `02c8a4e999a33659a85fc13055170516733382ed`.
- **Application-code revision:** `5cf667d9824fe7a037171da00a32f7adda020c98`; later PR commits were documentation-only.
- **Verification:** Actions [#52490630515](https://github.com/Doomlazer/Hacker2000/actions/runs/52490630515) passed on self-hosted `win11-arm-h2k`; Playwright browser regression passed.
- **Result:** six procedural generation functions now live in `js/computer/computerGeneration.js`; `computerUtils.js` remains focused on interactive/runtime behavior. Existing global names, classic-script integration, generation algorithms and data formats are preserved.
- **Next:** inspect the merged computer/runtime subsystem boundaries and plan the next cohesive, behavior-preserving architecture batch.
- **Process clarification:** routine engineering refactors that stay within agreed scope are owned end-to-end by the assistant, including PR merging after successful validation. Owner input remains required before significant gameplay, visual, project-direction or material scope changes.


## 2026-12-29 — Extract player mail window runtime

**Branch:** `refactor/extract-mail-window-runtime` (based on main `473110943c11c5ef105102a84e0334697058f2e9`).

**Implemented — UNVERIFIED:** moved `attachMailFilesystem()`, `loadMailFolders()`, `loadPlayerMailbox()` and `spawnMailWin()` from `js/computer/computerUtils.js` into new `js/computer/mailWindow.js`. Added its classic-script include immediately after `computerUtils.js`. Existing function names, global call sites, mailbox paths/provider resolution, initial inbox/sent selection and error handling were moved without intentional behavior changes. `computerUtils.js` decreased from 387 to 304 lines; the new module contains 83 lines.

**Verification:** no browser regression has yet been run for this branch. Do not describe this extraction as verified until the self-hosted Actions browser suite passes.


## 2026-12-29 — Filesystem command extraction verified and merged

- **PR:** [#16 — Extract filesystem command handlers](https://github.com/Doomlazer/Hacker2000/pull/16), merged at `d9b4b4b919f38eeaf428a7d990aa189943b1d03e`.
- **Verification:** Actions [#52495039935](https://github.com/Doomlazer/Hacker2000/actions/runs/52495039935) completed successfully on self-hosted `win11-arm-h2k`; Playwright browser regression passed.
- **Result:** shared file-target resolution and TOUCH/WRITE/DEL/READ/CD/LS/PWD handlers now live in `js/computer/filesystemCommands.js`. Existing command-dispatch integration and globals are preserved. New browser checks cover navigation and invalid path/file cases; existing successful filesystem persistence and failure-recovery checks remain in the suite.
- **Status:** AUTOMATED-VERIFIED. The earlier IMPLEMENTED — UNVERIFIED entry records status at implementation time and is superseded by this entry.


## 2026-12-29 — Extract map and network-discovery commands

- **Branch:** `refactor/extract-map-discovery-commands`, based on main `80de80e46c58c088bddb36789d0c18c96bf05b0b`.
- **Implemented — UNVERIFIED:** moved `mapCommand()`, `scanCommand()` and `regCommand()` from `computerCommands.js` into `js/computer/mapCommands.js`; retained dispatcher calls and classic-script global names. Added the script immediately after `computerCommands.js`.
- **Regression added:** map node/city toggles, map centering/reset/zoom, deterministic SCAN discovery and SCAN REG registration output are exercised through the real terminal command path.
- **Dependency audit:** handlers retain existing shared globals for player map settings, world datasets, map-render progress and marker canvas. Rendering/input code remains in `draw.js` and `control.js`; no new abstraction or gameplay change was introduced.
- **Verification:** pending self-hosted browser regression. Do not mark verified or merge until CI passes.


## 2026-12-29 — PR #20 merged: map and network-discovery command extraction

- **PR:** [#20 — Extract map and network-discovery commands](https://github.com/Doomlazer/Hacker2000/pull/20).
- **Branch:** `refactor/extract-map-discovery-commands`, based on main `80de80e46c58c088bddb36789d0c18c96bf05b0b`; tested code revision `511ec66cf37aeeb336eb73f8250c82fdd83d49aa`.
- **Merge commit / new main HEAD:** `37b5d301c837acf82286103b743c26125aa3aae7`.
- **Implementation:** moved `mapCommand()`, `scanCommand()` and `regCommand()` into `js/computer/mapCommands.js`; retained dispatcher calls, classic-script globals and script-order integration. Function bodies were source-compared and preserved unchanged.
- **Regression:** Actions [#52496249948](https://github.com/Doomlazer/Hacker2000/actions/runs/52496249948) passed on self-hosted `win11-arm-h2k`; Playwright browser regression passed. Coverage includes map toggles, centering/reset/zoom, deterministic scan discovery and registration output.
- **Result:** AUTOMATED-VERIFIED and MERGED. This supersedes the prior IMPLEMENTED — UNVERIFIED entry. No intended gameplay, map algorithm, persistence-format or UI changes.
- **Stopping point:** this is the completed work batch for the session. No further code refactor was started.


## 2026-12-29 — Obvious runtime bug-fix batch

- **Branch:** `fix/obvious-runtime-bugs`, based on main `9cf034b61d7ccd69d5b3e1f10b40039689050d29`.
- **Implemented — UNVERIFIED:** corrected the brute-force early exit, log-cleanup length typo, SCAN discovery-property mismatch and node initialization typo. Also corrected `generateGiberish(length)` to honor its requested length.
- **RNG compatibility:** the original gibberish generation loop remains intact; output is truncated only after the loop. The number/order of random calls per invocation therefore remains unchanged.
- **Tests added:** regression checks for job-loop isolation, newline-preserving 100-line log retention, repeat-scan deduplication, discovery-state initialization, and exact generated-text lengths without changing RNG call counts.
- **Verification:** pending self-hosted Actions/Playwright run. This entry must be superseded with its run URL, tested code SHA and final status after verification.


## 2026-12-29 — PR #23 merged: audited runtime bug fixes

- **PR:** [#23 — Fix audited runtime bugs](https://github.com/Doomlazer/Hacker2000/pull/23), merged using squash.
- **Branch:** `fix/obvious-runtime-bugs`.
- **Tested application revision:** `396ecfb117d828cacc4dd3bfbd021532d7843862`.
- **Merge commit / main HEAD at merge:** `8499cbdb52dbfd02dcc8d715a368a1b61eb5ae0b`.
- **Verification:** Actions [#52498980921](https://github.com/Doomlazer/Hacker2000/actions/runs/52498980921), run #305, completed successfully. The self-hosted browser regression workflow's Playwright job and every reported step passed.
- **Fixes:** skip nuked brute-force jobs rather than aborting the job loop; repair log cleanup length handling and preserve newline-delimited output; consistently initialize/read the `discovered` property on every node, including nodes without location records; honor requested `generateGiberish(length)` output size.
- **Compatibility:** gibberish generation retains the existing random-call sequence. No intended gameplay, UI, persistence-schema or world-generation behavior change.
- **Regression coverage:** brute-job isolation, 150-to-100-line log cleanup, repeated SCAN deduplication, all-node discovery initialization, and generated output lengths/RNG call counts.
- **Status:** AUTOMATED-VERIFIED and MERGED. This supersedes the preceding IMPLEMENTED — UNVERIFIED entry for this batch.

## 2026-12-29 — Extract network session and telephone commands

- **PR:** [#25 — Extract network session and telephone commands](https://github.com/Doomlazer/Hacker2000/pull/25).
- **Branch:** `refactor/network-session-commands`, based on `main` at `e44593f2b73b5ff296972c8dfca06f173d1c9e91`.
- **Implemented — UNVERIFIED:** moved `sshCommand()`, `hangupCommand()` and `dialCommand()` from `js/computer/computerCommands.js` into new `js/computer/networkCommands.js`; added its classic-script include in `index.html`. Existing global function names and dispatcher calls remain unchanged.
- **Dependency boundary:** SSH logging remains in `logging.js`; proxy-window creation remains in `computerUtils.js`; DTMF/audio implementations remain in `audio.js`. No shared service or new abstraction was introduced.
- **Regression added:** Playwright probes cover SSH connection-stack update, proxy setup, connection logging call and cached-account authentication; HANGUP audio trigger/output; DIAL phone-message selection, digit filtering and DTMF dispatch. Test stubs restore all replaced globals and terminal methods.
- **Verification:** Actions [#52574947682](https://github.com/Doomlazer/Hacker2000/actions/runs/52574947682), run #321, passed on self-hosted `win11-arm-h2k` against `0f8ba7e414de95a226354fe8d2a8ad833eba25ae`. The complete Playwright browser regression passed, including the extracted SSH/HANGUP/DIAL probes and the existing local/remote filesystem persistence flow.
- **QA harness corrections included in the verified head:** terminal output capture now observes newly appended display lines; scan fixtures select two deterministic undiscovered registration targets in one country; node 0 is initialized as a local terminal without SSH; remote persistence probes bind the authenticated terminal to the filesystem instance owned by the target node. These are test-harness/fixture corrections, not changes to player-facing command behavior.
- **Merge:** PR #25 was squash-merged to `main` as `4d1ea4c65416f5054c2ba49ab05dd6d61c6eed2f`.
- **Status:** AUTOMATED-VERIFIED and MERGED. No intended gameplay, UI, persistence schema or command behavior changes.


## 2026-12-29 — Brute-force subsystem extraction (verified and merged)

- **PR / merge:** [PR #26 — Extract brute-force subsystem](https://github.com/Doomlazer/Hacker2000/pull/26), squash-merged to `main` as `4c8635defaadf2916670c139111e96fdb8b9d5ba`.
- **Implementation:** moved `brutecCommand()`, `spawnBruteWin()` and `doBrute()` into `js/computer/bruteForce.js`; existing global entry points and classic-script integration remain intact.
- **Ownership:** `logging.js` retains failed-authentication logging; `worldPersistence.js` retains brute-force checkpoint persistence; `computerUtils.js` retains node attachment and general window utilities.
- **Regression coverage:** direct job creation, successful crack and compromise cache/log effects, SCAN queue dispatch, QUIT behavior, plus existing nuked-target isolation and checkpoint save/reload probes.
- **Verification:** **AUTOMATED-VERIFIED.** Pull-request Actions [#328](https://github.com/Doomlazer/Hacker2000/actions/runs/52576217687) passed the full Playwright browser regression against final PR head `4dba4c5457097616b767a75dbaf366b2ce2f3520`; the Playwright job and all steps completed successfully.
- **Scope:** no intended gameplay, UI, password-table, persistence-schema or authentication-policy change.

## 2026-12-29 — Computer-generation boundary audit (source-audited)

- **Repository:** `Doomlazer/Hacker2000`, `main`.
- **Audit target:** `js/computer/computerGeneration.js` (approximately 19 KB).
- **Observed responsibilities:** filler-text generation, filesystem construction, DNS filesystem setup, authored special-node content, account/identity generation and email-server population.
- **Key risks:** shared mutable world globals, initialization ordering, random-number consumption, persistence-sensitive filesystem creation and authored narrative content.
- **Outcome:** source audit only. No implementation or behavior change. Recommended next step is call-site/initialization-order mapping and deterministic characterization coverage before proposing a safe extraction boundary.


## 2026-12-29 — Corrected computer-generation audit status

- **Correction:** `js/computer/computerGeneration.js` is not an unrefactored candidate. Its six generation functions were moved from `computerUtils.js` in PR #10 and the extraction is AUTOMATED-VERIFIED / MERGED (Actions [#52490630515](https://github.com/Doomlazer/Hacker2000/actions/runs/52490630515); merge `02c8a4e999a33659a85fc13055170516733382ed`).
- The previous source-audit note incorrectly proposed extracting this same responsibility a second time. That proposal is superseded.
- **Next audit target:** actual orchestration in `js/world/worldInitialization.js`: dataset load chain, node preparation, 50-item filesystem generation/save batches, DNS setup, email population and startup transition. The current test already covers generated computer/account/filesystem/provider/DNS/mailbox/special-node invariants.
- **Constraints:** preserve current startup order and random-call behavior; retain the 9,986-location versus 10,000-node distinction and all IndexedDB/file-system formats. No implementation or behavior change in this correction.


## 2026-12-29 — PR #27 inert JSON script cleanup — VERIFIED / MERGED

- Removed four obsolete inert `<script type="tex.javascript">` tags from `index.html`; fresh-world JSON loading continues through the existing `h2kFetchJson()` fetch path.
- Corrected `.github/workflows/browser-tests.yml` runner labels to `[self-hosted, Windows, X64]`, matching `win11-arm-h2k`.
- Full Playwright browser regression passed on the self-hosted runner: [Actions run #332](https://github.com/Doomlazer/Hacker2000/actions/runs/52577369096), tested PR head `cf7adfbf1f5f71a0f892522ef37d884be161b117`.
- PR [#27](https://github.com/Doomlazer/Hacker2000/pull/27) squash-merged as `32cc968b2b582c1ed28426e2ac41a182afb7a0cb`.
- No gameplay, visual, persistence-schema or external-connectivity changes. The runner correction is CI-only; dataset runtime behavior is unchanged.


## 2026-12-29 — World-initialization orchestration source audit

- **Audited revision:** `main` HEAD `e223216652477f9c06d10e62cd718067ce283df6`.
- **Status:** OBSERVED / SOURCE-AUDITED. No code changes and no new runtime tests.
- Traced the fresh-world path from `init()` through dataset fetch/shuffle, node preparation/account creation, 50-item filesystem generation/persistence batches, map and DNS setup, email population/provider saves, and first-frame scheduling. Also compared the fresh-world path with the saved-world restore path.
- Confirmed the implementation is an orchestration layer; the generation algorithms already live in `computerGeneration.js`. No additional extraction is justified by this audit.
- Identified detached async boundaries between dataset loaders, `createAllFS()`, `loadMap()` and `createAllEmails()`. Failures in filesystem-generation/persistence and email-population/provider persistence are not consistently returned to a common startup error boundary. This is a source-level risk, not a confirmed runtime defect.
- Recorded the location-bounded fresh-world work versus the larger node array (9,986 locations / 10,000 nodes) as a compatibility invariant. No attempt was made to reconcile or normalize these counts.
- Existing fresh-world Playwright coverage already checks generated account metadata across locations, representative filesystem layout, provider/DNS mappings, DNS filesystems, mailbox samples, the special node, and filesystem persistence keys/counts after DELETEALL.
- **Coverage gaps:** no explicit assertion of both dataset counts and their asymmetry; no asserted startup phase-order contract; no injected failure coverage at fresh-world filesystem, DNS-save or email-population phase boundaries.
- **Next:** extend the existing fresh-world QA probe/test (do not add another costly boot) for count/index invariants and startup async error propagation, then consider a narrowly scoped behavior-preserving orchestration change.


## 2026-12-29 — PR #28 world-initialization contracts — VERIFIED / MERGED

- **PR:** [#28 — Lock world initialization contracts](https://github.com/Doomlazer/Hacker2000/pull/28), squash-merged as `71085702157a3a33f1e8e1d64b50027665cfd813`.
- **Tested head:** `34d8d016f9b41f3c6fee51989c4fb895064d6e61`.
- Extended the existing fresh-world QA probe with `nodeCount`; extended the existing Playwright boot to assert 10,000 nodes, 9,986 locations, their 14-record difference, and the ordered startup phase markers through the first game frame.
- **Verification:** **AUTOMATED-VERIFIED.** Full Playwright browser regression passed on the registered self-hosted Windows x64 runner in [Actions run #336](https://github.com/Doomlazer/Hacker2000/actions/runs/52579472483); the Playwright job and every reported step succeeded.
- Reused the existing expensive fresh-world boot; no second generation was added. Test-only changes: no production runtime/gameplay/visual/persistence-schema/generated-content changes.
- **Remaining:** startup-phase failure injection and async error propagation are not covered. The detached-promise concern remains a source-audited risk, not a confirmed runtime defect. Next, design narrow tests for filesystem generation/save, DNS save and email population/provider-save failure boundaries before considering a minimal orchestration correction.

## 2026-12-29 — Fresh-world initialization failure propagation — VERIFIED / MERGED

- PR [#29](https://github.com/Doomlazer/Hacker2000/pull/29), squash merge `98a962dd6fd79c294228a3f3cb5f373f352b6ed8`; tested head `a4713160713eaa295a4a47965e1a1e899ec799bc`.
- Full Playwright regression passed on self-hosted Windows x64 runner in [Actions #346](https://github.com/Doomlazer/Hacker2000/actions/runs/52581837803); all Playwright job steps succeeded.
- Loader promise chaining and awaited filesystem → map/DNS → email/provider persistence now propagate failures to one fresh-world startup catch. The catch emits `fresh-world-startup-failed` and logs the original error.
- Five isolated failure paths are covered: filesystem generation, filesystem persistence, DNS filesystem save, email population and email-provider filesystem save. The harness restores patched globals; synthetic fixtures reuse the existing fresh-world boot.
- Compatibility preserved: startup phase order, batch size/concurrency, random-call sequence, generated data, filesystem/persistence formats and classic-script globals. No gameplay/visual/schema/network changes.
- Limitation: no retry or recovery UI was added; the central handler records and logs fatal fresh-world startup failure.


## 2026-12-29 — Saved-world resume failure diagnostics

- **PR / merge:** [PR #30 — Add saved-world resume failure diagnostics](https://github.com/Doomlazer/Hacker2000/pull/30), squash merge `cf4cf59432e20c5a3ac5478fbf5aceb9a5fd6cb6`.
- **Implementation:** Added a dedicated catch boundary around `loadAllArrays()` in `init()`. Rejected saved-world restoration records `resume-startup-failed` with the originating error message and logs the original error. Successful resume phase markers and restoration order remain unchanged.
- **Compatibility:** diagnostics only; no retry/recovery UI, persistence schema, gameplay, visual, or network changes.
- **Verification:** **AUTOMATED-VERIFIED.** Full Playwright browser regression passed on self-hosted runner in Actions [#349](https://github.com/Doomlazer/Hacker2000/actions/runs/52583029251). The existing authentication end-to-end test exercises a real save/reload and verifies filesystem restoration and the welcome-back sequence. No dedicated injected resume-failure probe was added in this PR.


## 2026-12-29 — Remaining startup persistence failure boundaries — VERIFIED / MERGED

- **PR / merge:** [PR #31 — Cover remaining startup persistence failure boundaries](https://github.com/Doomlazer/Hacker2000/pull/31), squash merge `0e7a7746376c0f9066c57ccf6fb5bbf8b44d1f81`.
- **Implementation:** Added failure boundaries around `ArrayStorage.exists("cities")` and fresh-world `ArrayStorage.delete("bruteJobs")` in `init()`. The first records `world-check-failed`; the second records `fresh-world-startup-failed`. Both retain the originating error message and log the error.
- **Regression:** Added `verifyStartupPersistenceFailureBoundaries()` to the QA harness. It injects both errors through the real `init()` path, asserts both diagnostic markers/messages, and restores patched methods. The test reuses the already initialized world and does not run another 10,000-node generation.
- **Verification:** **AUTOMATED-VERIFIED.** Full Playwright browser regression passed on self-hosted Windows x64 runner `win11-arm-h2k`, Actions [#354](https://github.com/Doomlazer/Hacker2000/actions/runs/52584596632), tested head `afdb8a969ffc859664ecc20d78be3501a829d29a`. The Playwright job and all steps succeeded.
- **Compatibility:** Successful startup order and existing persistence behavior remain unchanged. No retry/recovery UI, schema, gameplay, visual or network changes.
- **Lifecycle result:** Together with PR #29 (fresh-world generation/map/email failures) and PR #30 (saved-world restore failures), the saved-world existence check, fresh-world cleanup, fresh-world initialization and saved-world restore each have explicit diagnostic boundaries. Failure paths remain fatal/incomplete-startup; no recovery mechanism is claimed.


## 2026-12-29 — Chained SSH compatibility requirement recorded

- **Existing behavior / owner-confirmed:** SSH connections can be chained. A player may connect to an intermediate computer and initiate a subsequent SSH connection from that computer to another computer.
- **Compatibility invariant:** preserve the multi-hop connection stack and active terminal context. Disconnecting the most recent hop must restore the preceding session; do not treat chained sessions as unsupported or collapse them during network refactoring.
- **Regression requirement:** add a Playwright test covering player → intermediate → third computer, stack/context at each stage, and one-hop disconnect restoration. Assess save/reload coverage against the existing session-persistence contract rather than assuming live SSH sessions are persisted.
- **Status:** documented requirement only. No new chained-SSH test has been implemented or run as part of this documentation update.


## PR #32 — extract interactive authentication handshake (2026-12-29)

- **Status:** **AUTOMATED-VERIFIED / MERGED.**
- **PR:** [#32](https://github.com/Doomlazer/Hacker2000/pull/32), branch `refactor/extract-authentication-handshake`.
- **Tested HEAD:** `44f1e891d1864c81eb1757a5783bc69ee7ed8073`.
- **Merge commit / main HEAD:** `e80c2809f20907f49089c730334f9f09e6afc0c0`.
- **Verification:** Full Playwright browser regression passed on self-hosted `win11-arm-h2k`, Actions [run #360, attempt 2](https://github.com/Doomlazer/Hacker2000/actions/runs/52585905904). The first attempt was cancelled at job setup before tests ran; the successful retry completed setup, dependency/browser installation, regression tests and cleanup.
- **Implementation:** extracted the interactive username/password prompt handler into `js/computer/authentication.js`; dispatcher delegates to `handleAuthenticationInput(win, command)`; added QA probes for username/password failure thresholds and successful login state.
- **Preserved behavior:** prompt handling, attempt counters, disconnect/stack-pop behavior, account matching/coercion, logging, compromised-account tracking, `lastAuthAccount`, and filesystem-directory reset. Existing quirks were deliberately retained; no security cleanup was included.
- **Scope:** source-ownership extraction and regression coverage only. No intended gameplay, visual, persistence-schema or external-network changes.
- **Separate outstanding test gap:** chained SSH (player → intermediate → third computer, then one-hop disconnect restoring the intermediate session) remains required and is not claimed as covered by PR #32.


## Chained SSH close semantics clarification — 2026-12-29

The owner clarified that each SSH hop must be closable independently, returning the player to the preceding device, and the chain must be unwindable all the way to the player's machine. Source inspection confirms the existing implementation: `exitCommand()` in `computerCommands.js` pops one remote node from `player.nodeStack`, reattaches the terminal to the preceding node, refreshes proxy text and restores that node's last-authenticated account context. Repeating `EXIT` unwinds successive hops; local `EXIT` closes the terminal. `HANGUP` is for dialed phone calls and does not pop the SSH stack.

**Status:** behavior source-audited; the explicit multi-hop regression remains pending. No runtime code changed in this clarification.


## 2026-12-29 — Regression overlap review and chained SSH coverage

- **Branch:** `test/chained-ssh-unwind-regression`; PR #33.
- **Review finding:** M1 already covers local and remote filesystem create/write/delete persistence across real reloads. The remote QA helper uses the actual SSH/authentication path, then explicitly binds the target node's filesystem to the terminal before issuing filesystem commands. This verifies remote-node data persistence but does not independently verify production filesystem resolution inside `attachNode()`.
- **Network test refinement:** replaced the standalone pre-populated SSH stack probe with a chained-session probe that calls the real `sshCommand()` twice, verifies the intermediate and third-node stack/active-node/authentication contexts, then calls `exitCommand()` at each level and checks restoration and local terminal closure. Network side effects are stubbed; this is handler-level integration, not a live external network test. Existing isolated SSH/DIAL/HANGUP probe remains because those commands have separate contracts.
- **Redundancy removed:** removed separate DNS server/key assertions immediately following full world-state snapshot equality; the snapshot comparison already covers both fields.
- **Efficiency decision:** preserve one expensive fresh-world browser boot and real reloads where persistence is the behavior under test. Keep subsystem ownership visible through named progress sections and QA helpers; do not create duplicate remote persistence boots or duplicate SSH setup probes.
- **Verification:** prior Actions run #364 failed on the original stack-only test's disconnect-log expectation. The test was revised to exercise the actual SSH handler twice and to observe disconnects from the active terminal node. The corrected code/test revision `51268557ba929f6e14145eb1d62b9f92a67e2b16` passed the full Playwright browser regression in Actions [#365](https://github.com/Doomlazer/Hacker2000/actions/runs/52590144367) on self-hosted `win11-arm-h2k`; the Playwright job and all steps succeeded. Documentation-only commits followed the tested code revision.
- **Runtime impact:** test and documentation changes only; no game runtime, gameplay, visual, network, or persistence-schema changes.
