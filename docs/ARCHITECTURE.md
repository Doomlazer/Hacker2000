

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
