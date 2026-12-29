# Architecture

## Runtime overview

Hacker2000 is currently a classic-script browser application built around a full-screen HTML Canvas. JavaScript files are loaded directly from `index.html`; no bundler, package manifest or module entry point was found in the inspected root.

```text
index.html
  ├─ Canvas surfaces (main, map, markers, cards, WebGL)
  ├─ global rendering/context setup
  └─ classic script loading
       ├─ GameTimer / GLRenderer / IndexedDB storage
       ├─ main.js (global state, init entry point, frame loop)
       ├─ persistence/worldPersistence.js (world/player save and restore orchestration)
       ├─ testing/developmentTestHarness.js (temporary QA accounts and test bridge)
       ├─ world/worldInitialization.js (data loading, fresh-world generation, map/FS/email setup)
       ├─ util.js / draw.js / control.js / animate.js
       ├─ cards.js / mineSweeper.js / nukes.js
       ├─ users.js / audio.js
       ├─ computer/
       │    ├─ computerCommands.js
       │    ├─ mapCommands.js
       │    ├─ computerGeneration.js
       │    ├─ computerUtils.js
       │    ├─ mailWindow.js
       │    ├─ filesystemDB.js
       │    ├─ phoneGenerator.js
       │    ├─ emailGenerator.js
       │    └─ logging.js
       └─ persistence/
            └─ worldPersistence.js
```

The source relies heavily on shared global variables and functions. Script order matters: later scripts expect globals/classes created by earlier scripts and the inline setup.

## Main runtime lifecycle

1. `index.html` creates the visible canvas and hidden canvases and loads classic scripts.
2. The body `onload` calls `init()`.
3. `init()` registers input listeners and sizes the canvas.
4. Startup checks IndexedDB for the saved `cities` array:
   - If present, `loadAllArrays()` restores world arrays, player state and each node filesystem.
   - Otherwise, JSON datasets are fetched, shuffled/combined, a player and nodes are created, and per-node filesystems are generated.
5. `createAllFS()` processes filesystems in batches of 50 and persists progress.
6. `loadMap()` fetches GeoJSON, creates the player's terminal window, attaches DNS services and prepares email servers.
7. `requestAnimationFrame(frame)` begins the active loop.
8. Each frame runs brute-force/log-cleanup maintenance and Canvas drawing, then schedules the next frame.

## Major systems and source ownership

| System | Main files | Responsibility |
|---|---|---|
| Runtime entry and frame loop | `js/main.js` | Global runtime state, event-listener setup, saved/fresh-world startup decision, and animation frame |
| World initialization | `js/world/worldInitialization.js` | Dataset loading, node/world preparation, filesystem generation, map/DNS setup, email population and startup diagnostics |
| Development QA harness | `js/testing/developmentTestHarness.js` | Temporary QA account setup, credentials display and browser regression bridge; test-only, pending pre-release removal |
| World persistence orchestration | `js/persistence/worldPersistence.js` | World/player snapshot save and restore, brute-force checkpoint persistence, background-save diagnostics |
| IndexedDB and filesystem storage | `js/computer/filesystemDB.js` | Shared IndexedDB transaction boundary (`H2KIndexedDB`), array-storage facade and per-node filesystem model/persistence |
| Rendering | `js/draw.js`, `js/animate.js`, `js/util.js` | Canvas drawing, windows, text, map and visual effects |
| Input and interaction | `js/control.js` | Mouse, keyboard, wheel, window focus, terminal and UI actions |
| User/player model | `js/users.js` | Player state, account/session data, settings and mini-game state |
| Computer generation | `js/computer/computerGeneration.js` | Generate virtual-computer filesystems, accounts, DNS files, special Mal90 content and email-provider mailboxes |
| Computer runtime behavior | `js/computer/computerUtils.js` | Attach nodes and manage general interactive windows, brute-force behavior and other live computer interactions |
| Player mail window runtime | `js/computer/mailWindow.js` | Attach the player mailbox filesystem, load Inbox/Sent data and construct the player mail window |
| Filesystem and persistence | `js/computer/filesystemDB.js` | Virtual file/folder model, access rules, IndexedDB filesystem storage |
| Command shell | `js/computer/computerCommands.js`, `js/computer/filesystemCommands.js`, `js/computer/mapCommands.js` | Command parsing/dispatch and grouped filesystem and map/discovery command handlers |
| Email and phone content | `js/computer/emailGenerator.js`, `phoneGenerator.js`, `logging.js` | Procedural content and event logs |
| Audio | `js/audio.js` | DTMF synthesis, audio source playback, playlist progression |
| Side games | `js/cards.js`, `js/mineSweeper.js` | Solitaire and Minesweeper |
| Nuclear simulation | `js/nukes.js` | Nuclear data, launch/progress/retaliation and map effects |
| WebGL experiment | `js/GLRenderer.js` | WebGL renderer; not active in current frame path |
| Browser experiment | `js/browser/` | Canvas HTML browser prototype; not loaded by current entry point |

