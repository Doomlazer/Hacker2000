# Documentation and Handoff Strategy

**Status:** Authoritative documentation workflow for this repository.  
**Adopted:** 2026-12-29

This document defines how project knowledge is recorded so another developer or LLM can resume work without relying on chat history, inferred context, or stale summaries.

## 1. Source-of-truth hierarchy

Use each document for one purpose. Do not make multiple documents competing authorities.

1. **Checked-in source and tests** — authoritative for what is implemented and what a test actually exercises.
2. **Git history, pull requests and CI runs** — authoritative for when a change happened, which revision was tested, and whether it merged.
3. **GAME_BIBLE.md** — authoritative for project identity, approved design direction, pillars and high-level project state.
4. **FEATURES.md** — inventory of implemented behavior and its evidence/verification status.
5. **ARCHITECTURE.md / TECHNICAL_REFERENCE.md** — current implementation structure, invariants, data flows and technical contracts. Keep these descriptive and source-grounded.
6. **ROADMAP.md** — current outstanding work, risks, decisions needed and deferred goals. It is not a second development log.
7. **DEVELOPMENT_LOG.md** — append-only dated record of meaningful discoveries, decisions, changes, test results, corrections and superseded conclusions.
8. **LLM_HANDOFF.md** — concise, replaceable pickup summary for the next session. It points to the other records; it must not become a second historical archive.
9. **DOCUMENTATION_STRATEGY.md** — rules governing all of the above.

When documents disagree, do not silently choose the most convenient statement. Check source, tests and Git/CI evidence; correct the current authoritative document and append a dated correction to the development log. Preserve the superseded claim as history when it explains a prior decision or mistake.

## 2. Separate current state from history

- LLM_HANDOFF.md contains exactly one current pickup section. Replace it when the pickup changes; do not append successive sections titled “current”, “latest”, or “next”.
- DEVELOPMENT_LOG.md is append-only. Never rewrite old entries to make history look cleaner. Add a correction/supersession entry that links to the old claim and explains the evidence.
- ROADMAP.md contains only open work and its current status. Remove or close completed items there, while retaining their historical evidence in the development log.
- Architecture and technical references describe the current implementation. Add dated history only when it explains an important migration or invariant; link to the development log for chronology.
- The Game Bible is not a substitute for technical handoff details.
- Do not copy a full status block into several documents. Put the authoritative detail in one place and link to it.

Every handoff must state its “as of” date and exact repository HEAD. If the branch or HEAD cannot be verified live, say so explicitly rather than reusing a remembered SHA.

## 3. Evidence and status vocabulary

Use these labels consistently:

- **IMPLEMENTED** — present in the checked-in source; no runtime verification implied.
- **SOURCE-AUDITED** — relevant code was inspected and the stated behavior follows from that inspection; not necessarily executed.
- **AUTOMATED-VERIFIED** — the named test passed at the exact recorded test/code revision. State what the test covers and its boundaries.
- **MANUALLY-VERIFIED** — the owner or tester actually performed the named steps in the named environment and reported the result.
- **OBSERVED** — a measurement or behavior was seen, but the cause or repeatability is not established.
- **USER-REPORTED** — reported by the owner; preserve the report accurately without presenting it as independently reproduced.
- **PROPOSED** — a suggested change not yet accepted or implemented.
- **DEFERRED** — intentionally postponed; include the reason or condition for revisiting.
- **SUPERSEDED** — a previous conclusion or plan replaced by newer evidence. Keep the historical entry and link to the replacement.

Never promote a status without new evidence. A green CI run does not prove manual browser behavior, and source inspection does not prove runtime performance.

## 4. Required provenance for technical claims and test evidence

For every meaningful code change, audit finding, regression, or verification result, capture as applicable:

- Date (UTC where CI/Git timestamps are used).
- Repository, branch, exact commit SHA, and whether it is a PR head, merge commit, or current branch HEAD.
- Changed paths and concise change intent.
- Test command/workflow, test name, exact run URL/ID, result, runner, OS/architecture, browser name/channel/version, headed/headless mode and relevant configuration.
- What was actually exercised, what was stubbed or bypassed, and what was not covered.
- Whether the result was reproduced, and how many comparable repetitions exist.
- Any failed attempt that materially changed the diagnosis, including the original mistaken assertion/measurement and the correction.
- Manual validation must identify who reported it and the environment/steps when known.

