# Feature Inventory

This inventory maps capabilities visible in the checked-in source. **Source-present does not mean runtime-verified.** Status distinguishes source implementation from the specific automated regression evidence recorded below; this review did not perform a complete manual playthrough.

## Status vocabulary

- **Implemented (source):** Relevant implementation and/or command path exists in the current branch.
- **Partial / uncertain:** Some implementation exists, but the complete behavior, integration or reliability is unclear.
- **Prototype / dormant:** Code exists but is not wired into the active game path.
- **Known limitation:** Explicitly documented by the repository or directly evident in the integration.
- **Not established:** No reliable evidence in the inspected source; do not treat as promised functionality.

## Player shell and presentation

| Feature | Status | Evidence / notes |
|---|---|---|
| Full-window Canvas game surface | Implemented (source) | `index.html`, `js/main.js`, `js/draw.js` |
| Animated/movable terminal windows | Implemented (source) | `aniRect` in `js/animate.js`; window input/drawing in control/draw |
| Mouse, keyboard, wheel input | Implemented (source) | Event handlers registered in `init()`; `js/control.js` |
| Clipboard paste into terminal | Implemented (source) | Paste listener in `js/main.js` |
| Responsive canvas resizing | Implemented (source) | `doResize()` in `js/util.js` |
| Retro fonts and intro artwork | Implemented (source) | `fonts/`, `pics/intro.png`; font declarations in `index.html` |
| WebGL renderer | Prototype / dormant | `GLRenderer` instantiated, but begin/flush calls are commented out in active frame loop |
| In-game HTML browser | Prototype / dormant | `js/browser/` contains a canvas-browser implementation; startup includes are commented out and the active test block is commented out. Dormant `Browser.js` contains XMLHttpRequest support for HTTP(S) resources; review and obtain owner authorization before reactivation because it would expand external-network behavior |

## Mal90 operating system and terminal

| Feature | Status | Evidence / notes |
|---|---|---|
| Command interpreter and installed-command check | Implemented (source) | `commandHandler()` checks the node's `C:\\System\\bin` |
| HELP / scrollable reader | Implemented (source) | `helpCommand()`, `spawnReadWin()` |
| PWD, LS, CD, READ, CLEAR, DATE, CLOCK | Implemented (source) | Command dispatch and helper functions |
| FULLSCREEN, EXIT, ULIST, REG, SPEAK | Implemented (source) | Command dispatch |
| Local MAL command execution | Partial / known limitation | `MAL [COMMAND]` checks the local command list, but many handlers still use the terminal's attached remote node/account; full local execution needs owner direction |
| Text-to-speech output and voice selection | Implemented (source) | `speak()`, player voice/toggle fields |
| Tab completion | Partial / uncertain | In-game manual says it is "nearly adequate" and lists it as a known bug |
| Window priority/focus | Partial / uncertain | In-game manual says window priority is still broken sometimes |
| DELETEALL reset/debug command | Implemented (source) | Deletes IndexedDB database; destructive and should be clearly documented |

## Simulated network and hacking