## World initialization lifecycle

The fresh-world path is orchestrated by `js/world/worldInitialization.js`, loaded as a classic script after the runtime, computer, persistence and QA helper scripts. It owns the existing global entry functions `loadPasswords()`, `loadCities()`, `loadNodes()`, `loadMap()`, `createAllFS()` and `createAllEmails()`. Their existing sequencing and shared-global contracts are preserved; this is a responsibility extraction, not a new world-generation algorithm.

Temporary development-only account setup and the `window.__H2K_TEST__` bridge live in `js/testing/developmentTestHarness.js`. The QA harness is loaded before world initialization because fresh-world generation invokes its setup hooks. It remains intentionally present until the separately agreed pre-release/player-registration cleanup gate.

The startup sequence remains: `init()` chooses saved-world restore or fresh-world dataset loading; fresh-world generation prepares nodes and accounts; filesystems are generated/persisted in batches; map and DNS setup runs; email servers are populated if absent; then the existing frame loop begins. All modules remain classic scripts and continue to share the legacy global namespace.

## Computer generation boundary

Procedural virtual-computer content is owned by `js/computer/computerGeneration.js`: `generateGiberish()`, `createFS()`, `fsDNS()`, `fsV1d30Dr0m3()`, `createAccounts()` and `populateEmailServers()`. The functions retain their existing global names and use the shared classic-script namespace for world data, the filesystem model, phone/email generators and game time. `js/world/worldInitialization.js` remains the orchestration owner and calls these functions in the existing sequence.

The module is loaded after `filesystemDB.js`, `phoneGenerator.js` and `emailGenerator.js`, and before command/runtime utilities and world initialization. This is a responsibility extraction only: generation algorithms, random-number call order, filesystem contents/formats, email generation, persistence and gameplay are not intentionally changed. Interactive window factories and live mail/brute-force behavior remain in `computerUtils.js`.

## Rendering model

- Main game UI is rendered into the visible `#canvas`.
- Additional canvases are allocated for map, markers, cards and a WebGL surface.
- Drawing is centralized mainly in `draw()` and specialized helpers in `draw.js`.
- The current frame loop calls `draw()`; calls to `renderer.beginFrame()` and `renderer.flush(cameraMatrix)` are commented out.
- Window objects are instances of `aniRect`, which carries geometry, animation and display state.

## Input model

Global event listeners are installed during `init()`: click, keydown, mousemove, mousedown, mouseup, wheel, resize, contextmenu and paste. Interaction is routed through functions in `control.js`. The game tracks active/focused windows and uses canvas-coordinate transforms.

## Command execution model

- `commandHandler(win, mal=false)` tokenizes the terminal input.
- The command must generally be installed in the current node's `C:\\System\\bin\\` directory.
- Special local commands `DELETEALL` and `MAL` bypass the normal installed-command check.
- A switch dispatches recognized command names to their handlers.
- Most command executions call `saveAllArrays()` afterward.
- `MAL [COMMAND]` routes a command to the player's local machine context.

## Simulated network model

