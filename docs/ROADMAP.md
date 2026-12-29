

## 2026-12-29 — Remote filesystem reads after SSH reconnects — VERIFIED / MERGED

- **PR #36:** [Verify remote filesystem reads after SSH reconnects](https://github.com/Doomlazer/Hacker2000/pull/36), squash merge `18451660d51bc922c6b7b2af150dc686575473e8`.
- **Tested head:** `56d76129166b3532c183f363de9d22ebd8736e13`.
- **Verification:** Full Playwright browser regression passed on `win11-arm-h2k`, Actions [#380](https://github.com/Doomlazer/Hacker2000/actions/runs/52595208893); Playwright job and all steps succeeded.
- Reused the existing fresh-world/reload scenario. After reload, test writes to the remote QA filesystem through authenticated SSH, then reconnects twice and reads the updated content each time.
- The helper asserts production terminal/filesystem identity (`win.fileSystem === node.fileSystem`) and captures READ payload from the separate reader window. The terminal itself only displays `Opening...` for a successful READ.
- The first PR run failed because the assertion inspected terminal output rather than the reader window. Corrected the observation and the subsequent push-triggered run #380 passed.
- **Limits:** this adds reconnect-read coverage, not a new reload per reconnect or a live external-network test. Existing M1 tests continue to cover remote filesystem persistence across reload.
- Test/harness only; no runtime, gameplay, visual, network protocol or persistence schema changes.
