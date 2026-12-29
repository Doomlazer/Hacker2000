# Roadmap

This file tracks open work only. Completed changes and their evidence belong in [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) and GitHub history.

## Open work

### On-demand filesystem lifecycle — accepted future goal

- **Status:** PLANNED — architecture/design work; not part of the current accuracy audit.
- The accepted direction is to generate most computer filesystems on demand and persist each computer's state in IndexedDB.
- Current implementation eagerly generates and persists 9,986 location-backed filesystems during fresh-world initialization and restores filesystem objects for all 10,000 node records on resume. Do not describe the on-demand lifecycle as implemented.
- Before implementation, design how filesystem generation, persistence, caching/in-memory attachment, remote SSH access and session restoration preserve existing player-visible behavior and save compatibility. No code changes are authorized by this roadmap entry alone.

### Unix-like command and SSH authentication simulation — owner-authorized

- **Status:** APPROVED — design and implementation required; not yet implemented.
- The owner authorized gameplay changes to `SCAN`, `SU` and SSH authentication/logging, with period-appropriate Unix-like behavior and maintainable implementation prioritized over preserving the current placeholder mechanics.
- **`SCAN`:** IMPLEMENTED and automated-VERIFIED on the current feature branch (Actions run #415). The random global sample is replaced with deterministic batches of up to 100 undiscovered, non-nuked hosts in the selected country. Results report simulated SSH plus DNS/mail services derived from existing node metadata, update map discovery, and populate a predictable queue. `SCAN REG` now displays all queued registrations together. Entirely simulated; no real network requests.
- **`SU`:** replace the window-local `admins` list mutation with real per-session effective-user switching against the current computer's existing account model and filesystem permission checks. Support sensible Unix-like syntax (default root, named account, password prompt, failure handling, and return/switch semantics) without silently granting privileges or confusing account IDs with world-location IDs. Audit all filesystem operations and command contexts for the correct effective account.
- **SSH key authentication:** currently cached successful credentials are stored in compromised-device state and reused by `SSH [IP]`; this is not key-based authentication. Evaluate a lightweight, persistent, period-appropriate public-key model (client private-key identity, remote account authorized public key, fingerprint/algorithm metadata, and explicit key-vs-password authentication result). Implement only if it creates meaningful gameplay/logging value without heavyweight cryptography, fragile persistence, or disproportionate command/UI complexity. Do not label the existing credential cache as SSH keys.
- SSH connection logs should state the actual authentication method (for example, public-key authentication versus password authentication), so players inspecting logs can understand why a connection was accepted. Preserve chained SSH and hop-by-hop `EXIT` behavior.
- **Map reset:** owner indicates zoom level 5 is the likely intended default because fresh startup uses 5. Treat 5 as the chosen target unless later corrected; align `MAP RESET` behavior, tests and help with fresh startup.
- **Implementation approach:** inspect and document the account/session/filesystem permission contracts first; define focused regression tests; implement in small behaviorally coherent slices; preserve save compatibility unless a migration is explicitly designed and tested. Update player help, technical reference, feature inventory, roadmap and handoff as each slice lands.
- **Authorization:** this entry records explicit owner authorization for the above gameplay changes. It supersedes the earlier behavior-preserving-only constraint for these named commands/authentication features; unrelated gameplay, visuals, external networking and save-format changes remain out of scope.

### Broader project accuracy review

- **Status:** IN PROGRESS — source/documentation and design-intent alignment.
- Documentation/design-intent corrections are complete through PRs [#39](https://github.com/Doomlazer/Hacker2000/pull/39) and [#40](https://github.com/Doomlazer/Hacker2000/pull/40). Command/help corrections are recorded in PRs [#42](https://github.com/Doomlazer/Hacker2000/pull/42) and [#44](https://github.com/Doomlazer/Hacker2000/pull/44); the explicit SSH username fix is in [PR #43](https://github.com/Doomlazer/Hacker2000/pull/43).
- Continue auditing startup diagnostics, player-facing status/help, command descriptions and test-coverage claims against current source and runtime evidence. Record evidence-backed discrepancies and corrections in the development log.
- The map-reset zoom mismatch is now an accepted correction: `MAP RESET` should restore scale 5, matching fresh startup.
- Keep this audit evidence-led and behavior-preserving. Do not expand into gameplay redesign or broad architecture changes without discussion.