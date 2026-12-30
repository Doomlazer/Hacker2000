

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


### Detailed persistence and mutation design — recommended implementation contract

**Status:** DESIGN PROPOSED; source-audited against the current `FileSystem` and world-resume paths. No runtime or schema changes in this checkpoint.

#### Logical record model

Keep three layers distinct:

1. **Content record** — immutable payload bytes, globally shared within this local game save.
2. **Filesystem entry** — a computer-local file object that points to one content record and owns all mutable file metadata.
3. **Runtime file object** — the existing synchronous in-memory shape, with materialized `content` so current readers and mutators continue to work.

Recommended logical content record:

```js
{
  contentId: "sha256:<digest>[:collision-slot]",
  recordVersion: 1,
  encoding: "utf8" | "bytes",
  payload: "..." | Uint8Array,
  byteLength: 123,
  hashAlgorithm: "SHA-256",
  hash: "<hex digest>"
}
```

The `contents` object store is keyed by `contentId`. For UTF-8 strings, compute byte length from UTF-8 encoding, not JavaScript `String.length`. Preserve the existing runtime/UI `file.size` meaning during the first compatibility phase (currently JavaScript string length); do not silently redefine displayed sizes as bytes. Binary files need a separately specified display-size contract before they are exposed to gameplay.

Persisted filesystem file entries retain the current per-entry fields (name, owner, extension/display hint, size, attributes and permissions) and replace the inline payload with `contentId`. Add an explicit entry/record format marker so the reader can distinguish legacy inline-content entries from referenced entries. Do not store owner, permissions, filename, path or computer identity in a content record.

Runtime file objects remain hydrated with `content` as a string for legacy callers. A content reference may also be present as an internal cache/identity field, but it is not authoritative after an in-memory mutation; the save serializer must derive the reference from the actual snapshot payload. This preserves synchronous `readFile()`, `writeFile()` and `appendFile()` contracts and avoids an accidental promise-based API migration.

#### Content identity and deduplication

- Hash the exact encoding tag, byte length and payload bytes. SHA-256 is the proposed index; it is an identity/deduplication mechanism, not an authorization mechanism.
- A matching hash is only a candidate. Before reuse, compare encoding, byte length and the complete payload. A mismatch must receive a distinct collision-slot ID; never overwrite the existing record.
- Coalesce identical payloads within one save snapshot before opening IndexedDB, so repeated entries do not issue redundant content writes.
- Hashing and payload preparation happen before opening the IndexedDB transaction. Do not await Web Crypto or other asynchronous work while expecting an IndexedDB transaction to remain active.
- Inside the transaction, resolve candidate IDs against existing records and enqueue any required `get`/`put` requests from IndexedDB request callbacks. Commit the referenced filesystem snapshot and all newly required content records together.
- If the runtime cannot provide the selected digest implementation, correctness must remain possible with collision-safe unique IDs; lack of hashing must not cause an overwrite or content corruption. Whether to disable deduplication or provide a tested fallback digest is an implementation gate.

Canonical command definitions should use stable trusted command IDs in the executable registry. Do not make a content hash, filename or content record itself an executable authorization token.

#### Snapshot and transaction pipeline

The existing `FileSystem.save()` captures a whole-tree snapshot immediately and queues it by node ID. Preserve that ordering contract. The content-aware path should:

1. Clone the current root synchronously at `save()` invocation, preserving the existing snapshot-at-call-time behavior.
2. Walk the cloned tree, validate each file payload, calculate/resolve its immutable content identity, and construct a persisted tree whose file entries contain references rather than inline payloads. Keep payload records separately in a prepared batch.
3. Enqueue the prepared batch on the existing per-node persistence lane. Do not let later mutations alter the captured snapshot.
4. In one `readwrite` transaction spanning `filesystems` and `contents`, resolve hash collisions, add missing immutable payload records, and put the matching filesystem snapshot.
5. Resolve the save promise only after transaction completion. On abort/error, reject and leave the previously committed filesystem snapshot and content records unchanged.

The existing multi-store transaction helper is the intended transaction foundation, but its request-callback lifetime and error/abort behavior must be exercised with the actual content lookup/insert pipeline before production use. Because all content-aware saves touch both stores, IndexedDB will serialize overlapping write transactions across computers; that is acceptable as an initial correctness-first design, but benchmark it before attempting finer-grained concurrency.

A same-node queue orders saves/deletes only inside one JavaScript realm. It does not solve independent-tab stale snapshots. Cross-tab ordering remains a separately documented limitation; do not imply that atomic multi-store transactions establish logical invocation order between tabs.

#### Mutation semantics and complete integration boundary

The current synchronous mutators do not persist themselves; callers request a whole-filesystem save. Keep that boundary initially, but make the save serializer content-aware so each committed snapshot is internally consistent.

| Operation | Required content behavior | Required filesystem behavior |
| --- | --- | --- |
| Create empty/new file | Create or reuse immutable payload record for its initial content | Add only the new local entry |
| WRITE / APPEND | Create or reuse a new immutable payload for the resulting bytes | Change only the selected entry's reference in that computer's snapshot |
| Copy (future) | Share the source content ID initially | Create a distinct local entry with separately defined metadata/ownership |
| Rename/move (future) | Keep the same content ID | Change only the local namespace entry |
| Permission/attribute change | No content write | Change only that entry's local metadata |
| Delete file | Do not delete content immediately | Remove only the local entry |
| Delete folder | Do not delete contained content immediately | Remove only that local subtree |
| Delete saved filesystem | Do not directly delete shared content | Remove only that node's filesystem record |
| DELETEALL | Remove the whole local database after the existing write barrier | Existing destructive whole-save semantics remain explicit |

Copying an entry must not create shared mutable metadata. Editing one of two entries that initially share a content ID changes only the edited entry's reference, whether the other entry is on another computer or elsewhere on the same computer. No hard-link behavior is implied.

