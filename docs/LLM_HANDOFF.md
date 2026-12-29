# Current pickup — post-M1 baseline (2026-12-29)

## Repository state

- **Repository:** `Doomlazer/Hacker2000`
- **Default branch:** `main`
- **Latest maintenance merge:** `7b9bbbfeb5e9f3c6f39556a5034ac133bf28bfd9` (PR #3; docs-only PR filtering fix)
- **Merged M1 commit:** `7d095c84721e08c79f1fb6ac517fd9cc2f01f7cc`
- **M1 PR:** [#1 — Complete M1 persistence and regression hardening](https://github.com/Doomlazer/Hacker2000/pull/1) — CLOSED / MERGED.
- **Latest workflow fix:** PR #3 merged; docs-only path exclusions now apply to both `push` and `pull_request` events.
- **Latest workflow verification:** Actions #246 passed the full Playwright suite on `win11-arm-h2k`; Actions #245 push run was cancelled by the shared concurrency rule. The docs-only skip itself has not yet had a post-fix docs-only event test.
- **Current next task:** owner-run ordinary-browser smoke check; see `ORDINARY_BROWSER_SMOKE_TEST.md`.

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

Continue the P0 reliability baseline without adding gameplay features:

1. Run the prepared [ordinary-browser smoke checklist](ORDINARY_BROWSER_SMOKE_TEST.md) in a private/incognito context for clean-world startup and resume.
2. Do not repeat filesystem create/write/delete persistence retests; those covered paths are automated-VERIFIED and manual repetition is deferred.
3. Record browser/OS, exact steps, observed result and any defects. Only promote items to VERIFIED after actual execution evidence.
4. After the smoke check, classify remaining P0 items in `ROADMAP.md` against the agreed milestone scope before selecting further implementation work.

## Development constraints

- Work on a feature or maintenance branch; never commit directly to `main`.
- Preserve the design-first sequence: Design → Agree → Implement → Test → Document.
- Once a work item is approved, carry it through implementation, testing and documentation without requesting approval for every small corrective iteration. Ask again only for a material scope/design change or meaningful side effect.
- Use the self-hosted GitHub Actions runner `win11-arm-h2k` for Hacker2000 automation.
- After starting an Actions run, report its URL and stop polling; inspect it only after the owner reports completion or asks.
- Documentation-only commits should not trigger the full test workflow. Mixed/code changes still should.
- Distinguish VERIFIED, IMPLEMENTED — UNVERIFIED, OBSERVED / SOURCE-AUDITED, PROPOSED / SPECULATIVE and DEFERRED accurately.
