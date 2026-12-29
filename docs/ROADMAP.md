# Roadmap

This file tracks open work only. Completed changes and their evidence belong in [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) and GitHub history.

## Open work

### On-demand filesystem lifecycle — accepted future goal

- **Status:** PLANNED — architecture/design work; not part of the current accuracy audit.
- The accepted direction is to generate most computer filesystems on demand and persist each computer's state in IndexedDB.
- Current implementation eagerly generates and persists 9,986 location-backed filesystems during fresh-world initialization and restores filesystem objects for all 10,000 node records on resume. Do not describe the on-demand lifecycle as implemented.
- Before implementation, design how filesystem generation, persistence, caching/in-memory attachment, remote SSH access and session restoration preserve existing player-visible behavior and save compatibility. No code changes are authorized by this roadmap entry alone.

### Broader project accuracy review

- **Status:** IN PROGRESS — source/documentation and design-intent alignment.
- Documentation/design-intent corrections are complete through PRs [#39](https://github.com/Doomlazer/Hacker2000/pull/39) and [#40](https://github.com/Doomlazer/Hacker2000/pull/40). Command/help corrections are recorded in PRs [#42](https://github.com/Doomlazer/Hacker2000/pull/42) and [#44](https://github.com/Doomlazer/Hacker2000/pull/44); the explicit SSH username fix is in [PR #43](https://github.com/Doomlazer/Hacker2000/pull/43).
- Continue auditing startup diagnostics, player-facing status/help, command descriptions and test-coverage claims against current source and runtime evidence. Record evidence-backed discrepancies and corrections in the development log.
- **Open owner decision:** fresh startup initializes map zoom scale to 5, while `MAP RESET` currently sets it to 4. Help now documents the actual behavior. Decide whether reset should restore the fresh-start scale of 5 or intentionally retain 4 before changing the visual behavior.
- Keep this audit evidence-led and behavior-preserving. Do not expand into gameplay redesign or broad architecture changes without discussion.