# Current pickup — foundation restructuring (2026-12-29)

## Repository state

- **Repository:** `Doomlazer/Hacker2000`
- **Default branch:** `main`
- **Current main HEAD:** `cebb2c66cfe20b1b31012a768f22f763516303ec` (PR #7 — world persistence orchestration extraction).
- **Latest verified full regression:** Actions [#256](https://github.com/Doomlazer/Hacker2000/actions/runs/52486223570), successful on self-hosted `win11-arm-h2k`; Playwright job completed successfully for PR #7 code head `eaf8a61e8b370659f288d841f0e7597e8cde1524`.
- **Merged architecture steps:** PR #5 shared IndexedDB transaction boundary (Actions #250 passed); PR #7 world persistence orchestration extraction (Actions #256 passed).
- **Current work branch:** `refactor/separate-world-initialization`
- **Implementation code HEAD:** `e2d9a9ce6d6d73cb4120309051818056392f7093` (subsequent commits update project documentation; see PR #8 for the live branch tip).
- **Current work:** extract fresh-world data loading/generation, map setup, filesystem/email population into `js/world/worldInitialization.js`; extract temporary QA account setup and `window.__H2K_TEST__` bridge into `js/testing/developmentTestHarness.js`. `main.js` retains global runtime state, startup entry, and frame loop. `index.html` loads both modules as classic scripts after their dependencies.
- **Verification status:** AUTOMATED-VERIFIED. Actions [#262](https://github.com/Doomlazer/Hacker2000/actions/runs/52488330578) completed successfully on `win11-arm-h2k`; the Playwright browser regression step passed for the PR code revision. Source boundaries and script order were also inspected. PR #8 remains open and requires owner approval before merge.
- **Pull request:** [#8 — Separate world initialization and development QA harness](https://github.com/Doomlazer/Hacker2000/pull/8), OPEN. Actions [#262](https://github.com/Doomlazer/Hacker2000/actions/runs/52488330578) completed successfully on `win11-arm-h2k`; the Playwright regression passed for the PR code revision. Later branch commits update documentation only. PR #8 remains open pending owner merge approval.

## M1 disposition

M1 persistence hardening is closed out and merged. The latest full regression before merge was Actions [#242](https://github.com/Doomlazer/Hacker2000/actions/runs/52480720193), successful on the self-hosted runner `win11-arm-h2k` (one Playwright end-to-end test passed in 1.3 minutes). It verified:

- Local and remote filesystem create/write/delete behavior across real page reloads.
- Email-provider filesystem/message persistence and direct player mailbox access.
- Player/world/DNS state, game-clock continuity, terminal transcript restoration and exact brute-force checkpoint continuation (owner accepts up to roughly one second of repeated search).
- Representative background-save failure reporting/recovery and atomic world-array batch rollback.
- Complete `DELETEALL`: the database is absent before fresh-world initialization; the fresh arrays store has exactly ten expected keys, the filesystems store has exactly 9,986 location-backed records, no orphan `bruteJobs` key exists, and no prior brute windows return.

**Verification boundary:** these are automated results for the covered paths. The owner explicitly deferred repeating filesystem persistence tests manually. Do not claim human verification or universal browser/device storage durability. No post-merge Actions run has been inspected or claimed; #242 is the last verified full regression.

## Known issues and explicit limits

- **OBSERVED / USER-REPORTED:** clicking inside the email body unexpectedly changes the selected email. Not fixed; keep separate from M1 and do not start a mail UI overhaul without a scoped design decision.
- Full email UI send/receive, active nuclear-event persistence, independent failure injection at every background-save callsite, child-window reload lifecycle (reader/card/audio/Minesweeper), broad focus/drag/scroll/map interaction coverage, and ordinary-browser smoke testing remain outside the automated M1 evidence.
- The owner has not reported completing an ordinary-browser smoke test. Do not mark it complete.
- Manual filesystem persistence retests remain deferred; do not ask the owner to repeat them as part of the next smoke check.

## Temporary QA cleanup gate

Keep the development-only QA accounts/credentials, `?testMode=1`, `window.__H2K_TEST__`, and Playwright QA scaffold for now because they support ongoing regression coverage. Remove them before release or before implementing player registration, as previously agreed. Treat that cleanup as a separately scoped task; do not remove the harness in this baseline follow-up.

## Next recommended work

Continue foundation restructuring without changing established gameplay:

1. Complete the automated Playwright regression for PR #7 on `win11-arm-h2k`.
2. If green, merge the behavior-preserving world-persistence extraction.
3. Inspect the remaining startup/world-generation responsibilities in `main.js` and select the next cohesive extraction.
4. Keep architecture, roadmap, development log and this handoff synchronized so a new chat can resume from repository state.

## Development constraints

- Work on a feature or maintenance branch; never commit directly to `main`.
- Preserve the design-first sequence: Design → Agree → Implement → Test → Document.
- Once a work item is approved, carry it through implementation, testing and documentation without requesting approval for every small corrective iteration. Ask again only for a material scope/design change or meaningful side effect.
- Use the self-hosted GitHub Actions runner `win11-arm-h2k` for Hacker2000 automation.
- After starting an Actions run, report its URL and stop polling; inspect it only after the owner reports completion or asks.
- Documentation-only commits should not trigger the full test workflow. Mixed/code changes still should.
- Distinguish VERIFIED, IMPLEMENTED — UNVERIFIED, OBSERVED / SOURCE-AUDITED, PROPOSED / SPECULATIVE and DEFERRED accurately.
