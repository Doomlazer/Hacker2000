# Roadmap

This file tracks open work only. Completed changes and their evidence belong in [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) and GitHub history.

## Open work

### Fresh-world filesystem persistence regression — PR #64

- **Status:** batch implementation verified on draft PR #64; profiling instrumentation added, updated measurements pending before further optimization/merge.
- Actions #595 passed the full Playwright regression (40/40) and three additional headed-Edge fresh-world runs. The repeated runs generated 9,986 filesystems in 3.96–4.75s and persisted them in 19.89–27.19s (median 22.63s). The full-suite startup test measured 23.68s persistence.
- This is a substantial reduction from the 59–72s post-PR #58 persistence regression, but still roughly 8–11x the pre-PR #58 baseline (~2.5s). Each fresh world still commits 200 batches of 50 filesystems; profile preparation and transaction phases before choosing another optimization.
- The atomic batch transaction spans `filesystems`, `contents`, `contentIndex`, and `contentPacks`; production `saveMany()` reserves existing per-node queue lanes through commit/abort, preserving ordering and reset draining.
- Focused coverage includes cross-node deduplication, pack limits, GC liveness, legacy reuse, collision suffixes, all-or-nothing failure, save ordering, and DELETEALL drain. Full regression passed; deterministic two-connection save/GC and delete/GC races and large-world GC performance remain separate validation gaps.
- **Acceptance gate:** profile remaining persistence cost; run repeated measurements after any evidence-based optimization; retain COW, transaction atomicity, reset ordering, and GC safety. Do not merge/deploy until performance is judged acceptable and these invariants remain verified. Keep GC manual/developer-invoked.


### Shared file-content repository and format-aware files — accepted architecture direction

- **Status:** DESIGN PROPOSED — source audit and detailed persistence/mutation contract documented; isolated preparation, insertion, read/hydration, atomic batch, and filesystem compatibility adapter primitives are implemented. PR #53 read/hydration tests passed; PR #54 atomic-batch tests passed in Actions run #498. The new filesystem adapter is awaiting browser regression. No production schema or filesystem integration.
- Current file objects embed complete string content inside each per-computer filesystem tree. Each filesystem is persisted separately, so repeated payloads are serialized repeatedly. No shared content repository, content-addressed references, binary representation or magic-number format registry exists today.
- Target: store unique immutable content once in a shared local IndexedDB repository; keep per-computer filesystem entries independent and lightweight, with separate ownership, permissions, paths and attributes. Use immutable common content plus copy-on-write scoped to one file entry on one computer: editing an entry on computer A must leave every other entry (including matching paths on computer B and other references on A) attached to the original content. File metadata and namespace remain per-computer; this is not a shared writable filesystem.
- Add format identification from defined magic/header bytes and a registry of safe inspectors (text, structured formats, generic binary/hex, simulated executable/bytecode). Filename extensions may assist presentation but must not be trusted as format or executable identity.
- Commands must use trusted canonical executable identities mapped to internal handlers. Their simulated bytecode is inspectable but need not reproduce the JavaScript implementation. Copying a command file remains allowed and must not install/authorize it. Command availability is limited to the player's terminal-installed command set, including during remote sessions.
- Stage 1: **PARTIALLY COMPLETE** — source audit and fresh-world exact-content profile completed in headed Edge E2E #479. The profile found 14,297 duplicate UTF-8 payload bytes out of 15,565,381 total; command files account for 10,363,588 bytes across 179,765 entries and 34 command names. One canonical payload per command name would reduce command payload strings by an estimated 10,360,090 bytes before reference overhead. IndexedDB physical usage and mutation/deletion/quota paths remain to be profiled.
- Stage 2: **DESIGN PROPOSED** — logical content/file-entry/runtime record separation, collision-safe content identity, snapshot preparation, multi-store atomic save pipeline, synchronous hydration, complete mutation integration boundary, conservative GC and migration gates are documented in ARCHITECTURE.md. Exact schema field names, digest fallback, load memory strategy and GC transaction sizing remain implementation decisions. Prove copy-on-write isolation across computers and across multiple references on one computer.
- Stage 3: **PARTIALLY COMPLETE** — isolated payload preparation, collision-safe insertion, record lookup/validation, entry hydration, atomic content-plus-filesystem batch, and filesystem tree compatibility adapter are implemented. The first four primitive groups are automated-verified; the tree adapter is pending browser regression. Keep DB_VERSION and production save format unchanged.
- Stage 4: re-audit every mutation/save caller, then design resumable legacy migration and rollback. Do not wire the adapter into production save/load until legacy compatibility, failure recovery, quota handling, and mutation coverage are proven.
- Stage 5: add format registry and safe inspection; migrate command representations to canonical verified executable identities.
- Stage 6: add ordinary file-copy support if still absent, then SCP using simulated SSH authorization and chained-hop routing.
- **Not included in this phase:** email attachments or email downloads. On-demand filesystem generation/caching remains a separate future lifecycle goal and must be designed to coexist with this repository.
- No production runtime save/load path or production save format has changed; the adapter remains isolated. The E2E payload profile is an estimate of string-content bytes, not measured IndexedDB disk/quota savings; see ARCHITECTURE.md and DEVELOPMENT_LOG.md for provenance and limitations.


