

## PR #36 — verify remote filesystem reads after SSH reconnects (2026-12-29)

- **Status:** **AUTOMATED-VERIFIED / MERGED.**
- **PR:** [#36](https://github.com/Doomlazer/Hacker2000/pull/36), branch `test/remote-ssh-filesystem-reconnect-read`.
- **Tested head:** `56d76129166b3532c183f363de9d22ebd8736e13`.
- **Squash merge:** `18451660d51bc922c6b7b2af150dc686575473e8`.
- **Verification:** Full Playwright browser regression passed on self-hosted `win11-arm-h2k`, Actions [run #380](https://github.com/Doomlazer/Hacker2000/actions/runs/52595208893), run ID `52595208893`; Playwright job and all steps succeeded.
- **Test behavior:** within the existing fresh-world/reload scenario, write updated remote file content through authenticated SSH after reload, then reconnect twice independently and READ the same file. The helper verifies the terminal is attached to the exact authoritative node filesystem after authentication; no QA-only filesystem rebinding is performed.
- **Test correction:** the initial run #378 failed because the assertion expected READ contents in terminal transcript output. Source inspection confirmed READ opens a separate reader window and leaves only `Opening...` in the terminal. Updated the QA helper to capture `originalText` from reader windows created by the command and assert that payload, while also asserting the terminal status. Run #380 passed.
- **Coverage limits:** two reconnect reads are verified; no separate reload is performed between reconnects, and this is not a live external-network test. Existing M1 coverage remains responsible for persistence across reload.
- **Scope:** test and QA harness only. No production runtime, gameplay, visual, network protocol or persistence schema changes.