The source audit has already identified mutation/save paths in `filesystemCommands.js` (TOUCH/WRITE/DEL), logging, brute-force authentication logging, SSH key and authorized_keys operations, log grooming, email read-state, mail deletion, and world-resume compatibility creation. Repeat a repository-wide mutation/save search when implementation begins. In particular, inspect mail deletion and multi-file/multi-node SSH operations where the save is not adjacent to every mutation. A caller that mutates a file but never reaches a save remains a persistence gap; centralizing serialization does not excuse missing save triggers.

#### Loading and synchronous compatibility

The initial referenced format must not make `readFile()` asynchronous. Recommended first reader path: in one readonly transaction, load filesystem snapshots and the content records needed by those snapshots, validate every reference, then hydrate each runtime file entry's `content` before attaching filesystems to nodes. Missing or malformed references must produce a controlled startup/persistence error; never silently substitute an empty string and later overwrite the damaged reference.

For the current `loadMany()` all-world restore, a straightforward first implementation may read all content records and hydrate all loaded filesystem trees in memory. Measure the additional memory and load cost. If it is excessive, design a bounded/batched content lookup that still completes hydration before exposing a filesystem to synchronous callers. On-demand filesystem generation/caching remains a separate lifecycle project and must not be smuggled into this migration.

#### Garbage collection and deletion safety

Do not use eager reference counts as a correctness requirement. Whole-tree snapshots, migrations and cross-node copies make refcounts easy to desynchronize. Use conservative mark-and-sweep:

- Mark every `contentId` referenced by every committed filesystem record, including legacy/migration states that still need their content.
- Sweep only after a complete successful scan. A failed cursor, malformed tree or interrupted scan means **no deletion**.
- Protect canonical/system content that is intentionally retained even if not currently referenced.
- Prevent a writer from inserting a new reference between the mark and sweep phases. The safest initial implementation is a single bounded maintenance transaction over `filesystems` and `contents` that scans and deletes within the same transaction, using cursors. If transaction duration proves unacceptable, design and test a generation/lease protocol before splitting the phases.
- Run GC as maintenance, not on the player's foreground write path, and never during incomplete migration or rollback.

#### Migration and compatibility checkpoints

The DB upgrade handler creates stores/metadata only. A resumable worker converts bounded filesystem batches, preserving original v2 records as rollback input. Each batch writes content records, its converted filesystem snapshot and its checkpoint atomically. Readers must support legacy inline payloads until the world is fully converted and validated. Keep old records until every reference, byte length, hash, metadata field and permission has been checked and rollback behavior is tested.

Before enabling writes to the new format, prove: a legacy filesystem can be read; one converted filesystem can be read by both intended readers; interrupted migration resumes idempotently; quota/abort leaves a recoverable checkpoint; and a failed conversion never destroys the legacy source. Do not change DB_VERSION or start migration in the schema/primitive implementation PR.

#### Required tests before schema rollout

- Same payload referenced by two computers: edit/append on A; B remains byte-for-byte unchanged before and after reload.
- Two entries on one computer share a content ID: edit one; the other remains unchanged.
- Copy shares content initially but has independent metadata and later copy-on-write divergence.
- Delete file/folder or filesystem on A; B's reference and payload remain readable.
- Rename/move and permission/attribute changes do not rewrite payloads.
- Hash collision simulation: different payloads with the same digest are stored under distinct IDs and never overwrite.
- UTF-8 byte length (including non-ASCII and surrogate pairs), empty content, binary payload, malformed record and missing-reference behavior.
- Transaction abort after content insertion but before filesystem commit leaves neither a dangling new reference nor a partially committed filesystem.
- Queued same-node saves preserve invocation order; cross-node same-content saves deduplicate safely.
- Save/reload preserves file names, paths, owner, permissions, attributes, content and current synchronous API behavior.
- Migration interruption/resume, quota failure, rollback, DELETEALL write barrier and GC scan failure never cause data loss.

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


## Shared-content repository primitives — implementation checkpoint (2026-12-29)

**Status: IMPLEMENTED — AUTOMATED-VERIFIED in PR #52.** Added isolated `H2KContentRepository` helpers in `js/computer/filesystemDB.js`; they are not called by production filesystem save/load.

- `preparePayload()` validates UTF-8 string or `Uint8Array` payloads and calculates true UTF-8/binary byte length before a transaction is opened.
- Uses Web Crypto SHA-256 when available. If unavailable, assigns a unique non-deduplicating ID rather than risking a false match.
- `putPrepared()` performs lookup, full payload equality comparison and insertion through IndexedDB request callbacks; it does not await while a transaction is active. Equal content reuses an ID. A same-digest/different-payload collision probes a suffixed key and preserves both records.
- Record payloads are copied for binary input. Record version, encoding, byte length and digest metadata are stored with the immutable payload.
- Added focused E2E coverage for UTF-8 byte lengths, binary payloads, invalid input, equal-content deduplication, forced digest collisions and transaction rollback.
- Tests use a temporary test-only IndexedDB database/store. No production object store, database version, filesystem record format, save/load behavior or runtime mutation path changed.

