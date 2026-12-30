# Immutable content garbage collection design

**Status: PROPOSED — NOT IMPLEMENTED.** This document defines a conservative first GC contract for IndexedDB schema v4. It does not authorize runtime changes, schema changes, automatic scheduling, or deletion of content.

## Goals and non-goals

Reclaim immutable payload records and packs that are no longer reachable from any persisted filesystem snapshot, without risking a file that can still be restored. Preserve the existing synchronous in-memory `file.content` API, copy-on-write semantics, direct v2 pack locators, legacy compatibility, and atomic save behavior.

The first implementation must be maintenance-only and explicitly invoked. It must not run during startup, foreground file operations, or as an unreviewed periodic task. It must not migrate snapshots, rewrite packs, compact partially live packs, or change gameplay.

## Authoritative roots and formats

The only current persistent roots are records in the `filesystems` object store. A complete scan must understand every supported snapshot shape:

- **Legacy inline snapshot** (`contentFormatVersion` absent): payload bytes live inside the snapshot. It contributes no external content references.
- **Version 1**: each file's `contentId` references a record in `contents`; its locator is implicitly `{ kind: "legacy", contentId }`.
- **Version 2**: each file's `contentId`, `contentEncoding`, and direct `contentLocator` identify either a legacy `contents` record or an entry in `contentPacks`.

Unknown snapshot versions, malformed folder trees, malformed references, duplicate content IDs with conflicting locators/encodings, missing payloads, invalid pack versions/entries, or failed integrity checks must abort the entire collection. A partial scan is never evidence that content is dead.

The `contentIndex` is a write-time lookup cache, **not a root set**. Restore does not consult it. It must never be used to decide that a payload is live or dead.

Future persistent roots (for example, a separately stored canonical asset catalog) must be added explicitly to the root scan before such assets are allowed to rely on GC protection. Do not infer roots from filenames, command names, or payload contents.

## Concurrency and atomicity contract

Use one IndexedDB **readwrite transaction** whose scope includes all four stores:

`filesystems`, `contents`, `contentIndex`, and `contentPacks`.

The transaction must scan the filesystem store, validate referenced payloads, and perform all index/content/pack deletions before it completes. Use cursor/request callbacks only; do not `await` asynchronous work while the transaction is active. Do not split marking and sweeping across independent transactions in the first implementation.

This transaction scope deliberately overlaps every production content save transaction (which writes all four stores) and every filesystem deletion transaction (which writes `filesystems`). IndexedDB serializes conflicting readwrite transactions across connections/tabs. Therefore:
- a save that commits before GC is visible to the scan and its references are marked;
- a save whose content preparation is still outside IndexedDB has not published anything yet; its later atomic save transaction runs after GC and publishes its pack/index/snapshot together;
- a filesystem deletion that commits before GC is reflected in the scan; one that runs after GC is harmless because reclamation is deferred until a later pass.

Do not rely on the in-memory per-node queue as a cross-tab lock. The IndexedDB transaction is the correctness boundary. Before implementation, re-audit all production writers to the four stores and confirm there is no writer outside the overlapping transaction scopes.

## Mark and sweep algorithm

1. Open the four-store readwrite transaction. Do not change the persistence gate or pause ordinary saves; transaction conflict serialization provides the initial concurrency barrier.
2. Cursor through **every** `filesystems` record. Validate the snapshot version and recursively inspect every folder/file. Build:
   - a set/map of live content IDs and their single authoritative encoding/locator;
   - a set of live pack IDs;
   - enough per-ID metadata to validate the referenced payload and rebuild missing index entries.
3. Validate each unique live legacy content record and each referenced pack/entry. For pack references, fetch each distinct pack once and validate pack version, entry bounds, entry content ID, encoding, byte length, and record integrity. For legacy references, validate the referenced `contents` record. Any failure aborts before sweeping.
4. Validate existing `contentIndex` entries for live IDs. A present mapping must agree with the authoritative snapshot locator, encoding, and byte length; a conflict or malformed mapping aborts. A missing mapping may be recreated from the validated snapshot reference because snapshots—not the index—are authoritative. Do not silently redirect a live ID to a different payload.
5. Cursor through `contentIndex`; delete entries whose content IDs are not in the live set.
6. Cursor through `contents`; delete records whose keys are not live legacy content IDs.
7. Cursor through `contentPacks`; retain a pack if at least one of its entries is referenced by a live v2 snapshot. Delete only packs with zero live entries. **Do not mutate or compact a partially live pack**; unused entries inside a retained pack are tolerated.
8. Resolve success only on transaction completion. Any cursor/request error, validation failure, quota error, or transaction abort reports failure and leaves all pre-GC data intact.

