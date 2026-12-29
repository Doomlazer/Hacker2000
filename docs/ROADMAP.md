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
- Keep the remaining audit evidence-led and behavior-preserving outside the owner-authorized command/auth scope below. The owner explicitly authorized gameplay changes to SCAN and SU, and approved evaluating lightweight SSH key-pair simulation.

### Owner-authorized command and SSH-auth modernization — final verification

- **Status:** IMPLEMENTED and AUTOMATED-VERIFIED in Actions run #466; pending PR #45 merge.
- `MAP RESET` now restores zoom scale 5, matching fresh-world initialization.
- `SCAN` uses deterministic country-scoped batches of up to 100 undiscovered, non-nuked hosts, reports simulated services, queues discoveries, and supports repeated scans. `SCAN REG` aggregates all queued registration records.
- `SU [username]` defaults to root; root can switch without a password, while non-root users authenticate against the target account. The active account index drives existing filesystem permissions. SSH hop identity is tracked per hop and restored by `EXIT`.
- SSH logs distinguish `publickey`, `password`, and `cached credentials`. `SSH-KEYGEN` and `SSH-COPY-ID USER@IP` implement persistent virtual key identities and `authorized_keys`; this is a lightweight game simulation, not real cryptography or networking.
- Dedicated tests cover SCAN discovery/service/registration behavior, SU identity and failed authentication, chained SSH restoration, SSH key generation/installation/permissions, explicit target-account public-key login, legacy-save command migration, and key authentication after reload.
- Final exact-username public-key matching passed in Actions run #466. Remove this item after PR #45 is merged; no further design decision is pending within the authorized scope.
