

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
