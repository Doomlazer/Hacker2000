# Roadmap and Outstanding Work

This roadmap separates repository-confirmed limitations from proposed work inferred during the audit. The project owner should approve priorities and intended design before candidate items become commitments.

## Current release posture

**Playable alpha.** The repository README says bugs and missing features remain and persistence is a work in progress. The source audit did not run the game, so no feature should be promoted to "verified stable" solely from code inspection.

## P0 — Establish a reliable baseline

- [ ] Run the current game in supported browsers and record a reproducible smoke-test checklist.
- [ ] Verify fresh-world initialization from a clean IndexedDB database.
- [ ] Verify reload/resume of an existing world, including filesystems, email, player state, map, DNS, game clock and nuclear state. Automated M1 coverage verifies local/remote filesystem mutations, player email-provider mailbox filesystem persistence, and per-filesystem save-failure reporting/recovery. A DNS-server storage-key defect was corrected. The current regression uses a temporary non-default DNS server list to verify the stored value survives reload, then restores and verifies the original list; it also compares DNS key data. Earlier probe revisions did not actually include DNS despite the initial log wording. New QA assertions now test game-clock continuity and direct `saveAllArrays()` failure reporting/recovery. This does not test rejection handling for the fire-and-forget `commandHandler()` call or partial multi-record commits. Live player window references are stored in the player object but only some are normalized on resume; this remains a source-level verification gap, not a confirmed runtime failure. Manual fresh-world/resume coverage remains.
- [ ] Reproduce and document persistence failures; define backup/reset behavior before changing the storage schema.
- [ ] Verify the main interaction loop: terminal input, focus, dragging, scrolling, map interaction and window closing.
- [ ] Verify core network loop: SCAN → SCAN REG → SSH → authentication → filesystem commands → EXIT. A Playwright QA-authentication test has been scaffolded; it still needs a real browser run.
- [ ] Verify email generation, login, inbox/sent interactions and persistence; recent commit history includes "email still broken" and "readmail indicator", so email deserves focused regression testing.
- [ ] Verify audio startup and user-provided URL behavior, including browser autoplay restrictions and failure handling.

- [ ] Verify rejected background saves from terminal commands, filesystem logging, email read/delete operations and nuclear-state saves are caught and reported. The M1 branch routes identified fire-and-forget save call sites through a shared diagnostic handler. Playwright injects a failure through the real command dispatcher and checks recovery; the latest call-site audit still needs a full regression run, and each individual path is not independently failure-injected.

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

- [x] Run the Playwright QA authentication test in GitHub Actions; local/manual browser verification is still pending.
- [ ] Expand automated coverage to filesystem mutations, email persistence, failed authentication and reload/resume.
- [ ] Remove all temporary QA accounts, credentials, test-mode hooks, test tooling and related documentation before release / player-registration implementation.


- [x] Consume both keyboard and mouse intro-dismissal input; ignore Enter on an empty terminal prompt. Playwright regression coverage added; manual fresh-start confirmation remains pending.


- [x] Add QA-only startup timing instrumentation to distinguish browser navigation/assets, fresh-world filesystem generation and writes, email population, and saved-world filesystem restoration. Analyze the next reported Actions run before considering performance changes.


### M1 startup timing findings

- [x] Instrument QA startup and resume phases. The first diagnostic run shows fresh-world initialization spends about 69.1 seconds generating and persisting 9,986 filesystems; JSON loading is under a second and email population/persistence is about 0.9 seconds. Resume restores 10,000 filesystems in about 9.2 seconds after array loading.
- [ ] After the persistence regression passes with its corrected baseline, profile filesystem generation CPU cost and IndexedDB write cost independently before selecting an optimization. Do not weaken persistence checks or replace real reloads with mocks.