Do not infer missing fields. Write “not recorded”, “not available”, or “not independently verified”. Never fabricate a test command, browser version, timing, runner or CI result.

A PR's tested head and its merge commit are different identities; record both. A later documentation-only commit does not change which application revision was tested. For push-triggered workflow runs, identify the push event and tested SHA; do not accidentally cite a PR-event run for a different revision.

## 5. Performance measurements: never conflate unlike workloads

Treat each performance workload as a separate benchmark with its own baseline and history. At minimum, distinguish:

- **Fresh-world generation:** new game creation, including its actual measured phases.
- **Saved-world reload/resume:** loading existing saved arrays and restoring per-node filesystems and runtime state.
- **Navigation/browser launch:** browser process startup and page navigation, which are not game startup.
- **First-frame/readiness:** define the exact readiness marker; it is not interchangeable with navigation completion or total user-perceived startup.

Every performance record must identify:
- Workload and exact start/end markers.
- App commit SHA and test commit SHA.
- Browser engine, channel and version; headed/headless mode.
- Runner/hardware, OS and architecture.
- Relevant environment/configuration, dataset/world size and whether this is a fresh or warmed profile.
- Phase timings and total elapsed time, with units.
- Number of runs and summary statistic (individual values, median/range where possible).
- Whether the measurement is an automated diagnostic, CI observation, local measurement or owner report.

Never compare results across browser modes, browser versions, machines, datasets, test harnesses or different readiness definitions as if they were a controlled before/after. If provenance is missing, retain the value as a historical observation with **provenance incomplete**; do not use it as a regression baseline.

When a performance regression is reported:
1. Record the user's exact distinction and report before hypothesizing.
2. Find the last known comparable measurement and the first known slow measurement.
3. Verify the commits, test code, browser mode/version, runner and workload for both.
4. Reproduce on a controlled environment and separate the phases.
5. Compare source changes between the last known-good and first known-slow application revisions.
6. Add a regression guard only after measuring variance and selecting a threshold that is meaningful for the same runner/configuration.
7. Keep functional correctness and performance assertions separate; passing persistence assertions does not establish acceptable reload performance.

### Current performance-history correction (2026-12-29)

