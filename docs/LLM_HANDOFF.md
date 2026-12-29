# Current pickup — foundation restructuring (2026-12-29)

## Repository state

- **Repository:** `Doomlazer/Hacker2000`
- **Default branch:** `main`
- **Current main HEAD:** `51e47fb808a13199483667505175f8b7fe2c2ec7` (PR #8 — world initialization and development QA harness extraction).
- **Latest verified full regression:** Actions [#262](https://github.com/Doomlazer/Hacker2000/actions/runs/52488330578), successful on self-hosted `win11-arm-h2k`; the Playwright browser regression step passed for the PR code revision.
- **Merged architecture steps:** PR #5 shared IndexedDB transaction boundary (Actions #250 passed); PR #7 world persistence orchestration extraction (Actions #256 passed); PR #8 world initialization and development QA harness extraction (Actions #262 passed).
- **Current work:** no implementation PR is awaiting merge. The next planned batch is to extract the cohesive virtual-computer generation cluster from `js/computer/computerUtils.js` into `js/computer/computerGeneration.js`, preserving classic-script globals, generation order and random-number consumption.
- **PR #8:** [Separate world initialization and development QA harness](https://github.com/Doomlazer/Hacker2000/pull/8) — CLOSED / MERGED at `51e47fb808a13199483667505175f8b7fe2c2ec7`. Its tested application-code revision was `e2d9a9ce6d6d73cb4120309051818056392f7093`; subsequent branch commits were documentation-only. Actions #262 passed.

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

1. Start the next substantial architecture batch: move the six virtual-computer generation functions (`generateGiberish()`, `createFS()`, `fsDNS()`, `fsV1d30Dr0m3()`, `createAccounts()`, and `populateEmailServers()`) from `computerUtils.js` into `js/computer/computerGeneration.js`.
2. Before editing, inspect the current merged source, all references to those functions, script ordering in `index.html`, the QA bridge, and the existing Playwright scenario.
3. Preserve generation order, random-number consumption, global function names, filesystem formats, IndexedDB schema and gameplay behavior. Add inexpensive structural generation-invariant assertions to the existing browser regression rather than booting a second fresh world.
4. Implement the extraction, focused local checks and documentation as one coherent batch; run full Actions once at the batch boundary and report the URL without polling.
5. Keep architecture, roadmap, development log and this handoff synchronized with verified repository state.

## Development constraints

- Work on a feature or maintenance branch; never commit directly to `main`.
- Preserve the design-first sequence: Design → Agree → Implement → Test → Document.
- Once a work item is approved, carry it through implementation, testing and documentation without requesting approval for every small corrective iteration. Ask again only for a material scope/design change or meaningful side effect.
- Use the self-hosted GitHub Actions runner `win11-arm-h2k` for Hacker2000 automation.
- After starting an Actions run, report its URL and stop polling; inspect it only after the owner reports completion or asks.
- Documentation-only commits should not trigger the full test workflow. Mixed/code changes still should.
- Distinguish VERIFIED, IMPLEMENTED — UNVERIFIED, OBSERVED / SOURCE-AUDITED, PROPOSED / SPECULATIVE and DEFERRED accurately.
