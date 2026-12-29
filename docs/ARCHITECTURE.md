

## Remote filesystem reconnect reads — PR #36 — VERIFIED / MERGED

- **PR:** [#36 — Verify remote filesystem reads after SSH reconnects](https://github.com/Doomlazer/Hacker2000/pull/36), squash-merged to `main` as `18451660d51bc922c6b7b2af150dc686575473e8` on 2026-12-29.
- **Tested PR head:** `56d76129166b3532c183f363de9d22ebd8736e13`.
- **Verification:** **AUTOMATED-VERIFIED.** Full Playwright browser regression passed on self-hosted `win11-arm-h2k`, Actions [run #380](https://github.com/Doomlazer/Hacker2000/actions/runs/52595208893), run ID `52595208893`. The Playwright job and every reported step succeeded.
- Reuses the existing fresh-world/reload scenario. After reload, the test writes updated content to the remote QA filesystem over the real authenticated SSH terminal path, then performs two separate SSH reconnects and reads the updated file on each connection.
- The QA helper asserts `win.fileSystem === node.fileSystem` after the production attachment path. It does not rebind the terminal filesystem in the test.
- **READ output contract:** `readCommand()` opens a separate reader window through `spawnReadWin()`; the terminal transcript reports only `Opening...`. The QA helper now captures the new reader window's `originalText` separately as `readerOutput`. Assertions check both the terminal status and actual reader payload. The initial PR #36 run failed because the test incorrectly expected file contents in the terminal transcript; this was a test-observation error, not evidence of a failed filesystem read. The corrected run #380 passed.
- **Coverage boundary:** verifies a remote write after reload and successful reads over two independent authenticated SSH reconnects, including production terminal/filesystem object identity. It does not add a new reload between each reconnect or claim a live external-network test. Existing M1 persistence coverage remains the source for remote filesystem data surviving reload.
- Test and QA harness changes only. No production runtime, gameplay, visuals, network protocol, or persistence schema changes.

## Saved-world filesystem restore — PR #37 — VERIFIED / MERGED

- **PR:** [#37 — Improve saved-world filesystem restore performance](https://github.com/Doomlazer/Hacker2000/pull/37), squash-merged to `main` as `5cbe4307a0fe4513f7de5cb0c1c65304c43d5d6d` on 2026-12-29.
- **Tested PR head:** `8d0c84ec2c4b18efed38e416d5c1544992e3d054`.
- **Verification:** **AUTOMATED-VERIFIED.** Push-triggered [run #388](https://github.com/Doomlazer/Hacker2000/actions/runs/52601281577) and PR-triggered [run #389](https://github.com/Doomlazer/Hacker2000/actions/runs/52601507577) passed the full `npm run test:e2e` suite on headed Microsoft Edge 159.0.4402.78, self-hosted `win11-arm-h2k`, Windows x64. Post-merge main [run #390](https://github.com/Doomlazer/Hacker2000/actions/runs/52601717765) also passed on merge commit `5cbe4307a0fe4513f7de5cb0c1c65304c43d5d6d`.
- **Restore algorithm:** `loadAllArrays()` now calls `FileSystem.loadMany(nodeIDs)` for saved-world resume. `loadMany` reads all filesystem keys and values in one readonly IndexedDB transaction, builds a node-ID map, then creates a `FileSystem` for each requested ID in the caller's order. Missing records still yield a loaded, empty in-memory filesystem with `existsOnDisk === false`.
- **Compatibility:** individual `FileSystem.load(nodeID)` remains for other call sites. Database version 2, object stores, key scheme, filesystem record shape and save behavior are unchanged. Fresh-world filesystem generation is not changed by this optimization.
- **Regression checks:** the E2E test checks 10,000 attached filesystems, 9,986 stored records, 14 empty nodes, and non-contiguous/out-of-order IDs `[3, 0, 9999]`. Each real reload must restore all 10,000 filesystems in under 3,000 ms on the dedicated headed-Edge runner.
- **Measured result:** before the batch change, headed-Edge runs #383 restored in 3,608/3,704 ms. A/B run #387 measured the production batch path at 796/898 ms. After the fix, runs #388/#389 measured 816/801 ms and 808/797 ms respectively.
- See [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) for the historical pre-Edge 9.2-second measurement, A/B details, and the distinction between that old ARM64/Chromium environment and current headed Edge.


## Shared file-content architecture — source audit and accepted direction (2026-12-29)

**Status:** SOURCE-AUDITED; target direction ACCEPTED FOR ARCHITECTURE DESIGN. No runtime implementation or save-format migration has been made.

### Current implementation

- Each computer owns an independent in-memory `FileSystem` tree. A file object stores `name`, `owner`, filename-derived `extension`, `size`, a complete string-valued `content`, attributes and permissions.
- `FileSystem.save()` snapshots the entire root tree with `structuredClone({ root: this.root })` and stores that snapshot under the computer's node ID in the existing IndexedDB `filesystems` object store. Repeated content in different computers is therefore serialized repeatedly; there is no shared content-addressed store or cross-filesystem deduplication layer.
- `createFile()`, `writeFile()` and `appendFile()` operate directly on the file object's string content. The current file model is text-oriented; it has no general binary-byte representation or registered format/magic-number parser. Extension is derived from the filename and is not a reliable content-type identity.
- `READ` passes file content to the generic reader window. It does not select an inspector based on a file header or format registry.
- Computer generation creates command-path files under `C:\\System\\bin` with generated gibberish strings. These are placeholder representations, not faithful bytecode for the actual JavaScript command implementations.
- `commandHandler()` currently checks the names listed in the active filesystem's `C:\\System\\bin` directory and dispatches matching names to hard-coded JavaScript handlers. The file contents are not verified as a trusted executable identity. Thus a same-named file placed in that directory can currently satisfy the name check; this does not meet the owner's newly stated execution-authorization requirement.
- The `MAL` path selects the local computer's bin listing, while many handlers continue to use the terminal's attached node/account. Command availability is now owner-decided to be limited by commands installed on the player's terminal; MAL context semantics remain a separate source-level behavior to reconcile without expanding command availability.
- The active filesystem command set has `TOUCH`, `WRITE`, `DEL`, `READ`, `CD`, `LS` and `PWD`; no general `CP`/`COPY` or `SCP` command is currently dispatched. Copying and transferring files are planned capabilities, not existing verified behavior.

### Accepted design direction

Use one shared content repository **inside the local game save** for unique file payloads, while retaining independent per-computer filesystem entries. A filesystem entry should reference immutable content rather than embed a repeated payload, and carry computer-specific name/path, ownership, permissions, attributes and timestamps. Editing should create or reference a new content version (copy-on-write), not mutate every entry that happens to reference the old content. Content deduplication may use stable IDs and/or content hashes; the exact identity and collision-handling scheme remains to be designed.

Introduce a file-format registry. Format identification should use a defined header/magic sequence where appropriate, not trust filename extension alone. Each recognized format can supply a safe inspection strategy: readable text, structured configuration, generic binary/hex, or simulated executable/bytecode. Unknown or malformed files must still have a safe generic inspection path. Format identification is distinct from executable authorization.

Commands are a special executable category. Their visible file bytes/bytecode are a simulated inspectable representation, not a claim to encode the JavaScript function faithfully. A trusted canonical command definition/registry must map an authorized executable identity to the internal handler. Player-created or copied lookalike files must never acquire that identity merely by filename, extension, header or location. Copying remains permitted; copying alone does not install or authorize a command. Command availability remains bounded by the player's terminal-installed command set, including while connected remotely. Bytecode inspection should expose the simulated header and representation and provide a way to verify it against the canonical command definition.

The repository is a local storage optimization and content model, not a shared writable filesystem and not a real network service. Sharing one immutable payload must not share file permissions or path state across computers.

### Design constraints and unresolved engineering details

- Preserve existing save data and player-visible behavior through a staged, tested migration. Do not change `DB_VERSION`, existing store shapes or save paths until a migration plan and rollback/recovery tests exist.
- Audit actual payload duplication and estimate storage savings before choosing eager migration versus lazy migration. No quantitative duplication benchmark has yet been run; the source audit establishes repeated per-filesystem payload serialization, not the percentage of bytes that can be deduplicated.
- Define binary representation, magic-number namespace/versioning, text encoding, file-size semantics, missing/corrupt content handling, reference cleanup/garbage collection, transactional consistency, and quota/error behavior.
- Keep player-created file types extensible without allowing arbitrary content to register executable handlers.
- Design SCP only after the shared-content and filesystem-copy primitives are defined. Preserve simulated SSH authentication, chained SSH routes and hop-by-hop `EXIT`; email attachments remain deferred.


### Baseline duplication profile — headed Edge E2E #479 (2026-12-29)

**Status:** MEASURED on a fresh generated world; payload-content measurement, not an IndexedDB disk-usage measurement.

- Environment: Microsoft Edge 159.0.4402.78, headed, Windows x64, self-hosted runner `win11-arm-h2k`.
- World: 10,000 nodes, 9,986 attached filesystems, 209,526 files.
- Exact string-content payload: 15,565,381 UTF-8 bytes across all file instances; 15,551,084 bytes across unique exact content strings. Exact-content deduplication alone would remove 14,297 bytes (about 0.092% of content payload). Content shared across distinct computers accounts for 13,416 bytes under the probe's cross-node estimate.
- Command files: 179,765 entries across 34 command names, with 10,363,588 UTF-8 payload bytes. One representative existing payload per command name totals 3,498 bytes. If every command name instead referenced one canonical shared representation, the current generated command payload strings suggest a theoretical reduction of 10,360,090 bytes (about 99.97% of command payload bytes), before reference metadata and IndexedDB/object overhead.
- The ordinary non-command file content is therefore where future user-created copies may create additional value; the current generated corpus has little exact duplicate content outside the command-file representation.
- The profile is deterministic in method but the generated world is random; a separate run had 209,532 files and 14,605 duplicate bytes. Treat these as representative baseline observations, not exact constants.

**Interpretation limits:** the probe measures UTF-8 encoding of string payloads using `TextEncoder`. It does not measure IndexedDB's physical/quota accounting, structured-clone metadata, object overhead, or future reference-record overhead. The one-payload-per-command-name estimate assumes a canonical payload for each command identity and is a design opportunity estimate, not an implemented saving.

**Design implication:** prioritize canonical command definitions/representations as the first high-value shared-content use case. Keep command identity and authorization separate from payload bytes. Ordinary file content should use immutable shared records and copy-on-write, but avoid adding complexity on the assumption that the current generated corpus has large non-command duplication.

## Shared content repository — schema and lifecycle design (2026-12-29)

**Status:** DESIGN PROPOSAL — source-audited; not implemented. This section specifies the recommended next implementation boundary. It does not authorize changing the IndexedDB schema or runtime behavior by itself.

### Persistence boundary and proposed records

Keep the repository in the existing local `VirtualFileSystemDB` database. Do not introduce a remote service, second database, or network dependency. The current database is version 2 and has `filesystems` and `arrays` stores. A future schema revision should add a `contents` store and a small `metadata`/migration store in the same database so filesystem references and content records can be committed in one IndexedDB transaction.

Recommended immutable content record (logical shape; field names can be finalized during implementation):

- `contentId`: opaque stable identifier derived from a SHA-256 digest plus collision-safe verification; never trust the digest alone without comparing the payload when an existing key is reused.
- `recordVersion`: content-record schema version, independent of the database version.
- `encoding`: explicit `utf8` or `bytes` representation. Text is stored as text; binary is stored as a byte sequence (prefer IndexedDB structured-clone `Uint8Array` rather than base64 expansion).
- `payload`: immutable string or byte sequence matching `encoding`.
- `byteLength`: actual UTF-8/binary byte length, not JavaScript string length.
- `hashAlgorithm` and `hash`: explicit digest metadata for verification and deduplication.
- Optional format hints may be cached, but the inspector must be able to re-identify the format from the payload header. A filename extension is not authoritative.

A filesystem file entry should retain its existing per-computer metadata and replace embedded content with a `contentId` reference. Keep name, owner, extension/display hint, attributes, permissions, and any existing timestamps on the filesystem entry. Add explicit file-entry schema/version metadata so readers can distinguish legacy inline-content entries from referenced entries. Do not put mutable per-computer metadata in the shared content record.

Use an opaque content ID rather than treating a filename, path, extension, or command name as content identity. Hash collision handling must compare encoding, byte length, and payload before reusing an existing record; a mismatch must produce a distinct collision-safe ID rather than overwrite content.

### Mutation and transaction rules

- Content records are immutable after creation. A write or append creates a new payload record (or reuses an exactly identical existing record) and updates only the selected filesystem entry: copy-on-write.
- A copy operation duplicates the filesystem entry and its metadata according to the command's defined ownership/permission semantics, while sharing the same immutable `contentId`. Editing either copy then gives it a new content ID.
- Create/update/delete of a file entry and insertion of its new content record must be one readwrite transaction spanning `filesystems` and `contents`. A failed transaction must leave the prior reference and content intact. Extend the IndexedDB helper to accept a list of store names rather than nesting transactions or writing content and references independently.
- Existing `FileSystem.save()` snapshots a whole tree and currently serializes writes only per instance. Before adopting reference records, route every save path through the same transaction boundary and account for queued snapshots so an older save cannot overwrite a newer content reference.
- A first implementation should not depend on eager reference counts for correctness. Whole-filesystem snapshot writes, legacy saves, and future cross-node copies make count maintenance easy to desynchronize. Use a conservative mark-and-sweep garbage collector: enumerate all filesystem references, mark live content IDs, then delete unreferenced content in a separate maintenance transaction after a complete successful scan. Never sweep during an incomplete migration or after a failed/partial scan. GC is maintenance, not part of a player's foreground write.
- Deleting a filesystem or file must remove only its reference; shared content remains until the sweep proves it is unreferenced. `DELETEALL` continues to delete the whole local database and must drain/disable all new content and filesystem writes before requesting deletion.
- Keep the current synchronous in-memory filesystem API where possible. Any async content resolution required by a referenced file must be designed explicitly; do not silently turn `readFile()` into a promise while existing callers expect a string. A compatibility/cache layer may hydrate content into the in-memory tree, but it must not reintroduce duplicate persisted payloads.


#### Per-computer divergence and common-file semantics

The common content repository is an immutable source of payloads, **not** a shared writable filesystem. A common file may initially be referenced by file entries on many computers, but each entry belongs to exactly one computer's filesystem and owns its own path/name, owner, permissions, attributes and other mutable metadata.

- **Copy-on-write is scoped to one file entry on one computer.** When a player changes a file on computer A, create or reuse a new immutable content record and update only A's selected file entry to reference it. Never mutate the old common content record in place.
- Every other computer that still references the old content ID must continue seeing the original bytes. Its file must not change merely because another computer changed a matching path or filename.
- If multiple entries—even on the same computer—reference one content ID, editing one entry changes only that entry's reference. Do not assume hard-link semantics or propagate writes to other references.
- A newly created copy may share the source content ID while retaining independently defined metadata. Subsequent edits to either entry diverge independently.
- Deleting or renaming an entry changes only that computer's filesystem. It must not delete or rename the common content record or affect entries on other computers. Reclaim content only after a complete global reference scan proves it is unreferenced and it is not a protected canonical/common asset.
- Tests must prove isolation across two computers after save/reload: both start on the same content ID; edit or append on one; verify the other still reads the original; verify both states survive reload. Also cover delete/rename isolation and two entries on one computer that share content.
- A content ID identifies immutable payload bytes, not a filename, path, machine, owner or mutable file entry. Per-computer divergence is represented by changing the file entry's content reference, not by mutating a common record.

This is a required correctness property, not merely a storage optimization. Any design that deduplicates payloads but allows a write through one reference to alter another computer's file is invalid.

### Versioning, migration, and recovery

The existing save format is version 2. A new object store requires a database-version upgrade, but opening a version-3 database must not immediately rewrite every filesystem in one unbounded upgrade transaction. IndexedDB upgrade handlers should remain short and structural: create the new stores and migration metadata only. Perform data conversion after opening, in resumable bounded batches.

Recommended migration sequence:

1. Preserve every version-2 filesystem record unchanged as the rollback source. Add migration metadata with a schema version, phase, and per-filesystem completion/checkpoint state.
2. Read one legacy filesystem record (or a small bounded batch), extract each inline string as UTF-8 content, create/reuse immutable content records, and produce a referenced filesystem snapshot.
3. Write the content records, converted filesystem snapshot, and that filesystem's migration checkpoint in one multi-store transaction. Re-running a completed batch must be idempotent.
4. Validate converted trees: every reference resolves, byte lengths and hashes match, and metadata/permissions/paths are preserved. Keep the legacy record or a separately retained backup until the full world has passed validation.
5. Only after all records validate, mark the world as using the new format. Keep a read-only legacy fallback for recovery until a later, explicitly tested cleanup milestone.
6. On quota, abort, or validation failure, leave the last committed batch recoverable, show the startup-error recovery state, and never auto-delete or reset the user's save.

The migration must tolerate interrupted tabs/reloads and repeated startup. It must also account for worlds with missing filesystem records, sparse node IDs, empty files, malformed legacy values, and partially migrated content. Do not claim rollback safety until tests prove that both the old and new readers can recover the intended state at each migration checkpoint.

### Format inspection and executable trust

Use a versioned file-format registry with bounded header/magic matching and safe fallbacks. A recognized header selects an inspector; extension is only a display hint. Initial inspectors can cover UTF-8 text, structured text/config, generic binary/hex, and the simulated executable format. Unknown, truncated, or malformed content must remain inspectable through a safe generic byte/hex view. Inspection must not execute content.

For command files, separate three concepts:

1. **File format:** the visible simulated executable header/bytecode and inspector representation.
2. **Canonical command identity:** a trusted registry entry mapping a stable command ID to its internal JavaScript handler and canonical simulated representation. The representation is intentionally not a faithful serialization of JavaScript.
3. **Installation authorization:** a trusted installed-command manifest belonging to the player's terminal. Dispatch checks this manifest and canonical identity, not a remote `C:\\System\\bin` filename or arbitrary file header. A copied command file remains ordinary inspectable/copyable content and cannot install or authorize itself.

The manifest and command identity must be populated only through trusted generation/migration/installation code, not ordinary `TOUCH`, `WRITE`, copy, or user-controlled file metadata. The exact persisted manifest location and how existing saves are migrated remain implementation decisions, but remote filesystems must never grant extra commands. MAL must use the same terminal-installed authorization boundary while retaining its existing context semantics until those are separately corrected and tested.

### Implementation gates and unresolved choices

Before production code changes, build focused tests for content identity/collision handling, UTF-8 and binary lengths, shared references, copy-on-write isolation, atomic abort behavior, deletion/GC, concurrent queued saves, legacy reads, migration interruption/resume, quota failure, and preservation of permissions/metadata. Add an E2E save/reload case that copies a file between two computers, edits one copy, and proves the other is unchanged after reload.

Still to decide during implementation: exact ID encoding and collision suffix strategy; exact file-entry schema; whether content records are deduplicated across all payload types or only above a size threshold; canonical executable manifest location; how the current in-memory tree is hydrated without breaking synchronous callers; migration batch size and progress UX; and when legacy backups can safely be retired. These are engineering design choices unless they change player-visible behavior or gameplay, in which case raise them for owner input.

### Current persistence constraints confirmed by source

- `FileSystem.save()` snapshots `{root: this.root}` and writes one node key in its own `filesystems` transaction.
- `FileSystem.loadMany()` reads all filesystem values and keys in one readonly transaction, then rebuilds the requested node-ID order in memory.
- `ArrayStorage.saveMany()` serializes its input before opening IndexedDB and writes its named records in one `arrays` transaction. It does not atomically include filesystem records.
- `saveAllArrays()` intentionally excludes each node's `fileSystem`; filesystem persistence is separate. Thus a world save currently has no single transaction spanning world arrays and all filesystem trees.
- `DELETEALL` disables the existing persistence paths, drains queued brute-force checkpoint writes, then requests deletion of the complete database. A future content writer must join the same shutdown barrier.
- Startup compatibility code may create missing command files and save each affected filesystem independently. Migration must account for this existing legacy-world mutation path.

These constraints make a staged, per-filesystem migration with atomic content+filesystem batches safer than a single giant world transaction. They also mean the new design must explicitly solve ordering between background saves and migration before enabling writes to the new format.

### Filesystem mutation and persistence call-site audit (2026-12-29)

**Status:** SOURCE-AUDITED; no implementation change.

The in-memory file API is synchronous. `readFile()` returns `file.content` directly. `writeFile()` and `appendFile()` mutate the file object and recalculate `size` using JavaScript string length. `createFile()`, `deleteFile()`, and `deleteFolder()` mutate the in-memory tree and return synchronously. None of these methods commits an IndexedDB transaction itself.

Persistence is performed by callers after mutation, which means a future content repository cannot be integrated only by replacing `FileSystem.save()` or by updating the three terminal file commands:

- `filesystemCommands.js`: TOUCH, WRITE and DEL mutate the active filesystem and then enqueue a background `fs.save()`.
- `logging.js`: SSH connect/disconnect, failed authentication, SSH authentication and SU session changes append to computer log files and enqueue saves. Both local and remote node logs can be touched in a single operation.
- `bruteForce.js`: successful simulated authentication appends a remote log and queues a filesystem save.
- `networkCommands.js`: SSH-KEYGEN creates private/public key files; SSH-COPY-ID creates or appends authorized_keys and appends a system log. These operations can mutate more than one file before one or more filesystem saves.
- `computerUtils.js`: log grooming rewrites the log file and saves the filesystem.
- `draw.js`: email read-state updates are serialized into files under the user's Inbox and saved through the attached filesystem.
- `control.js`: the mail UI deletes Inbox files through `deleteFile()`; inspect the surrounding flow before changing persistence behavior because the save is not adjacent to the mutation in the call site.
- `worldPersistence.js`: resume compatibility code creates missing installed-command files and saves affected filesystems independently.

This inventory is not necessarily exhaustive of indirect/dynamic callers; repeat repository-wide call-site searches when implementation begins. It demonstrates that file payload mutation, filesystem snapshot persistence, and world-array persistence are separate layers today.

**Implementation consequence:** retain the synchronous in-memory contract or introduce an explicit, staged API migration. The preferred first compatibility step is to let existing callers continue mutating an in-memory tree, but route every persisted snapshot through a single content-aware save coordinator that can atomically commit the new content records and the filesystem snapshot. Ensure queued saves capture a consistent tree/content view and that later snapshots cannot be overwritten by stale work. Multi-node operations such as SSH logging need explicit ordering/failure semantics. Do not assume every mutation has an immediately adjacent save call; audit each caller and its enclosing operation.

## Multi-store transaction primitive — IMPLEMENTED / UNVERIFIED

- Added H2KIndexedDB.withTransactionStores(storeNames, mode, enqueue, openDatabase) as a separate compatibility surface. It creates one native IndexedDB transaction spanning the requested stores and exposes a name-keyed store map plus the existing set-result/fail callback pattern.
- The original single-store withTransaction() method and its callback signature/injection point are unchanged. Store names must be a non-empty array of unique non-empty strings; callback validation occurs before opening the database.
- Added a browser regression for a two-store commit, explicit abort after writes (both stores must retain their previous values), and duplicate-store rejection.
- NOT YET VERIFIED: no browser run has executed this branch yet. No production caller uses the new primitive; DB version 2, object stores, serialized records and save behavior remain unchanged.
- This is only the transaction foundation. It does not solve stale cross-instance saves, snapshot coordination, migration ordering or content garbage collection. Those remain separate design/implementation gates.


## Filesystem persistence ordering — 2026-12-29

**Status: IMPLEMENTED — UNVERIFIED.** `FileSystem.save()` now snapshots immediately, then queues the write in a static per-node-ID lane shared by all `FileSystem` instances in the same JavaScript realm. `FileSystem.delete(nodeID)` uses that same lane, so same-realm saves and deletes preserve invocation order for a node. A failed operation rejects its caller but does not poison later queued operations. The existing filesystem record shape, DB version, stores, and synchronous in-memory mutation behavior are unchanged.

**Boundary:** this coordinator does not order operations across independent tabs/workers/realms. IndexedDB serializes conflicting readwrite transactions, but cross-context invocation order is not guaranteed by this implementation. Cross-tab coordination is deferred; no Web Locks/BroadcastChannel dependency is introduced. The browser regression verifies distinct instances saving the same node in order and deletion after a save.
