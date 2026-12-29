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
- **`SU`:** IMPLEMENTED on the current feature branch; pending browser verification. `SU [username]` defaults to root; root can switch without a password, non-root users must authenticate as the target account, failed challenges retain the current identity, and filesystem operations use the existing account-index permission model. Effective account identity is tracked per SSH hop and restored by `EXIT`.
- **SSH key authentication:** currently cached successful credentials are stored in compromised-device state and reused by `SSH [IP]`; this is not key-based authentication. Evaluate a lightweight, persistent, period-appropriate public-key model (client private-key identity, remote account authorized public key, fingerprint/algorithm metadata, and explicit key-vs-password authentication result). Implement only if it creates meaningful gameplay/logging value without heavyweight cryptography, fragile persistence, or disproportionate command/UI complexity. Do not label the existing credential cache as SSH keys.
- **SSH authentication logging/session identity:** IMPLEMENTED on the current feature branch; per-hop identity and `EXIT` restoration passed the browser regression suite in Actions run #433. Logs distinguish password, cached credentials and public-key authentication; the new key-auth path awaits its dedicated E2E run.
- **Public-key simulation:** IMPLEMENTED on the current feature branch; pending browser verification. `SSH-KEYGEN` stores a simulated private/public pair in the active account's virtual `.ssh` directory; `SSH-COPY-ID USER@IP` password-authenticates once and installs the public identity in the target account's `authorized_keys`; later SSH logins use `publickey`. The `h2k-sim-rsa` identity/fingerprint is a lightweight game mechanic, not real RSA cryptography or a real SSH handshake. No external networking is involved.
- **Map reset:** owner indicates zoom level 5 is the likely intended default because fresh startup uses 5. Treat 5 as the chosen target unless later corrected; align `MAP RESET` behavior, tests and help with fresh startup.
- **Implementation approach:** inspect and document the account/session/filesystem permission contracts first; define focused regression tests; implement in small behaviorally coherent slices; preserve save compatibility unless a migration is explicitly designed and tested. Update player help, technical reference, feature inventory, roadmap and handoff as each slice lands.
- **Authorization:** this entry records explicit owner authorization for the above gameplay changes. It supersedes the earlier behavior-preserving-only constraint for these named commands/authentication features; unrelated gameplay, visuals, external networking and save-format changes remain out of scope.

### Broader project accuracy review

- **Status:** IN PROGRESS — source/documentation and design-intent alignment.
- Documentation/design-intent corrections are complete through PRs [#39](https://github.com/Doomlazer/Hacker2000/pull/39) and [#40](https://github.com/Doomlazer/Hacker2000/pull/40). Command/help corrections are recorded in PRs [#42](https://github.com/Doomlazer/Hacker2000/pull/42) and [#44](https://github.com/Doomlazer/Hacker2000/pull/44); the explicit SSH username fix is in [PR #43](https://github.com/Doomlazer/Hacker2000/pull/43).
- Continue auditing startup diagnostics, player-facing status/help, command descriptions and test-coverage claims against current source and runtime evidence. Record evidence-backed discrepancies and corrections in the development log.
- The map-reset zoom mismatch is now an accepted correction: `MAP RESET` should restore scale 5, matching fresh startup.
- Keep this audit evidence-led and behavior-preserving. Do not expand into gameplay redesign or broad architecture changes without discussion.