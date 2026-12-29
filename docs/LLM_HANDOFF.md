

## Current pickup — PR #36 merged (2026-12-29)

- **Current `main` HEAD:** `18451660d51bc922c6b7b2af150dc686575473e8` (PR #36 squash merge).
- **Latest verified application/test revision:** PR #36 head `56d76129166b3532c183f363de9d22ebd8736e13`; full Playwright browser regression passed on self-hosted `win11-arm-h2k` in [Actions run #380](https://github.com/Doomlazer/Hacker2000/actions/runs/52595208893). Playwright job and all steps succeeded.
- **Latest merged work:** [PR #36 — Verify remote filesystem reads after SSH reconnects](https://github.com/Doomlazer/Hacker2000/pull/36). Test-only QA harness and E2E assertions. After reload, test writes remote file content through authenticated SSH, then reads it through two independent SSH reconnects. The helper checks `win.fileSystem === node.fileSystem`; no manual QA filesystem rebinding.
- **Important test detail:** READ opens a separate reader window. The terminal transcript reports `Opening...`; actual file contents are on the new reader's `originalText`. The QA helper returns this separately as `readerOutput`. Initial run #378 failed due to inspecting the wrong output surface; corrected run #380 passed.
- **Coverage boundary:** reconnect-read behavior is covered twice after reload. No additional reload occurs between reconnects; existing M1 coverage remains responsible for remote filesystem persistence across reload. Not a live external-network test.
- **Scope:** no production runtime, gameplay, visuals, network protocol or persistence schema changes.
- **Actions trigger note:** `.github/workflows/browser-tests.yml` runs on branch `push` and on PR `opened`/`reopened`; subsequent PR branch updates are tested by the push event. When checking a pushed PR revision, query the `push` event for its head SHA. The successful #380 run was push-triggered; a pull-request-event lookup correctly returned no run for that commit.
- **Active PRs from this work:** none. PR #34 was closed as superseded by PR #36; it was not merged or verified.
- **Next recommended step:** continue the M1 foundation audit from the next concrete, behavior-preserving lifecycle or state-boundary risk. Re-read this handoff and the architecture/roadmap before editing. Preserve the one-expensive-world-boot test strategy and the risk-based regression policy. Do not introduce gameplay, visual, persistence schema, or external-network changes without the required owner discussion.
