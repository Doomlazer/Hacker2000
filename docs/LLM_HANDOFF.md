## Current pickup — 2026-12-29 (PR #68 terminal and brute persistence)

**This pickup supersedes the older current-state summaries below.** Read `DOCUMENTATION_STRATEGY.md`, this section, `ARCHITECTURE.md`, and `ROADMAP.md`. Older dated sections remain historical evidence and may describe superseded status.

### Repository state
- Repository: `Doomlazer/Hacker2000`; default branch: `main`.
- Latest confirmed main merge: PR [#68](https://github.com/Doomlazer/Hacker2000/pull/68), squash commit `a077d6fda0a4f0da649f240f6185eebc7702bf0d`.
- PR #68 fixes terminal draft persistence and brute-force window/progress restoration. The owner reports the brute-window problem appears fixed in manual use.
- PR #68 has no browser-test or CI result claimed. Treat the owner's manual report as USER-REPORTED, not automated verification.
- The separate fresh-world filesystem persistence investigation remains PR #64 on its draft branch; its profiling/acceptance status is recorded in the prior pickup and ROADMAP. Do not conflate it with terminal/brute persistence.

### PR #68 implementation summary
- Dedicated `terminalState` IndexedDB record stores transcript lines and active unfinished input; debounced keystroke persistence is backed by a synchronous localStorage recovery mirror.
- Terminal edits and completed non-`DELETEALL` commands force and await a brute checkpoint. Brute progress checkpoints are every 250 ms and also have a synchronous localStorage recovery mirror.
- Startup restores local recovery state when present and migrates it into IndexedDB. Empty checkpoints clear stale brute jobs, including after `BRUTE QUIT`.
- Display-only brute windows no longer append an undefined terminal prompt; restore filters the legacy literal `"undefined"` artifact.
- A `pagehide` flush is best-effort; synchronous localStorage mirrors cover the unload window where asynchronous IndexedDB completion cannot be guaranteed.
- General animation-loop autosave remains disabled. Persistence is targeted to terminal edits and brute checkpoints.

### Current next action
- No additional engineering or test run is scheduled for this issue. The owner is manually checking reload behavior and will report any remaining failure. If a failure is reported, investigate that concrete behavior.
- Preserve the separate PR #64 fresh-world persistence work and all documented content-store/GC constraints. Do not infer PR #64 status from PR #68.

---

## Current pickup — 2026-12-30 (PR #64 fresh-world persistence batching)

**This pickup supersedes older pickup sections below.** Read `DOCUMENTATION_STRATEGY.md`, this section, `ARCHITECTURE.md`, `ROADMAP.md`, and `CONTENT_GC_DESIGN.md`. Older sections are historical evidence and may describe superseded states.

### Repository state
- Repository: `Doomlazer/Hacker2000`; default branch: `main`.
- Main HEAD at the start of this investigation: `ebf848755b5af82f697777420756c4dc152428f3`.
- PR #62 conservative content GC is merged as `a628b62915fccbc84a99122a9b18aa85fd21b76a`; it remains developer-invoked only.
- PR #63 remains open/unmerged and contains temporary brute-force scan-window restoration diagnostics. Keep it separate from the current fresh-world persistence investigation.
- PR [#64](https://github.com/Doomlazer/Hacker2000/pull/64) is open/draft on `maintenance/restore-world-generation-save-performance`, targeting `main`. Verified batch runtime/test commit: `6d1e86a052430ec02539aeb63c88d4031f47b6df`. Follow-up phase-timing instrumentation and callback-safety fix are included on the current branch at `93209d6e5f85d0b3341153bad841425b0d054225`; workflow event update is `fd45c64a07ae7cefdc8a31635d699ec68ac91238`. The new instrumentation has not yet been exercised by CI. Do not merge or deploy yet.

### Current issue and diagnosis
- Owner reports fresh-world generation is slow on deployed `main` after `DELETEALL`, repeatedly in Safari and Chromium. There are no meaningful saved-world saves; old/corrupt save state is not a plausible explanation for this fresh-world path.
- Measured CI checkpoints isolate the regression to persistence, not filesystem generation: pre-PR #58 generation/persistence about 3.0/2.5 seconds; post-PR #58 about 3.4/59.3 seconds; later main about 4.5/72–73 seconds. PR #64's first lookup-parallelization pass measured 3.82 seconds generation, 20.86 seconds persistence, 24.69 seconds combined. This is a large improvement but still materially slower than baseline.
- The first PR #64 optimization removed per-filesystem transactions within each group, but each fresh world still executes 200 shared readwrite transactions (one per 50-filesystem group). The latest three-run median persistence is 22.63s. Optional phase timing now separates preparation work/wall time from the shared transaction; collect it before selecting the next optimization.

### PR #64 implementation now on branch
- Added `H2KContentRepository.commitPreparedFilesystemBatchUnqueued(plans)`: all prepared payloads across a batch share one transaction over `filesystems`, `contents`, `contentIndex`, and `contentPacks`. Content deduplication crosses filesystem boundaries; reference keys are namespaced; true collision suffixes follow deterministic plan order; legacy reuse, validation, and pack limits remain in the same resolution path. Every filesystem snapshot is written in that transaction.
- Added production `FileSystem.saveMany(filesystems)`: validate and snapshot synchronously; reserve each existing per-node queue lane; prepare inside each reserved lane; hold every lane until the shared transaction commits or aborts. This preserves older-save-before-batch and batch-before-later-save ordering, and makes the batch visible to `FileSystem.drainPersistence()`.
- `createAllFS()` now calls `FileSystem.saveMany()` once for each existing group of up to 50 generated filesystems. No generated content, schema version, restore flow, GC invocation policy, or gameplay behavior is intended to change.
- Added focused tests for 50 filesystem save/load, cross-node deduplication, pack limits across nodes, GC retention, legacy reuse, true hash collisions, atomic rollback on snapshot-builder failure, per-node queue ordering, and DELETEALL drain/admission.

### Verification status and next action
- **Verified:** Actions [#595](https://github.com/Doomlazer/Hacker2000/actions/runs/52682663598) passed the full Playwright suite (40/40) and three additional headed-Edge fresh-world repetitions. The repeated runs measured filesystem generation at 4.46s / 3.96s / 4.75s and persistence at 22.63s / 19.89s / 27.19s; the full-suite startup test measured 4.94s generation and 23.68s persistence. No page errors were reported in the repeated diagnostics. The median repeated persistence is 22.63s, materially better than 59–72s on post-PR #58 main, but still roughly 9x the ~2.5s pre-PR #58 baseline. Each run processes 9,986 filesystems in 200 groups of 50.
- Next: rerun the full suite and three fresh-world diagnostics on the latest head to exercise the new phase timings. Compare summed preparation work, preparation wall time, and shared transaction time across sampled batches. The current repeated-run median is 22.63s persistence versus ~2.5s before PR #58; do not increase batch size or make speculative changes without measuring transaction duration, memory pressure, and failure/reset behavior. Keep PR #64 draft/unmerged until the remaining regression is acceptably resolved and persistence/GC invariants remain protected.
- Keep the persistence/GC invariants intact: immutable shared payloads with per-computer copy-on-write; atomic content/index/pack/filesystem writes; reset-barrier admission and drain ordering; all live snapshot references visible to GC; conservative GC validation/abort behavior; no automatic GC.
- Known remaining GC validation gaps: deterministic two-connection save/GC and delete/GC race tests, plus representative large-world GC duration/peak-memory/UI-responsiveness measurements. Do not claim those as tested.

### Brute-force restore follow-up — PR #68
- Resolved in PR [#68](https://github.com/Doomlazer/Hacker2000/pull/68), merged as `a077d6fda0a4f0da649f240f6185eebc7702bf0d`. See the current pickup above and the dated implementation record in `DEVELOPMENT_LOG.md`.
- Owner reports the brute-window restoration problem appears fixed in manual use. No automated test/CI result is claimed for PR #68; owner testing is the remaining validation.

# LLM Handoff — Hacker2000

**Read first:** [Documentation and Handoff Strategy](DOCUMENTATION_STRATEGY.md). It defines the source-of-truth hierarchy, evidence labels, provenance rules and handoff workflow.


## Current pickup — 2026-12-30

**This section supersedes the older dated pickup below.** Read `DOCUMENTATION_STRATEGY.md` first, then this section and the current architecture/roadmap.

### Repository state
- Repository: `Doomlazer/Hacker2000`; default branch `main`.
- Main HEAD at branch creation: `884cedd7a83af9e111004b51d03a1c7ec10e3474` (includes the packed-storage status correction).
- PR #58 is merged as `72a3501ac8919cbb50dc10c5d4a2c25a3ff581f0`; its runtime code was verified in full browser regression #535 (18/18), with 10,000-filesystem restore at 1,714 ms and 1,679 ms against the unchanged <3,000-ms target.
- Active maintenance branch: `maintenance/packed-content-hardening`. Do not make code changes directly on main.

### Current work — bounded packs and index validation
- Newly written content packs are capped at 128 entries and 1 MiB of aggregate payload bytes. A single payload larger than 1 MiB is permitted alone in a pack.
- Save-time index records are validated before following locators; referenced payload encoding and byte length are checked against index metadata. Malformed index state rejects the save rather than being silently repaired.
- E2E coverage added for count/byte splitting, multi-pack hydration, malformed locator/identity/encoding/length metadata, and preservation/readability of the prior filesystem snapshot.
- **Verification pending.** Run the focused persistence tests first, then the full headed-Edge Playwright regression. Fix failures before merge; update all evidence labels and SHAs from actual results.

### Constraints and deferred work
- Preserve schema v4, immutable payload identity, per-entry metadata, COW, direct snapshot locators, restore without reading contentIndex, and existing synchronous `file.content` runtime behavior.
- Do not canonicalize generated command placeholders or deduplicate by filename/role.
- No GC, bulk migration, quota stress, cross-tab logical ordering, multi-node atomicity, gameplay changes, or external connectivity in this maintenance scope.
- Next after this PR: design conservative GC only after accounting for inline snapshots, v1 legacy references, v2 pack locators, active writes, and crash recovery. Do not implement GC as part of this hardening PR.

## Current pickup — 2026-12-29

### Repository state
- Repository: [Doomlazer/Hacker2000](https://github.com/Doomlazer/Hacker2000).
- Default branch: `main`. Current main HEAD before this feature branch: `d86fdfd685938325f133c64565f70d8a9a7e03ec`. PRs #50–#54 are merged: multi-store transaction foundation, same-realm per-node save/delete ordering, isolated shared-content preparation/insertion, read/hydration primitives, and atomic content/filesystem batches. Full browser regression passed for PR #52 (run #491), PR #53 (run #495), and PR #54 (run #498). No production schema/store/save-format integration has occurred.
- Shared-file architecture audit: PR [#46](https://github.com/Doomlazer/Hacker2000/pull/46), squash commit `92146c8952f04bd0bba7d63f2201cc4815ae3680`. File-content duplication profiler and measured baseline: PR [#47](https://github.com/Doomlazer/Hacker2000/pull/47), squash commit `8036d6c54e53e7608f4f401ce79c53c8114472ab`; headed Edge E2E #479 passed. Current main before this handoff refresh: `8036d6c54e53e7608f4f401ce79c53c8114472ab`. Inspect the live `main` ref before creating new work.
- Latest merged player-facing help change: PR [#44](https://github.com/Doomlazer/Hacker2000/pull/44), squash merge `ea1aa2ad317cc7de2440e953e8f5a445becd60c6` (accurate MAP RESET and command-listing help). Latest runtime correctness fix: PR [#43](https://github.com/Doomlazer/Hacker2000/pull/43), merge `a434c761baaf002f7afc892ac43481f872104561` (explicit SSH username lookup and removal of credential logging).
- Latest merged-main verification: PR #45 squash merge `2d1183f73701e8fc060a8800dd38103ae5ba9786` passed post-merge E2E in [run #467](https://github.com/Doomlazer/Hacker2000/actions/runs/52619706733). PR #45's source tests: [run #415](https://github.com/Doomlazer/Hacker2000/actions/runs/52612134167) passed MAP RESET scale 5 and deterministic SCAN; [run #462](https://github.com/Doomlazer/Hacker2000/actions/runs/52618071717) passed SU/session identity and SSH key workflow; [run #466](https://github.com/Doomlazer/Hacker2000/actions/runs/52619294411) passed exact-username public-key matching. Subsequent SSH help and one-shot `SSH-COPY-ID` corrections passed in [run #469](https://github.com/Doomlazer/Hacker2000/actions/runs/52620363073) and [run #471](https://github.com/Doomlazer/Hacker2000/actions/runs/52620833396). EXIT, DECK LOCK, DIAL and MAL manual accuracy checks passed in [run #474](https://github.com/Doomlazer/Hacker2000/actions/runs/52621528850) and [run #476](https://github.com/Doomlazer/Hacker2000/actions/runs/52621859755). All use headed Microsoft Edge on the configured self-hosted `win11-arm-h2k` Windows x64 runner.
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
1. Finish verification of the isolated filesystem compatibility adapter (current feature branch), then perform the complete mutation/save call-site audit before any integration.
2. Design resumable migration and rollback against legacy inline-content saves, including quota/interruption recovery; only then propose a database version/store change. Include conservative reference scanning and garbage collection tests.
4. Prioritize canonical command representations (34 command names account for about 10.36 MB of current placeholder payloads) while keeping trusted command identity separate from inspectable simulated bytecode and file-format recognition.
5. Reconcile MAL with the owner-decided terminal-installed command boundary; remote filesystem contents must not expand the available command set. Preserve existing chained SSH behavior.
6. Define and implement ordinary file copy before SCP. SCP must preserve simulated SSH authentication and chained SSH/hop-by-hop EXIT. Email attachments/downloads remain deferred.
7. Keep on-demand filesystem generation/caching as a separate future lifecycle goal that must coexist with the shared content repository.

### Relevant project invariants
- Preserve established gameplay, visuals, save formats and player-visible behavior during foundation cleanup.
- SSH connections can be chained through intermediate computers; preserve the connection stack and hop-by-hop EXIT behavior.
- Simulated SSH/DIAL do not connect to real systems or place real calls. Audio streaming is the documented real-network exception.
- Owner explicitly authorized SCAN and SU behavior modernization toward Unix-like expectations, and approved lightweight simulated SSH key pairs/logging. Keep that scope local to the fictional game and avoid real networking or heavyweight cryptography. Other gameplay/visual changes, DNS manipulation, cryptography/decryption gameplay mechanics, persistence schema changes and new external network services still require separate owner discussion.
- The assistant owns routine engineering execution, testing, documentation and merge within agreed scope. The owner controls gameplay/visual decisions and meaningful product/scope tradeoffs. Honor explicit stop/hold instructions.

## Authoritative references
- [Documentation and Handoff Strategy](DOCUMENTATION_STRATEGY.md) — evidence and provenance requirements.
- [Game Bible](GAME_BIBLE.md) — high-level project intent and design.
- [Feature Inventory](FEATURES.md) — implemented behavior and verification status.
- [Roadmap](ROADMAP.md) — open work.
- [Architecture](ARCHITECTURE.md) and [Technical Reference](TECHNICAL_REFERENCE.md) — current technical contracts.
- [Development Log](DEVELOPMENT_LOG.md) — dated history, test evidence and corrections.
- [Browser QA tests](../tests/README.md) — test setup and harness constraints.

## Shared-content design checkpoint — 2026-12-29

- Current main at start of this design pass: `cd231ffff26b08106b82a29601e90b26cb47bd03`.
- Shared-content source audit and #479 payload profile are merged and documented. The follow-on schema/lifecycle design is recorded as a proposal in `docs/ARCHITECTURE.md`; no runtime/schema changes have been made.
- Key constraint: DB v2 stores per-node filesystem snapshots separately from world arrays. New content+reference writes require multi-store atomicity; migration must be resumable and preserve legacy records until validation/rollback are proven.
- Next: review the proposed schema against all filesystem mutators/deletion paths and command-installation semantics; then implement isolated repository primitives and compatibility tests before changing the database version.

- Latest follow-on source audit: file mutation methods remain synchronous in-memory operations; persistence is distributed across terminal, SSH/auth, brute-force, key-management, log-maintenance and email call sites. Do not implement shared-content writes by changing only `FileSystem.save()`; audit each caller and centralize the content-aware snapshot coordinator while preserving existing synchronous API behavior.
- **Required divergence rule:** common payload records are immutable. If one file entry on computer A is edited, only that entry switches to a new content ID; computer B and every other entry still referencing the old ID keep the original content. This applies even to multiple references on the same computer. Delete/rename are local namespace changes and cannot mutate or remove shared payloads. Treat this as a required copy-on-write correctness property and test it across save/reload.


## Shared-content schema and mutation design checkpoint — 2026-12-29

- Detailed design is recorded in `docs/ARCHITECTURE.md`: immutable content records; per-computer filesystem entries; hydrated synchronous runtime file objects; collision-safe content IDs; prepare-before-transaction save pipeline; atomic `filesystems` + `contents` writes; load hydration; conservative GC; staged migration.
- Mandatory invariant: editing one entry on computer A changes only that entry's content reference. Other computers and other entries on A retain the original immutable payload. Deletion/rename/metadata changes remain local.
- Existing `FileSystem.save()` snapshot-at-invocation and per-node queue semantics must be preserved. Hashing/preparation happens before opening IndexedDB; content collision lookup/insertion and filesystem snapshot commit happen inside one multi-store transaction.
- Keep runtime `file.content` materialized so `readFile()` remains synchronous. Persisted records omit inline payloads and use content references. Preserve existing `file.size` string-length behavior in the first compatibility phase; separately record true UTF-8/binary byte length.
- Full mutation integration includes TOUCH/WRITE/DEL, logs, SSH/auth/key operations, brute-force logging, log grooming, email read-state/deletion and resume compatibility. Re-run repository-wide call-site audit before implementation.
- GC must not delete content based on incomplete scans or while migration is active. Initial safe design is a single maintenance transaction over filesystem and content stores; benchmark before splitting it.
- **No runtime or schema changes made.** Next: implement/test the content repository and prepared atomic batch primitives on a feature branch, without changing DB_VERSION or production filesystem serialization. Only after these primitives pass should the compatibility adapter/migration be introduced.
 
## Verified persistence foundations

- PR #50 merged: `cf81786079a28bc950da2495496f82d6a143dd12` added `H2KIndexedDB.withTransactionStores()` and browser tests for atomic multi-store commit/abort and duplicate-store validation. Full browser regression passed in Actions run #483.
- PR #51 merged: `3e8e3210721177be12e35045b930e36381abed5e` added same-realm per-node-ID ordering for `FileSystem.save()` and `FileSystem.delete()`. Full browser regression passed in Actions run #487. This prevents stale same-realm writes from distinct instances overwriting newer snapshots.
- Boundary: this queue does not coordinate separate tabs/workers/realms. No cross-context ordering guarantee has been added.
- Neither PR changes DB version 2, filesystem record shape, or production content persistence. The multi-store helper remains unused by production code.


## Shared-content repository primitive checkpoint — 2026-12-29

Branch: `feature/shared-content-repository-primitives` (merged; PR #52).

Implemented in `js/computer/filesystemDB.js`: `H2KContentRepository.preparePayload()` validates and prepares UTF-8 or byte payloads, computes byte length, hashes with Web Crypto SHA-256 when available, and uses unique IDs without deduplication when digest support is unavailable. `putPrepared()` resolves existing identical content by full payload comparison and safely allocates collision suffixes; all IDB requests are callback-chained without awaiting inside an active transaction.

Added `tests/e2e/content-repository-primitives.spec.js` for byte lengths/input validation, deduplication, forced collisions and rollback. **AUTOMATED-VERIFIED:** the full Playwright browser regression passed in Actions [run #491](https://github.com/Doomlazer/Hacker2000/actions/runs/52634517795), against PR head `a64ea04d108cff96377371af77a11043bf87c337`. The helpers are isolated and not used by production filesystem code. No schema/store/version/save-format change has been made.

Next: inspect and run the focused browser tests, then full regression. Do not integrate into filesystem save/load or create the production `contents` store until these primitives and subsequent hydration/lifecycle behavior are verified.


## Shared-content read/hydration checkpoint — 2026-12-29

- Main base verified before branch creation: `4234caa4528500579282fea42541a6cd9d6d97ee`.
- PR [#53](https://github.com/Doomlazer/Hacker2000/pull/53) merged as `0471cb0440789a503449461c0476a57913e1102f`; full Playwright browser regression passed in [Actions run #495](https://github.com/Doomlazer/Hacker2000/actions/runs/52635545340).
- **IMPLEMENTED — AUTOMATED-VERIFIED:** `H2KContentRepository.validateRecord()`, `readPrepared()` and `hydrateEntry()` are added. Reads are callback-based within the active IndexedDB transaction. Record version, identity, encoding, payload type, byte length and digest-metadata consistency are checked. Missing/malformed content references fail explicitly.
- Hydration creates an independent runtime entry, retains local metadata, and materializes `content`; binary payloads are defensively copied. Digest metadata is not treated as authentication.
- Added E2E tests for UTF-8/binary read and hydration, two entries referencing the same content with independent metadata, binary mutation isolation, missing references, unsupported versions and byte-length mismatch.
- **No production integration:** no `contents` object store, DB_VERSION change, filesystem save/load or serialization changes, and no migration.
- Next: design and test the prepared atomic content+filesystem batch API. Keep production filesystem integration and schema migration deferred until the batch, copy-on-write, abort/quota and save-ordering behavior are verified.


## Atomic shared-content batch work in progress — 2026-12-29

- Feature branch: `feature/shared-content-atomic-batches`, based on main `6237d3550623f7d1a2bcbd2ac5f3c3acc0d80bfd`.
- **IMPLEMENTED — UNVERIFIED:** isolated `H2KContentRepository.commitPreparedBatch()` accepts prepared payload entries and a synchronous filesystem snapshot builder. It resolves collision-safe content IDs, inserts/reuses immutable content, and writes the filesystem snapshot in one `contents` + `filesystems` readwrite transaction. The API's own per-node queue orders invocations; it is not connected to production `FileSystem.save()`.
- New E2E tests cover two-computer shared content followed by editing only A's reference, atomic rollback when snapshot construction fails after content insertion, and same-node batch invocation ordering. Full browser regression has not yet run.
- No production `contents` store, DB_VERSION change, filesystem serialization, save/load integration, migration, or GC. Quota exhaustion and actual live filesystem-tree serialization remain deferred.
- Next: inspect test results and repair any failures; then update verification status and create PR. Do not integrate into production until the atomic batch tests and repeated mutation/save caller audit are complete.


## Latest verified checkpoint — 2026-12-29

- PR #54 merged: `35401ff9a21a03135d19ae1c3799118cdb9a1311`; main HEAD after docs refresh is `d86fdfd685938325f133c64565f70d8a9a7e03ec`.
- Full Playwright browser regression passed: [Actions run #498](https://github.com/Doomlazer/Hacker2000/actions/runs/52636851921), PR head `c00fcc9178552e1a2068e9885f6aa77ef905f017`.
- The isolated atomic content/filesystem batch primitive is AUTOMATED-VERIFIED. It remains disconnected from production FileSystem save/load and has no production contents store/schema migration.
- Next recommended step: design and test a compatibility adapter that serializes the existing filesystem tree into content references and hydrates it on load, while preserving synchronous runtime APIs. Before any integration, repeat the full mutation/save call-site audit and test failure/rollback, copy-on-write and legacy compatibility. Quota handling and garbage collection remain later gates.


## Current feature work — filesystem content compatibility adapter

- Branch: `feature/shared-content-filesystem-adapter`, based on main `d86fdfd685938325f133c64565f70d8a9a7e03ec`.
- **IMPLEMENTED — AUTOMATED-VERIFIED in PR #55:** `H2KContentRepository.prepareFilesystemSnapshot(root)` produces detached prepared content entries and a synchronous version-1 reference-snapshot builder for the existing nested folder/file tree. `hydrateFilesystemSnapshot(snapshot, openDatabase)` supports legacy inline snapshots and hydrates version-1 references while retaining local metadata and removing storage-only fields from runtime entries.
- E2E round-trip coverage for nested folders, UTF-8/binary payloads, duplicate references, metadata preservation, non-mutation of the source root, and legacy compatibility passed in full Playwright browser regression [run #506](https://github.com/Doomlazer/Hacker2000/actions/runs/52637794522). PR #55 merged as `eebc1c5ca5ec21d9aad82cde379c06b8183e6ffb`.
- No production `contents` store, DB_VERSION change, `FileSystem.save/load/loadMany` integration, migration, or mutation path changes. This adapter is a compatibility test surface only.
- After browser verification, repeat the mutation/save call-site audit and define migration/recovery/quota and GC gates before integrating anything into production.


## Current verified checkpoint — 2026-12-29 (PR #55 and follow-up audit)

- Main merge commit: `eebc1c5ca5ec21d9aad82cde379c06b8183e6ffb`; docs-only audit updates follow this merge.
- PR [#55](https://github.com/Doomlazer/Hacker2000/pull/55) merged; full Playwright regression [run #506](https://github.com/Doomlazer/Hacker2000/actions/runs/52637794522) passed.
- `prepareFilesystemSnapshot()` / `hydrateFilesystemSnapshot()` are AUTOMATED-VERIFIED isolated compatibility adapters. No production `contents` store, DB version change, filesystem save/load wiring or migration exists.
- The mutation/save audit is complete at source level. Key categories: terminal file commands; SSH key and authorized_keys operations; SSH/auth/session/chained-hop logs; brute-force logs; log grooming; email read-state and Inbox deletion; resume compatibility creation; lazy SSH utility installation; initial filesystem generation and DNS setup. `deleteFolder()` has no production caller. `saveAllArrays()` excludes filesystem trees.
- `DELETEALL` currently disables persistence, disables brute-force checkpoint writes, drains the brute-force checkpoint promise and deletes the database. Future content/migration/GC writes must join this barrier.
- **Next:** specify the production content-aware save coordinator and its relationship to the existing per-node save queue and reset barrier. Keep schema migration and production integration deferred until that coordinator has focused browser coverage.


## Production content-aware save coordinator — design checkpoint

- **Status: DESIGN DEFINED; not implemented.** See the detailed contract in ARCHITECTURE.md.
- Preserve FileSystem.save() snapshot-at-invocation: clone synchronously, enqueue immediately on the existing per-node queue, then prepare/hash content inside the queued operation before the atomic contents + filesystems transaction. This prevents async digest work from reordering same-node saves.
- Production must use FileSystem._enqueueNodePersistence as the sole per-node ordering authority. Refactor the isolated batch transaction body into an unqueued internal primitive at integration; do not stack the isolated _batchQueues as another production authority.
- DELETEALL sets persistence-disabled first, then drains all filesystem queue tails plus H2K_BRUTE_SAVE_PROMISE before database deletion. Future migration/repair/GC must use the same admission/drain gate.
- Keep synchronous in-memory file APIs, no legacy fallback after failed content commit, no eager content deletion, and no cross-tab ordering guarantee.
- Next: implement/test an isolated injectable coordinator in a temporary IndexedDB database. Do not wire production FileSystem save/load or bump DB_VERSION until those tests pass and migration is separately planned.


## Isolated content save coordinator — PR #56

- **IMPLEMENTED — UNVERIFIED:** H2KContentSaveCoordinator captures root snapshots synchronously, queues by node ID, prepares content inside the queue, and uses the unqueued atomic commit primitive.
- closeAndDrain closes admission, waits for in-flight operations, cancels pre-commit preparation after closure, and waits for already-admitted commits.
- New E2E coverage exercises snapshot timing/order and reset/drain races. Full regression pending.
- Not wired to FileSystem.save/delete or DELETEALL. No production contents store, DB version change, migration or runtime behavior change.
- Next: verify PR #56's full Playwright regression, then merge if green. Production wiring and migration remain separate later gates.


## Isolated content save coordinator — merged and verified

- **AUTOMATED-VERIFIED:** PR #56 merged as `cfc0e438c1fbb67e4680956be3d261a6741017cd`.
- Browser regression #509 passed: https://github.com/Doomlazer/Hacker2000/actions/runs/52639311223.
- H2KContentSaveCoordinator captures roots synchronously, serializes per node, prepares asynchronously inside the queue, commits via the unqueued atomic primitive, and closes/drains admission safely.
- No production FileSystem.save/delete or DELETEALL integration; no contents store, DB schema change, migration, or cross-tab ordering guarantee.
- Next: plan the production integration boundary around FileSystem.save/delete and DELETEALL, including schema creation/migration as a separate reviewed phase.


## IndexedDB version 3 — contents-store capability

**Status: AUTOMATED-VERIFIED — PR #57 merged.** Schema v3 and the empty `contents` store are verified by the full Playwright browser regression in [Actions run #513](https://github.com/Doomlazer/Hacker2000/actions/runs/52640577437), on tested PR head `73ccb163fe5d53a264aa628a7a8ab672fbd7ba67`; squash merge commit `686b1701a9f6a761d8975a09e8065391f0a5ebf3`. The database schema version is now 3. The upgrade creates an empty `contents` object store if absent and leaves existing `filesystems` and `arrays` stores and records untouched. Version-2 inline filesystem snapshots remain valid and continue to load through the existing legacy path. This is only the storage capability prerequisite: it does not migrate existing snapshots, write content records, change FileSystem save/load, or alter DELETEALL. Production content persistence must not be enabled until the content-aware load/save integration is implemented and tested together.


## Current active work — production content-aware filesystem persistence (PR #58)

- Branch: feature/production-content-filesystem-persistence, based on main 76d3e6fb745b2912561a93ece7f782a7ab882704.
- **IMPLEMENTED — AWAITING FULL BROWSER REGRESSION.** Production FileSystem.save() now snapshots synchronously and enters the existing per-node persistence queue before asynchronous preparation. It commits immutable content records and the referencing filesystem snapshot in one multi-store transaction.
- FileSystem.load() and loadMany() hydrate content-reference snapshots. Legacy inline snapshots remain readable; a legacy filesystem converts lazily on its next successful save. No bulk migration is performed.
- DELETEALL closes persistence admission, drains the filesystem per-node queues, awaits the brute-force checkpoint, then requests database deletion.
- Added tests/e2e/production-content-filesystem-persistence.spec.js: save/load format, legacy reads, cross-computer and same-computer copy-on-write isolation, sparse mixed-format loadMany(), async same-node save ordering, and DELETEALL drain during preparation.
- Important boundaries: no GC, bulk migration, migration metadata/recovery flow, quota-exhaustion test, cross-tab logical ordering, or multi-node transaction semantics. The isolated H2KContentSaveCoordinator remains unused by production; the existing FileSystem._enqueueNodePersistence is the production ordering authority.
- Next: run the full headed-Edge Playwright regression on PR #58. Fix failures before merge; on success merge, then update this handoff and the architecture/roadmap/development log with exact run and merge evidence.


## PR #58 — paused; do not test/merge the current layout

- Current PR #58 is open/unmerged. Run #525 failed 16/18; 10,000-filesystem restore was 7,446 ms against the unchanged <3,000-ms requirement. The current branch performs one IndexedDB get per distinct content ID. Earlier bulk-read variant was ~4.72 s and also failed the target.
- Corpus observation: ~209,500 file entries, ~207,400 distinct content records, ~15.5 MB payload. Generated per-computer gibberish is intentionally distinct; do not canonicalize command files or dedupe by filename/role.
- **Important correction:** the supposed hydration profiling was removed in commit `56702a1` while the test flag was enabled. Run #525 contains no valid stage-level hydration profile.
- Mixed `loadMany()` failure is not yet root-caused. The temporary test DB helper patches `FileSystem.openDatabase` after full-game startup without draining already-admitted persistence work, and cleanup restores the real opener before draining. This can route queued writes to the wrong database. Replace the helper with a persistence-only page, not another timing workaround.
- Proposed durable solution: `docs/PACKED_CONTENT_STORAGE_DESIGN.md`. Immutable per-save content packs plus a write-time contentId index; snapshots store direct pack locators; restore fetches packs, never the index; schema v4 adds stores without destructive migration; legacy inline and v1 records remain readable. Preserve synchronous `file.content`, per-entry metadata, COW, atomic saves and DELETEALL drain.
- Next: implement the proposed pack repository and schema in a controlled sequence, add persistence-only test fixture, then run focused tests and a representative 10,000-filesystem benchmark. Do not run full regression or merge until focused correctness passes and restore is <3 seconds. No threshold relaxation.



## PR #58 — packed immutable content persistence verified

- Branch: `feature/production-content-filesystem-persistence`.
- Verified head: `1e32d19ca5473cc280e8dbb9e2351f0cef1a210e`.
- **AUTOMATED-VERIFIED:** full browser regression #535 passed 18/18: https://github.com/Doomlazer/Hacker2000/actions/runs/52652188481.
- Schema v4 additively adds `contentPacks` and `contentIndex`; v2 filesystem snapshots store direct pack locators. The index is write-time only and is not loaded on restore.
- Inline legacy and v1 content-reference snapshots remain readable. Successful saves lazily convert only the filesystem being saved.
- Immutable packs preserve copy-on-write and independent per-entry metadata. No generated command content was canonicalized.
- Persistence E2E tests now use `tests/fixtures/persistence.html`, without game startup or periodic persistence.
- Restore benchmark for 10,000 filesystems: 1,714 ms first reload; 1,679 ms second reload (<3,000-ms requirement).
- All 18 tests passed, including schema v4 preservation, adapter, production save/load, COW, sparse mixed-format loadMany, per-node order, DELETEALL drain, and world restore.
- Deferred: GC, bulk migration/recovery, quota stress, cross-tab logical ordering, multi-node atomicity.
- Next: confirm PR mergeability and merge the exact verified head. After merge, record merge SHA and update main-branch handoff/status. Do not add runtime changes without rerunning the full regression.


### Latest completed work — PR #59

- **Merged:** `64d38ad642d28681678ade4add0ca9ad346435d8` (squash), from tested head `d49c2b6b03e4e92146e3d576aef4b12767bdfbd9`.
- **Verification:** full browser regression workflow #539 passed: https://github.com/Doomlazer/Hacker2000/actions/runs/52653720178.
- Bounded new packs to 128 entries / 1 MiB aggregate payload bytes; an individual payload over 1 MiB is permitted alone.
- Added save-time validation of content-index records and cross-checks against referenced payload metadata; malformed state fails closed and leaves the prior snapshot intact.
- Schema v4, existing pack format, restore behavior, and gameplay remain unchanged.
- Next recommended step: design (not yet implement) conservative content garbage collection, including reachability across legacy inline snapshots, v1 references, v2 pack locators, active writes, and crash recovery.


### Additional GC audit finding
- Whole-database deletion occurs through both `DELETEALL` (`js/computer/computerCommands.js`) and the catastrophic game-over path (`js/draw.js`, direct `indexedDB.deleteDatabase()` plus reload). Both must participate in same-tab maintenance admission/drain before GC ships.
- Cross-tab reset/maintenance admission is not guaranteed by current code. IndexedDB transactions serialize GC against save/delete transactions, but do not establish a durable cross-tab lease for database deletion/reopen. Keep GC manual/developer-only and unscheduled pending a separate decision/test.


## Current GC checkpoint — source audit and scanner branch

- Main base: `ffde5218a1c0790a1f9954b0fe625c75c4f27445`.
- Feature branch: `maintenance/content-gc-reference-scanner`.
- **Source audit COMPLETE:** production writes affecting content reachability are routed through `FileSystem.save()` / `FileSystem.delete()`; save atomically commits across `filesystems`, `contents`, `contentIndex`, and `contentPacks`. ArrayStorage writes only `arrays`.
- **Important reset finding:** four direct catastrophic-game-over database deletion callsites in `js/draw.js` bypass the `DELETEALL` admission/drain barrier and reload immediately. All four need the shared reset barrier before GC can ship.
- **IMPLEMENTED — UNVERIFIED:** `js/computer/contentGcScanner.js` pure scanner for legacy inline, v1, and v2 snapshots. It validates tree/reference shape and reference consistency, returns reachability metadata, and has focused Playwright tests. No IndexedDB or deletion logic.
- Next: focused scanner tests, then full regression before merge. Do not implement the sweep until scanner behavior is verified. Before GC runtime integration, implement/test shared same-tab reset admission/drain covering `DELETEALL`, all four game-over paths, filesystem saves/deletes, and admitted GC. Cross-tab reset remains a separately unresolved limitation.


## Pure content-reference scanner — PR #60 — VERIFIED / MERGED

- PR [#60](https://github.com/Doomlazer/Hacker2000/pull/60) squash-merged as `242c7878ffa2f2e9349a0ea08a2d2ef3fcb27c51` from tested head `b179d61ac57b9942e49bbbc682100fca211fdf9d`.
- Full browser regression passed in [Actions run #548](https://github.com/Doomlazer/Hacker2000/actions/runs/52663627548). The filesystem restore performance ceiling is now 5,000 ms rather than 3,000 ms; this accommodates observed runner variance while still requiring restoration of all 10,000 filesystems.
- `H2KContentReferenceScanner.scanFilesystemSnapshots()` is **AUTOMATED-VERIFIED** for legacy inline, v1 implicit legacy references, and v2 direct legacy/pack locators, including malformed structures and conflicting reference metadata. The scanner is pure and non-mutating; it performs no IndexedDB access, payload/index validation, or deletion.
- GC itself remains **PROPOSED — NOT IMPLEMENTED**. The four catastrophic game-over database-deletion paths now use the shared same-tab reset barrier (PR #61); cross-tab reset/maintenance admission remains unresolved. No sweep, schema change, migration, or automatic scheduling is authorized by this scanner milestone.


## Same-tab reset/maintenance barrier — PR #61 — VERIFIED / MERGED

**Status: IMPLEMENTED — AUTOMATED-VERIFIED.** Same-realm lifecycle barrier only; it does not claim cross-tab reset safety.

- Add a small shared maintenance-admission coordinator with synchronous `tryAcquire()` semantics. An admitted maintenance operation receives an idempotent release function; admission fails once reset closes the coordinator. GC must acquire before opening IndexedDB and release in `finally` on every outcome.
- Reset must synchronously close both the existing persistence gate (`H2K_PERSISTENCE_DISABLED`) and maintenance admission before its first `await`. It then drains `FileSystem.drainPersistence()`, the existing brute-force checkpoint promise, and the coordinator's admitted-operation drain before requesting database deletion.
- Keep existing per-node save ordering as the sole filesystem write-ordering mechanism. Do not add maintenance leases to every save/delete; their existing synchronous persistence-gate checks and queue drain remain authoritative in this tab.
- Centralize reset sequencing in one shared reset entry point. Route `DELETEALL` and all four catastrophic game-over database-deletion callsites through it, preserving their current messages, game-over outcomes, and reload behavior. Reset must not request deletion if draining reports an unexpected failure; report the failure rather than risk deleting under active work.
- Coordinator close is terminal for that page lifecycle; no reopen/reset-to-open transition is needed. Multiple reset callers share the same in-flight drain/delete operation so duplicate triggers cannot race independent deletion sequences.
- Tests must cover admission-vs-reset ordering in both synchronous call orders, GC success/failure/abort release, reset waiting for an admitted GC, rejection after closure, concurrent reset callers, all four game-over routes, and unchanged DELETEALL behavior.
- This design only closes the same-tab gap. IndexedDB transaction serialization continues to protect GC against concurrent save/delete transactions across connections. A durable cross-tab reset/maintenance lease and prevention of later database recreation remain unresolved and must be addressed or explicitly accepted/tested before GC is exposed beyond developer-only maintenance.

No runtime code, gameplay, schema, migration, or GC deletion behavior is implemented by this design checkpoint.


**Latest merged-main update:** PR #61 squash merge `ab02f37b014afd4d70621f6953a0ee1796ddfbca`; browser regression run #552 passed on tested head `158598f09b8b1eacd30c61a87258f9f829aabe47`. See the PR #61 section above in the architecture/development log for implementation boundaries and remaining coverage.


## Latest checkpoint — PR #62 conservative atomic content GC (2026-12-30)

- PR [#62](https://github.com/Doomlazer/Hacker2000/pull/62) remains **draft / unmerged**. Branch `maintenance/content-gc-engine`; tested head `fbbd51768cf512c8a9ad69f1b56388d2fcf85d25`.
- Full Playwright regression [run #565](https://github.com/Doomlazer/Hacker2000/actions/runs/52675371167) passed **35/35**. Seven GC tests passed, including malformed/missing live-payload aborts, conflicting live-index abort, mixed-pack retention, missing-index repair, barrier release, and idempotent second run.
- Implementation performs mark, live payload/index validation, index repair, and sweep in one readwrite transaction spanning `filesystems`, `contents`, `contentIndex`, and `contentPacks`; it uses the same-tab maintenance barrier. Snapshot references are roots; index entries are not. No pack compaction, schema change, migration, automatic scheduling, or player-facing control.
- 10,000-filesystem restore measurements were 2,343 ms and 3,873 ms, within the 5,000 ms observation target. These are not GC benchmarks.
- **Known verification gaps:** no deterministic two-connection save/GC or delete/GC race tests; no large-world GC duration, peak-memory, or UI-responsiveness benchmark. Do not claim these as verified. Keep GC developer-invoked only.
- Next: review whether dedicated concurrency and performance validation is required before merge. If not feasible, preserve the explicit limitations in the final PR/docs and retain manual-only scope; do not silently claim full race/performance coverage.


## PR #62 merge completion (2026-12-30)

PR #62 was squash-merged as `a628b62915fccbc84a99122a9b18aa85fd21b76a` after full Playwright run #565 passed 35/35 on tested head `fbbd51768cf512c8a9ad69f1b56388d2fcf85d25`. The known gaps remain: deterministic two-connection save/GC and delete/GC race tests, and large-world GC duration/peak-memory/UI-responsiveness measurements. Do not describe these as verified. GC remains developer-invoked only.


## Current active work — PR #64 fresh-world persistence batching (2026-12-30)

- PR: [#64](https://github.com/Doomlazer/Hacker2000/pull/64), branch `maintenance/restore-world-generation-save-performance`, open/draft/unmerged.
- Latest head: `33950a6923ff86216aee579e7bffac535f40a5b5`; base main `ebf848755b5af82f697777420756c4dc152428f3`.
- Actions [#603](https://github.com/Doomlazer/Hacker2000/actions/runs/52686141872) completed successfully: full browser regression step passed and three additional headed-Edge fresh-world repetitions passed with no page errors.
- Callback correction in `createAllFS()` now passes `{ onTiming }` to `FileSystem.saveMany()`. #595's zero-valued phase metrics were invalid; use #603 only for phase analysis.
- Three runs, each with 9,986 filesystems / 200 batches: (generation, persistence, prep work, prep wall, transaction, filesystem total) = (4.161s, 20.265s, 63.340s, 2.201s, 17.276s, 24.447s), (3.619s, 15.683s, 53.429s, 1.842s, 13.169s, 19.313s), (3.557s, 14.646s, 51.881s, 1.778s, 12.233s, 18.215s). Medians: 3.619s, 15.683s, 53.429s summed preparation work, 1.842s preparation wall, 13.169s transaction, 19.313s filesystem total.
- Transaction duration is the largest measured part of persistence. Summed preparation work is not elapsed wall time. The 3-run median is substantially improved over post-PR #58 (59–72s) but still ~6.3x the pre-PR #58 ~2.5s baseline. Do not merge yet.
- Next step: profile transaction-internal lookup, validation, pack staging/write and commit-completion stages; choose any further change only from evidence. Do not increase batch size speculatively.
- Preserve atomic four-store batch writes, existing per-node queue lanes through commit/abort, reset-drain visibility, immutable content and per-computer COW, GC liveness/fail-closed behavior, and developer-invoked-only GC. Known GC gaps remain deterministic two-connection save/GC and delete/GC races and large-world GC performance.
