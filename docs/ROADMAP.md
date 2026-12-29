# Roadmap and Outstanding Work

This roadmap separates repository-confirmed limitations from proposed work inferred during the audit. The project owner should approve priorities and intended design before candidate items become commitments.

## Current release posture

**Playable alpha.** The repository README says bugs and missing features remain and persistence is a work in progress. The source audit did not run the game, so no feature should be promoted to "verified stable" solely from code inspection.

## P0 — Establish a reliable baseline

- [ ] Run the current game in supported browsers and record a reproducible smoke-test checklist.
- [ ] Verify fresh-world initialization from a clean IndexedDB database.
- [ ] Verify reload/resume of an existing world, including filesystems, email, player state, map, DNS, game clock and nuclear state. The M1 persistence regression passed at commit 71c0e25 in Actions #102 on win11-arm-h2k (the later keyboard-only intro-test revision is not yet verified): local/remote filesystem mutations, email-provider mailbox persistence, DNS server/key persistence, player/map/nuclear-state snapshots, game-clock continuity, two real reloads, and injected filesystem/global-save failure reporting and recovery. The test does not create an active nuclear event, independently inject failures into every save call site, or exercise the complete email UI send/receive flow. A same-store atomic batch-save implementation and abort/rollback regression are VERIFIED by Actions run #52464050008; filesystem records and world-array records remain separate transactions. Active brute-force jobs and the terminal transcript now have a reload-restoration implementation and focused Playwright coverage, also VERIFIED by Actions run #52464050008. Reader/card/audio/Minesweeper child-window lifecycle remains separately unresolved. Manual fresh-world/resume coverage remains.
- [ ] Reproduce and document persistence failures; define backup/reset behavior before changing the storage schema.
- [ ] Verify the main interaction loop: terminal input, focus, dragging, scrolling, map interaction and window closing.
- [ ] Verify core network loop: SCAN → SCAN REG → SSH → authentication → filesystem commands → EXIT. A Playwright QA-authentication test has been scaffolded; it still needs a real browser run.
- [ ] Manually verify email generation, login, inbox/sent interactions and ordinary UI send/receive behavior. Automated coverage confirms provider filesystem/password/inbox/sent data and a synthetic message survive reload and deletion, but does not exercise the full email UI workflow.
- [ ] Verify audio startup and user-provided URL behavior, including browser autoplay restrictions and failure handling.

- [x] Route identified background save call sites through a shared diagnostic handler and verify representative failures/recovery. Actions #102 passed the post-audit regression, including an injected failure through the real command dispatcher. Each individual call site is not independently failure-injected.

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

## Immediate next work session

1. Clone/open the repository at the audited commit.
2. Run the game from a local HTTP server (not by double-clicking the HTML file) and record browser/OS.
3. Test a clean first boot and a reload/resume.
4. Test the core terminal/network loop.
5. Record every observed failure with exact steps, expected behavior and actual behavior.
6. Update this roadmap and [FEATURES.md](FEATURES.md) based on test evidence before beginning broad feature work.

## Priority policy

P0 is reliability and regression baseline. Do not add large new systems until core startup, save/load and primary hacking loop are reproducible. P1 addresses known rough edges and unfinished integration. P2 requires design-owner decisions. P3 is engineering hardening.


## Temporary development tasks

- [x] VERIFIED at tested commit 71c0e25: full Playwright persistence/authentication regression passed in Actions #102 on win11-arm-h2k. This pass predates the final keyboard-only intro-test revisions; those revisions are pending a new run. Normal-browser manual smoke testing remains.
- [x] Expand automated coverage to filesystem mutations, email persistence, DNS/world state, game clock, save-failure recovery and reload/resume.
- [ ] Remove all temporary QA accounts, credentials, test-mode hooks, test tooling and related documentation before release / player-registration implementation.


- [ ] IMPLEMENTED — UNVERIFIED: Consume the keyboard input used to dismiss the intro. Playwright dispatches actual Enter and ordinary-key keyboard events and asserts neither reaches the terminal; the revised test still needs a successful Actions run. Mouse-dismissal behavior is unchanged. Manual fresh-start confirmation also remains pending.
- [ ] IMPLEMENTED — UNVERIFIED at PR head `e39fd41`: Commit all named world-array records from `saveAllArrays()` in one IndexedDB readwrite transaction. A QA regression aborts after the second queued write and checks that the previous values remain intact. Actions #52463086458 was queued for the code/test revision before the latest documentation-only commits; await owner completion signal before checking it. Filesystem records remain separate transactions.


- [x] Add QA-only startup timing instrumentation to distinguish browser navigation/assets, fresh-world filesystem generation and writes, email population, and saved-world filesystem restoration. Analyze the next reported Actions run before considering performance changes.


### M1 startup timing findings

- [x] Instrument QA startup and resume phases. The first diagnostic run shows fresh-world initialization spends about 69.1 seconds generating and persisting 9,986 filesystems; JSON loading is under a second and email population/persistence is about 0.9 seconds. Resume restores 10,000 filesystems in about 9.2 seconds after array loading.
- [ ] Do not optimize based on headless Playwright startup timing. Run #102 measured about 92.5 seconds for fresh-world initialization and 9.1–9.6 seconds for resume, while the owner reports about 7 seconds locally and under 10 seconds in Edge on the runner. If revisited, compare headless Chromium with Edge on the same runner before profiling CPU versus IndexedDB costs.

### M1 reload restoration — active brute jobs and terminal session

- **IMPLEMENTED — UNVERIFIED:** On saved-world load, active brute-force window records are rehydrated with `aniRect.prototype` and reattached to `cast`, while remaining in `player.bruteWindow` so `doBrute()` continues from the saved search state. Invalid target/account references are skipped with a diagnostic rather than being attached as broken windows.
- **IMPLEMENTED — UNVERIFIED:** The saved terminal `displayLines` transcript is restored before `Welcome back...` is appended. The existing string-encoded transcript save format is retained for compatibility with existing saves.
- **Regression added:** Playwright creates an active QA brute job and a recognizable terminal-output marker, reloads, verifies the marker precedes the welcome-back message, checks the brute window is a live `aniRect` in `cast`, and exercises a further brute-search step.
- **Verification:** **VERIFIED:** Actions run #52464050008 passed the Playwright end-to-end suite on `win11-arm-h2k`, including the terminal transcript ordering and active brute-job restoration/continuation checks. Actions run #52464050008 completed successfully; no further polling is needed.
- **Remaining separate lifecycle gap:** Reader, card, audio and Minesweeper windows have different state semantics and are not part of this change. Their reload policy remains unresolved; no blanket reset or restoration is implied.
