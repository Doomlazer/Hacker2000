## Current pickup — terminal filesystem attachment audit (2026-12-29)

- **Main HEAD:** documentation refresh in progress; PR #35 merge commit is `350b2791c217720c8bb1dbaf16976a66f43d7ed8`.
- **Merged PR:** [#35 — Attach terminal windows to their node filesystem](https://github.com/Doomlazer/Hacker2000/pull/35).
- **Code/test head:** `857e8d643b813d75f01079cfdeb7bb8096a331cc).
- **Verified:** full Playwright browser regression passed in Actions run #375 (`52592504319`): https://github.com/Doomlazer/Hacker2000/actions/runs/52592504319
- **Change:** `attachNode()` now attaches `node.fileSystem`, the authoritative per-node filesystem instance. QA no longer overwrites local or remote terminal filesystem references and asserts strict identity after setup, including after real SSH authentication.
- **Coverage boundary:** existing local/remote filesystem command and reload-persistence scenario reused; no duplicate persistence test or extra world boot. This verifies the terminal attachment reference on the exercised local and remote paths.
- **Scope:** no persistence schema, filesystem format, SSH/session behavior, command semantics, gameplay or visual changes intended.
- **Docs:** ARCHITECTURE, ROADMAP, DEVELOPMENT_LOG updated with exact verification evidence. This handoff section is the current pickup.

## Regression testing principle — owner clarified (2026-12-29)

Regression testing should be efficient, but never at the expense of accuracy. Aim for comprehensive coverage of relevant contracts and meaningful failure modes without exhaustively repeating equivalent checks. Reuse setup and representative cases when they preserve the real production path; retain distinct tests for distinct contracts. A shortcut is acceptable only when its limitations are explicit and the evidence remains accurate. Never overstate partial, synthetic, source-audited or unverified coverage.


---

## Current operating guidance — regression scope and efficiency (2026-12-29)

- Regression testing should be efficient, but **never at the expense of accuracy**. Efficiency is a constraint on how tests are organized and reused, not a reason to weaken assertions, omit important behavior, or accept ambiguous evidence.
- Aim for comprehensive coverage of the relevant contracts and meaningful failure modes, using proportionate depth. Comprehensive does not mean exhaustively testing every permutation or duplicating equivalent checks.
- Prefer focused tests, shared fixtures, and reuse of expensive world boots where they preserve the real behavior under test. Keep distinct contracts independently covered; remove only assertions that are genuinely redundant.
- Use representative cases and risk-based boundaries when exhaustive permutations add little value. Expand coverage when a meaningful gap, regression risk, or uncertainty warrants it.
- A shortcut is acceptable only when it preserves the accuracy and diagnostic value of the evidence. If a test double, helper binding, stub, or reused setup bypasses part of the production path, document that boundary explicitly and add a separate focused test when that omitted path matters.
- Never describe partial, synthetic, source-audited, or unverified coverage as stronger than it is. Record what was tested, what was intentionally not tested, and why.

## Latest repository state — PR #33 merged (2026-12-29)

- **Current main HEAD:** `4088401ba6b059ffa6ee93cdad446786a21af966`.
- **Latest merged work:** [PR #33 — Test chained SSH connection unwinding](https://github.com/Doomlazer/Hacker2000/pull/33), squash-merged.
- **Tested code/test revision:** `51268557ba929f6e14145eb1d62b9f92a67e2b16`.
- **Verification:** **AUTOMATED-VERIFIED.** Full Playwright browser regression passed in [Actions run #365](https://github.com/Doomlazer/Hacker2000/actions/runs/52590144367) on self-hosted `win11-arm-h2k`; the Playwright job and all steps succeeded. Later commits were documentation-only.
- PR #33 exercises real `sshCommand()` twice and `exitCommand()` three times against controlled in-memory nodes, verifying chained stack/context restoration and local terminal-close behavior. Side effects are stubbed; this is a handler-level regression, not live network integration.
- Existing remote filesystem persistence coverage is already present. It verifies remote node data across reloads through real SSH/authentication, but the QA helper explicitly binds the remote node filesystem after attachment. Do not duplicate that persistence test; consider a separate production `attachNode()` filesystem-resolution test only if that gap becomes relevant.
- **No active PR from this batch.** Continue the foundation audit from the next concrete lifecycle/error boundary, applying the regression-testing guidance above.

---

## Current regression review pickup — PR #33 (2026-12-29)

- **Active PR:** [#33 — Chained SSH hop-by-hop regression](https://github.com/Doomlazer/Hacker2000/pull/33), branch `test/chained-ssh-unwind-regression`.
- **Corrected code/test revision:** `51268557ba929f6e14145eb1d62b9f92a67e2b16`; documentation commits follow this revision, so query the branch for its live HEAD before further work.
- **Current status:** AUTOMATED-VERIFIED. Earlier Actions run [#364](https://github.com/Doomlazer/Hacker2000/actions/runs/52588039803) failed on the first version of the chained-session probe. The corrected code/test revision `51268557ba929f6e14145eb1d62b9f92a67e2b16` passed the full Playwright regression in Actions [#365](https://github.com/Doomlazer/Hacker2000/actions/runs/52590144367) on self-hosted `win11-arm-h2k`; the Playwright job and all steps succeeded.
- **Test change:** the revised chained probe calls `sshCommand()` twice against controlled in-memory nodes, checks both active session contexts and account indices, then exercises each `EXIT` through return to local terminal. `attachNode`, proxy creation and logging side effects are controlled stubs; this isolates session-stack semantics while using the real command handlers.
- **Existing persistence coverage:** M1 already exercises local and remote filesystem create/write/delete through terminal commands and real reloads, reconnecting to the remote QA node after reload. The remote QA helper uses real SSH/authentication but explicitly assigns the node's `fileSystem` to the terminal after attachment. Do not add a duplicate remote persistence test. If warranted later, separately test production `attachNode()` filesystem resolution.
- **Overlap cleanup:** removed redundant DNS subfield assertions after full world-state equality. Retained the separate network command probe because DIAL and HANGUP are distinct behaviors from chained SSH unwind.
- **Suite efficiency policy:** retain one expensive fresh-world boot, reuse it for focused probes, and use real reloads only for persistence contracts. Prefer named progress/test-step boundaries and targeted QA helpers over multiple redundant full boots.
- **Documentation:** ARCHITECTURE, DEVELOPMENT_LOG, ROADMAP and this handoff record the coverage boundaries and rationale.
- **Next:** PR #33 is ready for squash merge. No runtime or persistence changes are included.


## Owner-confirmed network compatibility invariant — 2026-12-29

- SSH connections can be chained through intermediate computers. This is existing gameplay behavior, not a proposed feature.
- Preserve the full connection stack and active terminal context through multi-hop SSH. Disconnecting the newest hop must restore the preceding session.
- The regression suite must explicitly cover player → intermediate → third computer, verify stack/context at each hop, then verify one-hop disconnect restoration. Do not claim this coverage exists until a test is implemented and passes.
- This documentation update records the requirement only; it does not change runtime code or claim new test verification.

## Repository state

- **Repository:** `Doomlazer/Hacker2000`
- **Default branch:** `main`
- **Latest main HEAD before this handoff update:** `b88b8525b881811605a4033b0a13afb6966b38a7` (this handoff commit will advance main once written).
- **Latest verified application revision:** PR #31 head `afdb8a969ffc859664ecc20d78be3501a829d29a`; full Playwright browser regression passed in Actions [#354](https://github.com/Doomlazer/Hacker2000/actions/runs/52584596632) on self-hosted `win11-arm-h2k` Windows x64.
- **Latest merged work:** [PR #31 — Cover remaining startup persistence failure boundaries](https://github.com/Doomlazer/Hacker2000/pull/31), squash merge `0e7a7746376c0f9066c57ccf6fb5bbf8b44d1f81`. PRs #29–#31 now cover fresh-world generation/map/email failure propagation, saved-world restore failures, saved-world existence-check failures and fresh-world cleanup failures.
- **Verification:** **AUTOMATED-VERIFIED.** Actions #354 completed successfully; Playwright job and all steps passed. New QA probes inject the PR #31 failures through real `init()` calls and assert diagnostic markers/messages, reusing the initialized test world. PR #30's existing reload test verifies normal saved-world restoration; no dedicated injected resume-failure probe exists.
- **Current worktree:** PR #31 is merged; no active PR batch. All startup persistence boundaries record/log fatal errors. They do not retry, recover, or display new recovery UI; failure retains incomplete-startup behavior.
- **Next:** continue the foundation audit at the next concrete lifecycle/error boundary. Preserve classic-script/global compatibility, persistence formats, startup order and player-visible behavior. Avoid speculative refactors; identify a specific source/test gap first.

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

## Latest completed maintenance batch — PR #23 runtime bug fixes

- **PR:** [#23](https://github.com/Doomlazer/Hacker2000/pull/23), merged to `main`.
- **Branch:** `fix/obvious-runtime-bugs`; tested revision `396ecfb117d828cacc4dd3bfbd021532d7843862`.
- **Merge commit / main HEAD at merge:** `8499cbdb52dbfd02dcc8d715a368a1b61eb5ae0b`.
- **Verification:** Actions [#52498980921](https://github.com/Doomlazer/Hacker2000/actions/runs/52498980921), run #305, completed successfully. The Playwright browser regression job and all reported steps passed.
- **Fixes:** nuked brute-force targets no longer block later jobs; log trimming preserves the latest 100 newline-delimited entries; SCAN and fresh-world initialization consistently use `discovered`, initialized for every node including nodes without location records; `generateGiberish(length)` honors requested output length.
- **Compatibility:** gibberish generation retains the original random-call sequence. No intended gameplay, UI or persistence-schema changes.
- **Coverage:** brute-job isolation, 150-to-100-line log cleanup, repeat-scan deduplication, all-node discovery initialization, generated output lengths and RNG call counts.
- **Status:** AUTOMATED-VERIFIED and MERGED. This supersedes the old pending-verification entry.

## Latest verified batch — PR #25 network session and telephone commands

- **PR:** [#25](https://github.com/Doomlazer/Hacker2000/pull/25), branch `refactor/network-session-commands`.
- **Tested HEAD:** `0f8ba7e414de95a226354fe8d2a8ad833eba25ae`.
- **Implementation:** `sshCommand()`, `hangupCommand()` and `dialCommand()` now live in `js/computer/networkCommands.js`; `index.html` loads the file. Existing global names and dispatcher calls remain unchanged.
- **Dependencies:** SSH logging remains in `logging.js`; proxy-window construction in `computerUtils.js`; DTMF/audio in `audio.js`.
- **Verification:** **AUTOMATED-VERIFIED.** Actions [#52574947682](${runUrl}), run #321, passed the full Playwright regression on self-hosted `win11-arm-h2k`.
- **Coverage:** SSH stack/proxy/logging/cached authentication; HANGUP audio and terminal output; DIAL number filtering and DTMF dispatch; existing filesystem and persistence regressions.
- **Test-harness notes:** deterministic SCAN fixture selection and local/remote QA terminal filesystem binding were corrected during regression work. These corrections are test-only and do not alter player-facing behavior.
- **Merge:** squash-merged to `main` as `4d1ea4c65416f5054c2ba49ab05dd6d61c6eed2f`. No intended gameplay, UI, persistence schema or network-command behavior changes.


## Latest completed batch — brute-force subsystem extraction

PR #26 is merged and AUTOMATED-VERIFIED. The final PR head passed the full Playwright suite in Actions #328; see the repository development log and architecture boundary for details.

## Next recommended work

PR #26 is verified and merged. The computer-generation functions are already grouped in `js/computer/computerGeneration.js` and were verified in PR #10. The earlier note suggesting a further extraction was needed was incorrect. Next: audit `worldInitialization.js` as the orchestration boundary and identify concrete test gaps before considering a behavior-preserving change.

## Development constraints

- Work on a feature or maintenance branch; never commit directly to `main`.
- The assistant owns routine engineering delivery within agreed scope, including validation, documentation, PR management and merging completed, verified behavior-preserving work. Involve the owner before significant gameplay/visual/project-direction changes or material scope changes; do not ask for separate approval for routine merges.
- Preserve the design-first sequence: Design → Agree → Implement → Test → Document.
- Once a work item is approved, carry it through implementation, testing and documentation without requesting approval for every small corrective iteration. Ask again only for a material scope/design change or meaningful side effect.
- Use the self-hosted GitHub Actions runner `win11-arm-h2k` for Hacker2000 automation.
- After starting an Actions run, report its URL and stop polling; inspect it only after the owner reports completion or asks.
- Documentation-only commits should not trigger the full test workflow. Mixed/code changes still should.
- Distinguish VERIFIED, IMPLEMENTED — UNVERIFIED, OBSERVED / SOURCE-AUDITED, PROPOSED / SPECULATIVE and DEFERRED accurately.


## Latest verified maintenance closeout — PR #27

- **Main HEAD:** `32cc968b2b582c1ed28426e2ac41a182afb7a0cb`.
- **PR #27:** [Remove inert JSON script tags](https://github.com/Doomlazer/Hacker2000/pull/27), squash-merged as the current HEAD.
- **Verification:** Full Playwright browser regression passed on self-hosted `win11-arm-h2k` in [Actions run #332](https://github.com/Doomlazer/Hacker2000/actions/runs/52577369096), against final PR head `cf7adfbf1f5f71a0f892522ef37d884be161b117`.
- Removed four inert `tex.javascript` JSON script tags; actual dataset loading remains on the existing `h2kFetchJson()` path. Corrected workflow labels to `[self-hosted, Windows, X64]`.
- No gameplay, visual, persistence-schema or external-connectivity changes.
- **Next recommended work:** source-audit `js/world/worldInitialization.js` orchestration (dataset loading, node preparation, batched filesystem generation/persistence, DNS and email setup). Preserve startup sequence, random-call order, 9,986-location/10,000-node distinction and existing persistence formats; identify concrete coverage gaps before proposing a refactor.


## Latest source audit — world initialization (2026-12-29)

- **Status:** OBSERVED / SOURCE-AUDITED only; no code changes or new runtime verification.
- **Audited main revision:** `e223216652477f9c06d10e62cd718067ce283df6`.
- `js/world/worldInitialization.js` coordinates dataset fetch/shuffle, location-aligned node preparation and account generation, 50-item filesystem generation/save batches, map/DNS setup, email population/provider saves, and first-frame scheduling. The generation functions already live in `js/computer/computerGeneration.js`; do not repeat that extraction.
- **Source-level risk:** async loader transitions and the calls from `loadNodes()` to `createAllFS()`, `createAllFS()` to `loadMap()`, and `loadMap()` to `createAllEmails()` are not consistently awaited/returned. Startup filesystem/email errors may escape the intended local catches. This has not been confirmed as a runtime failure.
- **Must preserve:** 9,986 locations versus 10,000 nodes; location-index alignment; startup phase order; random-number consumption; 50-item batch/concurrency behavior; generated filesystem/email content; existing IndexedDB records and serialized formats; classic-script global entry points.
- **Existing test reuse:** `tests/e2e/authentication.spec.js` already performs the expensive fresh-world boot and validates account metadata, representative filesystems, all provider mappings, DNS filesystems, mailbox samples, special-node content, and fresh filesystem record keys/counts after DELETEALL.
- **Specific test gaps:** assert both location and node counts plus their asymmetry explicitly; assert phase ordering; exercise startup error propagation for filesystem generation/save, DNS save and email population/provider save. Extend the existing scenario/QA instrumentation rather than launching another fresh-world boot.
- **Next recommended step:** implement only the focused QA instrumentation/assertions first, run the existing Playwright suite on `win11-arm-h2k`, then decide whether the async orchestration needs a minimal behavior-preserving correction. No gameplay, visual, schema or generation-algorithm change is in scope.


## Current pickup update — PR #28 merged (2026-12-29)

- **Current main HEAD:** `71085702157a3a33f1e8e1d64b50027665cfd813` (PR #28 squash merge).
- **Latest verified application/test revision:** PR #28 head `34d8d016f9b41f3c6fee51989c4fb895064d6e61`.
- **Verification:** **AUTOMATED-VERIFIED.** Full Playwright regression passed in [Actions run #336](https://github.com/Doomlazer/Hacker2000/actions/runs/52579472483) on self-hosted `win11-arm-h2k` (labels `self-hosted`, `Windows`, `X64`); Playwright job and all steps succeeded.
- **Merged work:** PR [#28 — Lock world initialization contracts](https://github.com/Doomlazer/Hacker2000/pull/28). The existing fresh-world scenario now asserts the 10,000-node / 9,986-location / 14 difference invariant and ordered startup phase markers through the first game frame. QA probe exposes `nodeCount`. Existing costly boot reused; no additional boot.
- **Scope:** test-only; no production runtime/gameplay/visual/persistence-schema/generated-content changes.
- **Still open:** source-audited detached async phase transitions may leave filesystem/email startup failures outside one common error boundary. This remains a source-level risk, not a confirmed runtime defect. PR #28 does not test failure propagation.
- **Next recommended work:** add focused startup failure-boundary coverage for filesystem generation/persistence, DNS filesystem save, email population and provider persistence. Then use the evidence to determine whether a minimal behavior-preserving async orchestration correction is warranted. Preserve phase order, random-call consumption, batch size/concurrency, 9,986/10,000 asymmetry, filesystem formats, persistence records and classic-script globals. Do not add another full fresh-world boot if the existing scenario can host the probes.


## Current pickup — PR #32 merged (2026-12-29)

- **Current `main` HEAD:** `e80c2809f20907f49089c730334f9f09e6afc0c0`.
- **Latest verified application revision:** PR #32 head `44f1e891d1864c81eb1757a5783bc69ee7ed8073`; full Playwright regression passed on self-hosted `win11-arm-h2k` in [Actions run #360, attempt 2](https://github.com/Doomlazer/Hacker2000/actions/runs/52585905904). Initial attempt was cancelled during job setup; retry succeeded with all steps.
- **Latest merged work:** [PR #32 — Extract interactive authentication handshake](https://github.com/Doomlazer/Hacker2000/pull/32), squash merge `e80c2809f20907f49089c730334f9f09e6afc0c0`.
- **Implementation:** `js/computer/authentication.js` now owns interactive terminal username/password prompt handling through `handleAuthenticationInput(win, command)`; dispatcher remains in `computerCommands.js`. Failure thresholds and successful login state are covered by Playwright probes.
- **Compatibility:** existing prompt behavior, counters, disconnect/stack-pop behavior, account matching/coercion, logging, compromised-account tracking, `lastAuthAccount` and filesystem-directory reset preserved. Existing quirks intentionally remain; this was not a security-hardening pass. No intended gameplay, visual, schema or external-network changes.
- **Current work:** PR #32 is merged; no active PR from this batch. Repository documentation has been updated across ARCHITECTURE.md, DEVELOPMENT_LOG.md, ROADMAP.md and this handoff.
- **Next recommended work:** implement the explicit chained-SSH regression already required above: player → intermediate → third computer, assert active terminal/session context and stack at each hop, then disconnect one hop and assert restoration of the intermediate session. This tests an owner-confirmed existing behavior; do not redesign networking or assume active-session persistence across reload.


## Chained SSH close semantics — explicit invariant

- Each SSH hop is independently closable with `EXIT`: from the third computer return to the intermediate; another `EXIT` returns to the player's machine; local `EXIT` retains its existing terminal-close behavior.
- Source-audited existing implementation: `exitCommand()` pops one entry from `player.nodeStack`, reattaches the terminal to the preceding node, refreshes proxy text and restores that node's last-authenticated account context.
- `HANGUP` is a separate dialed-phone-call command, not the SSH disconnect mechanism.
- Required Playwright regression: player → intermediate → third computer; assert stack, active terminal/node and authentication context at each hop; `EXIT` once to intermediate, `EXIT` again to player, then verify local `EXIT` behavior. This test is not yet implemented/verified. Do not assume SSH stack persistence across reload.