The implementation should use cursors rather than `getAll()` for the filesystem and content stores to avoid materializing the entire world and all payload bytes at once. Keep only reference metadata/sets in memory. Avoid loading payload bytes when validating pack metadata if the integrity contract can be satisfied from stored record fields; otherwise measure the cost and document it.

## Reset and database-deletion coordination

`DELETEALL` is not the only whole-database deletion path. Source inspection also found a catastrophic game-over path in `js/draw.js` that calls `indexedDB.deleteDatabase("VirtualFileSystemDB")` directly and reloads immediately. The GC implementation must account for all four direct catastrophic-game-over deletion callsites in `js/draw.js` (one uninhabitable-world path and three player-death paths) without changing their gameplay semantics.

In the same tab, GC must register as an admitted maintenance operation before opening IndexedDB. `DELETEALL` must close the shared persistence/maintenance admission gate and drain both per-node filesystem work and any admitted GC operation before requesting database deletion. GC must reject admission once reset begins. All four catastrophic game-over deletion callsites must use the same barrier before requesting deletion, or GC must be provably unavailable during those terminal paths. This coordination is a prerequisite, not an optional cleanup.

Across tabs, the existing project does not have a complete reset/maintenance admission protocol. IndexedDB transaction conflicts protect a GC transaction against concurrent save/delete transactions, and a pending `deleteDatabase()` request waits for open connections, but this alone does not establish a durable cross-tab maintenance lease or prevent a later open from recreating the database. Do not claim cross-tab reset safety until that is separately designed and tested. The initial GC must not be exposed as a normal player action or automatically scheduled.

## Crash and recovery behavior

All marking and deletion occur in one atomic IndexedDB transaction. A tab close, browser crash, quota failure, or explicit abort before commit must leave the pre-GC database intact. A completed transaction leaves the fully swept state. There is no persistent “GC in progress” marker, no partial-sweep recovery, and no cleanup of half-written packs because production saves already commit pack/index/snapshot atomically.

If browser limits make a single transaction impractical, stop and redesign before shipping. Do not quietly fall back to multi-transaction sweep. A future resumable design would need a durable generation/epoch protocol and a consistent root snapshot; it is a separate architecture decision.

## Required tests and acceptance gates

Use the persistence-only fixture and temporary IndexedDB databases. Tests must cover:

- Legacy inline-only snapshots: no external payloads are inferred as live.
- v1 legacy references and v2 legacy locators: live `contents` records and matching index entries survive.
- v2 pack locators: referenced packs survive; completely unreferenced packs are deleted.
- Mixed packs: one live entry keeps the entire pack; dead entries within it are not compacted.
- Duplicate references to one content ID across entries/computers: content survives until the final reference disappears.
- Copy-on-write: changing one computer's entry does not reclaim the original while another computer still references it.
- File deletion and `FileSystem.delete(nodeID)`: content is reclaimed only after the last persisted reference is gone.
- Missing/malformed snapshots, unsupported versions, malformed locators, missing payloads, bad pack entries, and conflicting locators: collection aborts and all stores remain byte-for-byte/logically unchanged.
- Missing live index entry: safely reconstructed; stale dead index entry: removed; mismatched live index entry: collection aborts.
- Save/GC and filesystem-delete/GC races across separate database connections: no live reference is collected.
- Abort/crash simulation before transaction completion: no partial deletion.
- Repeat run: second collection is idempotent and deletes nothing further.
- Existing restore, save ordering, COW, and DELETEALL regression tests remain green.

Measure transaction duration, peak memory, and UI responsiveness on a representative world and a deliberately large filesystem. The existing 10,000-filesystem restore benchmark is not a GC performance measurement. Do not ship an automatic schedule or player-facing control until the worst-case transaction is shown to fit supported browsers with margin.

## Explicit exclusions and unresolved gates

- No bulk migration or snapshot rewrite.
- No pack compaction or partial-entry deletion.
- No reference counts.
- No cross-tab in-memory mutex or claim that per-node queues coordinate tabs.
- No quota-pressure-triggered or startup GC until performance and scheduling are separately approved.
- No change to `DB_VERSION` or object-store schema for this initial single-transaction design.
- `DELETEALL` and four direct catastrophic game-over database deletion callsites in `js/draw.js` are reset paths. All must close maintenance admission and drain admitted GC before requesting deletion; preserve the existing gameplay outcome.
- Cross-tab reset/maintenance coordination is not currently guaranteed. A pending `deleteDatabase()` waits for open connections, but that alone is not a durable cross-tab lease and does not prevent a later open from recreating the database. Keep GC unavailable to normal players and unscheduled until this is addressed or the cross-tab limitation is explicitly accepted and tested.

## Recommended implementation sequence

