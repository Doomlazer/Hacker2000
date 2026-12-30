# Packed immutable content storage — design checkpoint

**Status: IMPLEMENTED — AUTOMATED-VERIFIED in merged PR #58.** This document preserves the original design rationale and verification gates; the implementation outcome and measured results are recorded at the end. No test threshold was relaxed.

## Why the current layout is not acceptable

The current production reference format stores each unique payload as an individual record in the `contents` object store. The 10,000-filesystem restore corpus has approximately 209,500 file entries, 207,400 distinct content records, and about 15.5 MB of payload data. The content records are mostly distinct: generated computer files, including command placeholders, contain per-computer random gibberish. They must not be canonicalized or deduplicated by filename or command role.

The latest PR #58 head performs one `contents.get(contentId)` request per distinct payload during hydration. Run #525 measured first filesystem restore at 7,446 ms (target: under 3,000 ms) and failed the mixed-format `loadMany()` test. The earlier `getAll()` + `getAllKeys()` approach was faster (about 4.72 seconds in run #524) but still failed the 3-second limit. Neither retrieval variant is an acceptable final design.

The profiling claim made around head `56702a1` was incorrect: that commit removed the profile instrumentation while setting the test flag, so run #525 did not produce the promised hydration-stage profile. Do not treat that run as having measured hydration sub-stages.

## Recommended storage model

Keep immutable payload identity separate from filesystem-entry metadata, but store payload bytes in immutable **packs** rather than one IndexedDB record per payload.

Schema v4 adds two object stores while retaining the existing `contents` store for compatibility:

- `contentPacks`: immutable pack records. A pack contains a bounded list of payload entries and their encoding/length metadata. The natural initial packing unit is the set of newly unique payloads prepared by one successful filesystem save. Existing payloads are reused rather than copied into each new pack.
- `contentIndex`: write-time lookup from immutable `contentId` to its storage location and integrity metadata. A location is either a legacy individual `contents` record or a `contentPacks` record plus entry index.

The index is **not read during world restore**. It exists to support deduplication and collision resolution when saving. Runtime filesystem snapshots carry the resolved immutable locator directly, so hydration does not need 207,000 index lookups.

A version-2 reference snapshot file entry carries:
- `contentId`: immutable payload identity (not filename, path, owner, or computer identity);
- `contentEncoding`;
- a storage locator: legacy-record ID, or pack ID plus entry index.

Per-entry path, name, owner, permissions, attributes, and other mutable metadata remain in the filesystem snapshot and are never moved into a shared pack.

Packs are immutable after insertion. A changed file entry receives a new content identity and locator; every other entry and computer continues to reference the old immutable payload. Duplicate entries may share one payload locator while retaining independent metadata. Rename and delete remain local namespace operations.

## Save and deduplication transaction

Preserve the existing production ordering contract:

1. `FileSystem.save()` synchronously checks the persistence gate, captures a detached root, and immediately enters the existing per-node persistence queue.
2. Inside that queue lane, prepare payload hashes and byte lengths. Do not perform asynchronous preparation before queue admission.
3. Open one readwrite transaction covering `filesystems`, `contentIndex`, `contentPacks`, and legacy `contents` lookups as needed.
4. Resolve each unique prepared payload against the index. For an index hit, read its referenced payload and compare the full payload before reusing it; digest metadata alone is not proof of equality. If there is no index hit, check the legacy `contents` record for compatibility and reuse it when identical. Preserve the existing collision-suffix behavior for unequal payloads sharing a candidate ID.
5. Deduplicate equal payloads within the current save batch. Collect only genuinely new payloads into one new immutable pack. Insert the pack and its index mappings, then build the filesystem snapshot with final locators.
6. Write the filesystem snapshot in the same transaction. Resolve the save promise only on transaction completion. Any preparation, lookup, insertion, quota, or abort failure leaves the previous filesystem snapshot intact.

The existing per-node queue remains the sole production ordering authority. Do not introduce a second production queue. Different node IDs may prepare concurrently; IndexedDB transaction scheduling provides store-level serialization. Cross-tab logical invocation ordering remains explicitly unsupported.

## Restore path

1. Read filesystem snapshots and keys using the existing bulk filesystem-store read; preserve sparse requested-node mapping and requested order.
2. Support all three on-disk forms: legacy inline snapshots, current version-1 content references in `contents`, and proposed version-2 references with pack locators.
3. Walk selected snapshots once, collecting unique pack IDs and legacy content IDs while retaining direct references to each file entry.
4. Fetch each required pack once in a single readonly transaction (and fetch legacy content records only for version-1 references). Do not load `contentIndex` during restore.
5. Validate pack version, locator bounds, content ID, encoding, and byte length. Hydrate each file's synchronous `content` field before returning the FileSystem objects.
6. Strings may be shared because they are immutable. Binary payloads must be copied per filesystem entry so mutation of one hydrated entry cannot mutate another entry or the stored pack.

With approximately 20 unique payloads per computer, the initial expected order of magnitude is roughly 10,000 pack records rather than 207,000 payload records. This is a design target, not a performance claim: the 3-second restore limit must be demonstrated on the existing 10,000-filesystem corpus. Benchmark pack retrieval strategies (targeted gets versus bulk pack read) using the real corpus and retain only the faster correct approach.

## Compatibility and lifecycle