- `locations`, `cities`, `nodes` and generated IP addresses are aligned by array index during new-world initialization.
- A node receives city/country coordinates, IP address, DNS configuration, account list, filesystem, logs and network state.
- `player.nodeStack` tracks remote traversal/session context.
- **Chained SSH is an existing supported behavior:** after connecting to an intermediate computer, the player can initiate another SSH connection from that computer to a third computer. The intermediate session remains part of the active connection stack; disconnecting one hop must restore the preceding session/context. Network/session refactors must preserve this behavior.
- SSH authentication updates node/player compromised-account caches.
- The map visualizes geography and discovered nodes/connections; it is an in-game representation, not a real network scanner.

## Regression test organization and coverage boundaries

The Playwright regression intentionally reuses one expensive fresh-world startup rather than booting a new world for every subsystem. Keep that cost-saving design. Organize assertions and progress output into clear behavioral sections (startup/generation, authentication/network sessions, terminal commands, persistence/reload, failure handling and database reset); use focused QA bridge methods for setup and observation, not extra world boots.

Network coverage has two complementary responsibilities: the isolated command-handler probe verifies SSH setup plus distinct DIAL/HANGUP behavior, while the chained-session probe calls `sshCommand()` twice and `exitCommand()` repeatedly to verify player → intermediate → third traversal and hop-by-hop restoration. Avoid testing SSH setup twice with separate synthetic stack-only probes.

M1 filesystem persistence coverage already creates, writes and deletes files on local and remote QA computers through terminal commands, reloads the page, reconnects to the remote QA computer and verifies persisted content/deletions. The QA helper leaves filesystem attachment entirely to production `attachNode()` for both local and remote terminals, and asserts `window.fileSystem === node.fileSystem` after setup. PR #35 merged as `350b2791c217720c8bb1dbaf16976a66f43d7ed8`; full Playwright browser regression passed in Actions run #375 (`52592504319`) on tested head `857e8d643b813d75f01079cfdeb7bb8096a331cc`. The underlying local/remote persistence test remains the existing test; no duplicate reload test or extra world boot was added. This closes the prior attachment-reference test gap.

When a full snapshot equality assertion already covers nested fields (for example DNS servers and keys), avoid immediately repeating those same field assertions unless they provide a separate diagnostic or contract boundary. Preserve distinct checks when they validate separate behavior.

## Persistence model

Two IndexedDB object stores are created under database `VirtualFileSystemDB` version 2:

- `arrays`: serialized global arrays and player/world metadata.
- `filesystems`: per-node virtual filesystem records.

`H2KIndexedDB` is the shared low-level boundary for opening the database, ensuring the existing stores, running transactions and closing connections. `ArrayStorage` and `FileSystem` remain domain-specific facades; their `openDatabase()` methods are retained as compatibility/failure-injection seams. `js/persistence/worldPersistence.js` coordinates world/player snapshots, load/restore ordering, brute-force checkpoints and background-save diagnostics. `saveAllArrays()` serializes world arrays and selected player/window/time state; it removes each node's live filesystem object from the node copy before saving. Loading reconstructs each filesystem individually.

**Refactor status:** the shared transaction boundary was merged in PR #5 (`175ba543e8956d58bd7f7e640c97724c968e3b28`) after the full Playwright regression passed in Actions [#250](https://github.com/Doomlazer/Hacker2000/actions/runs/52484744563) on `win11-arm-h2k`. Both `ArrayStorage` and `FileSystem` use `H2KIndexedDB` for transaction lifecycle and connection cleanup. The database name/version, object stores, keys and stored record formats are unchanged; no schema migration or gameplay change was made.

M1 automated regression coverage passed in Actions #52464050008: named world-array writes are atomic within the existing `arrays` store, per-node filesystem records retain their own save transactions, and covered world/filesystem/email state survives real reloads. Representative save failures and array-batch abort rollback are tested. This does not provide cross-store atomicity, quota/corruption coverage, or owner-run normal-browser validation; those remain limitations.

## Experimental subsystems

### CanvasBrowser

Files in `js/browser/` implement a DOM parsing/layout/rendering experiment. Their includes in `index.html` and a browser instantiation block in `main.js` are commented out. Do not assume it is a player-facing feature.

### WebGL