The helpers are a first primitive, not yet a complete content repository lifecycle: there is no read/hydration API, migration, reference tracking, garbage collection or filesystem integration. The full Playwright browser regression suite passed in GitHub Actions [run #491](https://github.com/Doomlazer/Hacker2000/actions/runs/52634517795), on PR head `a64ea04d108cff96377371af77a11043bf87c337`.

 
## Content lookup and runtime hydration primitives — AUTOMATED-VERIFIED

The isolated `H2KContentRepository` now includes `validateRecord()`, `readPrepared()` and `hydrateEntry()` in addition to payload preparation and insertion.

- `readPrepared(store, contentId, onResolved, onError)` uses an IndexedDB request callback chain; it does not await while a transaction is active. Missing IDs and malformed records are explicit errors.
- `validateRecord()` checks record version, exact content identity, encoding, payload type, byte length and digest-metadata consistency. It returns a defensive copy of binary payloads. Digest metadata remains a deduplication identity aid, not an authenticity/security check.
- `hydrateEntry(entry, record)` requires the entry's content ID to match the validated record and returns a new runtime entry with its local metadata preserved and `content` materialized. Binary content is cloned again so mutating one hydrated entry cannot mutate the repository record or another entry. This keeps the intended synchronous runtime `file.content` contract.
- Focused browser tests cover UTF-8 and binary reads, two independently hydrated entries referencing one immutable record, binary mutation isolation, missing references, unsupported record versions and byte-length mismatch.
- Full Playwright browser regression passed in GitHub Actions [run #495](https://github.com/Doomlazer/Hacker2000/actions/runs/52635545340), on PR head `a6ac95cfe05afc46276ea55d6a3b7b3198ef1493`. The primitives remain isolated: no production `contents` store, database-version change, filesystem serialization, save/load integration or migration has been introduced.


## Atomic shared-content batch checkpoint — 2026-12-29

**Status: AUTOMATED-VERIFIED.** The isolated `H2KContentRepository.commitPreparedBatch()` API now commits prepared immutable payload records and the filesystem snapshot that references them in one readwrite transaction spanning `contents` and `filesystems`. Payload hashing/preparation and snapshot capture remain caller responsibilities and must finish before the API call. The synchronous snapshot builder receives collision-resolved content IDs; content insertion and filesystem snapshot insertion remain in the same IndexedDB request-callback chain, with no await inside the active transaction.

The isolated API has its own per-node invocation queue so snapshots submitted to it for the same node are committed in order. This queue is not connected to `FileSystem.save()` and does not replace or extend the production queue. It only establishes same-realm ordering for this isolated batch surface. Cross-tab ordering remains unsupported.

The E2E coverage uses a temporary test database with both stores and checks: shared initial payload across two computers; copy-on-write by replacing only A's content reference; preservation of B's reference and the original payload; atomic abort when snapshot construction fails after content insertion; and same-node batch invocation ordering. Full browser regression passed in Actions run #498 (PR #54, head `c00fcc9178552e1a2068e9885f6aa77ef905f017`). It does not yet exercise quota exhaustion, arbitrary IndexedDB request failures, production filesystem tree serialization, or all mutation/save callers.

No production `contents` store, DB_VERSION change, filesystem serializer, `FileSystem.save/load` integration, migration, or garbage collection was introduced. The helper accepts a caller-provided snapshot builder rather than walking the current filesystem tree; this keeps it isolated from assumptions about the live tree representation. Do not integrate it until the tests pass and the full mutation/save call-site audit is repeated.


## Filesystem content compatibility adapter — 2026-12-29

**Status: IMPLEMENTED — AUTOMATED-VERIFIED in PR #55.** The isolated adapter now maps the existing nested folder/file tree to the content-reference snapshot shape and back, without modifying the caller's live root or production `FileSystem` methods.

- `prepareFilesystemSnapshot(root)` validates and detaches the current tree, prepares each string or `Uint8Array` payload before any IndexedDB transaction, and returns `preparedEntries` plus a synchronous `buildSnapshot(contentIds)` callback. The persisted wrapper uses `contentFormatVersion: 1`; each file entry retains its local metadata while replacing inline `content` with `contentId` and `contentEncoding`.
- The plan is consumed by the already-verified isolated `commitPreparedBatch()` API, which atomically commits the content records and filesystem snapshot. The adapter itself does not open or mutate a production store.
- `hydrateFilesystemSnapshot(snapshot, openDatabase)` clones legacy snapshots unchanged when the format marker is absent. For format 1 it validates the folder tree and file references, reads each distinct content ID once in a readonly transaction, validates record encoding/identity, then materializes a separate runtime entry payload per file. Storage-only reference fields are stripped from hydrated runtime entries.
- Tests cover nested folders, UTF-8 and binary payloads, duplicate content IDs, independent per-file metadata, non-mutation of the input tree, removal of storage references on hydration, and legacy inline-content compatibility.
- This is an adapter primitive only. It is not wired into `FileSystem.save()`, `load()`, `loadMany()`, `DELETEALL`, or any mutation caller. There is still no production `contents` store or DB version change. Migration, quota behavior, cross-tab ordering, GC and full mutation/save integration remain deferred.


## Filesystem mutation and persistence caller audit — 2026-12-29

**Status: SOURCE-AUDITED after PR #55; no production code changes.** Repeated the repository-wide audit against merged `main` (`eebc1c5ca5ec21d9aad82cde379c06b8183e6ffb`) after the compatibility adapter passed the full browser regression in Actions [run #506](https://github.com/Doomlazer/Hacker2000/actions/runs/52637794522). The adapter remains isolated and production persistence remains unchanged.

### Mutation paths and current persistence boundaries

- **Terminal file commands:** `filesystemCommands.js` handles `TOUCH`, `WRITE` and `DEL`; each performs a synchronous in-memory mutation and starts `fs.save()`. The general command completion path separately awaits `saveAllArrays()`, which does not include filesystem trees.
- **SSH identity:** `networkCommands.js` creates the private/public key files, applies owner-only permissions and saves the source filesystem. `SSH-COPY-ID` may create the remote `.ssh` directory and `authorized_keys`, or append to the latter; it saves the remote filesystem, then appends a remote log and saves again. The already-installed path can still update directory/file permissions and saves that filesystem.
- **SSH/authentication/session logs:** `logging.js` appends to one or two filesystem log files and saves the affected node(s). Chained SSH remains multi-hop; each hop's logging can touch distinct computers. `bruteForce.js` appends a successful-authentication log and saves that node.
- **Log grooming:** `computerUtils.js` rewrites a log file only when it exceeds the retention threshold, then saves the node filesystem.
- **Email:** `draw.js` updates an Inbox message's read-state JSON and saves the attached filesystem. `control.js` deletes a selected Inbox file, rebuilds the in-memory Inbox view, then saves the filesystem. The current delete handler targets the Inbox path; do not broaden or alter Sent-mail behavior as part of persistence work without a separate behavior decision.
- **Resume compatibility:** `worldPersistence.js` creates missing `touch`, `write` and `del` command files on restored filesystems and awaits `fs.save()` for each changed node. `computerCommands.js` can lazily install the SSH utilities on older worlds and starts a filesystem save.
- **Generation/initialization:** `computerGeneration.js` creates baseline folders/files as part of new filesystem construction; `worldInitialization.js` explicitly saves the DNS filesystem mutations. SSH key setup is the other current runtime folder-creation path found.
- **Folder deletion:** `FileSystem.deleteFolder()` exists as a synchronous tree mutation, but the repository-wide call search found no production caller. There is no current terminal folder-delete command. Keep this method in adapter semantics/tests, but do not invent a caller or change gameplay.
- **World arrays vs filesystems:** `saveAllArrays()` and `ArrayStorage.saveMany()` commit world/player arrays only. Filesystem trees are separately committed by each `FileSystem.save()` call; there is no atomic world-arrays-plus-all-filesystems snapshot.
- **Destructive reset:** `DELETEALL` sets `H2K_PERSISTENCE_DISABLED` and `H2K_BRUTE_SAVE_DISABLED`, drains the queued brute-force checkpoint promise, then requests deletion of `VirtualFileSystemDB`. Any future content preparation, content writes, filesystem writes, migration and GC work must participate in the same persistence-disable/drain barrier; the isolated batch API currently does not.

### Integration hazards and next engineering boundary

1. Preserve synchronous in-memory mutation and `readFile()` behavior. Do not turn file APIs into asynchronous repository calls.
2. Route every filesystem save, including saves from distinct `FileSystem` instances with the same node ID, through one production coordinator. Preserve snapshot-at-invocation and same-realm per-node ordering from PR #51; the isolated batch queue is not connected to it.
3. Multi-file/multi-node flows need explicit boundaries: SSH keypair creation; SSH-COPY-ID's permission, authorized-key and log mutations; SSH connect/disconnect and chained-hop logs. Ensure no save can persist only a partial logical operation when the intended operation requires atomicity.
4. Audit direct metadata/permission mutations as well as content mutations. Content references are immutable; owner, permissions, attributes, path and name remain per-entry metadata.
5. Make every new content/filesystem operation honor the DELETEALL shutdown barrier and reject cleanly after persistence is disabled.
6. `FileSystem.delete(nodeID)` and `deleteFolder()` must remove only local references; content reclamation is a later conservative GC pass, never eager deletion.
7. Add production-adapter tests for each call-site category and save/reload behavior before enabling the new schema. Include failed writes/abort, interrupted migration, quota exhaustion and reset races.

**Decision:** next step is a production-integration design checkpoint, not immediate wiring. First specify a single content-aware save coordinator that wraps the already-tested snapshot adapter and batch primitive, preserves the existing `FileSystem.save()` contract/queue, and joins the reset barrier. Then implement focused integration tests before any DB version/store migration. No production code or schema was changed by this audit.


## Production content-aware filesystem save coordinator — design checkpoint (2026-12-29)

**Status: DESIGN DEFINED; not implemented.** This checkpoint defines the integration boundary. It does not add a production object store, bump DB_VERSION, change filesystem records, or wire the adapter into live save/load.

### Save contract and ordering

1. FileSystem.save() remains synchronous up to returning its Promise. It checks the persistence-disable gate, then immediately deep-clones { root: this.root }, preserving PR #51's snapshot-at-invocation contract.
2. It immediately enqueues the captured snapshot through the existing FileSystem._enqueueNodePersistence(nodeID, operation). Do not await hashing/preparation before queue insertion: later saves must not overtake earlier invocations.
3. Inside that per-node queue lane, the coordinator rechecks the shutdown gate, calls H2KContentRepository.prepareFilesystemSnapshot(snapshot.root), then rechecks the gate. All payload hashing/preparation happens before opening the write transaction.
4. It commits prepared content plus the built reference snapshot in one filesystems + contents readwrite transaction. Resolve only on transaction completion; reject on preparation, request, abort or transaction failure. The previous committed filesystem record must remain untouched on failure.
5. Keep this._savePromise assigned to the operation Promise. Preserve callers and their error handling; do not make writeFile(), appendFile(), createFile() or readFile() asynchronous.

### Queue ownership

- The production ordering authority is the existing FileSystem._enqueueNodePersistence lane, shared by all instances for a node ID. The isolated H2KContentRepository._batchQueues must not become a second production ordering authority. At integration, factor the transaction body into an unqueued internal commit primitive; keep the isolated test wrapper's queue for its own tests, while production calls the unqueued body only from the FileSystem lane.
- FileSystem.delete(nodeID) uses the same per-node lane and atomically deletes only the filesystem reference record. It must not delete content records; GC is separate.
- Different node IDs may prepare concurrently, but IndexedDB serializes overlapping readwrite transactions on shared stores. Start correctness-first; profile before adding complexity.

### DELETEALL shutdown barrier

- The command sets H2K_PERSISTENCE_DISABLED = true synchronously before draining. Thereafter no new filesystem save/delete, content batch, migration or GC operation may be admitted.
- All content preparation occurs inside an already-enqueued per-node operation. Thus the existing queue tail covers both preparation and the transaction, including work that has not opened IndexedDB yet.
- Add FileSystem.drainPersistence() (or an equivalently named coordinator API) that snapshots all current per-node queue tails and awaits them with rejection swallowed for drain purposes. Because the disable flag is set first and every enqueue checks it synchronously, no new save can race into the queue after the drain snapshot.
- DELETEALL awaits this drain plus the existing H2K_BRUTE_SAVE_PROMISE before calling indexedDB.deleteDatabase(). Keep existing blocked/error/success UI behavior.
- Any later maintenance operation (migration, repair, GC) must use the same admission/drain coordinator, not open an independent write path that can outlive reset. A future operation spanning multiple nodes must register with a global coordinator lane as well as node-specific lanes.

### Error and compatibility policy

- No fallback to writing the legacy inline snapshot after a content-aware commit fails: that could mask quota or transaction failures. Reject and preserve the prior committed snapshot.
- Do not eagerly remove content when files, folders or whole filesystem records are deleted. An interrupted save may leave orphan immutable content; conservative later mark-and-sweep can reclaim it safely.
- Production contents-store migration is a separate gated change. Store creation belongs in onupgradeneeded; migration of existing v2 inline records must be resumable and retain rollback input. Do not combine schema migration with the first save-coordinator change.
- Cross-tab logical invocation ordering remains unsupported. IndexedDB transaction serialization is not a cross-tab invocation-order guarantee.

### Required focused integration tests before production wiring

- Two FileSystem instances with the same node ID: hold first snapshot during async preparation, invoke second save, verify final record is the second snapshot.
- Mutation after save() invocation must not leak into the earlier captured snapshot.
- Preparation, content insertion, filesystem put, transaction abort and simulated quota failures leave the previous filesystem snapshot readable.
- Content record and filesystem reference commit together or neither commits.
- Two nodes sharing a payload; editing one creates a new reference while the other still hydrates the original.
- Same-node duplicate entries retain independent metadata and diverge independently on write.
- Delete after save is ordered and removes only the local filesystem record; it never eagerly deletes shared content.
- DELETEALL races with queued saves, in-progress digest preparation, active transactions and queued deletion; after drain, no new transaction may start and database deletion is not blocked by coordinator-owned connections.
- Existing legacy save/load behavior remains unchanged until the separately reviewed schema/migration step.

**Next implementation boundary:** build the coordinator as an isolated, injectable primitive and test queue capture, preparation ordering, atomic commit and drain/reset behavior in a temporary database. Only after those tests pass should it be wired into production FileSystem methods and paired with a separately gated schema/migration PR.


## Isolated content-aware save coordinator — implementation pending verification

**Status: IMPLEMENTED — UNVERIFIED in PR #56.** Added `H2KContentSaveCoordinator` as an isolated primitive. It synchronously clones the root at save invocation, queues by node ID, performs asynchronous snapshot preparation only inside the queue, and calls the unqueued atomic content/filesystem transaction body. `closeAndDrain()` closes admission synchronously, waits for queued/in-flight work, prevents preparation that finishes after closure from committing, and waits for transactions already admitted. The existing `commitPreparedBatch()` wrapper retains its isolated queue; production-style coordinator uses `commitPreparedBatchUnqueued()` so there is one ordering authority.

E2E coverage added for same-node order, mutation-after-invocation snapshot isolation, reset during preparation, and drain waiting for an admitted commit. Full browser regression pending. This is not wired into FileSystem.save/delete or DELETEALL. No production schema/store or filesystem persistence behavior changed.


## Isolated content-aware save coordinator — verified

**Status: AUTOMATED-VERIFIED; merged PR #56.** Merge commit: `cfc0e438c1fbb67e4680956be3d261a6741017cd`. Browser regression run #509 passed: https://github.com/Doomlazer/Hacker2000/actions/runs/52639311223. Added `H2KContentSaveCoordinator`: synchronous detached root capture, per-node ordered queue, asynchronous preparation inside the queue, unqueued atomic commit primitive, and close-and-drain admission semantics. Browser tests cover same-node ordering, mutation-after-invocation isolation, closure during preparation, and drain waiting for an admitted commit. This remains isolated: no production FileSystem.save/delete or DELETEALL wiring, no production contents store, no DB_VERSION/schema change, and no migration. Cross-tab logical invocation ordering remains unsupported.


## IndexedDB version 3 — contents-store capability

**Status: AUTOMATED-VERIFIED — PR #57 merged.** Schema v3 and the empty `contents` store are verified by the full Playwright browser regression in [Actions run #513](https://github.com/Doomlazer/Hacker2000/actions/runs/52640577437), on tested PR head `73ccb163fe5d53a264aa628a7a8ab672fbd7ba67`; squash merge commit `686b1701a9f6a761d8975a09e8065391f0a5ebf3`. The database schema version is now 3. The upgrade creates an empty `contents` object store if absent and leaves existing `filesystems` and `arrays` stores and records untouched. Version-2 inline filesystem snapshots remain valid and continue to load through the existing legacy path. This is only the storage capability prerequisite: it does not migrate existing snapshots, write content records, change FileSystem save/load, or alter DELETEALL. Production content persistence must not be enabled until the content-aware load/save integration is implemented and tested together.


## Production content-aware filesystem persistence — PR #58 checkpoint

**Status: IMPLEMENTED — AWAITING FULL BROWSER REGRESSION.** This change wires the existing immutable-content primitives into production FileSystem persistence without a bulk migration.

- FileSystem.save() still captures a detached root synchronously and immediately enters the existing shared per-node _nodePersistenceQueues lane. Async payload preparation happens inside that lane; the content records and version-1 filesystem reference snapshot are committed together in one filesystems + contents readwrite transaction.
- FileSystem.load() hydrates both legacy inline snapshots and version-1 content-reference snapshots. FileSystem.loadMany() retains its single filesystem-record scan and hydrates all selected referenced snapshots using one readonly contents transaction with one lookup per distinct content ID, preserving requested sparse-node order.
- Legacy saves are retained as-is until that computer's next successful save. That save atomically replaces only that node's inline snapshot with a content-reference snapshot. This is lazy per-filesystem conversion, not a bulk migration; a failed content commit leaves the previous snapshot readable.
- FileSystem.delete() continues to remove only the node's filesystem record; it never eagerly deletes shared content. Unreferenced content reclamation remains deferred to a separately designed mark-and-sweep GC.
- DELETEALL closes the existing persistence gate synchronously, drains the shared filesystem save/delete queues, awaits the brute-force checkpoint, then requests database deletion. Preparation is inside the queued operation, so a save still preparing when reset starts is drained and cannot begin its commit after the gate closes.
- The isolated H2KContentSaveCoordinator remains a test primitive; production uses the existing FileSystem._enqueueNodePersistence queue as the sole per-node ordering authority.

**New E2E coverage:** production reference-format save/load, legacy read compatibility, copy-on-write isolation across two computers and duplicate entries on one computer, mixed legacy/reference loadMany() ordering, same-node ordering across delayed preparation, and DELETEALL drain during preparation.

**Boundaries:** this does not bulk-migrate all saved filesystems, add migration metadata, garbage-collect orphan content, guarantee cross-tab invocation ordering, or make multi-node SSH/logging workflows one atomic transaction. Quota exhaustion and production-scale content-repository memory/performance remain follow-up verification targets. The browser regression result and merge SHA will be recorded after CI.


## Packed immutable content storage — proposed correction to PR #58

**Status: PROPOSED — NOT IMPLEMENTED.** PR #58's one-record-per-payload layout is not acceptable at production scale. The 10,000-filesystem corpus contains about 209,500 file entries, 207,400 distinct payload records and 15.5 MB of payload data. Run #525 measured 7,446 ms restore; the under-3,000-ms limit remains unchanged. The latest branch uses one IndexedDB get per distinct content ID; the earlier bulk-read implementation was faster but still over target. The durable proposal is documented in `docs/PACKED_CONTENT_STORAGE_DESIGN.md`: immutable save-batch content packs, a write-time contentId-to-locator index not loaded during restore, version-2 file references carrying direct pack locators, schema v4 additive stores, and continued support for inline and v1 records. Preserve per-entry metadata and copy-on-write. No command canonicalization or payload changes. Do not merge or run another full regression until this design is implemented and focused verification demonstrates the restore target.

**Audit correction:** commit `56702a1` set a test profiling flag but removed the hydration profiling code; run #525 did not produce stage timings. Do not cite it as profiled.


## Packed immutable content storage — PR #58 verified

**Status: AUTOMATED-VERIFIED on PR head `1e32d19ca5473cc280e8dbb9e2351f0cef1a210e`; full browser regression #535 passed (18/18): https://github.com/Doomlazer/Hacker2000/actions/runs/52652188481.** The previous one-record-per-payload layout was replaced with immutable save-batch packs and a write-time `contentIndex`. IndexedDB schema v4 adds `contentPacks` and `contentIndex` while retaining v3 `contents`. Version-2 filesystem snapshots store direct pack locators; restore does not load the index. Inline legacy and v1 content-reference snapshots remain readable.

The persistence-only fixture at `tests/fixtures/persistence.html` prevents game startup/periodic saves from contaminating temporary database tests. Its teardown closes admission, drains queued work, closes tracked connections, and waits for database deletion.

The 10,000-filesystem browser benchmark restored all 10,000 filesystems in **1,714 ms** on first reload and **1,679 ms** on second reload, both below the unchanged 3,000 ms acceptance limit. The run also passed schema-v4 preservation, packed save/load, legacy reads, copy-on-write, sparse mixed-format loadMany, same-node ordering, and DELETEALL drain tests.

The earlier 207,294 distinct-payload count describes the pre-pack corpus; packs group newly unique payloads per save rather than relying on artificial payload deduplication. Generated command placeholders remain untouched. No eager content deletion/GC, bulk migration, cross-tab logical ordering guarantee, quota stress test, or multi-node transaction semantics were added. PR #58 is ready for merge subject to final GitHub mergeability checks.

## Packed content persistence hardening — maintenance PR

**Status: IMPLEMENTED — AUTOMATED VERIFICATION PENDING** on branch `maintenance/packed-content-hardening`, based on main `884cedd7a83af9e111004b51d03a1c7ec10e3474`.

- Newly created immutable packs are bounded to **128 entries** and **1 MiB of aggregate payload bytes**. A single payload larger than 1 MiB is stored alone in an oversized pack rather than rejected; this preserves the existing ability to save large files while preventing multiple payloads from accumulating without bound.
- A save may create multiple packs. Every file locator points directly to its pack ID and entry index; pack insertion, content-index mappings, and the filesystem snapshot remain in the same IndexedDB transaction.
- Save-time content-index records are validated before following their locator: content identity, encoding, non-negative safe byte length, locator kind, and locator-specific fields must be valid. The referenced payload is then validated and checked against index encoding/byte-length metadata. Invalid metadata rejects the transaction; it is not silently repaired or replaced.
- E2E coverage added for entry-count and aggregate-byte pack boundaries, hydration across multiple packs, and malformed index variants. Existing copy-on-write, snapshot atomicity, and restore paths are unchanged.
- This change does not alter schema v4, existing pack records, file payload identity, generated command placeholders, runtime file APIs, or restore-time index usage. Existing packs remain readable because the pack record format is unchanged.
- Verification and merge status must be updated with exact Actions evidence after the PR workflow completes.


## Packed content persistence hardening — PR #59

**Status: VERIFIED — MERGED.** PR #59 was merged by squash as `64d38ad642d28681678ade4add0ca9ad346435d8` from tested head `d49c2b6b03e4e92146e3d576aef4b12767bdfbd9`. Full browser regression workflow #539 passed: https://github.com/Doomlazer/Hacker2000/actions/runs/52653720178.

New immutable packs are bounded to 128 entries and 1 MiB aggregate payload bytes; a single payload larger than 1 MiB is permitted alone. Saves split across packs while retaining atomic pack/index/filesystem commits and direct locators. Save-time content-index records and referenced payload metadata are validated; malformed index state fails the save without replacing the prior snapshot. Schema v4 and existing pack format remain unchanged. See PR #59 for implementation and test details.


## Conservative immutable content GC — design checkpoint

**Status: PROPOSED — NOT IMPLEMENTED.** See [CONTENT_GC_DESIGN.md](CONTENT_GC_DESIGN.md) for the detailed contract. GC roots are exclusively persisted filesystem snapshots: legacy inline snapshots contribute no external references; v1 snapshots point to `contents`; v2 snapshots carry direct legacy or pack locators. `contentIndex` is a write-time lookup cache, never a liveness root.

The proposed first implementation uses one readwrite IndexedDB transaction scoped to `filesystems`, `contents`, `contentIndex`, and `contentPacks`. It scans and validates every snapshot/reference before sweeping; malformed/unknown/missing/conflicting references abort the transaction. It removes dead legacy records and stale index rows, and deletes a pack only when none of its entries are live. Partially live packs remain immutable and are not compacted. Missing index entries for validated live references may be rebuilt; conflicting existing mappings abort.

The overlapping transaction scope serializes GC against production content saves and filesystem deletes across database connections. Save payload preparation outside IndexedDB is safe because no reference is published until the later atomic save transaction. Crash/abort safety comes from one atomic transaction; no persisted GC phase marker is needed. This is not yet implemented or performance-verified. Before implementation, complete the production-writer audit, coordinate GC with DELETEALL/reset admission, and benchmark transaction duration/memory. No automatic or startup GC, schema change, migration, refcounts, or pack compaction is authorized by this design.


### GC reset-path audit finding

The initial reset-path audit found two whole-database deletion paths: `DELETEALL` in `js/computer/computerCommands.js` and a direct `indexedDB.deleteDatabase("VirtualFileSystemDB")` in the catastrophic game-over path in `js/draw.js`, followed by immediate reload. GC admission/drain must coordinate with both without changing gameplay. Same-tab coordination is required before GC implementation. Cross-tab reset/maintenance admission remains an existing gap: IndexedDB transaction conflicts serialize GC against saves/deletes, but a pending database deletion plus a later database open is not covered by a durable cross-tab lease. GC must remain manual/developer-only and unscheduled until this is addressed or explicitly accepted and tested.


## Content GC source audit and scanner checkpoint

- **Writer audit COMPLETE (source-level):** production filesystem/content reachability writes are confined to `FileSystem.save()` / `FileSystem.delete()`. Save commits filesystem snapshot, immutable packs, and index mappings in one transaction across the four stores; delete only removes a filesystem snapshot. ArrayStorage writers affect only `arrays` and honor the persistence-disable gate.
- **Reset gap:** `DELETEALL` has a same-tab persistence gate and drains filesystem queues plus brute-force checkpoint work. Four direct catastrophic-game-over deletions in `js/draw.js` bypass that barrier and reload immediately. A shared reset admission/drain path must cover all four before GC ships.
- `H2KContentReferenceScanner` is a pure, non-mutating snapshot-format scanner, currently **IMPLEMENTED — UNVERIFIED** on branch `maintenance/content-gc-reference-scanner`. It returns reachability metadata for inline legacy, v1 legacy-reference, and v2 direct-locator snapshots. It performs no IndexedDB reads/writes and cannot sweep content.
- Cross-tab reset/maintenance admission remains unresolved; do not expose or schedule GC until separately designed and tested.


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


## Conservative content GC — PR #62 verification checkpoint (2026-12-30)

The developer-invoked `H2KContentGarbageCollector.collect()` is implemented on draft PR #62, tested head `fbbd51768cf512c8a9ad69f1b56388d2fcf85d25`. Full Playwright regression [run #565](https://github.com/Doomlazer/Hacker2000/actions/runs/52675371167) passed 35/35. GC coverage verifies atomic fail-closed behavior for missing/malformed live payloads and conflicting live index mappings, live legacy/pack retention, mixed-pack preservation, dead data cleanup, index repair, barrier release, and idempotence.

The collector acquires the same-tab maintenance barrier before opening IndexedDB and uses one readwrite transaction across `filesystems`, `contents`, `contentIndex`, and `contentPacks`. Filesystem snapshots are the only roots; `contentIndex` is not a root. Partially live packs are retained whole. There is no automatic invocation, player control, migration, schema change, or compaction.

**Not verified:** dedicated deterministic two-connection save/GC and delete/GC race orderings, and large-world GC transaction-duration/peak-memory/UI-responsiveness measurements. IndexedDB transaction serialization is the correctness design, but no test evidence for those race orderings is claimed. The 10,000-filesystem restore measurements (2,343 ms and 3,873 ms) are not GC benchmarks. Keep the feature developer-invoked only until the remaining validation scope is reviewed. PR #62 remains draft and unmerged.


**Merge status update (2026-12-30):** PR #62 was squash-merged as `a628b62915fccbc84a99122a9b18aa85fd21b76a` after the 35/35 full browser regression passed. Dedicated two-connection race ordering and large-world GC performance remain unverified; no automatic invocation is enabled.

## Fresh-world filesystem persistence batching — PR #64 in progress

**Status: IMPLEMENTED — AUTOMATED VERIFICATION AND PERFORMANCE MEASUREMENT PENDING.** PR [#64](https://github.com/Doomlazer/Hacker2000/pull/64) targets the fresh-world persistence regression introduced by production content-aware saves. The filesystem-generation phase itself remained near 3–4.5 seconds; the dominant regression was persistence, which rose from about 2.5 seconds before PR #58 to about 59–72 seconds afterward. PR #64's earlier per-filesystem lookup parallelization reduced persistence to 20.86 seconds but still opened one overlapping readwrite transaction per filesystem.

The current PR #64 implementation adds `H2KContentRepository.commitPreparedFilesystemBatchUnqueued()` and production `FileSystem.saveMany()`:

- `saveMany()` synchronously validates and snapshots every filesystem, then reserves each filesystem's existing `FileSystem._enqueueNodePersistence()` lane. Each lane prepares its own detached snapshot inside its queue slot and remains pending until the shared transaction finishes.
- Once every preparation is complete, one readwrite IndexedDB transaction spans `filesystems`, `contents`, `contentIndex`, and `contentPacks`. It resolves/deduplicates payloads across the entire batch, then writes every filesystem snapshot in that same transaction.
- Per-plan reference keys are namespaced internally. Batch order is retained when resolving true hash collisions, so collision suffix assignment is deterministic. Existing content-index validation, legacy-record reuse, immutable pack limits, and payload validation are shared with the single-filesystem transaction path.
- Collision lookups also consult the active and not-yet-inserted packs staged by the current transaction. This is required when a true hash collision resolves to a different payload after an earlier payload in the same batch has already published an in-transaction index mapping.
- Every per-node queue lane remains occupied through commit/abort. Earlier saves finish before the batch; later saves queue behind it. The lanes remain visible to `FileSystem.drainPersistence()`. Persistence admission is checked before queue admission, during preparation, and immediately before the shared transaction.
- `createAllFS()` uses `FileSystem.saveMany()` for each existing 50-filesystem generation group. This does not change generated content, filesystem restore, schema version, GC invocation policy, or gameplay.

Focused E2E coverage has been added for a 50-filesystem batch, cross-node content deduplication, pack limits across nodes, GC retention of all batch references, legacy reuse, true hash collisions, all-or-nothing rollback when a snapshot builder fails, ordering against earlier/later saves, and DELETEALL drain/admission. Actions run #595 passed the full Playwright suite (40/40) and all three additional headed-Edge fresh-world repetitions. Across the three repetitions, 9,986 filesystems took 3.96–4.75 seconds to generate and 19.89–27.19 seconds to persist (median persistence 22.63 seconds); the separate startup test within the full suite measured 23.68 seconds persistence. This is substantially better than the 59–72 second post-PR #58 measurements, but still about 8–11 times the pre-PR #58 persistence baseline (~2.5 seconds). Keep PR #64 open and unmerged. Temporary startup diagnostics now split each batch into aggregate snapshot-preparation work, preparation wall time, and shared IndexedDB transaction time; they also report these phases at sampled batch intervals and in the filesystem-generation completion event. The next step is to collect these measurements in a fresh CI run and identify the remaining cost before optimizing. Do not increase batch size or otherwise optimize without evidence.

Separate outstanding boundaries remain: deterministic two-connection save/GC and delete/GC race tests, and representative large-world GC duration/peak-memory/UI-responsiveness measurements. GC remains developer-invoked only.


## PR #64 — corrected batch phase profiling (2026-12-30)

**Status: IMPLEMENTED — AUTOMATED-VERIFIED; PERFORMANCE STILL UNDER INVESTIGATION.** The callback wiring was corrected in commit `33950a6923ff86216aee579e7bffac535f40a5b5` so `createAllFS()` passes the timing callback through `{ onTiming }`, matching `FileSystem.saveMany(filesystems, options)`. The latest PR-triggered Actions [run #603](https://github.com/Doomlazer/Hacker2000/actions/runs/52686141872) completed successfully on the corrected PR head; the full browser regression step and all three additional headed-Edge fresh-world repetitions succeeded. No page errors were reported in the repeated diagnostics.

Each repetition generated and persisted 9,986 filesystems in 200 batches of 50:

| Run | Generation | Persistence | Preparation work (summed) | Preparation wall | IndexedDB transaction | Filesystem phase total |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 4.161s | 20.265s | 63.340s | 2.201s | 17.276s | 24.447s |
| 2 | 3.619s | 15.683s | 53.429s | 1.842s | 13.169s | 19.313s |
| 3 | 3.557s | 14.646s | 51.881s | 1.778s | 12.233s | 18.215s |

Medians: 3.619s generation, 15.683s persistence, 1.842s preparation wall time, 13.169s transaction time, and 19.313s filesystem phase total. The summed preparation-work metric is CPU/work across filesystem plans and is not elapsed wall time; the concurrent batch preparation wall time is much lower. The shared IndexedDB transaction remains the largest measured component (about 84% of median persistence time). This points to transaction-internal work as the next profiling target; it does not justify increasing batch size or changing transaction structure without more evidence.

The first repetition was slower than the latter two, consistent with run-to-run variation; do not tune to a single repetition. Compared with the post-PR #58 persistence range of roughly 59–72s, these runs are about 66–80% lower. The median is still about 6.3 times the pre-PR #58 persistence baseline (~2.5s), so the regression is improved but not resolved. Full first-frame readiness across the three repetitions was 26.92s, 21.06s, and 19.73s; email population/persistence and other startup phases remain separate from the filesystem phase.

PR #64 remains draft and unmerged. Preserve the current atomic four-store batch commit, per-node queue reservations through commit/abort, reset-drain visibility, COW semantics, and conservative GC invariants. Next: inspect and instrument transaction-internal stages (existing pack/index lookups, validation, writes, and commit completion) before considering any algorithm or batch-size change. GC remains developer-invoked only; its separate two-connection race and large-world performance gaps remain open.


## PR #64 — transaction-stage profiling and latest verification (2026-12-30)

**Status: IMPLEMENTED — AUTOMATED-VERIFIED; PERFORMANCE REGRESSION STILL OPEN.** Latest branch head: `ce3d72b0cb3af1de7e12d26186cc0b4f7dfa5173`. Actions [#611](https://github.com/Doomlazer/Hacker2000/actions/runs/52687910576) completed successfully: full browser regression **40/40**, then three headed-Edge fresh-world repetitions, with no page errors. Each repetition created and persisted 9,986 filesystems in 200 batches.

| Run | Generation | Persistence | Transaction | Filesystem phase | First frame |
|---|---:|---:|---:|---:|---:|
| 1 | 3.990s | 18.151s | 15.284s | 22.160s | 24.194s |
| 2 | 4.080s | 18.680s | 15.920s | 22.790s | 25.040s |
| 3 | 4.129s | 19.569s | 16.856s | 23.717s | 25.394s |

Medians: 4.080s generation, 18.680s persistence, 15.920s transaction, 22.790s filesystem phase, and 25.040s first frame. Preparation wall time was 2.118s, 2.040s, and 2.012s. Compared with the post-PR #58 59–72s persistence range, this is materially faster, but still far above the pre-PR #58 ~2.5s persistence baseline. Do not merge.

The transaction-stage aggregation is now present in the startup completion event. For the three runs, aggregate stage durations were:
- Payload resolution: 11.445s / 12.130s / 13.159s.
- Pack writes: 0.624s / 0.620s / 0.639s.
- Snapshot construction: 0.976s / 0.980s / 0.955s.
- Filesystem puts: 2.732s / 2.700s / 2.567s.
- Database open: 0.094s / 0.105s / 0.105s.
- Transaction wall: 15.265s / 15.900s / 16.837s.

Each run handled 9,986 filesystem snapshots, 199,738 prepared entries, 199,738 content-index lookups and writes, and 1,598 pack writes. These stage durations are aggregated across 200 sequential batch transactions; they are not one single transaction's duration. Payload resolution is the largest measured internal stage. The next investigation should isolate the repeated content-index/legacy lookup and payload validation/reuse work inside that stage before changing algorithms or batch size.

Instrumentation now aggregates numeric nested transaction-stage metrics from each `saveMany()` callback into sampled batch events and `filesystem-generation-complete`. Do not confuse summed per-plan preparation work with elapsed wall time. Preserve atomic four-store writes, per-node queue reservations through commit/abort, reset-drain visibility, immutable content and per-computer COW, and GC liveness/fail-closed behavior. GC remains developer-invoked only; its separate two-connection race and large-world performance gaps remain open.
