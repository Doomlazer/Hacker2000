# Roadmap

This file tracks open work only. Completed changes and their evidence belong in [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) and GitHub history.

## Open work

### On-demand filesystem lifecycle — accepted future goal

- **Status:** PLANNED — architecture/design work; not part of the current accuracy audit.
- The accepted direction is to generate most computer filesystems on demand and persist each computer's state in IndexedDB.
- Current implementation eagerly generates and persists 9,986 location-backed filesystems during fresh-world initialization and restores filesystem objects for all 10,000 node records on resume. Do not describe the on-demand lifecycle as implemented.
- Before implementation, design how filesystem generation, persistence, caching/in-memory attachment, remote SSH access and session restoration preserve existing player-visible behavior and save compatibility. No code changes are authorized by this roadmap entry alone.


### Startup failure presentation — owner UX decision

- **Status:** SOURCE-AUDITED; no user-visible recovery screen is implemented.
- `init()` catches IndexedDB world-check, saved-world resume, fresh-world cleanup, and fresh-world generation failures, records test-mode diagnostics where enabled, and writes details to the browser console. The failing path returns without scheduling the game frame, leaving the canvas blank/inert.
- Existing E2E checks verify selected diagnostic boundaries, not a player-visible explanation or recovery action.
- A minimal startup error state could identify the failed phase, show a safe message and retry/reload guidance, and preserve saved data. Because this changes the startup UI, defer implementation until the owner chooses the presentation/behavior.


### MAL local execution semantics — owner decision

- **Status:** SOURCE-AUDITED; implementation is incomplete and the intended command scope needs owner direction before code changes.
- `malCommand()` calls `commandHandler(win, true)`. The `mal` flag checks the local Mal90 `C:\\System\\bin` list, but it does not switch `win.node`, the active filesystem, or the effective account to the local computer.
- Filesystem handlers such as `PWD`, `LS`, `TOUCH`, `WRITE`, and `DEL` therefore continue using the terminal's attached remote node/account. The previous manual claim that MAL fully executes locally was inaccurate; the manual and references now mark it experimental and describe the limitation.
- A correct local execution context would need defined behavior for commands that manipulate SSH hops, authentication, or global UI. Do not silently change those gameplay semantics; obtain owner direction before implementation.

### Broader project accuracy review

- **Status:** IN PROGRESS — source/documentation and design-intent alignment.
- Documentation/design-intent corrections are complete through PRs [#39](https://github.com/Doomlazer/Hacker2000/pull/39) and [#40](https://github.com/Doomlazer/Hacker2000/pull/40). Command/help corrections are recorded in PRs [#42](https://github.com/Doomlazer/Hacker2000/pull/42) and [#44](https://github.com/Doomlazer/Hacker2000/pull/44); the explicit SSH username fix is in [PR #43](https://github.com/Doomlazer/Hacker2000/pull/43); owner-authorized MAP RESET, SCAN, SU and simulated SSH-key modernization is complete in [PR #45](https://github.com/Doomlazer/Hacker2000/pull/45).
- Continue auditing startup diagnostics, player-facing status/help, command descriptions and test-coverage claims against current source and runtime evidence. Record evidence-backed discrepancies and corrections in the development log.
- Keep the remaining audit evidence-led and behavior-preserving. The owner-authorized command/auth scope is complete; further gameplay or visual changes remain subject to the usual owner discussion.