`GLRenderer.js` is loaded and instantiated, but the main frame loop's WebGL rendering calls are commented. The active game path is Canvas 2D.

## Architectural risks

- Shared global namespace and script-order coupling make refactoring risky.
- The persistence boundary has begun to be centralized; world persistence orchestration and world initialization have been separated from `main.js`. Broader global-state and script-order coupling remain. These extractions preserve the classic-script/global model rather than solving all coupling at once.
- Large generated datasets and per-node filesystems may affect startup time, memory and IndexedDB quota.
- Save/load stores serialized mutable state; schema changes need explicit migration planning.
- Playwright browser regression tooling now exists under `tests/` and is run by `.github/workflows/browser-tests.yml`; it is QA-only and gated by temporary test mode. There is still no production build/bundling pipeline.
- Some UI features and experimental files are not connected to the active entry point.


## Player mail window boundary

Player mailbox setup and window construction are owned by `js/computer/mailWindow.js`: `attachMailFilesystem()`, `loadMailFolders()`, `loadPlayerMailbox()` and `spawnMailWin()`. The module retains the existing global function names and classic-script integration. It is loaded after `computerUtils.js`; command dispatch continues to call `spawnMailWin()` through the same global interface. Mailbox paths, provider lookup, filesystem attachment semantics, initial selection and error text are unchanged. This is a source-ownership extraction only; mail command behavior and persistence formats are not intentionally changed.


## Filesystem command boundary

Filesystem operations and directory navigation are owned by `js/computer/filesystemCommands.js`: `getFileCommandTarget()`, `touchCommand()`, `writeCommand()`, `deleteFileCommand()`, `readCommand()`, `cdCommand()`, `lsCommand()` and `pwdCommand()`. The module is loaded immediately after `computerCommands.js`; its functions remain classic-script globals used by the unchanged command dispatcher. This extraction preserves path resolution, permission checks, command output, and filesystem persistence calls. No filesystem data format or gameplay behavior is intentionally changed.


## Map and network-discovery commands

The `MAP`, `SCAN` and `REG` terminal handlers are grouped in `js/computer/mapCommands.js`. `computerCommands.js` retains the command parser, command availability check and switch dispatcher; its existing calls resolve the same global handler names. The new classic script is loaded immediately after `computerCommands.js` and before the filesystem command module.

These handlers intentionally continue to use the existing shared runtime contract: player map preferences and selected country, the `cities`/`nodes`/`locations` datasets, map-render progress globals, marker canvas/context, and `getRandInt()`. The map renderer and input controller remain the owners of drawing and interaction; this extraction changes source ownership only. Command behavior, random scan selection, discovery state, registration output and persisted player fields are not intentionally changed.


## Brute-force subsystem boundary — verified

The brute-force command and simulation responsibilities are grouped in `js/computer/bruteForce.js`:

- `brutecCommand()` handles direct `BRUTE user@ip`, `BRUTE SCAN` queue dispatch and `BRUTE QUIT`.
- `spawnBruteWin()` creates and registers the live brute-force window.
- `doBrute()` advances password candidates, updates successful-compromise state, and emits failed/successful authentication events.

The module is loaded after `persistence/worldPersistence.js` and before the QA harness. Existing global function names remain unchanged for the command dispatcher, frame loop and QA harness. Authentication log writes remain owned by `logging.js` (`logFailedAuth()`); checkpoint persistence remains owned by `worldPersistence.js` (`persistBruteJobs()`). This is an ownership extraction, not a new security model or gameplay change.

