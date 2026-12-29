# Current pickup — foundation restructuring (2026-12-29)

## Repository state

- **Repository:** `Doomlazer/Hacker2000`
- **Default branch:** `main`
- **Current main HEAD:** `35252caf099ca9cfa34c162c366647817fc7da59` (PR #9 documentation update after PR #8; PR #10 remains unmerged).
- **Latest verified full regression:** Actions [#262](https://github.com/Doomlazer/Hacker2000/actions/runs/52488330578), successful on self-hosted `win11-arm-h2k`; the Playwright browser regression passed for PR #8's application-code revision.
- **Merged architecture steps:** PR #5 shared IndexedDB transaction boundary (Actions #250 passed); PR #7 world persistence orchestration extraction (Actions #256 passed); PR #8 world initialization and development QA harness extraction (Actions #262 passed).
- **Current work branch:** `refactor/extract-computer-generation`.
- **Current implementation revision:** `5cf667d9824fe7a037171da00a32f7adda020c98` (application code; subsequent commits are documentation-only).
- **Current work:** extract six procedural computer-generation functions into `js/computer/computerGeneration.js`; keep `computerUtils.js` focused on interactive/runtime behavior. Extend the existing Playwright scenario with generated-world invariants.
- **Pull request:** [#10 — Separate virtual computer generation](https://github.com/Doomlazer/Hacker2000/pull/10), OPEN.
- **Branch tip:** `14844b6267e465e6d020edbb72f38a17081ee469` before this verification-status documentation update.
- **Verification status:** AUTOMATED-VERIFIED for the application-code revision `5cf667d9824fe7a037171da00a32f7adda020c98`. Actions [#52490630515](https://github.com/Doomlazer/Hacker2000/actions/runs/52490630515) completed successfully on `win11-arm-h2k`; the Playwright job and browser regression step passed. Later commits in the PR branch were documentation-only. PR #10 remains OPEN and unmerged pending owner approval.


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

1. PR #10's computer-generation extraction is AUTOMATED-VERIFIED by Actions [#52490630515](https://github.com/Doomlazer/Hacker2000/actions/runs/52490630515) on `win11-arm-h2k`; the tested application-code revision is `5cf667d9824fe7a037171da00a32f7adda020c98`.
2. The batch moves `generateGiberish()`, `createFS()`, `fsDNS()`, `fsV1d30Dr0m3()`, `createAccounts()`, and `populateEmailServers()` into `js/computer/computerGeneration.js`; `computerUtils.js` retains window factories and interactive computer behavior.
3. The existing browser scenario checks generated location/account metadata plus representative filesystem, command, DNS, provider-host, mailbox and special Mal90 invariants without another fresh-world boot.
4. PR #10 remains OPEN and unmerged; await explicit owner approval before merging.
5. After the owner decides on PR #10, re-audit the remaining computer/runtime boundary before choosing the next cohesive extraction.

## Development constraints

- Work on a feature or maintenance branch; never commit directly to `main`.
- Preserve the design-first sequence: Design → Agree → Implement → Test → Document.
- Once a work item is approved, carry it through implementation, testing and documentation without requesting approval for every small corrective iteration. Ask again only for a material scope/design change or meaningful side effect.
- Use the self-hosted GitHub Actions runner `win11-arm-h2k` for Hacker2000 automation.
- After starting an Actions run, report its URL and stop polling; inspect it only after the owner reports completion or asks.
- Documentation-only commits should not trigger the full test workflow. Mixed/code changes still should.
- Distinguish VERIFIED, IMPLEMENTED — UNVERIFIED, OBSERVED / SOURCE-AUDITED, PROPOSED / SPECULATIVE and DEFERRED accurately.