1. Complete the production-writer audit and define a same-realm maintenance/reset admission coordinator without changing current save ordering.
2. Implement a pure snapshot-reference scanner with exhaustive format/error tests.
3. Implement the single-transaction GC using cursor callbacks and injected database openers.
4. Add two-connection race/abort tests and run the full browser regression.
5. Benchmark a representative world and stress filesystem; if transaction duration or memory is unacceptable, stop and propose a resumable epoch design rather than weakening safety.
6. Keep invocation manual/maintenance-only until a separately approved scheduling policy exists.


## Production writer audit and pure scanner checkpoint

**Source audit: COMPLETE against current `main` at `ffde5218a1c0790a1f9954b0fe625c75c4f27445`.** This is a source-level audit, not a concurrency test.

- Every production write/delete affecting filesystem reachability uses `FileSystem.save()` or `FileSystem.delete()`. `save()` reaches `H2KContentRepository.commitPreparedBatchUnqueued()`, whose single readwrite transaction spans `filesystems`, `contents`, `contentIndex`, and `contentPacks`. `delete()` writes only `filesystems`. No other production writer to those four stores was found.
- `ArrayStorage.save()`, `saveMany()`, and `delete()` write only `arrays`. They check `H2K_PERSISTENCE_DISABLED` both before opening a transaction and again in its callback. Array records are not current content roots.
- The production filesystem-save call sites include terminal/file operations, SSH and authentication/session logs (including chained SSH hops), brute-force logs, log grooming, email read-state, compatibility setup, and world initialization/generation. They all call `FileSystem.save()`; no separate content-store write path was found.
- `DELETEALL` closes `H2K_PERSISTENCE_DISABLED` and `H2K_BRUTE_SAVE_DISABLED`, drains per-node filesystem persistence and the brute-force checkpoint promise, then requests database deletion.
- **Reset gap confirmed:** `js/draw.js` has four direct `indexedDB.deleteDatabase("VirtualFileSystemDB")` callsites (one world-destruction path and three player-death paths). They do not close admission, drain filesystem/GC work, or wait for deletion before reloading. All four must be routed through a shared reset barrier before GC can ship. Preserve their existing game-over outcomes and messages.
- IndexedDB conflict serialization remains the GC/save/delete correctness boundary. It does not solve cross-tab reset admission or prevent a later tab from reopening/recreating the database. Keep GC manual and unavailable to normal players until that separate limitation is addressed and tested.

**Pure scanner: IMPLEMENTED — AUTOMATED-VERIFIED (PR #60).** `js/computer/contentGcScanner.js` adds `H2KContentReferenceScanner.scanFilesystemSnapshots()`. It has no IndexedDB access and does not mutate snapshots. It validates inline legacy trees, v1 implicit legacy locators, v2 explicit legacy/pack locators, duplicate references, content-ID/locator/encoding consistency, and pack-entry uniqueness. It returns only reference metadata and live-ID/pack sets; it does not inspect payload records, index records, or delete anything. A focused Playwright suite covers valid and malformed shapes. No GC transaction or reset-coordinator runtime behavior is implemented.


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


## PR #62 implementation checkpoint — 2026-12-30

**Status: IMPLEMENTED — AUTOMATED-VERIFIED on draft PR #62; not merged.** Tested head: `fbbd51768cf512c8a9ad69f1b56388d2fcf85d25`. Full Playwright regression [run #565](https://github.com/Doomlazer/Hacker2000/actions/runs/52675371167) passed **35/35**. Seven GC E2E tests passed, covering legacy and packed live content, mixed-pack retention, stale content/index/pack sweeping, missing live-index repair, inline legacy roots, missing and malformed live-payload aborts, conflicting live-index abort, maintenance-barrier release, and idempotent second collection.

The implementation in `js/computer/contentGarbageCollector.js` acquires the same-tab maintenance barrier before opening IndexedDB and performs reference scanning, live payload/index validation, index repair, and sweeping in one readwrite transaction across all four stores. The index remains a cache rather than a root. A failed validation aborts the transaction before sweep changes can commit. No schema or migration changes, pack compaction, or automatic/player-facing invocation were added.

**Explicit verification limits:** deterministic two-connection save/GC and delete/GC race orderings have not been covered by dedicated tests. IndexedDB transaction-scope serialization is the design correctness boundary, but the orderings are not claimed as experimentally verified. No representative large-world GC transaction-duration, peak-memory, or UI-responsiveness benchmark has been completed. The existing 10,000-filesystem restore checks (2,343 ms and 3,873 ms) are restore measurements, not GC performance evidence. Keep GC developer-invoked only; do not schedule it or expose it to players. PR #62 remains draft pending review of these limitations.


**Merge status update (2026-12-30):** PR #62 was squash-merged after the 35/35 regression passed. Merge commit: `a628b62915fccbc84a99122a9b18aa85fd21b76a`. The concurrency and large-world GC performance gaps above remain explicitly unverified; the collector remains developer-invoked only.