**Verification status:** **AUTOMATED-VERIFIED / MERGED.** PR [#26](https://github.com/Doomlazer/Hacker2000/pull/26) was squash-merged as `4c8635defaadf2916670c139111e96fdb8b9d5ba`. Full Playwright regression passed against final PR head `4dba4c5457097616b767a75dbaf366b2ce2f3520` in Actions [#328](https://github.com/Doomlazer/Hacker2000/actions/runs/52576217687), including direct job creation, SCAN dispatch, successful crack effects, QUIT behavior, nuked-target isolation and checkpoint persistence probes.


## Computer-generation boundary — verified extraction

The generation cluster in `js/computer/computerGeneration.js` was already extracted from `computerUtils.js` in PR #10 and is AUTOMATED-VERIFIED / MERGED. Its functions are `generateGiberish()`, `createFS()`, `fsDNS()`, `fsV1d30Dr0m3()`, `createAccounts()` and `populateEmailServers()`. The current architecture does not require another extraction of these functions.

A later review should focus on the actual orchestration boundary in `js/world/worldInitialization.js`: dataset loading, node preparation, batched filesystem generation/persistence, DNS setup, and email population. Any proposed change must preserve the current sequence, random-number consumption, the 9,986-location versus 10,000-node distinction, existing IndexedDB records and filesystem formats. The existing Playwright fresh-world scenario already asserts representative generated node/account/filesystem, provider/DNS, mailbox and special-node invariants; extend that scenario rather than adding another expensive fresh-world boot unless a specific test gap justifies it.

**Status:** the generation module extraction is verified and historical. The world-initialization review is a separate source-audit task; no new refactor is implied by this note.


## Inert dataset markup cleanup — verified

PR [#27](https://github.com/Doomlazer/Hacker2000/pull/27) removed four obsolete `<script type="tex.javascript">` tags that pointed at JSON datasets. Fresh-world dataset loading already uses explicit `h2kFetchJson()` calls, so the inert tags were not part of the runtime data path. The browser workflow runner selector was corrected to `[self-hosted, Windows, X64]`, matching the registered `win11-arm-h2k` labels. **AUTOMATED-VERIFIED / MERGED:** full Playwright regression passed on the self-hosted runner in Actions [#332](https://github.com/Doomlazer/Hacker2000/actions/runs/52577369096); squash merge `32cc968b2b582c1ed28426e2ac41a182afb7a0cb`. No runtime data-loading, gameplay, visual or persistence behavior was changed.


## World-initialization orchestration audit — source-audited

**Audit revision:** `main` at `e223216652477f9c06d10e62cd718067ce283df6` (2026-12-29). No code was changed and no new runtime verification was performed.

`js/world/worldInitialization.js` owns the fresh-world sequence, while `main.js` owns the saved-world/fresh-world branch. The observed fresh path is:

1. `init()` clears stale brute-job persistence, shuffles email providers, fetches/shuffles locations, then starts password loading.
2. Passwords, cities and nodes are fetched and shuffled in sequence. Every node receives an initial `discovered=false`; then IPs are generated/shuffled, the player is created, and the location-aligned node records are prepared.
3. For each location index, node/location/city/IP fields are aligned, two DNS values are initially selected, and `createAccounts(i)` assigns account/email/provider metadata and overwrites the node DNS list using the existing random-call sequence.
4. `createAllFS()` creates and persists location-aligned filesystems in batches of 50, then starts map setup.
5. `loadMap()` fetches GeoJSON, attaches the player terminal, creates/saves DNS filesystems on nodes 1 and 2, and checks the first email provider filesystem to decide whether email population is needed.
6. `createAllEmails()` populates mailboxes across locations in batches of 50, saves provider filesystems, speaks the intro and schedules the first frame. The existing-world branch skips population and schedules the frame after map/DNS setup.

The 9,986-location / 10,000-node distinction is reflected in the code: fresh preparation, filesystem generation, email population and the fresh-world filesystem persistence count are location-bounded, while the node dataset retains its larger length. The resume path in `worldPersistence.js` reloads every node record and attempts to load a filesystem for every node index. Treat this asymmetry as a compatibility invariant until its intended semantics are separately established; do not normalize counts or change index alignment as part of a refactor.

**Startup failure propagation (updated 2026-12-29):** PR #29 corrected the detached promise boundaries across fresh-world initialization. Dataset loader chains now return their dependent promises; `loadNodes()`/filesystem generation, `createAllFS()`/map setup, and `loadMap()`/email population are awaited or returned through the startup chain. The fresh-world path records `fresh-world-startup-failed` at its startup boundary. PR #30 adds the matching `resume-startup-failed` boundary around `loadAllArrays()` for saved-world restoration. Both paths retain the original error message in QA startup diagnostics and log the originating error. These boundaries report fatal startup failures; they do not add retry or recovery UI. The individual fetch chains have local catches, and the map chain has its own catch, but failures from filesystem generation/persistence and email population/provider persistence are not consistently propagated to a single startup failure boundary. This is a source-level finding, not a verified user-visible failure.

**Existing coverage:** the fresh-world Playwright scenario already validates location-aligned account metadata across all locations, representative filesystems/commands, provider-to-server/DNS mappings, DNS filesystem contents, mailbox samples, the special Mal90 node, and—after DELETEALL—filesystem keys/count matching the location count. It exercises this within the existing expensive fresh-world boot.

**Concrete coverage gaps before refactoring:** the scenario does not explicitly assert the separate node and location dataset counts (or the 9,986/10,000 distinction); it does not assert the ordered startup phase transitions as a contract; and it does not inject failures inside the fresh-world filesystem-generation, DNS-save or email-population phases to prove propagation/termination behavior. Existing save-failure tests cover persistence after startup, not these startup phase boundaries.

**Recommended next step:** extend the existing fresh-world QA instrumentation and Playwright scenario—without adding another fresh-world boot—to assert the dataset-count/index-alignment invariant and to test the startup phase/error boundary in isolation. Only after that evidence should a narrowly scoped async orchestration change be proposed. Preserve phase order, random-number consumption, concurrency/batch size, filesystem contents, persistence formats, and the existing classic-script global entry points.


## World-initialization contracts — automated-verified (PR #28)

PR [#28](https://github.com/Doomlazer/Hacker2000/pull/28) adds regression assertions to the existing fresh-world Playwright scenario. The QA probe now exposes the complete node dataset count; the test locks the 10,000-node / 9,986-location boundary (difference: 14) and checks the ordered startup phase markers from location loading through the first game frame. **AUTOMATED-VERIFIED / MERGED:** full Playwright browser regression passed on the self-hosted Windows x64 runner in [Actions run #336](https://github.com/Doomlazer/Hacker2000/actions/runs/52579472483), against PR head `34d8d016f9b41f3c6fee51989c4fb895064d6e61`; squash merge `71085702157a3a33f1e8e1d64b50027665cfd813`. The test reuses the existing expensive fresh-world boot. No production runtime, gameplay, visual, persistence-schema or generated-content behavior changed. Startup async failure propagation remains untested and the source-level detached-promise risk remains unresolved.

## Fresh-world initialization failure propagation — PR #29 — VERIFIED / MERGED

- **PR:** [#29 — Propagate fresh-world initialization failures](https://github.com/Doomlazer/Hacker2000/pull/29), squash-merged to `main` as `98a962dd6fd79c294228a3f3cb5f373f352b6ed8` on 2026-12-29.
- **Tested PR head:** `a4713160713eaa295a4a47965e1a1e899ec799bc`.
- **Verification:** **AUTOMATED-VERIFIED.** Full Playwright browser regression passed on self-hosted `win11-arm-h2k` (Windows x64), Actions [run #346](https://github.com/Doomlazer/Hacker2000/actions/runs/52581837803), run ID `52581837803`. The Playwright job and every reported step succeeded.
- Fresh-world dataset loader promises now propagate through the password/city/node chain; filesystem generation awaits map/DNS setup; map setup awaits email population and provider filesystem persistence. A single fresh-world catch in `init()` records `fresh-world-startup-failed` and logs the originating error.
- QA failure-injection coverage verifies rejection propagation for filesystem generation, filesystem persistence, DNS filesystem save, email population and email-provider filesystem save. The probes restore patched globals and use synthetic in-memory fixtures within the existing fresh-world test boot.
- Compatibility constraints retained: phase order, batch size/concurrency, random-call behavior, generated data, filesystem formats, persistence records and classic-script globals. No gameplay, visual, schema or external-connectivity changes.
- **Behavioral boundary:** the central startup handler records/logs the failure; this change does not introduce a new recovery UI or retry path. Existing startup behavior after a fatal fresh-world initialization failure remains otherwise unchanged.


## Remaining startup persistence boundaries — PR #31 — VERIFIED / MERGED

- **PR:** [#31 — Cover remaining startup persistence failure boundaries](https://github.com/Doomlazer/Hacker2000/pull/31), squash-merged as `0e7a7746376c0f9066c57ccf6fb5bbf8b44d1f81` on 2026-12-29.
- **Tested PR head:** `afdb8a969ffc859664ecc20d78be3501a829d29a`.
- **Verification:** **AUTOMATED-VERIFIED.** Full Playwright browser regression passed on self-hosted `win11-arm-h2k`, Actions [run #354](https://github.com/Doomlazer/Hacker2000/actions/runs/52584596632); the Playwright job and all steps succeeded.
- `init()` now catches and diagnoses failures from the saved-world existence check (`world-check-failed`) and stale brute-force checkpoint cleanup before fresh-world startup (`fresh-world-startup-failed`). These complete the startup persistence boundaries alongside PR #29's fresh-world generation/map/email catch and PR #30's saved-world restore catch.
- QA coverage injects both failures through the real `init()` path, asserts the exact diagnostic messages, and restores the patched storage methods. The probes reuse the existing initialized test world; no additional 10,000-node generation is performed.
- **Behavioral boundary:** failures are logged and recorded but do not add retry or recovery UI. Successful startup sequencing, persistence schema, gameplay, visuals and network behavior remain unchanged.


## Interactive authentication boundary — verified extraction (PR #32)

Interactive terminal username/password handshake handling is owned by `js/computer/authentication.js` through the classic-script global `handleAuthenticationInput(win, command)`. The command dispatcher in `computerCommands.js` delegates to this helper; the script is loaded after `networkCommands.js` and before later runtime use. The helper returns whether it consumed the input, leaving unrelated command dispatch in the dispatcher.

The extraction preserves the existing prompt flow, attempt counters and thresholds, disconnect/connection-stack behavior, account matching and coercion, authentication logging, compromised-account tracking, `lastAuthAccount`, and filesystem-directory reset. Existing quirks were intentionally preserved; this is not a security-hardening change. Brute-force simulation remains in `bruteForce.js`, SSH/session setup remains in `networkCommands.js`, and authentication logging remains in `logging.js`.

**Verification:** **AUTOMATED-VERIFIED / MERGED.** PR [#32](https://github.com/Doomlazer/Hacker2000/pull/32), tested head `44f1e891d1864c81eb1757a5783bc69ee7ed8073`, passed the full Playwright browser regression on `win11-arm-h2k` in [Actions run #360, attempt 2](https://github.com/Doomlazer/Hacker2000/actions/runs/52585905904). The initial attempt was cancelled during job setup and ran no tests; the successful retry completed all job steps. Squash merge: `e80c2809f20907f49089c730334f9f09e6afc0c0`.

The new E2E coverage exercises wrong-username and wrong-password disconnect thresholds and successful interactive authentication state updates. This extraction does not add new multi-hop SSH coverage: the owner-confirmed chained-SSH behavior remains a separate explicit regression requirement.


### Chained SSH navigation and unwinding

The existing `EXIT` command is the per-hop SSH close operation (implemented in `exitCommand()` in `computerCommands.js`). When the player is remote, it logs the disconnect for the current node, pops exactly the newest entry from `player.nodeStack`, reattaches the terminal to the preceding node, refreshes proxy text, and restores that preceding node's last authenticated account context. Repeating `EXIT` unwinds each remaining hop in turn until the player returns to the local machine. At the local machine, `EXIT` closes the terminal window. The `HANGUP` command is separate: it handles a dialed phone call and does not unwind SSH.

This is an owner-confirmed compatibility invariant. Regression coverage must traverse player → intermediate → third computer, then issue `EXIT` at the third computer and verify return to the intermediate, issue `EXIT` again and verify return to the player machine, and verify local `EXIT` retains its existing terminal-close behavior. Assert stack contents, active node/terminal context, and restored authentication context at each step. Do not conflate `HANGUP` with SSH disconnection or assume active SSH session state persists across reload.