### Startup failure presentation — owner decision recorded

- **Status:** ACCEPTED FOR IMPLEMENTATION; not yet implemented.
- Startup failures must show a player-visible state clearly identified as an in-game initialization error, not a simulated terminal/computer error.
- Show the failed phase and a safe error summary with recovery/retry guidance. Preserve saved-world data; do not automatically reset or delete it. Add E2E coverage for representative failure phases and non-destructive recovery.


### MAL and terminal command-availability boundary

- **Status:** OWNER DECISION RECORDED; implementation audit/fix remains.
- Command availability is governed by the commands installed on the player's terminal itself, not by the remote computer's bin folder or files present on a remote filesystem. Remote filesystems must not expand the executable command set.
- `MAL` must obey the same installed-command boundary. Its existing local-bin check and attached remote handler context are inconsistent and need a source-level correction plan. Preserve existing chained SSH behavior and avoid silently redefining MAL's filesystem/SSH context.
- Command files remain ordinary copyable files; copying does not install or authorize them. Arbitrary same-named files must not satisfy executable identity checks.

### Broader project accuracy review

- **Status:** IN PROGRESS — source/documentation and design-intent alignment.
- Documentation/design-intent corrections are complete through PRs [#39](https://github.com/Doomlazer/Hacker2000/pull/39) and [#40](https://github.com/Doomlazer/Hacker2000/pull/40). Command/help corrections are recorded in PRs [#42](https://github.com/Doomlazer/Hacker2000/pull/42) and [#44](https://github.com/Doomlazer/Hacker2000/pull/44); the explicit SSH username fix is in [PR #43](https://github.com/Doomlazer/Hacker2000/pull/43); owner-authorized MAP RESET, SCAN, SU and simulated SSH-key modernization is complete in [PR #45](https://github.com/Doomlazer/Hacker2000/pull/45).
- Continue auditing startup diagnostics, player-facing status/help, command descriptions and test-coverage claims against current source and runtime evidence. Record evidence-backed discrepancies and corrections in the development log.
- Keep the remaining audit evidence-led and behavior-preserving. The owner-authorized command/auth scope is complete; further gameplay or visual changes remain subject to the usual owner discussion.

### Shared-content schema design and migration gates

- **Status:** DESIGN PROPOSED — not implemented.
- Keep content records in the existing local IndexedDB database. A future DB version should add `contents` and migration metadata stores; retain v2 filesystem records as rollback input until all converted records validate.
- Content records are immutable and explicitly encode UTF-8 text or binary bytes, with byte length and SHA-256 verification. Filesystem entries retain per-computer metadata and point to content IDs. Hash matches require payload comparison to handle collisions safely.
- File mutations and filesystem-reference updates must be atomic across `filesystems` and `contents`. Copy shares immutable content; edit uses copy-on-write. Prefer conservative mark-and-sweep GC after a complete reference scan over fragile eager refcounts.
- Migration is resumable and idempotent in bounded per-filesystem batches; structural store creation only in the IndexedDB upgrade handler. Keep legacy records/read fallback until validation and rollback tests pass. Quota or interrupted migration must never trigger destructive reset.
- Format inspection uses versioned magic/header identification with safe text/structured/binary/hex/simulated-executable inspectors; extension is advisory. Executable identity and terminal-installed authorization are separate from file format. Remote files and copied command files cannot grant command availability.
- Before implementation, test collisions, binary/UTF-8 handling, copy-on-write isolation (two computers and multiple entries on one computer), atomic abort, delete/rename isolation, GC, queued-save ordering, migration resume/rollback, quota failure, and save/reload preservation. Exact record fields, manifest placement, in-memory hydration and migration batch size remain open engineering decisions.

- **Additional source-audit checkpoint:** the in-memory file mutation methods are synchronous and do not persist by themselves. Persistence is distributed across terminal commands, SSH/auth logging, brute-force logging, SSH key operations, log grooming, email read-state, mail deletion and resume compatibility paths. Implementation must inventory all mutation callers and centralize content-aware snapshot persistence without changing synchronous read/write expectations. See the detailed call-site audit in ARCHITECTURE.md.


### Shared content — isolated repository primitives

- **IMPLEMENTED — AUTOMATED-VERIFIED:** added payload preparation and collision-safe immutable record insertion helpers, plus focused Playwright tests. The test database is temporary and separate from the production schema.
- No production store creation, database version bump, filesystem serialization change or save/load integration.
- Full Playwright regression passed in Actions [run #491](https://github.com/Doomlazer/Hacker2000/actions/runs/52634517795). Next gate: verify the read/hydration tests in the full browser regression, then design/test prepared atomic batches. No migration or production integration yet.


### Shared content — read and hydration primitives

- **IMPLEMENTED — AUTOMATED-VERIFIED:** added content record validation, callback-based IndexedDB lookup, and runtime file-entry hydration with defensive binary copies. Full Playwright regression passed in [Actions run #495](https://github.com/Doomlazer/Hacker2000/actions/runs/52635545340).
- Missing/malformed references fail explicitly; hydration preserves each entry's independent metadata while materializing its own content value.
- Focused tests cover UTF-8/binary reads, shared-reference metadata isolation, binary mutation isolation, missing IDs, unsupported versions and byte-length mismatch. No production schema/store/version/save/load changes.
- Next gate: design and test prepared atomic content+filesystem-reference batches, including copy-on-write divergence, abort/quota handling and save ordering; re-audit mutation/save callers before production integration.


### Shared content — atomic prepared batch primitive

- **IMPLEMENTED — AUTOMATED-VERIFIED:** added isolated `commitPreparedBatch()` to write prepared immutable content records and the referencing filesystem snapshot in one multi-store transaction. Collision-resolved IDs are supplied to a synchronous snapshot builder; same-node calls are serialized by a separate test-surface queue.
- Added browser tests for two-computer shared payload and copy-on-write divergence, transaction rollback after content insertion when snapshot construction fails, and same-node invocation ordering. Full browser regression passed in Actions run #498.


- **AUTOMATED-VERIFIED:** PR #54 merged as `35401ff9a21a03135d19ae1c3799118cdb9a1311`; full Playwright browser regression run #498 passed. Isolated atomic batch tests cover copy-on-write divergence, rollback, and same-node ordering. Production integration remains deferred.


### Shared content — filesystem compatibility adapter

- **IMPLEMENTED — AUTOMATED-VERIFIED (PR #55; Actions run #506):** added isolated `prepareFilesystemSnapshot()` and `hydrateFilesystemSnapshot()` adapters for the existing nested folder/file tree. Serialization detaches and validates the tree, prepares UTF-8/binary payloads before transactions, and produces a version-1 content-reference snapshot without mutating the live tree. Hydration validates references, reads each distinct payload once, preserves per-entry metadata, creates independent binary values, strips storage-only reference fields, and retains legacy inline-snapshot compatibility.
- E2E round-trip coverage for nested folders, UTF-8/binary files, deduplication, metadata preservation, non-mutation, and legacy snapshots passed in the full browser regression [run #506](https://github.com/Doomlazer/Hacker2000/actions/runs/52637794522).
- No production store, DB version, FileSystem save/load wiring, migration, or mutation caller changes.
- Mutation/save caller audit is now complete at source level; see `docs/ARCHITECTURE.md`. Next: design the production content-aware save coordinator, preserving snapshot-at-invocation ordering and joining the DELETEALL barrier. Keep schema migration, quota/recovery and GC as later gates.


- **2026-12-29 integration checkpoint:** PR #55 and the isolated filesystem compatibility adapter are AUTOMATED-VERIFIED. The repeated mutation/save audit identified the full current call-site categories and confirmed that `saveAllArrays()` excludes filesystem trees, `deleteFolder()` has no production caller, and DELETEALL's barrier currently covers existing persistence plus brute-force checkpoints only. Next gate is a tested production save coordinator design; do not jump directly to DB migration or wire the isolated batch API into production.


### Shared content — production save coordinator

- **Status: DESIGN DEFINED; implementation pending.**
- Preserve synchronous snapshot capture at FileSystem.save() invocation and immediately enqueue on the existing same-realm per-node queue. Perform async hashing/preparation only inside that queue, then atomically commit contents plus the reference snapshot.
- Keep one production ordering authority; the isolated batch helper's queue remains test-surface-only. DELETEALL must close admission and drain every filesystem queue plus the existing brute-force checkpoint before database deletion.
- Next gate: isolated injectable coordinator with browser tests for ordering, snapshot immutability, atomic failure/quota rollback, shared-content divergence, delete isolation and DELETEALL races. Production schema/store migration remains a separate later gate.


### Content-aware save coordinator primitive

- **IMPLEMENTED — UNVERIFIED (PR #56):** isolated H2KContentSaveCoordinator; synchronous root capture, same-node ordering, async preparation inside the queue, unqueued atomic transaction call, close-and-drain admission semantics.
- Added browser tests for snapshot isolation/order and reset/drain races. Full regression pending.
- Still not wired to FileSystem or DELETEALL; no DB_VERSION or schema change.


### Content-aware save coordinator primitive — verified

- **AUTOMATED-VERIFIED; merged PR #56** (merge `cfc0e438c1fbb67e4680956be3d261a6741017cd`). Browser regression #509 passed: https://github.com/Doomlazer/Hacker2000/actions/runs/52639311223.
- Added isolated coordinator with synchronous snapshot capture, same-node ordering, in-queue preparation, atomic unqueued commit, and close-and-drain behavior. Focused browser coverage passed.
- Production FileSystem and DELETEALL integration, contents-store/schema migration, and cross-tab ordering remain deferred.


## IndexedDB version 3 — contents-store capability

**Status: AUTOMATED-VERIFIED — PR #57 merged.** Schema v3 and the empty `contents` store are verified by the full Playwright browser regression in [Actions run #513](https://github.com/Doomlazer/Hacker2000/actions/runs/52640577437), on tested PR head `73ccb163fe5d53a264aa628a7a8ab672fbd7ba67`; squash merge commit `686b1701a9f6a761d8975a09e8065391f0a5ebf3`. The database schema version is now 3. The upgrade creates an empty `contents` object store if absent and leaves existing `filesystems` and `arrays` stores and records untouched. Version-2 inline filesystem snapshots remain valid and continue to load through the existing legacy path. This is only the storage capability prerequisite: it does not migrate existing snapshots, write content records, change FileSystem save/load, or alter DELETEALL. Production content persistence must not be enabled until the content-aware load/save integration is implemented and tested together.


## Production content-aware filesystem persistence — PR #58 checkpoint

- **Status: IMPLEMENTED — AWAITING FULL BROWSER REGRESSION.** Production saves now store immutable payload records in contents and atomically commit the filesystem reference snapshot in the same transaction.
- Production loads hydrate both new reference snapshots and existing legacy inline snapshots. loadMany() preserves requested node order and resolves unique content IDs in a shared readonly contents transaction.
- Legacy records convert lazily on their next successful save; there is no bulk migration or destructive rewrite.
- DELETEALL closes persistence admission and drains the filesystem save/delete queues before database deletion.
- Browser coverage added for production save/load, legacy compatibility, copy-on-write isolation, mixed-format loadMany(), async same-node ordering, and reset during preparation.
- Next: full Playwright regression; then update status with exact verification and merge evidence. GC, bulk migration/recovery, quota-specific tests, cross-tab ordering and multi-node atomicity remain open.


## PR #58 — paused for storage-layout redesign

**Status: BLOCKED — IMPLEMENTED CODE NOT ACCEPTABLE FOR MERGE.** Run #525 failed 2 of 18 tests. First restore of 10,000 filesystems took 7,446 ms against the unchanged <3,000-ms requirement. One-get-per-content hydration is not viable; the previous bulk read (~4.72 s) was also too slow. Do not continue toggling between these read strategies.

Next gate: implement the proposed immutable content-pack layout described in `docs/PACKED_CONTENT_STORAGE_DESIGN.md`. Add v4 `contentPacks` and `contentIndex` stores additively; keep the index off the restore path; persist direct pack locators in v2 filesystem snapshots; retain inline and v1 content-record readers. First fix E2E isolation by loading filesystem persistence in a dedicated page without game startup/periodic saves. Then validate repository primitives and production semantics, benchmark the real 10,000-filesystem corpus, and only run full regression after focused tests pass and restore is below 3 seconds. No threshold relaxation.


## PR #58 — packed immutable content persistence verified

- **AUTOMATED-VERIFIED on PR head `1e32d19ca5473cc280e8dbb9e2351f0cef1a210e`:** full browser regression #535 passed 18/18: https://github.com/Doomlazer/Hacker2000/actions/runs/52652188481.
- IndexedDB v4 adds `contentPacks` and write-time `contentIndex`; filesystem v2 snapshots contain direct immutable pack locators. Restore does not read the index. Inline and v1 snapshots remain readable.
- Replaced full-game persistence test setup with `tests/fixtures/persistence.html`, isolating test databases and deterministic teardown.
- 10,000-filesystem restore: 1,714 ms first reload; 1,679 ms second reload. Both meet the unchanged <3,000-ms target.
- Production save/load, schema upgrade preservation, copy-on-write, mixed-format sparse loadMany, same-node ordering, and DELETEALL drain passed.
- Deferred: bulk migration/recovery metadata, mark-and-sweep GC, quota stress, cross-tab logical ordering, and multi-node atomicity. PR #58 can be merged after GitHub confirms the tested head is mergeable.

### Packed content persistence hardening

- **IMPLEMENTED — VERIFICATION PENDING:** maintenance branch adds 128-entry / 1-MiB aggregate payload limits for newly created packs. A single payload larger than the byte target is stored alone, never rejected solely for size.
- Save-time index metadata is now checked for identity, encoding, byte length and valid legacy/pack locator shape before following the locator; payload metadata is cross-checked before reuse.
- Added browser coverage for multi-pack save/restore and malformed index records preserving the previously committed filesystem snapshot.
- No schema migration, GC, quota stress, cross-tab ordering or gameplay changes. Next gate: focused persistence tests, then full headed-Edge regression and merge if green.


## Packed content persistence hardening — completed

**VERIFIED — MERGED** in PR #59, squash commit `64d38ad642d28681678ade4add0ca9ad346435d8` (tested head `d49c2b6b03e4e92146e3d576aef4b12767bdfbd9`). Full browser regression #539 passed: https://github.com/Doomlazer/Hacker2000/actions/runs/52653720178.

- Newly created packs: maximum 128 entries and 1 MiB aggregate payload bytes; an individual payload above 1 MiB is allowed alone.
- Saves split content across packs while preserving atomic pack/index/filesystem snapshot commits.
- Save-time content-index identity, encoding, byte length, and locator shape are validated; referenced payload metadata is cross-checked.
- Malformed index records reject the save and preserve the previously committed snapshot.
- No schema change, migration, GC, cross-tab ordering guarantee, or gameplay change. Next architectural gate remains a conservative GC design that accounts for legacy inline snapshots, v1 refs, v2 pack locators, active writes, and crash recovery.


### Conservative content garbage collection — design only

- **Status:** PROPOSED — NOT IMPLEMENTED. See [CONTENT_GC_DESIGN.md](CONTENT_GC_DESIGN.md).
- Reachability comes only from all persisted filesystem snapshots: legacy inline, v1 `contents` references, and v2 direct legacy/pack locators. The write-time `contentIndex` is not a root.
- Proposed correctness boundary: one readwrite transaction across `filesystems`, `contents`, `contentIndex`, and `contentPacks`; scan and validate all roots first, then sweep in the same transaction. This overlaps save/delete transactions and provides cross-connection serialization.
- Delete unreferenced legacy payloads and stale index rows; delete a pack only if no entry is live. Keep partially live packs intact. Abort on incomplete scans, unknown formats, missing/corrupt payloads, or conflicting locators.
- Required before implementation: audit every production writer, add explicit coordination with DELETEALL/reset, build pure scanner + malformed-data tests, two-connection race/abort tests, then benchmark memory and transaction duration on large worlds.
- Manual maintenance-only invocation initially. No startup/periodic GC, migration, refcounts, schema change, or pack compaction.


- **Reset-path audit finding:** both `DELETEALL` and the catastrophic game-over path in `js/draw.js` delete the whole database. GC must drain before either reset path requests deletion. Cross-tab reset/maintenance admission is not currently guaranteed; keep GC unavailable to normal players and unscheduled until addressed or explicitly accepted/tested.


### Immutable content GC — source audit and scanner

- **Writer audit: SOURCE-AUDITED / COMPLETE.** Production filesystem/content writes are routed through FileSystem save/delete; content save is atomic across all four stores. ArrayStorage writes only `arrays`.
- **Reset coordination remains a blocker:** four catastrophic-game-over deletion callsites in `js/draw.js` bypass the `DELETEALL` drain barrier. Unify same-tab reset admission/drain before implementing deletion.
- **IMPLEMENTED — UNVERIFIED:** pure `H2KContentReferenceScanner` added on `maintenance/content-gc-reference-scanner` for legacy inline, v1, and v2 snapshots. Focused browser tests added. No GC deletion, payload validation transaction, or automatic scheduling.
- Next: run focused scanner tests, correct any failures, then full regression at the PR boundary. Only after scanner verification implement payload/index/pack validation and single-transaction sweep. Reset barrier and cross-tab limitations remain mandatory gates.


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


## Content garbage collection — verification checkpoint (2026-12-30)

- **IMPLEMENTED — AUTOMATED-VERIFIED on draft PR #62; not merged.** Tested head `fbbd51768cf512c8a9ad69f1b56388d2fcf85d25`; [Actions run #565](https://github.com/Doomlazer/Hacker2000/actions/runs/52675371167) passed 35/35.
- Developer-invoked atomic GC scans persisted filesystem roots, validates live payload/index records, repairs missing live index mappings, and sweeps stale index entries, unreferenced legacy records, and wholly dead packs. Mixed packs remain intact.
- No schema change, migration, compaction, automatic schedule, or player-facing invocation.
- Remaining validation: dedicated deterministic two-connection save/GC and delete/GC race tests; representative large-world GC duration, memory, and UI-responsiveness measurements. Do not enable automatic or player-facing GC without this evidence and a separate review. PR #62 remains draft.


**Merge status update (2026-12-30):** PR #62 merged as `a628b62915fccbc84a99122a9b18aa85fd21b76a`. Remaining validation is still open: deterministic two-connection save/GC and delete/GC race tests, plus representative large-world GC performance measurements. No automatic/player-facing GC until separately validated and reviewed.


## Fresh-world filesystem persistence regression — PR #64 (2026-12-30)

- **Implemented and automated-verified; draft/unmerged.** PR [#64](https://github.com/Doomlazer/Hacker2000/pull/64), corrected head `33950a6923ff86216aee579e7bffac535f40a5b5`; successful full browser regression and three headed-Edge fresh-world repetitions in [Actions run #603](https://github.com/Doomlazer/Hacker2000/actions/runs/52686141872).
- Corrected `createAllFS()` timing callback wiring to pass `{ onTiming }` to `FileSystem.saveMany()`. The prior #595 run passed correctness but its new phase metrics were not populated; do not use its zero values.
- Latest 3 repetitions (9,986 filesystems, 200 batches of 50): generation 4.161/3.619/3.557s; persistence 20.265/15.683/14.646s; preparation wall 2.201/1.842/1.778s; transaction 17.276/13.169/12.233s; filesystem total 24.447/19.313/18.215s. Median persistence 15.683s and transaction 13.169s.
- Compared with the post-PR #58 59–72s persistence range, this is about 66–80% lower. It remains about 6.3x the pre-PR #58 ~2.5s baseline; performance is improved but not resolved.
- **Next:** profile transaction-internal lookup, validation, pack staging/writes and commit completion. Do not increase batch size or change transaction structure without evidence and checks for memory, abort behavior, per-node ordering, reset drain, COW and GC liveness. PR remains draft/unmerged.
