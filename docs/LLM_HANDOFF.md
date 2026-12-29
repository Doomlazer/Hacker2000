# Current pickup — foundation restructuring (2026-12-29, end of session)

## Repository state

- **Repository:** `Doomlazer/Hacker2000`
- **Default branch:** `main`
- **Current main HEAD:** `9cf034b61d7ccd69d5b3e1f10b40039689050d29` (PR #21 documentation-only handoff/roadmap/development-log refresh after PR #20).
- **Latest verified full regression:** Actions [#52496249948](https://github.com/Doomlazer/Hacker2000/actions/runs/52496249948), successful on self-hosted `win11-arm-h2k`; Playwright passed for PR #20 map/discovery command extraction.
- **Merged architecture steps:** PR #5 shared IndexedDB transaction boundary; PR #7 world persistence orchestration; PR #8 world initialization and development QA harness; PR #10 virtual-computer generation; PR #15 mail-window runtime; PR #16 filesystem command handlers; PR #20 map/discovery command handlers.
- **Current work branch:** `fix/obvious-runtime-bugs` (pending verification/PR); based on main `9cf034b61d7ccd69d5b3e1f10b40039689050d29`.
- **Latest completed batch:** PR #20 map/discovery handlers are merged and automated-verified. `mapCommand()`, `scanCommand()` and `regCommand()` now live in `js/computer/mapCommands.js`.
- **Pull request:** [#10 — Separate virtual computer generation](https://github.com/Doomlazer/Hacker2000/pull/10), MERGED.
- **Merge commit:** `02c8a4e999a33659a85fc13055170516733382ed`.
- **Verification status:** AUTOMATED-VERIFIED for application-code revision `5cf667d9824fe7a037171da00a32f7adda020c98`. Actions [#52490630515](https://github.com/Doomlazer/Hacker2000/actions/runs/52490630515) completed successfully on `win11-arm-h2k`; the Playwright job and browser regression step passed. No application-code changes followed the tested revision in PR #10.

## Standing ownership and execution rule — READ FIRST

This is a persistent operating rule, not a preference to reconfirm in each conversation:

- **The assistant owns routine engineering delivery end to end** within the agreed project direction: inspect and plan the work, make sound technical/architectural decisions, implement, validate, maintain documentation, manage branches and PRs, and merge completed, validated engineering changes.
- **Do not ask the owner to approve routine engineering steps or routine merges.** In particular, do not finish a validated, behavior-preserving refactor and then ask whether to merge it. That decision is part of the assistant's engineering responsibility unless an explicit hold or repository constraint says otherwise.
- The owner is the decision-maker for gameplay and visual design. Roadmap priorities and major direction are jointly controlled. **Before making a significant gameplay, visual, scope, or project-direction change, explain the tradeoff and get the owner's input.**
- Ask the owner only when a meaningful design choice, material scope change, unresolved product decision, or consequential tradeoff genuinely requires their judgment. Do not turn ordinary implementation choices, corrective iterations, testing, documentation, PR handling, or merges into approval checkpoints.
- Once a work item is agreed, carry it through implementation, testing, documentation, and merge without repeatedly asking for permission at each small step.
- Work in coherent batches. Keep the owner informed with concise reports of meaningful changes, verification evidence/limitations, and the next step. Do not make the owner supervise routine task sequencing or wait through unnecessary CI polling.
- **Every new chat or handoff must follow this rule automatically. Do not ask the owner to repeat or restate it.** If an earlier note or PR description conflicts with this standing rule, this section is authoritative unless the owner has given a newer, explicit instruction for that specific task.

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

## Completed architecture extractions — PRs #15 and #16

### Player mail window runtime — VERIFIED and MERGED
- PR [#15](https://github.com/Doomlazer/Hacker2000/pull/15) merged at `27a6d3185b01e6de4e7e28d1d587f2133a86e69a`.
- Actions [#52494203488](https://github.com/Doomlazer/Hacker2000/actions/runs/52494203488) passed on self-hosted `win11-arm-h2k`.
- `attachMailFilesystem()`, `loadMailFolders()`, `loadPlayerMailbox()` and `spawnMailWin()` live in `js/computer/mailWindow.js`; classic-script globals and call sites remain unchanged.

### Filesystem command handlers — VERIFIED and MERGED
- PR [#16](https://github.com/Doomlazer/Hacker2000/pull/16) merged at `d9b4b4b919f38eeaf428a7d990aa189943b1d03e`.
- Actions [#52495039935](https://github.com/Doomlazer/Hacker2000/actions/runs/52495039935) passed on self-hosted `win11-arm-h2k`; Playwright browser regression completed successfully.
- `getFileCommandTarget()`, `touchCommand()`, `writeCommand()`, `deleteFileCommand()`, `readCommand()`, `cdCommand()`, `lsCommand()` and `pwdCommand()` live in `js/computer/filesystemCommands.js`. Existing command names, dispatcher integration, path resolution, permissions, output and persistence calls are preserved.
- The Playwright scenario now covers PWD/CD/LS navigation and invalid path/file targets. Existing successful filesystem persistence and save-failure coverage remains.

## Latest completed work — map and network-discovery command extraction

- **PR:** [#20](https://github.com/Doomlazer/Hacker2000/pull/20), merged at `37b5d301c837acf82286103b743c26125aa3aae7`.
- **Tested code revision:** `511ec66cf37aeeb336eb73f8250c82fdd83d49aa`.
- Moved `mapCommand()`, `scanCommand()` and `regCommand()` into `js/computer/mapCommands.js`; dispatcher/global interfaces and classic-script integration are unchanged.
- Playwright coverage includes map toggles, centering/reset/zoom, deterministic SCAN discovery and SCAN REG output.
- **Verification:** Actions [#52496249948](https://github.com/Doomlazer/Hacker2000/actions/runs/52496249948) passed on `win11-arm-h2k`. Status: AUTOMATED-VERIFIED and MERGED.
- Function bodies were source-compared and moved unchanged. Existing map/player/world globals and rendering/input ownership remain as before.

## Current maintenance batch — obvious runtime bug fixes

- **Branch:** `fix/obvious-runtime-bugs`, based on main `9cf034b61d7ccd69d5b3e1f10b40039689050d29`.
- **Implemented — UNVERIFIED:** brute-force loop skips nuked targets rather than blocking later jobs; log cleanup now uses `j.length`; SCAN uses `n.discovered`; node initialization sets `discovered` and removes the old misspelled field; `generateGiberish(length)` truncates output to the requested length.
- **RNG compatibility:** generator retains the old generation loop and random-call sequence; only the returned text length changes.
- **Regression coverage:** targeted Playwright probes cover all five behaviors, including repeat scans and newline-preserving log truncation.
- **Next:** run the self-hosted Playwright workflow, fix any failures, then merge the validated PR and refresh this handoff with the merge SHA and Actions evidence.

## Next recommended work

At the next session, re-audit the remaining computer/runtime responsibilities and select the next cohesive, behavior-preserving extraction. Candidate groups include network session commands (`sshCommand()`, `hangupCommand()`, `dialCommand()`) or a cohesive security/bruteforce group; inspect dependencies and current tests before choosing. Do not begin implementation until the next batch is scoped. No further code work was started after PR #20 merge.


After this batch is verified and merged, continue auditing computer/runtime responsibility boundaries. Preserve existing command semantics and visual behavior; raise meaningful design or scope tradeoffs before implementation.

## Development constraints

- Work on a feature or maintenance branch; never commit directly to `main`.
- The assistant owns routine engineering delivery within agreed scope, including validation, documentation, PR management and merging completed, verified behavior-preserving work. Involve the owner before significant gameplay/visual/project-direction changes or material scope changes; do not ask for separate approval for routine merges.
- Preserve the design-first sequence: Design → Agree → Implement → Test → Document.
- Once a work item is approved, carry it through implementation, testing and documentation without requesting approval for every small corrective iteration. Ask again only for a material scope/design change or meaningful side effect.
- Use the self-hosted GitHub Actions runner `win11-arm-h2k` for Hacker2000 automation.
- After starting an Actions run, report its URL and stop polling; inspect it only after the owner reports completion or asks.
- Documentation-only commits should not trigger the full test workflow. Mixed/code changes still should.
- Distinguish VERIFIED, IMPLEMENTED — UNVERIFIED, OBSERVED / SOURCE-AUDITED, PROPOSED / SPECULATIVE and DEFERRED accurately.
