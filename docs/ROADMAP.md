# Roadmap

This file tracks open work only. Completed changes and their evidence belong in [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) and GitHub history.

## Open work

### Startup progress accounting — CLOSED / SOURCE-AUDITED

- **Status:** **SOURCE-AUDITED; no code change required for the reported 10,009 total.**
- Fresh-world filesystem generation calls `drawFSProgress(end, locations.length)`; checked-in `data/locations.json` contains **9,986** entries. Its denominator matches the number of location-backed filesystems generated.
- The **10,009** total belongs to saved-world resume: `loadAllArrays()` adds 9 coarse progress increments for saved-array loading to `nodes.length` (10,000 filesystem restores). It is a count of progress units, not a literal count of individual IndexedDB reads. DNS servers and DNS keys share one increment; the optional brute-force checkpoint read is not separately counted.
- PR #41 split the label by startup path: fresh-world generation shows “Creating game world”, while saved-world resume shows “Loading game data”. The owner confirmed the 10,009 calculation is acceptable; no counter change was requested.
- Checked seed data: `data/nodes.json` has 10,000 records; `data/locations.json` has 9,986. Fourteen nodes intentionally have no location-backed generated filesystem. Existing persistence tests cover 10,000 attached in-memory filesystems, 9,986 persisted records and 14 empty nodes.
- Keep fresh-world generation and saved-world resume distinct; their totals are not interchangeable.


### Fresh-world progress label — CLOSED / MERGED

- **PR:** [#41](https://github.com/Doomlazer/Hacker2000/pull/41), squash merge `0884c8e55610626188d440db92af6357d2a6a1c8`.
- Fresh-world filesystem generation now displays **“Creating game world”**; saved-world resume retains **“Loading game data”**.
- Browser regression captures canvas progress text and asserts both startup paths display the correct label. PR Actions run [#394](https://github.com/Doomlazer/Hacker2000/actions/runs/52606376838) passed.
- Progress totals and generation behavior were not changed.

### On-demand filesystem lifecycle — accepted future goal

- **Status:** PLANNED — architecture/design work; not part of the current accuracy audit.
- The accepted direction is to generate most computer filesystems on demand and persist each computer's state in IndexedDB.
- Current implementation eagerly generates and persists 9,986 location-backed filesystems during fresh-world initialization and restores filesystem objects for all 10,000 node records on resume. Do not describe the on-demand lifecycle as implemented.
- Before implementation, design how filesystem generation, persistence, caching/in-memory attachment, remote SSH access and session restoration preserve existing player-visible behavior and save compatibility. No code changes are authorized by this roadmap entry alone.

### Broader project accuracy review

- **Status:** IN PROGRESS — source/documentation and design-intent alignment.
- Phase 1 documentation corrections were merged in [PR #39](https://github.com/Doomlazer/Hacker2000/pull/39) as `7538a4a356e975b7b224305c26954596d4445583`.
- Phase 2 is recording owner-established design goals separately from implemented features. The Game Bible and Feature Inventory now distinguish accepted mission/story, morality, law-enforcement, device-diversity and network-boundary goals from current implementation.
- **Confirmed implementation gap:** on-demand filesystem generation is an accepted goal, but current fresh-world initialization eagerly generates and persists all 9,986 location-backed filesystems in batches of 50; saved-world resume restores all 10,000 node filesystem objects. Record this as future architecture work; do not implement it as part of this audit.
- **Command-reference finding:** Player Reference pointed players to the in-game manual for NUKE syntax, but the manual does not document NUKE and the current handler has no documented argument syntax. Player/technical/feature docs now state this accurately; no gameplay behavior changed.
- **Network-boundary finding:** the dormant browser prototype contains XMLHttpRequest support for HTTP(S) resources, but is not loaded by active startup. Documentation now records this latent capability and the requirement for explicit owner authorization before reactivation. SETParam is also marked experimental rather than a stable documented command.
- **PR #42 — command-reference corrections:** embedded HELP and player/technical/feature docs now describe SCAN as sampling existing node records without connecting, SCAN REG's last-match-only terminal output, SU as a terminal-window-local list mutation rather than privilege escalation, and DIAL's required number argument. The nonexistent `BIN` command instruction was corrected to `LS C:\\System\\bin` in PR #44.
- **PR #43 — SSH authentication correction:** explicit `SSH USER@IP` now resolves account objects by username, selects the correct account index before prompting for a password, and no longer logs generated credentials to the browser console. E2E regression covers this path; cached auth and chained SSH remain covered.
- **PR #44 — map command correction:** MAP RESET help now describes the actual center/scale behavior and does not claim visibility/population settings are reset. Fresh-start map scale is 5, while MAP RESET currently sets 4; whether those should match remains an owner visual/UX decision.
- **Command-semantics findings:** PR #42 corrected SCAN, SCAN REG, SU and DIAL help/docs; no command behavior changed.
- **Authentication finding:** PR #43 fixed explicit `SSH USER@IP` account lookup, selected the correct account index, removed temporary password logging, and added E2E coverage. The existing cached-account and chained-SSH paths remain covered.
- **MAP RESET finding:** the command re-centers the map and sets `mapScale` to 4; it does not reset city/node visibility or the population threshold. Fresh startup initializes `mapScale` to 5. Help now describes the actual command behavior. Whether reset should instead restore the fresh-start scale of 5 is a small visual/UX decision for the owner; no scale behavior change was made.
- **Command-listing finding:** embedded HELP instructed players to type `BIN` to list installed commands, but there is no `BIN` command in the dispatcher or generated command files. The manual now directs players to `LS C:\\System\\bin`, which uses the implemented filesystem listing command.
- Continue comparing player-facing status/help, startup diagnostics, command documentation and test claims against source and current test evidence. Record evidence-backed discrepancies and proposed corrections before expanding scope. This is not approval for gameplay redesign or broad architecture changes.
