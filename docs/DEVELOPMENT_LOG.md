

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


## Progress display accuracy issue and planned project review (2026-12-29)

- **Status:** **USER-REPORTED / OPEN.** No source audit or fix has yet been performed for this report.
- The owner reports that the fresh-world progress bar displayed a maximum of **10,009 items to load**. The owner states this total is inaccurate.
- This is distinct from the already-recorded wording issue: the progress label currently says “Loading game data” even though this phase creates the game world. The requested wording is “Creating game world”.
- Follow-up must inspect the actual progress producer and consumer, identify what each increment represents, and verify the denominator and completion behavior against the real generation workload. Do not assume 10,009 is correct, and do not simply change the text while leaving a misleading count.
- Keep this task separate from the saved-world reload optimization in PR #37; do not conflate fresh-world generation with saved-world resume.
- **Planned review:** the owner also wants a broader project accuracy review soonish. Scope it initially as an evidence-led audit of player-facing status/progress, diagnostics, tests and documentation against source/runtime behavior. Record discrepancies and recommendations before making broader changes. This is not authorization for gameplay redesign or an unapproved architecture expansion.


## Broader project accuracy review — phase 1 (2026-12-29)

- **Status:** **IN PROGRESS — source/documentation audit; no runtime changes.**
- **Audit baseline:** `main` at `d87833dbbf738e4b2104484acece509d3804322e`.
- Compared player-facing README/reference material and the Game Bible / Feature Inventory against current source, test definitions and recorded Actions evidence.
- **Confirmed stale persistence claims:** README and Player Reference still called persistence a work in progress. This conflicts with M1 persistence acceptance paths automated-verified in Actions #233 and PR #37's saved-world batch restore/performance guard. Documentation is being corrected to describe implemented persistence with bounded test coverage, not universal durability.
- **Confirmed stale test-status claim:** Game Bible's prior audit snapshot said no automated test suite or reproducible test workflow was found. Current repository has a Playwright E2E suite (`npm run test:e2e`), `playwright.config.js`, and a GitHub Actions browser workflow. It has no evident build/bundling pipeline. The current review itself did not launch the live game or run a new E2E workflow.
- **Confirmed stale source finding:** Feature Inventory claimed `index.html` still contained `type="tex.javascript"` JSON script tags and a missing `data/countries.json` reference. Current `index.html` contains ordinary JavaScript module includes and no such JSON script tags; the current `data/` directory contains cities, locations, map, nodes, passwords, text and tools, with no `countries.json`. The old finding is removed/replaced with the current data-loading description.
- **Reset guidance clarified:** `DELETEALL` and deleting `VirtualFileSystemDB` are destructive full-reset operations. README guidance is being changed so database deletion is not presented as routine troubleshooting for a load failure.
- **Owner feedback:** the owner reports saved-world reload is now almost instant locally after PR #37. This is qualitative user-reported feedback, not a measured local benchmark; CI measurements retain their separate environment/provenance.
- **Scope:** documentation accuracy only. No gameplay, visual, persistence schema, architecture or network behavior changes. The broader review remains open for player-facing status/help, startup diagnostics, command behavior and test-coverage claims.
