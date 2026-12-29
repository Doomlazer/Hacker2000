

## Remote filesystem reconnect reads — PR #36 — VERIFIED / MERGED

- **PR:** [#36 — Verify remote filesystem reads after SSH reconnects](https://github.com/Doomlazer/Hacker2000/pull/36), squash-merged to `main` as `18451660d51bc922c6b7b2af150dc686575473e8` on 2026-12-29.
- **Tested PR head:** `56d76129166b3532c183f363de9d22ebd8736e13`.
- **Verification:** **AUTOMATED-VERIFIED.** Full Playwright browser regression passed on self-hosted `win11-arm-h2k`, Actions [run #380](https://github.com/Doomlazer/Hacker2000/actions/runs/52595208893), run ID `52595208893`. The Playwright job and every reported step succeeded.
- Reuses the existing fresh-world/reload scenario. After reload, the test writes updated content to the remote QA filesystem over the real authenticated SSH terminal path, then performs two separate SSH reconnects and reads the updated file on each connection.
- The QA helper asserts `win.fileSystem === node.fileSystem` after the production attachment path. It does not rebind the terminal filesystem in the test.
- **READ output contract:** `readCommand()` opens a separate reader window through `spawnReadWin()`; the terminal transcript reports only `Opening...`. The QA helper now captures the new reader window's `originalText` separately as `readerOutput`. Assertions check both the terminal status and actual reader payload. The initial PR #36 run failed because the test incorrectly expected file contents in the terminal transcript; this was a test-observation error, not evidence of a failed filesystem read. The corrected run #380 passed.
- **Coverage boundary:** verifies a remote write after reload and successful reads over two independent authenticated SSH reconnects, including production terminal/filesystem object identity. It does not add a new reload between each reconnect or claim a live external-network test. Existing M1 persistence coverage remains the source for remote filesystem data surviving reload.
- Test and QA harness changes only. No production runtime, gameplay, visuals, network protocol, or persistence schema changes.
