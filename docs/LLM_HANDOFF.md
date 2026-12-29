# LLM Handoff — Hacker2000

## Current repository state — 2026-12-29

- **Repository:** https://github.com/Doomlazer/Hacker2000
- **Default branch:** `main` (read the live branch ref for the exact current HEAD; this document is updated on main).
- **Latest merged application change:** PR #36, squash merge `18451660d51bc922c6b7b2af150dc686575473e8`. All commits after that merge are documentation-only; the latest game code is already on `main`.
- **Latest verified application/test revision:** PR #36 head `56d76129166b3532c183f363de9d22ebd8736e13`; full Playwright browser regression passed on self-hosted `win11-arm-h2k` in [Actions run #380](https://github.com/Doomlazer/Hacker2000/actions/runs/52595208893).
- **Playable deployment:** repository metadata declares GitHub Pages enabled and identifies https://doomlazer.github.io/Hacker2000/ as the homepage. The app is served from root `index.html`; no application-code commits have followed the tested PR #36 merge. The Pages build/status endpoint was not independently readable during this check, so do not claim a live deployment was verified from the API.

## Latest verified work

- [PR #36 — Verify remote filesystem reads after SSH reconnects](https://github.com/Doomlazer/Hacker2000/pull/36) is merged. After reload, the test writes remote file content through authenticated SSH, then reads it through two independent SSH reconnects.
- The helper asserts `win.fileSystem === node.fileSystem`. READ opens a separate reader window; its payload is captured from `originalText`, while the terminal transcript reports `Opening...`.
- Full Playwright regression passed in Actions #380. The initial run #378 failure was a test-observation mistake (checking the terminal instead of the reader window), corrected before the passing run.
- Chained SSH is supported: the player can connect through an intermediate computer, then use that computer as the origin for another SSH connection. Per-hop `EXIT` unwinds one session at a time. PR #33 provides automated handler-level coverage; this is not a live external-network test.
- No production runtime, gameplay, visuals, network protocol or persistence schema changes were made in PR #36.

## Next action — short human smoke check

Run [ORDINARY_BROWSER_SMOKE_TEST.md](ORDINARY_BROWSER_SMOKE_TEST.md) against the GitHub Pages URL. It is intentionally limited to about 5–10 minutes of hands-on checking, plus first-time world generation: fresh launch, reload/resume, terminal input, one SSH path only if credentials are immediately available, and basic desktop/map interaction.

Do not repeat automated persistence, mailbox, brute-force checkpoint, save-failure, reconnect-read or chained-SSH regression cases manually. Mark unavailable checks SKIPPED rather than spending time setting up elaborate test conditions. Record concrete failures only. If this short smoke check passes, treat the M1 foundation stabilization acceptance as complete; defer QA-account/test-credential/harness cleanup to pre-release/player-registration work.

## Workflow notes

- `.github/workflows/browser-tests.yml` runs on branch `push` and on PR `opened`/`reopened`; later same-repository branch updates are tested by the push event.
- Docs-only changes are excluded from the browser regression workflow.
- Preserve the one-expensive-world-boot strategy and risk-based regression. Run focused checks for narrow changes and full Playwright at meaningful PR boundaries.
- Code changes go on feature/maintenance branches, not directly on `main`. Docs-only updates may be committed directly to `main`.
- Keep verified, implemented-but-unverified, source-audited, proposed and deferred work clearly distinguished.

## Project guardrails

- Preserve established gameplay, visuals, save formats and player-visible behavior during foundation cleanup.
- Do not introduce gameplay redesign, visual changes, persistence schema changes, or new external network/services without the required owner discussion.
- Preserve simulated-network behavior, including chained SSH. Simulated SSH/DIAL do not connect to real computers or place real calls; Archive.org/user-selected audio streaming is the documented real network exception.
- Do not implement DNS manipulation or cryptography/decryption mechanics without separate discussion and approval.
- The user owns gameplay/visual decisions and jointly controls roadmap priorities. The assistant owns routine engineering, architecture, implementation, validation and documentation within the agreed scope.