| Feature | Status | Evidence / notes |
|---|---|---|
| Global map display and pan/zoom | Implemented (source) | `drawMap()`, map input and `MAP` command |
| City markers and population filter | Implemented (source) | `MAP CITY`, `MAP POP` |
| Discovered node markers | Implemented (source) | `MAP NODE`; player state stores map display preferences |
| Node/IP generation and simulated network | Implemented (source) | `loadNodes()`, `generateIPs()` |
| DNS lookup | Implemented (source) | `DNSLOOKUP` command and DNS data |
| SSH key authentication | Implemented and automated-VERIFIED (Actions runs #466, #471) | `SSH-KEYGEN`, `SSH-COPY-ID`, virtual `.ssh`/`authorized_keys`, simulated `publickey` login, private-key permissions, legacy-save command migration and reload persistence; no real cryptography |
| SSH remote connections | Implemented and automated-VERIFIED (Actions runs #466, #471) | `sshCommand()`, per-hop `player.authAccountStack`, password/cached-credential/public-key logging, chained SSH restoration and public-key persistence |
| Chained SSH sessions / hop-by-hop EXIT | Implemented and automated-VERIFIED | E2E regression checks chained SSH and one-hop-at-a-time EXIT unwinding in `tests/e2e/authentication.spec.js` |
| Cached remote credentials | Implemented (source) | Successful auth stored in compromised account/device state |
| SCAN and SCAN REG | Implemented and automated-VERIFIED (Actions run #462) | `scanCommand()`; deterministic country-scoped batches of up to 100 undiscovered hosts, simulated service reporting and multi-record registration output |
| BRUTE and BRUTE SCAN | Implemented (source) | `brutecCommand()`, brute window and password dataset |
| Proxy/node routing visualization | Implemented (source) | Proxy stack and connection drawing routines |
| Log cleaning | Implemented (source) | `doCleanLogs()` in active frame loop |
| SU account switching | Implemented and automated-VERIFIED (Actions run #462) | `suCommand()` switches the active account index for the current session, prompts non-root users for the target account password, and uses the existing filesystem permission model |
| Network behavior against real computers | Not a feature | README explicitly says the simulated SSH environment is local and fictional |

## Simulated computers and content

| Feature | Status | Evidence / notes |
|---|---|---|
| Per-node simulated filesystem | Implemented (source) | `FileSystem`, `createFS()` |
| File/folder operations and access model | Implemented (source) | `js/computer/filesystemDB.js` |
| Simulated accounts and authentication | Implemented and automated-VERIFIED (Actions run #462) | User/account creation, password and simulated public-key SSH authentication, per-hop effective identity and SU switching |
| Generated email servers/accounts | Implemented (source) | `populateEmailServers()` |
| Email client, inbox and sent-mail UI | Implemented (source) | Mail commands, windows and draw/control handlers |
| Generated phone numbers | Implemented (source) | `phoneGenerator.js` |
| Simulated DIAL calls and phone messages | Implemented (source) | `DIAL`, `HANGUP`, DTMF and phone audio |
| BBS/text artifacts | Implemented as data | `data/text/` contains text content; full in-game discovery path needs runtime validation |
| Generated user identities | Implemented (source) | `User`, `Player`, user/account creation |
| Procedural filesystem content | Implemented (source) | `createFS()` and filesystem helpers |
| On-demand filesystem generation | Planned design goal; not implemented | Current fresh-world path eagerly generates and persists all 9,986 location-backed filesystems in batches of 50; saved-world resume restores filesystem objects for all 10,000 node records |
| Device-specific computer simulation | Planned design direction; not established in current implementation | Future types include routers, mainframes, home PCs, fictional hobby/kit PCs and possibly BBS locations |

## Side activities and world simulation

| Feature | Status | Evidence / notes |
|---|---|---|
| Solitaire / DECK | Implemented (source) | `js/cards.js`, `DECK` commands |
| Minesweeper / MS | Implemented (source) | `js/mineSweeper.js`, `MS` commands |
| Audio player and playlist | Implemented (source) | `js/audio.js`, `AUDIO` command |
| External audio streaming | Implemented (source); existing approved external-network feature | Default playlist uses Archive.org; the AUDIO command also accepts player-supplied URLs. Do not add other external connectivity or services without explicit authorization |
| DTMF tone generation | Implemented (source) | Web Audio oscillators in `playTone()` |
| Clock window | Implemented (source) | `CLOCK` command and `GameTimer` |
| Nuclear launch/world simulation | Implemented (source); command documentation incomplete | `js/nukes.js`, `NUKE` handler in `js/computer/computerCommands.js` and map visualization. The in-game manual does not document `NUKE`; current targeting behavior is experimental. Owner direction is that world-ending actions should normally cause game over and are not the intended core gameplay focus. |
| Economy (cash/crypto) | Partial / uncertain | Player fields exist; full loop and persistence semantics need review |
| Mission and narrative system | Accepted design direction; not implemented | Pseudo-email quest delivery; personality-rich procedural side missions; authored main-story events with player choices changing unfolding events and persistent consequences |
| Multi-dimensional morality | Accepted design direction; not implemented | Track several dimensions rather than a single good/evil score; may influence main-story branches |
| Law-enforcement tracing | Planned design direction; not established as gameplay | Simulated connection/activity logs should support potential tracing; threshold log grooming is accepted. Offline time advancement remains undecided |
| Period-appropriate instant messaging | Exploratory / deferred | Considered as a possible later communication feature alongside pseudo-email; not a current commitment |
| Campaign progression / win conditions | Partially specified design direction | Hybrid authored main-story events plus procedural side missions are accepted; exact pacing, progression structure and ultimate objective remain open |

## Persistence and data

| Feature | Status | Evidence / notes |
|---|---|---|
| IndexedDB database | Implemented (source) | Database name `VirtualFileSystemDB`, schema version 2 |
| Key/value array storage | Implemented (source) | `ArrayStorage` |
| Per-node filesystem persistence | Implemented (source) | `FileSystem.save/load` |
| Save/load of world and player state | Implemented (source) | `saveAllArrays()`, `loadAllArrays()` |
| Persistence reliability | M1 acceptance paths automated-VERIFIED | Actions #233 covers filesystem/world-state reloads, email-provider data, exact brute-job checkpoint restoration, terminal transcript ordering, direct mailbox access, atomic world-array rollback, and representative failure reporting/recovery. PR #37 adds batched saved-world filesystem restore and a headed-Edge performance guard. Owner reports local reload is now almost instant. This is not universal durability or full manual UI verification. |
| Migration/backup/import/export | Not established | No supported user-facing workflow confirmed by this audit |
| Future multiplayer / server-client architecture | Deferred possibility; not current scope | Keep the possibility open, but no multiplayer or new networking is authorized or implemented |
| Cryptography / decryptable documents | Deferred future gameplay | Not part of M1; do not implement without separate design approval |
| DNS compromise / redirection | Deferred future gameplay | Distributed DNS and redirection mechanics require separate design approval |

## Important audit findings

1. **Initial audit scope:** The original inventory was source-only. Subsequent M1 browser regression coverage is recorded below; not every feature in this inventory has been manually tested.
2. **Dormant browser prototype:** Browser files exist but the script tags and test instantiation are commented out.
3. **Dormant WebGL path:** A WebGL renderer object is created, but the active frame loop currently uses Canvas drawing; WebGL frame calls are commented.
4. **Data-loading note:** Current `index.html` loads classic JavaScript scripts (not ES modules); JSON seed data is fetched at runtime from `js/main.js` and related loaders. The earlier audit note about `type="tex.javascript"` JSON script tags is stale: those tags are not present in the current `index.html`. The current `data/` directory contains `cities.json`, `locations.json`, `map.json`, `nodes.json`, `passwords.json`, `text/` and `tools/`; there is no `countries.json`.
5. **Persistence reset:** `DELETEALL` and deleting `VirtualFileSystemDB` erase the local game save. These are destructive full-reset operations, not routine troubleshooting.
6. **In-game manual known bugs:** Window priority and tab completion are explicitly called out as imperfect.
7. **Documentation drift:** README and in-game help both describe features, but neither is a complete, source-verified technical specification. This documentation set is intended to close that gap.
8. **Design/implementation gap:** the accepted goal is on-demand filesystem generation, but current fresh-world initialization creates all 9,986 location-backed filesystems up front and saved-world resume restores all 10,000 node filesystem objects. Treat lazy generation as planned architecture work, not a current capability.


## M1 automated verification update

- Actions run [#52464050008](https://github.com/Doomlazer/Hacker2000/actions/runs/52464050008) passed on the self-hosted `win11-arm-h2k` runner.
- Verified automation includes authentication, terminal file create/write/delete, filesystem and email-provider persistence across real reloads, world/player/map/DNS/game-clock/nuclear-state snapshots, atomic world-array batch rollback, representative save-failure reporting/recovery, keyboard-only intro dismissal, active brute-job restoration/continuation, and terminal transcript restoration before the welcome-back line.
- This is automated regression evidence, not full manual validation of every listed feature. The owner reports saved-world reload is now almost instant locally after PR #37; that is qualitative feedback rather than a timed local benchmark. This audit did not perform a complete manual playthrough. Use the ordinary-browser smoke checklist for fresh launch, resume, terminal, network and desktop basics.


## M1 milestone verification — Actions #233

The agreed M1 persistence acceptance paths are **automated-VERIFIED** by [Actions #233](https://github.com/Doomlazer/Hacker2000/actions/runs/52476375786), tested at `bd2bbf20bf66f373a2150bf6a9d35153f8e917ae` on self-hosted `win11-arm-h2k`. The regression covers local/remote filesystem mutations across real reloads, email-provider mailbox data, DNS/player/world state, game-clock continuity, exact brute-force checkpoint restoration, terminal transcript restoration before the resume announcement, direct player mailbox access, representative save-failure recovery, and atomic world-array rollback. Human repetition of filesystem persistence tests is explicitly deferred by the owner. This does not claim universal durability or manual verification of every UI feature.
