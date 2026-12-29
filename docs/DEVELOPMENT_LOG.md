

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
