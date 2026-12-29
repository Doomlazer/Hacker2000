# LLM Handoff — Hacker2000

**Read first:** [Documentation and Handoff Strategy](DOCUMENTATION_STRATEGY.md). It defines the evidence labels, source-of-truth hierarchy, benchmark provenance rules and required handoff format.

## Current pickup — 2026-12-29

### Repository state
- Repository: [Doomlazer/Hacker2000](https://github.com/Doomlazer/Hacker2000)
- Default branch: main.
- Main HEAD immediately before this handoff refresh: f0aa32eacdfb936b2a0f2bf9efe2648359c5bf6b. This handoff commit will advance main; on the next session, resolve the live main HEAD before relying on any SHA.
- Latest merged application change: PR #36, merge commit 18451660d51bc922c6b7b2af150dc686575473e8.
- Latest verified application/test revision: PR #36 head 56d76129166b3532c183f363de9d22ebd8736e13. Full Playwright browser regression passed on self-hosted win11-arm-h2k in [Actions run #380](https://github.com/Doomlazer/Hacker2000/actions/runs/52595208893).
- Documentation-only commits after PR #36 do not change the tested application revision. GitHub Pages is enabled and the repository homepage is https://doomlazer.github.io/Hacker2000/; live deployment status was not independently verified.

### Current task and scope
The owner requested a correction to the documentation/handoff strategy so technical knowledge remains accurate, reusable and current. The new authoritative process is in DOCUMENTATION_STRATEGY.md. This task changes documentation only; no runtime code or tests have been changed.

The prior user-facing requests remain open:
1. Change the world-generation progress label from “Loading game data” to wording that accurately says the game/world is being created (suggested text: “Creating game world”).
2. Investigate the reported saved-game reload slowdown without conflating it with fresh-world generation.

### Performance findings — keep workloads separate
- **USER-REPORTED:** the approximately 70-second fresh-world generation figure predates the switch to headed Edge. The owner reports fresh-world generation time remained essentially unchanged after the switch. The 70-second historical figure is therefore not a headed-Edge baseline and is not evidence of a current fresh-world regression.
- **OBSERVED / provenance incomplete:** an approximately 9.5-second saved-world restore figure, including approximately 9.2 seconds attributed to loading 10,000 filesystems, was previously repeated in conversation. Its exact app/test SHA, browser mode/version, runner and artifact have not yet been re-established. Do not use it as a comparable headed-Edge baseline until provenance is recovered.
- **USER-REPORTED:** saved-game reload became suddenly much slower while fresh-world generation appeared unchanged. This has not yet been independently reproduced or diagnosed. No root cause is established.
- SOURCE-AUDITED: tests/e2e/startup-performance.spec.js measures **fresh-world startup** only. It captures browser launch, navigation, startup phases and first-frame timing. It is not a saved-world reload benchmark.
- SOURCE-AUDITED: tests/e2e/authentication.spec.js performs real reloads and checks restored persistence state, and logs startup diagnostics. Its functional assertions do not enforce a reload-time performance threshold. A passing persistence regression cannot establish acceptable reload performance.

### Branch / worktree note
- Branch perf/batch-world-filesystem-restore exists. It was created during the interrupted reload-performance investigation. No code or documentation changes were committed to that branch during the interrupted work; verify its live tip and diff before reusing it. Do not assume it is current or merge-ready.
- No active PR was created for that investigation.

### Next action
First recover the provenance of the historical saved-world restore timing and identify the last comparable headed-Edge reload measurement (if one exists). Inspect relevant commit/test/workflow history before drawing conclusions. If no comparable baseline exists, establish one with a controlled reload diagnostic on the current main revision, recording browser mode/version, runner, app/test SHAs, workload and phase timings. Keep this separate from the fresh-world diagnostic. Then address the progress-label wording as a small independent UI correction and update the relevant docs with exact verification evidence.

### Relevant project invariants
- Preserve established gameplay, visuals, save formats and player-visible behavior during foundation cleanup.
- SSH connections can be chained through intermediate computers; preserve the connection stack and hop-by-hop EXIT behavior.
- Simulated SSH/DIAL do not connect to real systems or place real calls. Audio streaming is the documented real-network exception.
- Do not introduce gameplay redesign, visual changes, persistence schema changes, DNS manipulation, cryptography/decryption mechanics or new external network services without the required owner discussion.
- The assistant owns routine engineering execution, testing, documentation and merge within agreed scope. The owner controls gameplay/visual decisions and meaningful product/scope tradeoffs. Honor explicit stop/hold instructions.

## Authoritative references
- [Documentation and Handoff Strategy](DOCUMENTATION_STRATEGY.md) — rules and evidence requirements.
- [Game Bible](GAME_BIBLE.md) — high-level project intent and design.
- [Feature Inventory](FEATURES.md) — implemented behavior and verification status.
- [Roadmap](ROADMAP.md) — open work and deferred decisions.
- [Architecture](ARCHITECTURE.md) and [Technical Reference](TECHNICAL_REFERENCE.md) — current technical contracts.
- [Development Log](DEVELOPMENT_LOG.md) — dated history, test evidence and corrections.
- [Browser QA tests](../tests/README.md) — test setup and harness constraints.
