# LLM Handoff — Hacker2000

**Read first:** [Documentation and Handoff Strategy](DOCUMENTATION_STRATEGY.md). It defines the source-of-truth hierarchy, evidence labels, provenance rules and handoff workflow.

## Current pickup — 2026-12-29

### Repository state
- Repository: [Doomlazer/Hacker2000](https://github.com/Doomlazer/Hacker2000).
- Default branch: `main`.
- Current main HEAD immediately before this handoff refresh: `9db3a4def815742b0eccb5b5eab6a262a86e625a` (PRs #39–#44 merged; this handoff refresh adds a documentation-only commit). Resolve live `main` before relying on this SHA in a later session.
- Latest merged player-facing help change: PR [#44](https://github.com/Doomlazer/Hacker2000/pull/44), squash merge `ea1aa2ad317cc7de2440e953e8f5a445becd60c6` (accurate MAP RESET and command-listing help). Latest runtime correctness fix: PR [#43](https://github.com/Doomlazer/Hacker2000/pull/43), merge `a434c761baaf002f7afc892ac43481f872104561` (explicit SSH username lookup and removal of credential logging).
- Latest verification: PR #44 headed-Edge [run #407](https://github.com/Doomlazer/Hacker2000/actions/runs/52609453831) and merged-main [run #408](https://github.com/Doomlazer/Hacker2000/actions/runs/52609669737) passed; run #408 tested merge commit `ea1aa2ad317cc7de2440e953e8f5a445becd60c6`. PR #43 passed PR [run #402](https://github.com/Doomlazer/Hacker2000/actions/runs/52608850939) and merged-main [run #403](https://github.com/Doomlazer/Hacker2000/actions/runs/52609085919). PR #42 passed PR [run #398](https://github.com/Doomlazer/Hacker2000/actions/runs/52608465053) and merged-main [run #399](https://github.com/Doomlazer/Hacker2000/actions/runs/52608657116). All use headed Microsoft Edge on the configured self-hosted `win11-arm-h2k` Windows x64 runner.
- PR #37 branch `perf/batch-world-filesystem-restore` is merged; no active PR remains for that work.

### Completed investigation — saved-world reload performance

**Finding:** saved-world resume previously restored 10,000 filesystems with 10,000 sequential `FileSystem.load(i)` calls. Each call opened an IndexedDB connection and performed an individual readonly transaction. That serial open/read/close pattern dominated the reload filesystem phase. Fresh-world generation is a separate path and was not changed.

**Fix merged in PR #37:** `FileSystem.loadMany(nodeIDs)` reads `getAllKeys()` and `getAll()` in one readonly transaction, maps records by node ID, and returns `FileSystem` instances in requested order. `loadAllArrays()` now uses this batch path. Individual `FileSystem.load()` remains for other callers. No schema, save format, key scheme or gameplay behavior changed.

**Measured evidence:**
- Historical Actions [run #73](https://github.com/Doomlazer/Hacker2000/actions/runs/52455242588), commit `4c8a1d43639d3bc3f26458f62c799b1fabc7c2fd`, recorded 9,208 ms for 10,000 filesystem restores and 9,508 ms to first frame. It was headless Chromium on the old self-hosted Windows ARM64 UTM runner; exact browser version and runner name were not recorded. It predates the IndexedDB transaction refactor and is not comparable to current headed Edge. The run later failed a separate world-state assertion after timing was captured.
- Before the batch fix, headed Edge [run #383](https://github.com/Doomlazer/Hacker2000/actions/runs/52599864831) measured 3,608/3,704 ms for two reloads on `win11-arm-h2k`.
- A/B [run #387](https://github.com/Doomlazer/Hacker2000/actions/runs/52600880538): current sequential loader 3,796/4,224 ms; legacy request-success sequential loader 3,706/3,297 ms; production batch loader 796/898 ms.
- After the fix, [run #388](https://github.com/Doomlazer/Hacker2000/actions/runs/52601281577) measured 816/801 ms and [run #389](https://github.com/Doomlazer/Hacker2000/actions/runs/52601507577) measured 808/797 ms. Post-merge main [run #390](https://github.com/Doomlazer/Hacker2000/actions/runs/52601717765) measured 813/793 ms. All three full E2E runs passed.
- The regression test verifies 10,000 attached filesystems, 9,986 persisted records, 14 correctly empty nodes, out-of-order IDs `[3, 0, 9999]`, and a restore threshold under 3,000 ms.

**Regression-testing correction:** the workflow now explicitly sets `H2K_HEADLESS=0` with `H2K_BROWSER_CHANNEL=msedge`, and logs browser version/mode, runner, OS and architecture. The persistence test now has a reload performance assertion. `startup-performance.spec.js` remains a fresh-world diagnostic and is not a reload benchmark.

**Interpretation limit:** the original 9.2-second measurement and current headed-Edge measurements used different machines/browser configurations. The owner's abrupt local slowdown was not reproduced as a same-device before/after regression. The serial IndexedDB bottleneck was independently isolated and the batched implementation verified to reduce current headed-Edge restore time to about 0.8 seconds.

### Current status — startup progress accounting

- **SOURCE-AUDITED / CLOSED:** the reported 10,009 progress maximum is the saved-world resume total: `arrayTotal = 9` coarse saved-array progress increments plus 10,000 node filesystem restores. It is not a literal count of individual IndexedDB operations; DNS server/key reads share one increment, and `bruteJobs` is not separately counted.
- Fresh-world filesystem generation uses `locations.length`, which is 9,986 in checked-in `data/locations.json`. `data/nodes.json` has 10,000 records; 14 nodes have no location-backed generated filesystem. Existing persistence tests verify 10,000 attached filesystem objects, 9,986 persisted records and 14 empty nodes.
- PR #41 now supplies path-specific wording: fresh-world generation displays “Creating game world”; saved-world resume displays “Loading game data”. The owner confirmed the 10,009 calculation is acceptable; no counter change was requested.
- The owner reports saved-world reload is now “almost instant” in local use after PR #37. This is qualitative owner confirmation, not a measured local benchmark. Controlled headed-Edge CI evidence remains recorded above.

### Next actions
1. **IN PROGRESS — accuracy audit:** PRs #39 and #40 completed the phase-1/phase-2 documentation corrections. PR #42 corrected SCAN/SCAN REG/SU/DIAL help and references; PR #43 fixed explicit SSH username authentication and removed temporary password logging; PR #44 corrected MAP RESET and the nonexistent BIN instruction. Continue by auditing startup diagnostics, remaining player-facing status/help and test-coverage claims against source/runtime evidence. A key future architecture gap remains on-demand filesystem generation (tracked separately in ROADMAP.md); do not implement it as part of this audit. Owner indicated that MAP RESET should restore scale 5 to match fresh startup; the correction is now implemented on the current feature branch and awaits E2E verification. The broader SCAN/SU/SSH-key gameplay work is explicitly owner-authorized and tracked in ROADMAP.md. SCAN has now been modernized on draft PR #45 (deterministic country-scoped batches, service reporting and complete SCAN REG output); the updated E2E suite passed in Actions run #415 on commit `9d4e93f00104fe04a09e427c381b76c698020d23`. MAP RESET scale 5 is also covered by that run. Later branch commits in this documentation refresh do not change source or tests. SU now has a source implementation on this branch: root/default-root switching, non-root target-password challenge, failure retention, existing filesystem permission identity, and per-hop account restoration. SSH logs distinguish password from cached-credential authentication. Updated E2E coverage is committed but still needs a fresh CI run. A lightweight virtual-filesystem-backed public-key simulation is now implemented on the branch: `SSH-KEYGEN`, `SSH-COPY-ID`, per-account `.ssh` artifacts, target `authorized_keys`, and `publickey` logging. It intentionally models key identity without real cryptography or network connections. Dedicated key-workflow E2E verification is pending. SU/session identity tests passed in Actions run #433. Keep work on the existing branch/PR unless splitting the remaining changes improves reviewability.


### Relevant project invariants
- Preserve established gameplay, visuals, save formats and player-visible behavior during foundation cleanup.
- SSH connections can be chained through intermediate computers; preserve the connection stack and hop-by-hop EXIT behavior.
- Simulated SSH/DIAL do not connect to real systems or place real calls. Audio streaming is the documented real-network exception.
- Do not introduce gameplay redesign, visual changes, persistence schema changes, DNS manipulation, cryptography/decryption mechanics or new external network services without the required owner discussion.
- The assistant owns routine engineering execution, testing, documentation and merge within agreed scope. The owner controls gameplay/visual decisions and meaningful product/scope tradeoffs. Honor explicit stop/hold instructions.

## Authoritative references
- [Documentation and Handoff Strategy](DOCUMENTATION_STRATEGY.md) — evidence and provenance requirements.
- [Game Bible](GAME_BIBLE.md) — high-level project intent and design.
- [Feature Inventory](FEATURES.md) — implemented behavior and verification status.
- [Roadmap](ROADMAP.md) — open work.
- [Architecture](ARCHITECTURE.md) and [Technical Reference](TECHNICAL_REFERENCE.md) — current technical contracts.
- [Development Log](DEVELOPMENT_LOG.md) — dated history, test evidence and corrections.
- [Browser QA tests](../tests/README.md) — test setup and harness constraints.