- Upgrade v3 to v4 by creating `contentPacks` and `contentIndex`; do not rewrite or delete existing records during `onupgradeneeded`.
- Existing inline snapshots remain readable.
- Existing version-1 content-reference snapshots remain readable through `contents`.
- A successful save converts only that filesystem to version 2. No bulk migration is required.
- When a version-2 save finds identical content in the old `contents` store, it may keep a legacy locator and add the index mapping rather than copying the payload into a pack.
- No eager payload or pack deletion. Garbage collection remains a separately designed mark-and-sweep operation that must account for all filesystem snapshots and index mappings. Until then, orphan records are tolerated.
- DELETEALL must close persistence admission, drain all admitted filesystem save/delete work (including pack preparation and commits), await the existing brute-force checkpoint, and only then request database deletion.
- Do not add lazy runtime file reads: the existing synchronous `file.content` contract is preserved.

## Test isolation correction

The PR #58 temporary-database helper currently navigates to the full game, then replaces `FileSystem.openDatabase` without first draining work already admitted by the game's startup. Queued save callbacks resolve `FileSystem.openDatabase()` when they eventually commit, so a save admitted against the real database can be redirected into the temporary test database. Cleanup has the inverse hazard: it restores the opener before draining the queue, so test work can be redirected back to the real database.

Replace this with a dedicated persistence test page that loads only the filesystem persistence script and its required globals, without starting the game or its periodic persistence activity. Give each test an isolated database and deterministic teardown that drains the test queue, closes tracked connections, deletes the temporary database, and verifies deletion completed. Do not rely on timing or a diagnostic-only workaround.

## Required verification gates (before full regression)

1. Add schema-v4 upgrade tests proving v3 `filesystems`, `arrays`, and `contents` data remain intact and the two new stores are created.
2. Add pack repository tests for batch creation, reuse across computers, duplicate payloads within a batch, digest collision handling, legacy-record reuse, malformed/missing pack entries, and atomic rollback.
3. Add production save/load tests for inline, version-1, and version-2 formats; text and binary payloads; per-entry metadata; copy-on-write across computers and duplicate entries; same-node save ordering; delete isolation; and DELETEALL drain.
4. Add a representative seeded 10,000-filesystem benchmark reporting counts and timings for filesystem scan, snapshot traversal, pack fetch, validation, and hydration. Keep the under-3,000-ms restore assertion unchanged.
5. Run focused persistence tests first. Only after they pass and the restore benchmark meets the target, run the full browser regression.

## Explicit non-goals

No command-content canonicalization, filename-based deduplication, gameplay changes, filesystem API changes, asynchronous/lazy file-content reads, cross-tab ordering guarantee, bulk migration, or garbage collection is included in this change. Do not change the random per-computer generated placeholder payloads as a performance shortcut.



## Implementation and verification outcome

**Status: IMPLEMENTED — AUTOMATED-VERIFIED in PR #58.** The proposed architecture is now implemented: schema v4 adds immutable `contentPacks` and write-time `contentIndex`; version-2 filesystem snapshots store direct pack locators; restore does not load the index; inline and v1 snapshots remain compatible. The persistence-only fixture and deterministic temporary database teardown are in place.

Full browser regression #535 passed 18/18 on PR head `1e32d19ca5473cc280e8dbb9e2351f0cef1a210e`: https://github.com/Doomlazer/Hacker2000/actions/runs/52652188481. The 10,000-filesystem restore measured 1,714 ms first reload and 1,679 ms second reload, meeting the unchanged <3,000-ms target. The earlier estimate of roughly 10,000 packs is a design expectation, not a measured result and should not be presented as an observed count.

The test fixture correction resolved the mixed-database contamination risk identified during the prior audit. All 18 tests, including schema preservation, adapter behavior, production save/load, COW, mixed-format loadMany, save ordering, DELETEALL drain, and full-world restore passed. Deferred non-goals remain unchanged: bulk migration/recovery metadata, GC, quota stress, cross-tab logical ordering, and multi-node atomicity.

## Post-merge hardening — maintenance branch

The merged implementation was subsequently hardened without changing the schema or pack record format:

- Newly created packs contain at most 128 entries and at most 1 MiB of aggregate payload bytes. A single payload larger than 1 MiB is allowed in its own pack; the byte limit prevents aggregation with other payloads, not storage of an otherwise valid large file.
- A save can now create several packs. Snapshot locators continue to identify each immutable payload by pack ID and entry index. Pack records, index mappings and the filesystem snapshot remain committed atomically.
- Save-time index records are validated before locator traversal. The content ID must match the lookup key; encoding and byte length must be well-formed; legacy locators must point to the same content ID; pack locators require a non-empty pack ID and non-negative safe entry index. After fetching the payload, its encoding and byte length must agree with the index.
- Malformed index state fails the save and leaves the previously committed filesystem snapshot intact. It is not silently rewritten, because automatic repair could conceal missing/corrupt immutable payload data.

Automated verification for this follow-up is tracked in the maintenance PR and must be recorded here only after the relevant Actions run passes.



## PR #59 — bounded packs and index validation (VERIFIED — MERGED)

PR #59 merged as `64d38ad642d28681678ade4add0ca9ad346435d8` from tested head `d49c2b6b03e4e92146e3d576aef4b12767bdfbd9`. Full browser regression workflow #539 passed: https://github.com/Doomlazer/Hacker2000/actions/runs/52653720178.

New packs are limited to 128 entries and 1 MiB aggregate payload bytes. A single larger payload is allowed alone. Saves can create multiple packs while atomically committing pack records, index mappings, and filesystem snapshots. Save-time index records and referenced payload metadata are validated; malformed index state fails closed and leaves the previous snapshot intact. No schema or pack-format change was made. GC, migration, quota stress, cross-tab ordering, and multi-node atomicity remain deferred.