- **USER-REPORTED:** the approximately 70-second fresh-world generation measurement predates the switch to headed Edge. The owner reports fresh-world generation time remained essentially unchanged after that switch. Keep this distinct from saved-world reload and do not treat the historical figure as a headed-Edge baseline.
- **Recovered historical measurement:** Actions [run #73](https://github.com/Doomlazer/Hacker2000/actions/runs/52455242588), tested commit `4c8a1d43639d3bc3f26458f62c799b1fabc7c2fd` on 2026-12-29 at 05:17 UTC, recorded 9,208 ms restoring 10,000 filesystems, 146 ms loading saved arrays, 9,506 ms to resume completion, and 9,508 ms to first game frame. Fresh-world filesystem generation was 69,071 ms and first frame 70,891 ms. The workflow at that revision used headless Chromium on a self-hosted Windows ARM64 UTM runner; the exact Chromium version and runner name were not recorded. The run later failed a separate world-state equality assertion after the timing had been captured. This measurement predates the IndexedDB transaction refactor and is not comparable to current headed-Edge measurements.
- **Controlled pre-optimization headed-Edge baseline:** Actions [run #383](https://github.com/Doomlazer/Hacker2000/actions/runs/52599864831), test revision `6fabc74ae068e651522c0d14f8227d400cd855bf`, used headed Microsoft Edge 159.0.4402.78 on self-hosted `win11-arm-h2k`, Windows x64. The existing sequential restore took 3,608 ms and 3,704 ms on two reloads.
- **Same-environment A/B diagnostic:** Actions [run #387](https://github.com/Doomlazer/Hacker2000/actions/runs/52600880538), test revision `c0ee43369d2534aa0805dff248baa048276173a5`, measured the current sequential loader at 3,796/4,224 ms, the pre-transaction-refactor request-success sequential loader at 3,706/3,297 ms, and the batched loader at 796/898 ms. This small sample shows the dominant cost is the 10,000 serial IndexedDB open/read/close operations; waiting for transaction completion in the shared helper may add some overhead but is not the main cost.
- **AUTOMATED-VERIFIED / MERGED:** PR [#37](https://github.com/Doomlazer/Hacker2000/pull/37), tested head `8d0c84ec2c4b18efed38e416d5c1544992e3d054`, squash merge `5cbe4307a0fe4513f7de5cb0c1c65304c43d5d6d`. The production resume path now uses one readonly transaction with `getAllKeys()` and `getAll()`, then maps records by node ID. Actions [run #388](https://github.com/Doomlazer/Hacker2000/actions/runs/52601281577) (push) recorded 816/801 ms; [run #389](https://github.com/Doomlazer/Hacker2000/actions/runs/52601507577) (pull_request) recorded 808/797 ms. Both passed on headed Edge 159.0.4402.78, `win11-arm-h2k`, Windows x64. The reload test now enforces a 3,000 ms upper bound for the 10,000-filesystem restore on that dedicated runner. After merge, main push [run #390](https://github.com/Doomlazer/Hacker2000/actions/runs/52601717765) also passed on the merge commit and recorded 813/793 ms.
- **Diagnosis:** the saved-world restore path was structurally expensive because it awaited 10,000 individual IndexedDB opens and reads sequentially. The original 9.2-second observation already used this pattern; the user's reported abrupt change was not established as a same-device before/after regression. The batch restore removes the dominant serial overhead. The fresh-world startup diagnostic remains a separate workload and is not a reload benchmark.

## 6. Change and verification workflow

For each meaningful task:

1. Read the current handoff, relevant roadmap items, architecture/technical reference, and the latest development-log entries.
2. Verify live branch/HEAD and inspect the relevant source, tests, workflow and history. Do not assume the handoff SHA is still current.
3. Write a short scope statement: intended behavior, invariants to preserve, files likely involved, tests needed, and explicit non-goals.
4. Identify the correct existing test or add a focused test for a distinct contract. Reuse expensive fixtures only when the real production path remains exercised; document stubs and coverage limits.
5. Run focused checks during iteration and the full browser regression at meaningful PR boundaries. Performance work also needs a workload-appropriate diagnostic; functional regression tests alone are insufficient.
6. Review the diff and test evidence. Do not describe a test as passing unless the exact run confirms it.
7. Update affected technical references and roadmap status, append a development-log entry, and replace the handoff pickup.
8. For code work, use a feature/maintenance branch and complete the agreed PR workflow. Docs-only updates may follow the repository's established direct-to-main practice.
9. End with a concise report of changed files, commit/PR, exact verification and limitations, and the next concrete action.

The assistant owns routine engineering execution, including implementation, validation, documentation and merge within the agreed scope. The owner decides gameplay/visual direction and meaningful product or scope tradeoffs. Do not ask for approval for routine engineering steps. Honor an explicit instruction to stop or hold work.

## 7. Handoff format

The current handoff should be short and answer, in this order:

1. **As of:** date, repository, branch and exact HEAD (verified live).
2. **Current work item:** one sentence describing the actual active task and its scope.
3. **Verified baseline:** latest merged app revision and latest relevant passing test run, with exact SHAs and links.
4. **Current findings:** only supported facts, with status labels and source/test pointers.
5. **Open risks / unknowns:** explicitly list missing evidence and what must not be assumed.
6. **Next action:** one concrete step that can be started without reconstructing chat history.
7. **Relevant invariants:** only the ones material to the next task; link to the detailed docs.

Do not include a full project history, closed task queue, stale branch snapshot, or every old PR in the handoff. Those belong in the development log and Git history.

## 8. Review checklist before committing documentation

- [ ] Every “current/latest” statement was checked against live Git/CI state.
- [ ] All commit SHAs are correctly identified as PR head, merge commit, or current HEAD.
- [ ] Each test claim names the actual test/run and describes its coverage boundary.
- [ ] User reports are labeled as such; unverified claims are not upgraded.
- [ ] Performance workloads and browser configurations are kept separate.
- [ ] Unknown provenance is stated, not guessed.
- [ ] Current-state docs contain no stale “next” or duplicate current-pickup sections.
- [ ] Historical corrections are appended, not silently rewritten.
- [ ] The handoff has one clear next action and links to the authoritative detail.
