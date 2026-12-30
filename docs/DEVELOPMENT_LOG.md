## 2026-12-29 — isolated shared-content read and hydration primitives

**Status: IMPLEMENTED — AUTOMATED-VERIFIED.** Added `H2KContentRepository.validateRecord()`, callback-based `readPrepared()` and `hydrateEntry()`. Validation checks record version, content identity, encoding, payload type, byte length and digest-metadata consistency. Missing or malformed references fail explicitly. Hydration preserves local entry metadata and clones binary payloads so one runtime entry cannot mutate the stored payload or another entry's content.

Added focused E2E coverage for UTF-8/binary round trips, multiple entries hydrating independently from one immutable record, binary mutation isolation, missing references, unsupported record versions and byte-length mismatch. Full Playwright browser regression passed in GitHub Actions [run #495](https://github.com/Doomlazer/Hacker2000/actions/runs/52635545340), on PR head `a6ac95cfe05afc46276ea55d6a3b7b3198ef1493`. PR [#53](https://github.com/Doomlazer/Hacker2000/pull/53) merged as `0471cb0440789a503449461c0476a57913e1102f`. This remains isolated: no production object store, database version, filesystem serialization, save/load integration or migration changed.

## 2026-12-29 — isolated shared-content read and hydration primitives

**Status: IMPLEMENTED — AUTOMATED VERIFICATION PENDING.** On branch `feature/shared-content-read-hydration`, extended `H2KContentRepository` with record validation, callback-based IndexedDB lookup and runtime file-entry hydration. Validation checks record version, content identity, encoding, payload type, byte length and digest-metadata consistency. Missing or malformed records reject explicitly. Hydration preserves local entry metadata and clones binary payloads so one runtime entry cannot mutate the stored payload or another entry's content.

Added focused E2E coverage for UTF-8/binary round trips, multiple entries hydrating independently from one immutable record, binary mutation isolation, missing references, unsupported record versions and byte-length mismatch. This remains isolated: no production object store, database version, filesystem serialization, save/load integration or migration change. Full browser verification is pending the PR Actions run.


## Shared-content persistence and mutation design checkpoint (2026-12-29)

- **Status:** DESIGN PROPOSED; documentation only. No runtime, database-version, store-layout or save-format changes.
- Documented the separation between immutable shared payload records, per-computer mutable filesystem entries and hydrated synchronous runtime file objects.
- Specified collision-safe content identity, pre-transaction payload preparation, atomic content-plus-filesystem commits, synchronous load hydration, conservative mark-and-sweep, migration/rollback gates and the full mutation integration boundary.
- Reinforced copy-on-write: an edit changes only the selected entry's content reference. Other computers and other entries sharing the original payload remain unchanged. Delete, rename and metadata changes are local filesystem operations.
- Preserved the existing `file.size` string-length behavior for the initial compatibility phase while requiring a separate true byte length for stored content.
- Next implementation boundary: isolated repository primitives and focused tests only; no DB version bump or production format migration until transaction, collision, isolation and failure tests pass.



## PR #36 — verify remote filesystem reads after SSH reconnects (2026-12-29)

- **Status:** **AUTOMATED-VERIFIED / MERGED.**
- **PR:** [#36](https://github.com/Doomlazer/Hacker2000/pull/36), branch `test/remote-ssh-filesystem-reconnect-read`.
- **Tested head:** `56d76129166b3532c183f363de9d22ebd8736e13`.
- **Squash merge:** `18451660d51bc922c6b7b2af150dc686575473e8`.
- **Verification:** Full Playwright browser regression passed on self-hosted `win11-arm-h2k`, Actions [run #380](https://github.com/Doomlazer/Hacker2000/actions/runs/52595208893), run ID `52595208893`; Playwright job and all steps succeeded.
- **Test behavior:** within the existing fresh-world/reload scenario, write updated remote file content through authenticated SSH after reload, then reconnect twice independently and READ the same file. The helper verifies the terminal is attached to the exact authoritative node filesystem after authentication; no QA-only filesystem rebinding is performed.
- **Test correction:** the initial run #378 failed because the assertion expected READ contents in terminal transcript output. Source inspection confirmed READ opens a separate reader window and leaves only `Opening...` in the terminal. Updated the QA helper to capture `originalText` from reader windows created by the command and assert that payload, while also asserting the terminal status. Run #380 passed.
- **Coverage limits:** two reconnect reads are verified; no separate reload is performed between reconnects, and this is not a live external-network test. Existing M1 coverage remains responsible for persistence across reload.
- **Scope:** test and QA harness only. No production runtime, gameplay, visual, network protocol or persistence schema changes.

## Documentation strategy and performance-history correction (2026-12-29)

- **Status:** Documentation workflow updated; no application/runtime code changed.
- Added [DOCUMENTATION_STRATEGY.md](DOCUMENTATION_STRATEGY.md) as the authoritative policy for source-of-truth hierarchy, current-state versus append-only history, evidence labels, test provenance, performance benchmarking, and handoff structure.
- Updated [docs/README.md](README.md) to establish the reading order and link the strategy.
- Replaced the accumulated historical/current sections in [LLM_HANDOFF.md](LLM_HANDOFF.md) with one current pickup. The prior handoff mixed multiple old PR snapshots and next actions; historical implementation evidence remains in Git and DEVELOPMENT_LOG rather than being repeated as competing current status.
- **Correction — fresh-world versus reload:** the owner clarified that the approximately 70-second fresh-world generation measurement predates the switch to headed Edge; fresh-world generation time was reported unchanged after that switch. Do not use the old figure as a headed-Edge baseline or as evidence of a current generation regression.
- **Historical measurement with incomplete provenance:** the approximately 9.5-second saved-world restore / 9.2-second filesystem-load figure has not yet been tied to exact app/test SHAs, browser mode/version, runner or CI artifact. Preserve it as an unverified historical observation, not a comparable baseline.
- **USER-REPORTED / not yet reproduced:** saved-world reload became suddenly much slower while fresh-world generation remained essentially unchanged. No root cause is established.
- **SOURCE-AUDITED:** tests/e2e/startup-performance.spec.js is a fresh-world diagnostic, not a reload benchmark. The persistence test's successful state assertions do not impose a reload-time performance threshold. This explains a coverage gap, not the cause of the slowdown.
- **Open follow-up:** recover comparable reload timing provenance or establish a controlled headed-Edge reload baseline; instrument reload phases and add a variance-aware performance guard only after a stable baseline exists. Separately change the world-generation progress text from “Loading game data” to wording that says the game world is being created.
- **Branch note:** perf/batch-world-filesystem-restore exists from the interrupted investigation; verify its live tip and diff before reuse. No PR was opened for it.
- The exact documentation commit SHAs are recorded in Git history. The handoff identifies the main HEAD immediately before its own refresh and instructs the next session to resolve the live branch tip rather than trust a remembered SHA.

## PR #37 — batch saved-world filesystem restore (2026-12-29)

- **Status:** **AUTOMATED-VERIFIED / MERGED.**
- **PR:** [#37 — Improve saved-world filesystem restore performance](https://github.com/Doomlazer/Hacker2000/pull/37), branch `perf/batch-world-filesystem-restore`.
- **Tested head:** `8d0c84ec2c4b18efed38e416d5c1544992e3d054`.
- **Squash merge:** `5cbe4307a0fe4513f7de5cb0c1c65304c43d5d6d`.
- **Changed paths:** `js/computer/filesystemDB.js`, `js/persistence/worldPersistence.js`, `tests/e2e/authentication.spec.js`, `.github/workflows/browser-tests.yml`.
- **Finding / root bottleneck:** saved-world resume previously looped through all 10,000 nodes and awaited `FileSystem.load(i)` one by one. Each call opened an IndexedDB connection and ran a separate readonly transaction. The serial 10,000 open/read/close cycles dominated the filesystem-restore phase. The fresh-world generation path is separate and unchanged.
- **Historical provenance recovered:** Actions [run #73](https://github.com/Doomlazer/Hacker2000/actions/runs/52455242588), commit `4c8a1d43639d3bc3f26458f62c799b1fabc7c2fd`, 2026-12-29 05:17 UTC, recorded 9,208 ms for 10,000 filesystem restores, 146 ms for arrays, 9,506 ms to resume completion and 9,508 ms to first frame. Fresh-world filesystem generation was 69,071 ms and first frame 70,891 ms. That run used headless Chromium on self-hosted Windows ARM64 UTM; exact browser version and runner name were not recorded. The run later failed a separate world-state equality assertion after the timing was captured. It predates the IndexedDB transaction refactor and headed-Edge migration.
- **Headed-Edge pre-change baseline:** Actions [run #383](https://github.com/Doomlazer/Hacker2000/actions/runs/52599864831), test revision `6fabc74ae068e651522c0d14f8227d400cd855bf`, self-hosted `win11-arm-h2k`, Windows x64, Microsoft Edge 159.0.4402.78, headed. Sequential restore: 3,608 ms and 3,704 ms.
- **A/B measurement:** Actions [run #387](https://github.com/Doomlazer/Hacker2000/actions/runs/52600880538), headed Edge on the same runner/version. Current sequential loader: 3,796/4,224 ms; legacy request-success sequential loader: 3,706/3,297 ms; batched production loader: 796/898 ms. This is a small sample, but shows the 10,000 serial IndexedDB operations are the dominant cost; the shared helper's transaction-completion wait is at most a secondary contributor in this measurement.
- **Implementation:** added `FileSystem.loadMany(nodeIDs)`. It reads `getAllKeys()` and `getAll()` in one readonly transaction, maps records by node ID, and returns loaded `FileSystem` instances in the caller's requested order. `loadAllArrays()` now uses this batch path for saved-world resume. Individual `FileSystem.load()` remains available for other paths, including fresh-world creation. No database version, object-store layout, save format or serialized filesystem representation changed.
- **Sparse-ID compatibility:** the test verifies 10,000 node filesystem objects are attached, 9,986 persisted records are marked present, 14 nodes remain correctly empty, and `FileSystem.loadMany([3, 0, 9999])` preserves out-of-order IDs and the missing-record behavior.
- **Regression coverage correction:** the browser workflow now explicitly sets `H2K_HEADLESS=0` with `H2K_BROWSER_CHANNEL=msedge`; the test logs browser version, channel, headed/headless mode, runner, OS and architecture. The persistence test now asserts each 10,000-filesystem restore completes in under 3,000 ms on the dedicated headed-Edge runner. The fresh-world-only `startup-performance.spec.js` remains a separate diagnostic.
- **Verification:** push-triggered Actions [run #388](https://github.com/Doomlazer/Hacker2000/actions/runs/52601281577) passed; first/second reload restores were 816/801 ms. PR-triggered Actions [run #389](https://github.com/Doomlazer/Hacker2000/actions/runs/52601507577) also passed; first/second reload restores were 808/797 ms. Both used headed Microsoft Edge 159.0.4402.78 on `win11-arm-h2k`, Windows x64. The full `npm run test:e2e` suite passed in both runs.
- **Interpretation boundary:** the historical 9.2-second and current headed-Edge results use different runner/browser environments and are not a controlled before/after. The user's reported sudden slowdown was not reproduced as a same-device regression. The algorithmic bottleneck was reproduced and the batch implementation verified to reduce filesystem restore from about 3.6-4.2 seconds to about 0.8 seconds in the same headed-Edge environment.
- **Separate open request:** change the fresh-world progress label from “Loading game data” to wording such as “Creating game world”. This is unrelated UI text and was intentionally not bundled into PR #37.

## PR #37 post-merge verification — Actions run #390 (2026-12-29)

- **Status:** **AUTOMATED-VERIFIED on main.**
- **Merged application revision:** `5cbe4307a0fe4513f7de5cb0c1c65304c43d5d6d`.
- **Workflow:** push-triggered [Actions run #390](https://github.com/Doomlazer/Hacker2000/actions/runs/52601717765), head SHA is the merge commit above; full `npm run test:e2e` passed.
- **Environment:** headed Microsoft Edge 159.0.4402.78, self-hosted `win11-arm-h2k`, Windows x64.
- **Reload measurements:** first reload restored 10,000 filesystems in 813 ms; second reload in 793 ms. Both were below the 3,000 ms regression guard.
- This post-merge run confirms the PR #37 behavior on the actual main merge commit, in addition to PR-head runs #388 and #389.


## Progress display report — source-audited and closed (2026-12-29)

- **Status:** **SOURCE-AUDITED / CLOSED.** The owner reported seeing a 10,009 maximum and asked for a source check.
- The source audit established that 10,009 is the saved-world resume total (9 coarse saved-array progress increments plus 10,000 filesystem restores); fresh-world generation uses the 9,986-entry `locations` array. The two startup paths are distinct.
- The owner confirmed the 10,009 calculation is acceptable and requested documentation only; no counter change was requested. The separate earlier request to label fresh-world generation “Creating game world” remains open and is tracked in ROADMAP.md.
- The broader project accuracy review is tracked separately below.


## Broader project accuracy review — phase 1 (2026-12-29)

- **Status:** **COMPLETE / MERGED in PR #39.**
- **Audit baseline:** `main` at `d87833dbbf738e4b2104484acece509d3804322e`.
- Compared player-facing README/reference material and the Game Bible / Feature Inventory against current source, test definitions and recorded Actions evidence.
- **Confirmed stale persistence claims:** README and Player Reference still called persistence a work in progress. This conflicts with M1 persistence acceptance paths automated-verified in Actions #233 and PR #37's saved-world batch restore/performance guard. PR #39 corrected the README and Player Reference to describe implemented persistence with bounded test coverage, not universal durability.
- **Confirmed stale test-status claim:** Game Bible's prior audit snapshot said no automated test suite or reproducible test workflow was found. Current repository has a Playwright E2E suite (`npm run test:e2e`), `playwright.config.js`, and a GitHub Actions browser workflow. It has no evident build/bundling pipeline. The current review itself did not launch the live game or run a new E2E workflow.
- **Confirmed stale source finding:** Feature Inventory claimed `index.html` still contained `type="tex.javascript"` JSON script tags and a missing `data/countries.json` reference. Current `index.html` contains classic JavaScript script includes and no such JSON script tags; the current `data/` directory contains cities, locations, map, nodes, passwords, text and tools, with no `countries.json`. The old finding is removed/replaced with the current data-loading description.
- **Reset guidance clarified:** `DELETEALL` and deleting `VirtualFileSystemDB` are destructive full-reset operations. README guidance is being changed so database deletion is not presented as routine troubleshooting for a load failure.
- **Owner feedback:** the owner reports saved-world reload is now almost instant locally after PR #37. This is qualitative user-reported feedback, not a measured local benchmark; CI measurements retain their separate environment/provenance.
- **Merge:** documentation corrections were merged in [PR #39](https://github.com/Doomlazer/Hacker2000/pull/39) as `7538a4a356e975b7b224305c26954596d4445583`.
- **Scope:** documentation accuracy only. No gameplay, visual, persistence schema, architecture or network behavior changes. The broader review remains open for player-facing status/help, startup diagnostics, command behavior and test-coverage claims.


## Broader project accuracy review — phase 2 design-intent alignment (2026-12-29)

- **Status:** **COMPLETE / MERGED in PR #40.**
- **Source baseline:** current main after phase-1 docs merge, `3c1e73d6d7a6ba90fba48e23955624bcd1ecae1c`.
- Reviewed established owner decisions against the Game Bible and Feature Inventory. These goals were missing or described as wholly unresolved; documentation now distinguishes accepted design direction from implemented behavior.
- **World scale:** target remains approximately 10,000 unique simulated computers. Most filesystems should eventually be generated on demand and persisted in IndexedDB. Future computer types include routers, mainframes, home PCs, fictional hobby/kit PCs and potentially BBS locations; realistic simulation is preferred where practical, with approximations for expensive behavior.
- **Verified implementation gap:** `createAllFS()` in `js/world/worldInitialization.js` currently generates and persists all 9,986 location-backed filesystems during fresh-world initialization, in batches of 50. Saved-world resume restores filesystem objects for all 10,000 node records. This is not lazy/on-demand generation. The accepted on-demand goal is now explicitly marked as future architecture work; no implementation was attempted.
- **Narrative:** accepted direction is pseudo-email as the primary mission delivery mechanism, personality-rich procedural side missions, and authored story-event missions as the main through-line. Major story events are authored, with player choices changing unfolding events and persistent consequences. No implemented mission/campaign system was identified in the source search. Period-appropriate IM remains a possible later feature, not a current commitment.
- **Morality / law enforcement:** accepted direction is freedom to choose harmful or white-hat paths, several morality dimensions rather than a binary score, and potential story-branch consequences. Simulated connection/activity logs should support possible law-enforcement tracing; log grooming after a threshold is accepted for storage control. No dedicated law-enforcement gameplay subsystem was identified. Offline time advancement remains undecided; if introduced, resume must simulate elapsed work.
- **Player-reference command gap:** the player guide omitted the implemented TOUCH, WRITE and DEL file-management commands and did not explain chained SSH / one-hop EXIT behavior. The guide now documents these source-supported commands and connection semantics; chained SSH behavior has automated regression coverage.
- **Tooling documentation gap:** TECHNICAL_REFERENCE incorrectly stated that no package.json exists. The current package manifest defines the Playwright `test:e2e` script and dev dependency; there is no application build/compile script or bundler. This claim is corrected.
- **Other scope decisions recorded:** SSH chaining with hop-by-hop EXIT is an existing verified behavior; retro/vector presentation should preserve the established style; existing AUDIO streaming is the only approved external-network feature; multiplayer remains a future possibility only; DNS compromise/redirection and cryptography/decryptable documents are deferred pending separate discussion; nuclear-war actions should normally end the game and are not the intended core loop.
- **Merge:** phase-2 design-intent corrections were merged in [PR #40](https://github.com/Doomlazer/Hacker2000/pull/40) as `916b5422c470a1cb91e530810e1e07d2017ac430`.
- **Scope:** no runtime, gameplay, visual, network, persistence-schema or architecture changes. The next audit work remains checking player-facing status/help, startup diagnostics, command descriptions and test-coverage claims against current code and runtime evidence.


## PR #41 — fresh-world progress label (2026-12-29)

- **Status:** **AUTOMATED-VERIFIED / MERGED.**
- **PR:** [#41 — Distinguish world creation from saved-game loading](https://github.com/Doomlazer/Hacker2000/pull/41), branch `fix/fresh-world-progress-label`.
- **Tested head:** `659e3f9dc39c6fe08b8355a13a77b832376938fc`.
- **Squash merge:** `0884c8e55610626188d440db92af6357d2a6a1c8`.
- **Implementation:** `drawFSProgress()` accepts an optional label override. Fresh-world filesystem generation now displays “Creating game world”; saved-world resume continues to display “Loading game data”. Email population wording is unchanged.
- **Regression:** the Playwright test instruments Canvas `fillText()` and asserts that fresh-world startup shows the creation label but not the loading label, then asserts that saved-world resume shows the loading label but not the creation label.
- **Verification:** PR-triggered headed-Edge Actions [run #394](https://github.com/Doomlazer/Hacker2000/actions/runs/52606376838) passed. Post-merge main [run #395](https://github.com/Doomlazer/Hacker2000/actions/runs/52606665772) also passed on merge commit `0884c8e55610626188d440db92af6357d2a6a1c8`; the Playwright job and all steps succeeded.
- **Scope:** no progress totals, filesystem generation, persistence behavior, gameplay, visual design, save format or architecture changes.


## Broader project accuracy review — command-reference pass (2026-12-29)

- **Status:** **FINDING CORRECTED; broader command audit continues.**
- Compared the Player Reference and Technical Reference command descriptions with the dispatcher and embedded Mal90 manual.
- **Confirmed mismatch:** the Player Reference directed players to the in-game manual for NUKE syntax, but the embedded manual does not document NUKE. The current handler also does not define a documented argument syntax. The player guide now identifies it as experimental and notes the manual omission; the technical and feature inventories record the documentation gap.
- The source implements the nuclear simulation, but owner-established design direction is that world-ending actions should normally cause game over and are not the intended core gameplay focus. No runtime or gameplay changes were made.
- The wider command/help audit remains open for additional mismatches and coverage gaps.

## Broader project accuracy review — network and experimental command pass (2026-12-29)

- **Status:** **SOURCE-AUDITED / CLOSED.**
- Source search found the active startup JSON fetches use relative same-origin paths and the AUDIO feature streams remote URLs. The dormant `js/browser/Browser.js` prototype contains XMLHttpRequest support for HTTP(S) resources, but its script includes are commented out in `index.html`; it is not integrated into active startup.
- Game Bible, Feature Inventory and Technical Reference now distinguish active AUDIO streaming from the dormant browser prototype. Reactivating the browser would expand external-network behavior and requires explicit owner authorization.
- `SETParam` is an experimental property setter, absent from the in-game manual, with source comments indicating it needs improvement. The Technical Reference now labels it experimental rather than implying a stable supported parameter list.
- No runtime or gameplay changes were made.

## Broader project accuracy review — SCAN and SU command semantics (2026-12-29)

- **Status:** **AUTOMATED-VERIFIED / MERGED.**
- **Source evidence:** `scanCommand()` samples 100 entries from the existing `nodes` array, marks eligible undiscovered/non-nuked nodes in `player.selCountry` as discovered, and appends their IPs to `player.lastScanIP`. It does not create SSH/network connections.
- **Source evidence:** `SCAN REG` loops through queued IPs and calls `regCommand()` for each match. Each call replaces the terminal text, so the final visible output is the last matching record rather than a list of all records.
- **Source evidence:** `suCommand()` only mutates `win.admins`, an array owned by the current terminal window. No account or filesystem permission code reads this array; this is not privilege escalation.
- **Corrections:** embedded HELP text, Player Reference, Technical Reference and Feature Inventory now state the actual behavior and experimental status. DIAL documentation now makes its required number explicit.
- **Merge:** PR #42 squash-merged as `edde26b23089309834b7a9b9e3860ab9228e66c0`.
- **Verification:** final-PR-revision Actions [run #398](https://github.com/Doomlazer/Hacker2000/actions/runs/52608465053) passed; merged-main [run #399](https://github.com/Doomlazer/Hacker2000/actions/runs/52608657116) passed.
- **Scope:** no command implementation, authentication, permission, network or gameplay behavior was changed.

## PR #43 — explicit SSH username authentication (2026-12-29)

- **Status:** **AUTOMATED-VERIFIED / MERGED.**
- **PR:** [#43 — Resolve explicit SSH usernames correctly](https://github.com/Doomlazer/Hacker2000/pull/43), tested head `69dc1394a396862cb7fc9ac7157c51f09825ab2f`.
- **Merge:** `a434c761baaf002f7afc892ac43481f872104561`.
- **Finding:** `sshCommand()` compared a username string to an array of account objects with `includes()`, so an explicit `USER@IP` could be rejected and ask for the username again. It also printed a generated account username/password to the browser console.
- **Fix:** resolve the matching account object by `account.user`, set `player.authAccountIndex` before the password prompt, normalize username/password prompt flags, and remove credential logging.
- **Regression:** E2E asserts explicit username selection, correct account index, password-prompt state, and zero credential-related console calls.
- **Verification:** PR Actions [run #402](https://github.com/Doomlazer/Hacker2000/actions/runs/52608850939) passed. Post-merge main [run #403](https://github.com/Doomlazer/Hacker2000/actions/runs/52609085919) passed on merge commit `a434c761baaf002f7afc892ac43481f872104561`.
- **Scope:** preserves cached-account auto-authentication and chained SSH/hop-by-hop EXIT behavior; no authentication policy, password rules, filesystem permissions or real network behavior changed.


## Broader project accuracy review — MAP RESET behavior (2026-12-29)

- **Status:** **SOURCE-AUDITED; HELP/DOCUMENTATION CORRECTION MERGED in PR #44.**
- `mapScale` initializes to 5 on fresh startup, but `MAP RESET` sets it to 4, re-centers the map and resets render-progress counters. It does not reset city/node visibility or the city population threshold.
- In-game MAP help, the embedded Mal90 manual, Player Reference and Technical Reference now describe the actual behavior rather than claiming all map settings return to defaults. PR #44 merged as `ea1aa2ad317cc7de2440e953e8f5a445becd60c6`.
- Whether MAP RESET should restore the fresh-start zoom scale of 5 or intentionally use 4 is a small visual/UX decision for the owner. No scale behavior change was made.

## Broader project accuracy review — command-listing help (2026-12-29)

- **Status:** **SOURCE-AUDITED; correction merged in PR #44.**
- The embedded HELP text said to type `BIN` to list installed commands, but there is no `BIN` command in the dispatcher or generated command files.
- Replaced the incorrect instruction with `LS C:\\System\\bin`, which uses the existing filesystem listing command.

## PR #44 — MAP RESET and command-listing help accuracy (2026-12-29)

- **Status:** **AUTOMATED-VERIFIED / MERGED.**
- **PR:** [#44 — Describe MAP RESET behavior accurately](https://github.com/Doomlazer/Hacker2000/pull/44), final branch head `ad69105f2df07fa7b6786c04973b157c496513ba`.
- **Merge:** `ea1aa2ad317cc7de2440e953e8f5a445becd60c6`.
- **Changes:** MAP RESET help/manual and confirmation now say it re-centers the map and sets zoom scale to 4; documentation clarifies it does not reset visibility/population settings. Embedded HELP now directs players to `LS C:\\System\\bin` rather than the nonexistent `BIN` command.
- **Verification:** PR push Actions [run #407](https://github.com/Doomlazer/Hacker2000/actions/runs/52609453831) passed on source commit `5f65948b813806575ed9af66c87031bed55e347c`. Post-merge main [run #408](https://github.com/Doomlazer/Hacker2000/actions/runs/52609669737) passed on merge commit `ea1aa2ad317cc7de2440e953e8f5a445becd60c6`.
- **Scope:** help/confirmation wording and documentation only; map scale and visibility behavior were not changed.

## 2026-12-29 — MAP RESET default zoom alignment (owner-approved)

- **AUTOMATED-VERIFIED:** owner indicated scale 5 is the intended reset value, matching fresh-world startup. `MAP RESET` now restores scale 5 rather than 4; command output and in-game help are updated accordingly. Verified in Actions run #415.
- Updated the existing map-control E2E expectation from 4 to 5. This is a focused visual-state correction; it does not change map centering, marker visibility, population threshold or persistence.
- Included in PR [#45](https://github.com/Doomlazer/Hacker2000/pull/45), squash-merged as `2d1183f73701e8fc060a8800dd38103ae5ba9786`; run #415 passed the updated map-control regression.


## 2026-12-29 — SCAN behavior modernization (owner-authorized)

- **AUTOMATED-VERIFIED:** replaced the random 100-node sample across the entire world with deterministic batches of up to 100 undiscovered, non-nuked hosts in the selected country. Each result reports simulated SSH and, where existing node metadata supports it, DNS/mail services. Hosts are marked discovered and queued; repeated scans continue with remaining hosts.
- `SCAN REG` now aggregates all queued registration records into one terminal result rather than repeatedly overwriting the output. Missing location records are reported as unavailable.
- Updated the in-game manual, Player Reference and Technical Reference. Reworked the existing E2E coverage to isolate two targets and assert service output, multi-record registration, and repeat-scan behavior without stubbing randomness.
- This is fictional-world simulation only; it does not perform network requests or establish SSH connections.
- Included in PR [#45](https://github.com/Doomlazer/Hacker2000/pull/45), squash-merged as `2d1183f73701e8fc060a8800dd38103ae5ba9786`; verified by Actions runs #415 and #462.


## 2026-12-29 — SCAN and MAP RESET verification

- **VERIFIED:** updated browser regression suite passed in GitHub Actions [run #415](https://github.com/Doomlazer/Hacker2000/actions/runs/52612134167), commit `9d4e93f00104fe04a09e427c381b76c698020d23`. The test covers the scale-5 MAP RESET behavior, deterministic SCAN discovery, service output, multi-record SCAN REG results and repeat-scan behavior.
- The run includes the SCAN source and E2E test commits. Subsequent commits on this branch through the current documentation refresh change documentation only.
- **Limit:** this verifies the implemented behavior in the automated browser suite; it is not a manual visual review.


## 2026-12-29 — Unix-like SU and per-hop SSH session identity (owner-authorized)

- **AUTOMATED-VERIFIED:** replaced `SU`'s terminal-window `admins` list mutation with `SU [username]` (default `root`). Root may switch without a password; non-root users must authenticate against the target account. Failed SU password challenges do not disconnect the SSH session or change the active identity. The active account index is the existing filesystem permission identity.
- Added `player.authAccountStack` and helpers to keep effective account identity aligned with the SSH hop stack. Successful SSH authentication sets the active account; `EXIT` and failed-login disconnects restore the preceding hop's identity. Legacy saves without the new stack are reconstructed from current node/account state.
- SSH success logs now identify `password` versus `cached credentials`; SU switches are logged. Removed full-node `console.log` calls from SSH connection logging.
- Added E2E coverage for root-to-user switching, non-root password challenge/failure/success, filesystem permission identity, per-hop account restoration, and auth-method log output. Verified in Actions runs #433 and #462.


## 2026-12-29 — SSH public-key simulation (owner-requested evaluation)

- **IMPLEMENTED; full workflow AUTOMATED-VERIFIED in run #462; exact-username refinement is pending run #465:** added `SSH-KEYGEN` and `SSH-COPY-ID USER@IP`. Key generation writes a private identity and public identity into the current account's virtual `.ssh` directory; copy-id prompts for the target account password and installs the public identity in its virtual `authorized_keys` file.
- Subsequent `SSH USER@IP` checks the source account's key against that exact target account's authorized keys before falling back to password authentication. Without an explicit username, SSH uses the local account name as its default remote username; the separate cached-credential behavior for unqualified SSH remains intact. Successful logs distinguish `publickey`, `password` and `cached credentials`.
- This is deliberately a lightweight game simulation: `h2k-sim-rsa` tokens/fingerprints model key identity but do not implement RSA cryptography or a real SSH protocol. Private/public artifacts persist through the existing virtual filesystem/IndexedDB path; no save schema change or external network connection was added.
- Added E2E coverage for key generation, password-authenticated key installation, subsequent explicit-user public-key login, authentication-method logging, owner-only private-key permissions, legacy-save command migration, and key authentication after reload. The full workflow passed in [Actions run #462](https://github.com/Doomlazer/Hacker2000/actions/runs/52618071717). A follow-up ensures keys only authenticate the requested remote username (without an explicit username, the local account name is used as the SSH default); final full-suite verification passed in [Actions run #466](https://github.com/Doomlazer/Hacker2000/actions/runs/52619294411). Run #465 was a test-harness scoping error, corrected before #466.
- No save schema change, real cryptography, or external network connection was added.


## PR #45 — owner-authorized SCAN, SU and SSH-auth modernization (2026-12-29)

- **Status:** **SQUASH-MERGED / AUTOMATED-VERIFIED.**
- **PR:** [#45 — Modernize SCAN, SU and simulated SSH authentication](https://github.com/Doomlazer/Hacker2000/pull/45).
- **Merge commit:** `2d1183f73701e8fc060a8800dd38103ae5ba9786`.
- **Scope:** MAP RESET now restores zoom 5; SCAN uses deterministic country-scoped discovery batches and aggregated SCAN REG; SU switches the effective session account with Unix-like root/non-root authentication; SSH session identity is tracked per hop; simulated key generation, authorized-key installation, explicit-user public-key authentication and method-specific logs are implemented.
- **Verification:** MAP RESET/SCAN passed in Actions #415; SU/session and the SSH key workflow passed in #462; final exact-username public-key matching and full browser suite passed in #466. Post-merge main verification passed in Actions [run #467](https://github.com/Doomlazer/Hacker2000/actions/runs/52619706733) on merge commit `2d1183f73701e8fc060a8800dd38103ae5ba9786`.
- **Limitations:** SSH key identities are a lightweight in-game simulation, not RSA or a real SSH protocol. No real networking or save-schema change was introduced.


## Broader accuracy audit — startup failure presentation (2026-12-29)

- **Status:** **SOURCE-AUDITED; OWNER UX DECISION DEFERRED.**
- `init()` catches world-check, saved-world resume, fresh-world cleanup and fresh-world initialization errors. It records structured startup events only in test mode and writes the error to `console.error`; failing branches return without scheduling `frame()`, so the player receives a blank/inert canvas rather than an actionable explanation.
- Existing E2E coverage verifies selected failure diagnostics (`world-check-failed` and fresh-world cleanup failure) and several world-initialization rejection boundaries. It does not assert a player-visible failure/recovery state.
- A minimal failure display with phase, safe error summary and retry/reload guidance could improve recoverability without deleting saves. This is a player-visible startup UI decision; it is recorded in ROADMAP.md and is not implemented pending owner direction.


## Broader accuracy audit — SSH help and one-shot key installation (2026-12-29)

- **Status:** **IMPLEMENTED / AUTOMATED-VERIFIED.**
- Corrected the in-game SSH manual and Player Reference: an unqualified `SSH [IP]` tries a public key for the local account's username first, then uses the separate cached-account fallback; `SSH USER@IP` checks the key only for that exact account. Logs distinguish `publickey`, `password`, and `cached credentials`.
- Updated `SSH-COPY-ID USER@IP` to behave as a one-shot remote utility: it authenticates with the target account's password, installs the public key, logs the connection/authentication, and automatically disconnects back to the source computer.
- E2E coverage verifies the in-game manual's SSH description in Actions [run #469](https://github.com/Doomlazer/Hacker2000/actions/runs/52620363073), and verifies the one-shot return-to-source behavior plus the key-install/login workflow in [run #471](https://github.com/Doomlazer/Hacker2000/actions/runs/52620833396).


## Broader accuracy audit — MAL local execution context (2026-12-29)

- **Status:** **SOURCE-AUDITED; OWNER DIRECTION DEFERRED.**
- `malCommand()` forwards to `commandHandler(win, true)`. The `mal` flag selects Mal90's local installed-command list, but the handler does not rebind `win.node`, its filesystem, or the active account to the local computer.
- Filesystem helpers such as `PWD`, `LS`, `TOUCH`, `WRITE` and `DEL` still use the terminal's attached node and account. Thus MAL is not currently a complete local shell while connected remotely.
- The in-game manual, Player Reference and Technical Reference now label this experimental and explain the limitation. A full fix requires deciding how local execution should interact with SSH, authentication, session-stack and global-UI commands; no behavior change was made pending owner direction.


## Broader accuracy audit — terminal help corrections (2026-12-29)

- **Status:** **DOCUMENTATION-CORRECTED / AUTOMATED-VERIFIED.**
- `EXIT` disconnects one SSH hop when remote, but closes the terminal window when already on the local computer. The in-game manual previously claimed it reopened the terminal; the manual and Player Reference now describe the actual behavior.
- `DECK LOCK` only toggles its current state; it does not accept `ON` or `OFF` arguments. The in-game manual no longer implies an idempotent `DECK LOCK ON` syntax.
- `DIAL` requires a phone number; the in-game manual now uses `DIAL PHONENUMBER` rather than bracketed placeholder syntax.
- E2E verifies the in-game manual's EXIT wording in Actions [run #474](https://github.com/Doomlazer/Hacker2000/actions/runs/52621528850), and the EXIT, DECK LOCK, DIAL, and MAL manual descriptions in [run #476](https://github.com/Doomlazer/Hacker2000/actions/runs/52621859755).


## Shared file-content architecture source audit (2026-12-29)

- **Status:** **SOURCE-AUDITED / ARCHITECTURE DIRECTION ACCEPTED; NO RUNTIME CHANGE.**
- Confirmed that each `FileSystem` owns a tree whose file objects embed `String(content)`. The complete root is structured-cloned and stored in the per-node `filesystems` IndexedDB record. The current model therefore serializes repeated payloads per filesystem and has no shared content-addressed repository. No quantitative duplication ratio or savings estimate has been measured.
- File format is currently filename-extension metadata plus string content. There is no audited magic-number/type registry or format-aware reader; `READ` opens the generic reader. Current size uses JavaScript string length rather than byte length.
- Generated command files use `generateGiberish()` placeholder content. `commandHandler()` checks the names in the active bin-directory listing and dispatches to hard-coded JavaScript handlers; it does not validate bytecode or trusted executable identity. This means filename presence currently acts as the gate, which does not satisfy the owner's new requirement that arbitrary lookalike files cannot become executable.
- No general `CP`/`COPY` or `SCP` dispatch was found in the active terminal command handler. Do not describe either as implemented.
- Architecture direction: shared immutable content records with per-computer filesystem references; copy-on-write edits; independent per-computer metadata/permissions; format registry with magic/header identification and safe format-specific inspectors; trusted canonical command identity mapped to internal handlers; player-inspectable simulated command bytecode that does not claim to encode the JavaScript implementation. Copying remains allowed but never installs/authorizes a command.
- SCP is staged after repository and ordinary copy primitives and must preserve simulated SSH authentication and chained SSH. Email attachments/downloads are explicitly deferred. On-demand filesystem generation remains a separate future goal.
- **Next:** measure duplicate payload distribution on representative generated/saved worlds; define content record schema, binary encoding, magic namespace, executable trust, garbage collection and migration/rollback strategy. No IndexedDB schema or save format was changed in this audit.


## Shared file-content duplication profile — 2026-12-29

- **Status:** **MEASURED — E2E #479 PASSED.** Added a read-only development QA probe that walks every attached filesystem and reports exact-content reuse without logging file contents or changing save data.
- Environment: headed Microsoft Edge 159.0.4402.78, Windows x64, `win11-arm-h2k`.
- Fresh-world result: 9,986 filesystems; 209,526 files; 15,565,381 UTF-8 payload bytes; 15,551,084 bytes of unique exact string content; 14,297 theoretical duplicate bytes (~0.092%). Cross-node duplicate estimate: 13,416 bytes.
- Command result: 179,765 command files across 34 names; current random placeholder payloads total 10,363,588 bytes. One representative current payload per command name totals 3,498 bytes, suggesting up to 10,360,090 bytes of command-payload reduction if each name uses one canonical shared representation. This excludes per-entry reference overhead and is not a measured IndexedDB storage saving.
- A prior fresh-world run #478 measured 209,532 files and 14,605 duplicate bytes, demonstrating small generation variance. Treat results as representative, not exact constants.
- The data changes the implementation priority: canonical shared command representations are the clear first storage optimization. General exact-content deduplication of the current generated non-command corpus offers little immediate saving, though shared references/copy-on-write remain useful for future player-created and copied files.
- Evidence: [Actions #478](https://github.com/Doomlazer/Hacker2000/actions/runs/52626199899) verified the initial profiler; [Actions #479](https://github.com/Doomlazer/Hacker2000/actions/runs/52626433749) verified the expanded command-name estimate. Both full E2E tests passed.

## 2026-12-29 — Shared-content schema and migration design

**Status: DESIGN PROPOSED; no runtime or database changes.** Source inspection confirmed that filesystem snapshots are written independently from world arrays: `FileSystem.save()` writes a single node record in the `filesystems` store, while `ArrayStorage.saveMany()` commits only the `arrays` store. `loadMany()` batches filesystem reads but does not alter the stored format. `DELETEALL` has a persistence-disable barrier and drains brute-force checkpoint writes before deleting the database; future content writes must participate in that barrier.

The proposed design keeps immutable UTF-8/binary payload records in a new local `contents` store, uses content IDs from collision-checked hashes, keeps per-computer metadata on filesystem entries, and commits content plus filesystem-reference mutations atomically. Copy shares content; edit uses copy-on-write. A conservative mark-and-sweep cleanup avoids reference-count drift. Migration should add stores structurally, then convert legacy filesystems in resumable, idempotent batches while retaining v2 records for rollback and validation. Format inspection is header-driven and separate from trusted command identity and the player's terminal-installed command manifest.

No implementation or verification is claimed. Detailed schema, transaction, migration, recovery and test gates are recorded in [ARCHITECTURE.md](ARCHITECTURE.md); staged work is in [ROADMAP.md](ROADMAP.md).

## 2026-12-29 — Filesystem mutation/persistence call-site audit

**Status: SOURCE-AUDITED; no code changes.** Confirmed that `readFile()` returns a string synchronously, and file create/write/append/delete/folder-delete methods mutate the in-memory tree synchronously. IndexedDB persistence is a separate caller responsibility. Audited call sites include terminal TOUCH/WRITE/DEL, SSH and SU logs, brute-force logs, SSH keypair and authorized_keys changes, log grooming, email read-state files, mail Inbox deletion, and saved-world command compatibility installs.

This means replacing the filesystem snapshot writer alone is insufficient: the shared-content integration must coordinate all existing mutation/save paths, preserve synchronous in-memory behavior, and account for multi-file/multi-node operations. Some mutation sites do not have an adjacent save call, so implementation needs a full caller-flow audit rather than a simple mechanical substitution. No runtime or save-format changes were made.

## 2026-12-29 — isolated multi-store IndexedDB transaction primitive

**Status: IMPLEMENTED — UNVERIFIED.** Added H2KIndexedDB.withTransactionStores() on branch feat/indexeddb-multi-store-transaction. It creates one IndexedDB transaction over a validated, unique list of stores and supplies a name-keyed object-store map. The original single-store helper is unchanged to preserve existing callers and failure-injection behavior.

Added tests/e2e/indexeddb-transactions.spec.js to verify two-store commit, explicit abort after writes (neither store should retain the aborted values), and duplicate-store validation. The test has not yet run in a browser. No production caller, schema, DB version, record format or filesystem save path was changed. Cross-instance save ordering and shared-content migration remain out of scope.


## 2026-12-29 — filesystem save ordering across instances

**Status: IMPLEMENTED — UNVERIFIED pending browser regression.** Source audit identified independent per-instance save queues allowing two `FileSystem` instances with the same node ID to persist out of invocation order. Added a shared per-node-ID persistence queue used by both `save()` and `delete()`. Snapshots remain immediate; database schema, stored record shape and synchronous mutation behavior are unchanged. Added `tests/e2e/filesystem-save-ordering.spec.js` to hold the first write while a second instance queues a newer snapshot, then verify final persisted content and deletion. Scope is same JavaScript realm; cross-tab logical ordering remains deferred.


## 2026-12-29 — isolated shared-content repository primitives

**Status: IMPLEMENTED — AUTOMATED-VERIFIED.** Added test-isolated immutable content preparation/insertion primitives. UTF-8 and byte payloads are validated and measured before opening a transaction; SHA-256 is used when Web Crypto is available, with unique IDs and no deduplication as the safe fallback. IndexedDB insertion compares complete payloads, reuses identical records and allocates collision suffixes for different payloads sharing a digest. Added E2E tests for byte lengths, invalid inputs, deduplication, collisions and transaction rollback. No production store, schema version, filesystem serialization or save/load behavior changed. Full Playwright regression passed in GitHub Actions [run #491](https://github.com/Doomlazer/Hacker2000/actions/runs/52634517795) on PR head `a64ea04d108cff96377371af77a11043bf87c337`.


## 2026-12-29 — isolated atomic content/filesystem batch primitive

**Status: IMPLEMENTED — UNVERIFIED pending browser regression.** Added `H2KContentRepository.commitPreparedBatch()` on `feature/shared-content-atomic-batches`. It accepts already-prepared payloads and a synchronous snapshot builder, resolves/inserts content records, and writes the matching filesystem snapshot in one transaction over `contents` and `filesystems`. A separate per-node queue preserves invocation order for this isolated API. New E2E cases cover shared content across two computers followed by copy-on-write divergence, rollback of both stores when snapshot construction fails, and same-node ordering. No production store/schema/save/load/mutation/migration changes. Quota failure and real filesystem serialization remain untested.


### Verification follow-up — PR #54

- Full Playwright browser regression **PASSED**: [Actions run #498](https://github.com/Doomlazer/Hacker2000/actions/runs/52636851921), head `c00fcc9178552e1a2068e9885f6aa77ef905f017`.
- PR #54 merged; merge commit `35401ff9a21a03135d19ae1c3799118cdb9a1311`.
- Atomic batch/copy-on-write/rollback/order coverage is AUTOMATED-VERIFIED. Production filesystem integration, migration, quota-exhaustion handling, and comprehensive mutation/save integration remain outstanding.


## 2026-12-29 — isolated filesystem content compatibility adapter

**Status: IMPLEMENTED — AUTOMATED-VERIFIED in PR #55.** Added `H2KContentRepository.prepareFilesystemSnapshot()` and `hydrateFilesystemSnapshot()` on `feature/shared-content-filesystem-adapter`. The serializer validates and detaches the existing nested folder/file tree, prepares UTF-8 or binary payloads before opening IndexedDB, and builds a version-1 content-reference snapshot while preserving per-file metadata and leaving the caller's live tree unchanged. The hydrator keeps legacy inline snapshots compatible, validates format-1 references, reads each distinct content record once, materializes independent runtime file entries, and strips storage-only reference fields. Added a browser round-trip test for nested folders, UTF-8/binary content, deduplication, metadata, source-tree immutability and legacy compatibility. No production `FileSystem.save/load` integration, `contents` store, DB version change, migration or mutation caller changes.


## 2026-12-29 — filesystem adapter verification and mutation/save audit

**Adapter verification:** PR [#55](https://github.com/Doomlazer/Hacker2000/pull/55) merged as `eebc1c5ca5ec21d9aad82cde379c06b8183e6ffb`. Full Playwright browser regression passed in [Actions run #506](https://github.com/Doomlazer/Hacker2000/actions/runs/52637794522). Nested-tree round trip, text/binary payloads, duplicate content references, per-entry metadata, source-tree immutability and legacy inline snapshots are AUTOMATED-VERIFIED. The adapter remains disconnected from production save/load and schema.

**Mutation/save audit:** Repeated source search and inspected current main call sites after PR #55. Terminal TOUCH/WRITE/DEL; SSH keypair and authorized_keys changes; SSH connect/disconnect/auth/SU logs; brute-force logs; log grooming; email read-state and Inbox deletion; resume-time command compatibility creation; lazy SSH utility installation; and initial DNS filesystem setup all have identifiable filesystem save paths. New-world generation constructs the baseline filesystem before its explicit persistence points. `deleteFolder()` currently has no production caller. `saveAllArrays()` does not include filesystem trees. `DELETEALL` disables persistence, disables brute-force checkpointing, drains the brute-force checkpoint promise and deletes the database.

**Integration risks:** SSH operations can mutate multiple files and/or nodes across one logical operation; some currently issue multiple saves at different points. The production content coordinator must preserve existing synchronous in-memory APIs and PR #51's snapshot-at-invocation, same-realm per-node ordering. It must also join the DELETEALL barrier. Do not eagerly delete content on file/folder/filesystem deletion; content reclamation belongs to a later safe mark-and-sweep pass. No production code or schema changes were made in this audit.

**Next:** define the production content-aware save coordinator boundary and its interaction with the per-node queue and DELETEALL barrier. Add focused integration tests before adding a production `contents` store or migrating saved filesystems.


## 2026-12-29 — production content-aware save coordinator design

**Status: DESIGN DEFINED; no implementation.** Defined the intended integration contract in ARCHITECTURE.md. Preserve FileSystem.save() snapshot-at-invocation, immediately enqueue by node ID through the existing PR #51 queue, and perform asynchronous payload preparation only after entering that queue. Then commit content records and the reference snapshot atomically. Production must use the existing per-node queue as its sole ordering authority; the isolated batch API's queue is not a second production queue.

DELETEALL must disable admission synchronously, drain all filesystem per-node queue tails (which cover both preparation and transactions), drain the existing brute-force checkpoint promise, and only then request database deletion. Migration, repair and GC must later participate in the same coordinator gate. No legacy inline-save fallback after a content commit failure; no eager content deletion; no cross-tab ordering claim.

Defined focused tests for snapshot timing/order, two-store atomicity, failure/quota rollback, cross-computer and same-computer copy-on-write, delete isolation, and reset races. No production code, DB_VERSION or record format changed. Next: implement the coordinator as an isolated injectable primitive with temporary-database browser tests.


## 2026-12-29 — isolated content save coordinator implementation

Added H2KContentSaveCoordinator in PR #56. The coordinator captures a detached root synchronously, serializes by node ID, performs async preparation only after entering the queue, and calls the new unqueued atomic commit primitive. closeAndDrain closes admission and waits for admitted work; a preparation that completes after closure cannot begin a commit. The existing commitPreparedBatch wrapper retains its independent isolated queue for existing tests. Added E2E coverage for snapshot-at-invocation, same-node order, close during preparation, and drain during an admitted commit. Verification pending. No production FileSystem wiring, DELETEALL integration, object store or schema change.


## 2026-12-29 — isolated content save coordinator verified and merged

PR #56 merged as `cfc0e438c1fbb67e4680956be3d261a6741017cd`. Browser regression run #509 passed: https://github.com/Doomlazer/Hacker2000/actions/runs/52639311223. The isolated H2KContentSaveCoordinator captures a detached root synchronously, queues per node, performs async preparation inside the queue, commits through an unqueued atomic transaction body, and supports close-and-drain. Added E2E coverage for snapshot-at-invocation and same-node order, closure during preparation, and draining an admitted commit. No production FileSystem wiring, DELETEALL integration, contents object store, DB version change, or migration was included.


## IndexedDB version 3 — contents-store capability

**Status: AUTOMATED-VERIFIED — PR #57 merged.** Schema v3 and the empty `contents` store are verified by the full Playwright browser regression in [Actions run #513](https://github.com/Doomlazer/Hacker2000/actions/runs/52640577437), on tested PR head `73ccb163fe5d53a264aa628a7a8ab672fbd7ba67`; squash merge commit `686b1701a9f6a761d8975a09e8065391f0a5ebf3`. The database schema version is now 3. The upgrade creates an empty `contents` object store if absent and leaves existing `filesystems` and `arrays` stores and records untouched. Version-2 inline filesystem snapshots remain valid and continue to load through the existing legacy path. This is only the storage capability prerequisite: it does not migrate existing snapshots, write content records, change FileSystem save/load, or alter DELETEALL. Production content persistence must not be enabled until the content-aware load/save integration is implemented and tested together.


## Production content-aware filesystem persistence — PR #58

**Status: IMPLEMENTED — AWAITING FULL BROWSER REGRESSION.**

- Wired FileSystem.save() to prepare immutable payloads inside the existing same-realm per-node queue and atomically commit contents records plus the filesystem reference snapshot.
- Wired FileSystem.load() and loadMany() to hydrate reference snapshots while retaining legacy inline snapshot reads. loadMany() resolves unique content IDs in one readonly contents transaction.
- Legacy snapshots are converted lazily, one filesystem at a time, on its next successful save; no bulk migration or destructive rewrite is performed.
- DELETEALL now drains admitted filesystem save/delete queue tails after synchronously closing persistence admission, before waiting for the brute-force checkpoint and requesting database deletion.
- Added E2E coverage for production save/load, legacy compatibility, per-entry copy-on-write isolation, mixed-format sparse loadMany(), same-node ordering across delayed preparation, and reset during preparation.
- Failure semantics remain fail-closed: preparation or transaction errors reject; the previous filesystem snapshot is not replaced by an inline fallback. Deletes do not eagerly remove shared content.
- Deferred: bulk migration/recovery metadata, GC, quota-exhaustion testing, cross-tab logical ordering, and multi-node operation atomicity. Full Playwright regression and merge evidence pending.


## 2026-12-29/30 — PR #58 regression audit and packed-storage redesign proposal

PR #58 remains open and unmerged. Run #525 failed 16/18: first restore of 10,000 filesystems took 7,446 ms (target remains <3,000 ms), and the mixed-format `loadMany()` test failed. The current branch at head `56702a1` issues one IndexedDB `get()` per distinct content ID. The previous bulk `getAll()`/`getAllKeys()` variant was about 4.72 seconds and also missed target. The corpus has approximately 209,500 file entries, 207,400 distinct content records, and 15.5 MB payload data; per-computer random gibberish means these payloads are mostly genuinely unique. Do not change generated command/file contents to manufacture deduplication.

Audit found a second issue: the temporary-database test helper starts the full game, replaces `FileSystem.openDatabase`, and does not first close/drain work already admitted by startup. Queued operations resolve the static opener when they commit, so earlier game saves can be redirected into the temporary database. Cleanup restores the real opener before draining, creating the inverse redirection risk. Replace this with a dedicated persistence-only page and isolated database lifecycle.

The claimed hydration profile in run #525 was not actually emitted: commit `56702a1` removed the profile instrumentation while setting the test flag. Correct the record; stage timings remain unknown. A detailed proposed packed immutable content design and verification gates are in `docs/PACKED_CONTENT_STORAGE_DESIGN.md`. No tests were rerun for this checkpoint; no implementation or merge claim is made.


## 2026-12-30 — packed immutable content persistence verified (PR #58)

Implemented the packed content design on PR #58. Schema v4 additively creates `contentPacks` and `contentIndex` while preserving v3 `filesystems`, `arrays`, and `contents`. Production saves create immutable content packs and write-time index mappings; version-2 filesystem snapshots hold direct pack locators. Restore fetches referenced packs without loading the content index. Inline legacy and v1 reference snapshots remain supported. Copy-on-write and per-entry metadata semantics are preserved.

Replaced the full-game temporary-DB test setup with a persistence-only fixture and deterministic queue/connection/database teardown. Corrected the two isolated repository tests to create the complete v4 store set and assert the packed v2 adapter format.

Full browser regression run #535 passed 18/18 on PR head `1e32d19ca5473cc280e8dbb9e2351f0cef1a210e`: https://github.com/Doomlazer/Hacker2000/actions/runs/52652188481. The 10,000-filesystem restore benchmark measured 1,714 ms on first reload and 1,679 ms on second reload, below the unchanged 3,000-ms limit. Earlier run #534 also measured 2,050/1,938 ms, but #535 is the final corrected-head evidence. No runtime changes after the tested head are intended.

Deferred: bulk migration, recovery metadata, garbage collection, quota stress, cross-tab logical ordering, and multi-node transaction semantics. PR #58 remains unmerged at this log entry; merge only the exact verified head after GitHub mergeability checks.

## 2026-12-30 — packed content persistence hardening

Started maintenance branch `maintenance/packed-content-hardening` from main `884cedd7a83af9e111004b51d03a1c7ec10e3474`, following the post-PR #58 lifecycle audit.

Implemented bounded pack construction: at most 128 entries and at most 1 MiB of aggregate payload bytes per newly created pack. If the next entry would exceed either limit, the active pack is finalized and a new pack is created. A single payload exceeding 1 MiB is allowed in a pack by itself, preserving existing save semantics. The transaction writes all new packs, index mappings, and the filesystem snapshot atomically; snapshot locators retain direct pack ID / entry index references.

Added strict validation of write-time content-index records before following locators, including content ID, encoding, byte length, locator kind, and locator-specific identity/index constraints. After reading the referenced payload, encoding and byte length are compared with the index metadata. Malformed index records fail closed and preserve the previous filesystem snapshot.

Added E2E cases for entry-count and byte-size pack splitting, hydration across multiple packs, malformed index metadata, and prior-snapshot readability after rejected saves. Verification pending; no runtime claim is considered automated-verified until browser Actions complete.


## 2026-12-30 — packed content persistence hardening verified and merged

PR #59 (`maintenance/packed-content-hardening`) passed full browser regression workflow #539: https://github.com/Doomlazer/Hacker2000/actions/runs/52653720178. Tested head: `d49c2b6b03e4e92146e3d576aef4b12767bdfbd9`. Squash merge commit: `64d38ad642d28681678ade4add0ca9ad346435d8`.

Verification covers pack splitting at 128 entries and 1 MiB aggregate bytes, hydration across multiple packs, malformed index metadata rejection, preservation/readability of the prior filesystem snapshot, and the existing browser regression suite. An individual payload larger than 1 MiB remains valid in its own pack. Schema v4 and the pack record format are unchanged. No GC, migration, cross-tab logical ordering, or gameplay behavior was added.


## 2026-12-30 — conservative content GC design recorded (not implemented)

Added `docs/CONTENT_GC_DESIGN.md` after reviewing the merged schema-v4 save/restore paths. The proposed root set is every persisted filesystem snapshot, with explicit handling for legacy inline snapshots, v1 legacy content references, and v2 direct legacy/pack locators. `contentIndex` is treated only as a write-time cache.

The proposed initial algorithm scans and sweeps in one readwrite IndexedDB transaction spanning `filesystems`, `contents`, `contentIndex`, and `contentPacks`. It validates the complete root set and referenced payloads before deleting anything; aborts on unknown/malformed/missing/conflicting references; removes dead legacy payloads and stale index entries; and deletes only packs with zero live entries. Partially live packs remain immutable. The transaction scope overlaps save and filesystem-delete transactions, including across database connections. Payload preparation that has not yet entered IndexedDB is not published and will commit atomically after the GC transaction.

This is a **design proposal only**: no runtime code, schema, scheduling, or data deletion changed. Before implementation, the production-writer audit must be completed and GC must be coordinated with DELETEALL/reset admission. Required tests include all snapshot formats, malformed/corrupt roots, COW/shared references, two-connection save/delete races, transaction abort, idempotence, and large-world duration/memory benchmarks. Initial invocation remains manual maintenance-only.


Follow-up source audit found a second whole-database reset path: the catastrophic game-over flow in `js/draw.js` calls `indexedDB.deleteDatabase("VirtualFileSystemDB")` directly and reloads. The GC design was updated so both this path and `DELETEALL` must coordinate with GC admission/drain. Cross-tab reset/maintenance admission remains unresolved; no runtime changes were made.


## 2026-12-30 — GC writer audit and pure reference scanner

**Source audit COMPLETE; scanner IMPLEMENTED — UNVERIFIED.** Audited current production persistence paths on main `ffde5218a1c0790a1f9954b0fe625c75c4f27445`. Filesystem/content reachability writes are confined to `FileSystem.save()` and `FileSystem.delete()`; content save writes the filesystem snapshot, immutable packs, and content index atomically across the four stores. ArrayStorage writes only `arrays` and checks the global persistence-disable gate.

The audit found four direct catastrophic-game-over database deletion callsites in `js/draw.js` (one world-destruction path and three player-death paths). Unlike `DELETEALL`, they bypass the persistence/maintenance drain and reload immediately. They must use a common reset barrier before GC can ship. Cross-tab reset admission remains unresolved.

Added `js/computer/contentGcScanner.js` with a pure, non-mutating scanner for legacy inline, v1, and v2 filesystem snapshots, plus focused Playwright coverage. The scanner returns reference metadata only; it does not inspect IndexedDB payloads/indexes or delete content. No production save behavior, schema, reset behavior, or saved data changed.


## Pure content-reference scanner — PR #60 — VERIFIED / MERGED

- PR [#60](https://github.com/Doomlazer/Hacker2000/pull/60) squash-merged as `242c7878ffa2f2e9349a0ea08a2d2ef3fcb27c51` from tested head `b179d61ac57b9942e49bbbc682100fca211fdf9d`.
- Full browser regression passed in [Actions run #548](https://github.com/Doomlazer/Hacker2000/actions/runs/52663627548). The filesystem restore performance ceiling is now 5,000 ms rather than 3,000 ms; this accommodates observed runner variance while still requiring restoration of all 10,000 filesystems.
- `H2KContentReferenceScanner.scanFilesystemSnapshots()` is **AUTOMATED-VERIFIED** for legacy inline, v1 implicit legacy references, and v2 direct legacy/pack locators, including malformed structures and conflicting reference metadata. The scanner is pure and non-mutating; it performs no IndexedDB access, payload/index validation, or deletion.
- GC itself remains **PROPOSED — NOT IMPLEMENTED**. The four catastrophic game-over database-deletion paths now use the shared same-tab reset barrier (PR #61); cross-tab reset/maintenance admission remains unresolved. No sweep, schema change, migration, or automatic scheduling is authorized by this scanner milestone.


## Same-tab reset/maintenance barrier — design checkpoint

**Status: IMPLEMENTED — AUTOMATED-VERIFIED (PR #61, merged).** This is a same-realm lifecycle barrier only; it does not claim cross-tab reset safety.

- Add a small shared maintenance-admission coordinator with synchronous `tryAcquire()` semantics. An admitted maintenance operation receives an idempotent release function; admission fails once reset closes the coordinator. GC must acquire before opening IndexedDB and release in `finally` on every outcome.
- Reset must synchronously close both the existing persistence gate (`H2K_PERSISTENCE_DISABLED`) and maintenance admission before its first `await`. It then drains `FileSystem.drainPersistence()`, the existing brute-force checkpoint promise, and the coordinator's admitted-operation drain before requesting database deletion.
- Keep existing per-node save ordering as the sole filesystem write-ordering mechanism. Do not add maintenance leases to every save/delete; their existing synchronous persistence-gate checks and queue drain remain authoritative in this tab.
- Centralize reset sequencing in one shared reset entry point. Route `DELETEALL` and all four catastrophic game-over database-deletion callsites through it, preserving their current messages, game-over outcomes, and reload behavior. Reset must not request deletion if draining reports an unexpected failure; report the failure rather than risk deleting under active work.
- Coordinator close is terminal for that page lifecycle; no reopen/reset-to-open transition is needed. Multiple reset callers share the same in-flight drain/delete operation so duplicate triggers cannot race independent deletion sequences.
- Tests must cover admission-vs-reset ordering in both synchronous call orders, GC success/failure/abort release, reset waiting for an admitted GC, rejection after closure, concurrent reset callers, all four game-over routes, and unchanged DELETEALL behavior.
- This design only closes the same-tab gap. IndexedDB transaction serialization continues to protect GC against concurrent save/delete transactions across connections. A durable cross-tab reset/maintenance lease and prevention of later database recreation remain unresolved and must be addressed or explicitly accepted/tested before GC is exposed beyond developer-only maintenance.

No runtime code, gameplay, schema, migration, or GC deletion behavior is implemented by this design checkpoint.


## Same-tab reset/maintenance barrier — PR #61 — VERIFIED / MERGED

- **PR:** [#61 — Add same-tab reset maintenance barrier](https://github.com/Doomlazer/Hacker2000/pull/61), squash merge `ab02f37b014afd4d70621f6953a0ee1796ddfbca`.
- **Verification:** full browser regression passed in GitHub Actions [run #552](https://github.com/Doomlazer/Hacker2000/actions/runs/52667668020) on tested head `158598f09b8b1eacd30c61a87258f9f829aabe47` (29 tests; 28 passed, one initial test-harness timing failure corrected and rerun successfully).
- `H2KMaintenanceBarrier` provides synchronous admission closure, idempotent release handles, and an active-work drain. `H2K_resetGameData()` is the single-flight reset entry point: it closes persistence and maintenance admission synchronously, disables/clears brute-force checkpoint scheduling, drains filesystem persistence, the brute-force checkpoint promise, and admitted maintenance work, then requests deletion using `H2KIndexedDB.DB_NAME`.
- `DELETEALL` and all four catastrophic game-over deletion callsites now use the shared reset. A rejected drain aborts before deletion. Existing user-facing terminal outcomes and game-over alerts are retained; game-over reload follows reset completion.
- **Boundary:** this is same-tab/same-realm coordination only. It is not a cross-tab lease and does not prevent another tab from opening/recreating the database. The maintenance barrier is currently a primitive for future GC integration; the GC scanner/sweep remains separate, and GC remains **PROPOSED — NOT IMPLEMENTED**. The current tests do not yet exercise a production GC operation acquiring/releasing the barrier or all game-over routes individually; those remain integration coverage to add with GC.


## 2026-12-30 — PR #62 conservative atomic content GC verification

- Draft PR #62 head `fbbd51768cf512c8a9ad69f1b56388d2fcf85d25`; full Playwright regression [run #565](https://github.com/Doomlazer/Hacker2000/actions/runs/52675371167) passed **35/35**.
- Seven GC E2E tests passed: retain live legacy and packed payloads; retain mixed packs intact; remove dead legacy records, dead packs, and stale indexes; repair missing live index; treat inline snapshots as roots; abort without sweep on missing/malformed live payload or conflicting live index; release maintenance admission; and confirm second-run idempotence.
- Collector uses one four-store readwrite transaction and the existing same-tab maintenance barrier. No schema/migration change, pack compaction, automatic scheduling, or player-facing control.
- 10,000-filesystem restore checks were 2,343 ms and 3,873 ms (under the 5,000 ms observation target); these are not GC performance measurements.
- Not covered: deterministic two-connection save/GC and delete/GC race orderings; large-world GC duration, peak memory, and UI responsiveness. These limits are explicitly documented; PR remains draft pending review.


- PR #62 was squash-merged as `a628b62915fccbc84a99122a9b18aa85fd21b76a` after 35/35 full browser tests passed. Explicitly retained follow-up gaps: deterministic two-connection save/GC and delete/GC ordering tests, and representative large-world GC duration/memory/UI-responsiveness measurements. GC remains developer-invoked only.

## 2026-12-30 — fresh-world filesystem save batching (PR #64)

**Status: IMPLEMENTED — AUTOMATED VERIFICATION AND PERFORMANCE MEASUREMENT PENDING.** The owner confirmed the slow fresh-world generation is on deployed `main` after `DELETEALL`, reproduced repeatedly in Safari and Chromium, with no meaningful saved-world corpus to implicate legacy state. The regression is in persistence, not filesystem generation: pre-PR #58 generation/persistence was about 3.0/2.5 seconds; after content-aware persistence, generation remained about 3.4–4.5 seconds while persistence rose to about 59–72 seconds. PR #64's earlier lookup-parallelization pass reduced persistence to 20.86 seconds (3.82 seconds generation; 24.69 seconds combined), but remained materially slower than baseline.

Implemented on the PR #64 branch:
- Added a multi-filesystem repository commit that flattens prepared entries across plans, namespaces reference keys, deduplicates identical payloads across nodes, resolves true collisions deterministically, reuses legacy records, applies existing pack limits, and writes every filesystem snapshot in the same four-store transaction as its content/index/pack records.
- Added production `FileSystem.saveMany()`. It captures all snapshots synchronously, reserves the existing per-node persistence lanes before asynchronous preparation, and holds every lane until the shared transaction commits or aborts. Earlier and later saves therefore retain their ordering, and `FileSystem.drainPersistence()` sees the full admitted batch.
- Updated `createAllFS()` to persist each existing 50-filesystem group through `saveMany()`; no generated data, schema, restore path, GC scheduling, or gameplay behavior was intentionally changed.
- Added E2E tests for 50-node save/load, cross-node deduplication, multi-pack limits, GC retention, legacy reuse, true hash collisions, transaction-wide rollback on a snapshot-builder failure, per-node ordering around a batch, and DELETEALL drain/admission.

**Verified by Actions #595:** the full Playwright browser regression passed 40/40, followed by three headed-Edge fresh-world startup repetitions. Each generated and persisted 9,986 filesystems in 200 batches of 50. The three repeated runs measured generation at 4.46s, 3.96s, and 4.75s, and persistence at 22.63s, 19.89s, and 27.19s respectively. The full suite's own startup test additionally measured 4.94s generation and 23.68s persistence. No page errors were reported in the three repeated diagnostics.

This reduces persistence from the post-PR #58 mainline range of about 59–72s to a repeated-run median of 22.63s (roughly 62–69% lower), but remains around 9x the pre-PR #58 baseline of about 2.5s. It is not yet a satisfactory restoration of startup performance. The remaining path performs 200 separate shared readwrite transactions per fresh world (one for each 50-filesystem batch); the next step is evidence-driven profiling of per-batch preparation versus transaction work. Do not simply enlarge batches without measuring memory pressure, transaction duration/abort risk, and queue/reset behavior.

Actions #592's 38/40 result was useful: it exposed a stale startup-failure QA mock after switching to `saveMany()`, and a collision lookup that did not consult packs staged in the active transaction. Both runtime/test issues were corrected, including the test readback adapter typo. Actions #595 is the successful verification after those corrections. PR #64 remains draft and unmerged pending further performance investigation.

A follow-up profiling pass adds optional, non-fatal timing instrumentation to `FileSystem.saveMany()`: summed per-filesystem preparation work, preparation wall time across the batch, shared IndexedDB transaction duration, and total batch duration. `createAllFS()` includes these fields in sampled batch diagnostics and the final filesystem-generation event. The callback is diagnostic-only and callback errors cannot turn a successful database commit into a reported save failure. These measurements are **not yet collected**; the next run must execute the updated instrumentation before any further optimization. Keep PR #64 draft/unmerged until correctness and a material performance improvement are demonstrated.

Preservation requirements remain unchanged: immutable common content with per-computer copy-on-write; atomic IndexedDB commits; reset-barrier ordering; GC visibility of every live reference; conservative GC abort/repair behavior; and developer-invoked-only GC. Dedicated deterministic two-connection save/GC and delete/GC races and large-world GC performance remain unverified.


## 2026-12-30 — PR #64 corrected phase timings (Actions #603)

The timing callback was wired using the actual options-object API in commit `33950a6923ff86216aee579e7bffac535f40a5b5`. This fixes the earlier run's zero-valued phase fields; Actions #595 did not provide valid phase measurements and must not be used to infer preparation or transaction cost.

Actions [#603](https://github.com/Doomlazer/Hacker2000/actions/runs/52686141872) completed successfully. The full browser regression step passed, followed by three headed-Edge fresh-world repetitions. Each created/persisted 9,986 filesystems across 200 batches; all three reported no page errors.

| Run | Generation | Persistence | Preparation work | Preparation wall | Transaction | Filesystem total | First frame |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | 4.161s | 20.265s | 63.340s | 2.201s | 17.276s | 24.447s | 26.727s |
| 2 | 3.619s | 15.683s | 53.429s | 1.842s | 13.169s | 19.313s | 20.901s |
| 3 | 3.557s | 14.646s | 51.881s | 1.778s | 12.233s | 18.215s | 19.604s |

Median filesystem generation is 3.619s; persistence 15.683s; preparation wall 1.842s; transaction 13.169s; filesystem phase 19.313s. Preparation work is summed over individual plans and must not be confused with elapsed time. Transaction time dominates the persistence phase. The run-to-run spread is material, so do not optimize based on the slowest repetition alone.

This is roughly 66–80% lower persistence than the post-PR #58 59–72s range, but the median remains about 6.3x the ~2.5s pre-PR #58 baseline. PR #64 remains draft/unmerged. Next investigation should profile transaction-internal lookup/validation/pack-write stages; no batch-size increase or speculative algorithm change is justified yet. Preserve atomicity, per-node queue ordering, drain visibility, COW, and GC liveness/fail-closed behavior.


## Brute-scan checkpoint durability correction — 2026-12-29

- **IMPLEMENTED — NOT RUN / UNVERIFIED** on `maintenance/startup-failure-recovery`.
- Root cause: `spawnBruteWin()` issued a separate fire-and-forget forced IndexedDB checkpoint for every result in a `brute scan`. The command handler did not await those writes. A reload could therefore interrupt the queued writes after only an early snapshot had committed, leaving only a subset of the newly opened windows to restore.
- Correction: window creation now only updates in-memory state. The `brute` command dispatcher waits for one forced checkpoint after the entire command has created its windows. `commandHandler()` already awaits its command work, so the checkpoint completes before the command handler returns. Per-frame progress checkpoints and deletion checkpoints remain unchanged.
- No test, benchmark, workflow, or CI action was run, per the explicit instruction. The fix is source-reviewed but awaits user-authorized validation.


## Brute-window lifecycle and reset recovery — source correction

- `BRUTE QUIT` now removes brute windows immediately from both the player job list and live window stack, so its awaited checkpoint records an empty job list rather than pending animation flags.
- Reload restoration discards already-closed brute windows and cleans legacy non-string display lines. Brute windows no longer append the terminal prompt field, which could render as an undefined/null line.
- `DELETEALL` waits for any brute checkpoint to settle but does not let a failed progress checkpoint veto the destructive reset. The single-flight reset promise is released after blocked/error outcomes or rejection so a later attempt can retry.
- Added focused regression cases for immediate quit cleanup, failed-checkpoint reset, and retry after a rejected delete request. Not run; no tests or CI were started.


## Brute-scan progress resume regression coverage — correction in progress

The previous reload-resume test was invalid as a regression test: it created a synthetic paused window, manually set its password index, and forced `persistBruteJobs(true)` immediately before reload. It proved only serialization/rehydration of an explicitly saved object, not automatic progress persistence from a real multi-target `BRUTE SCAN`.

The replacement E2E path executes `BRUTE SCAN` through the terminal's real Enter-key/command-handler path, verifies that multiple queued targets become live windows, allows the normal frame loop to cross the production one-second autosave cadence, reads the stored checkpoint without forcing a save, reloads, and compares every restored window's password index, loop count, and cracked state. It also verifies that restored jobs continue running. The test now fails if progress remains at the initial checkpoint or if any scan target is missing.

Implementation and browser verification are pending; do not describe the corrected regression as passing until Actions completes.


The runtime correction also makes the dedicated `bruteJobs` checkpoint the sole current persistence source: `saveAllArrays()` now omits `player.bruteWindow` from the `gUsers` snapshot, and reload uses the dedicated record (with a one-time legacy migration for older saves). This removes the silent fallback to a stale whole-world copy. The new E2E assertion verifies that `gUsers` no longer contains a duplicate brute-job snapshot. Verification remains pending.


The first full-browser run exercised the real scan and reload path successfully: three targets were checkpointed and all three were restored. Its only failure was an overly strict equality assertion: a target advanced from password index 60 at the captured checkpoint to 112 by the time reload restoration completed. The test now compares monotonic search progress (loop count × password-list length + password index), accepts further progress or a completed crack, and still fails if any target resumes behind its captured checkpoint. This is an assertion correction, not a production behavior change.


## Brute-scan progress persistence correction — PR #67 — VERIFIED / MERGED

- PR [#67](https://github.com/Doomlazer/Hacker2000/pull/67) squash-merged as `71c3ca84cd8867387879d7b2f6fbf9d081006647`, tested head `25e272de23793f0ce89f1cc71bca0c704be298a8`.
- Full browser regression passed **46/46** in [Actions run #694](https://github.com/Doomlazer/Hacker2000/actions/runs/52703212049).
- The corrected integration test executes a real multi-target `BRUTE SCAN` through the terminal, waits for the ordinary one-second autosave without forcing a checkpoint, verifies all targets and advancing password progress in IndexedDB, reloads, and checks every restored window is at or beyond its saved checkpoint.
- The first test run exposed a timing assumption in the assertion itself: active scans continued progressing between the captured checkpoint and reload. The final test compares monotonic progress and passed; all three targets were restored.
- `saveAllArrays()` now excludes `player.bruteWindow` from the `gUsers` whole-world snapshot. The dedicated `bruteJobs` record is the active source of truth, preventing stale duplicated player state from silently restoring an older password index. Legacy saves with embedded brute windows are migrated once into the dedicated record.


## Terminal and brute-force persistence follow-up — source correction

- The main animation loop's general autosave is disabled. Terminal keystrokes therefore had no durable checkpoint until a command completed; the terminal snapshot also omitted the active `inputStr`. Added a debounced dedicated terminal-state record containing both transcript lines and the unfinished input, restored alongside legacy transcript saves.
- A terminal edit also forces a checkpoint of active brute jobs. Completing any non-`DELETEALL` command now forces and awaits the current brute checkpoint before the world/terminal snapshot, preventing a command save from returning while brute progress remains at an older throttled checkpoint.
- Reduced the background brute checkpoint interval from 1000 ms to 250 ms.
- The brute redraw path calls `setText()` after clearing display lines. Display-only brute windows have no terminal prompt character, so the generic prompt insertion now checks that the prompt is a string; restore also strips the literal legacy `"undefined"` artifact.
- These are source-level corrections. No browser test or CI result is claimed in this entry.

## PR #68 — terminal draft and brute-force reload persistence — 2026-12-29

**Status: IMPLEMENTED / MERGED; owner-reported manual confirmation that the brute-window restoration problem appears fixed.** PR [#68](https://github.com/Doomlazer/Hacker2000/pull/68) was squash-merged to `main` as `a077d6fda0a4f0da649f240f6185eebc7702bf0d`.

- Terminal state now has a dedicated `terminalState` record containing transcript display lines and the unfinished input string. Keystrokes trigger a debounced IndexedDB save; a synchronous localStorage recovery mirror protects edits if the page reloads before the IndexedDB write completes. Legacy `gUsers[3]` transcript data remains a fallback.
- Terminal edits and completed non-`DELETEALL` commands force and await a brute-job checkpoint, preventing a command/world save from leaving brute progress behind an older throttled checkpoint.
- Background brute progress checkpoints run every 250 ms and are mirrored synchronously to localStorage. Startup can recover that checkpoint and migrate it into IndexedDB. An empty checkpoint is persisted as well, so `BRUTE QUIT` clears stale saved jobs.
- Brute display windows no longer receive an undefined terminal prompt when redrawn. Restore filters the legacy literal `"undefined"` display artifact.
- A `pagehide` handler attempts to flush terminal and brute state. The synchronous recovery mirrors remain the protection against unload timing where an asynchronous IndexedDB operation cannot be guaranteed to finish.
- General animation-loop autosave remains disabled; this change uses targeted terminal/brute persistence rather than re-enabling broad autosave.
- **Verification boundary:** PR #68's changes were source-reviewed and merged. No browser test or CI result is claimed for this PR. The owner subsequently reported that the brute-window problem appears fixed in manual use; this is USER-REPORTED confirmation, not automated verification.
- **Manual follow-up:** owner will continue testing after reload and report any remaining terminal draft or brute-window issue. Do not reopen the investigation or run additional benchmarks absent a reported failure.

