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
- SSH authentication updates node/player compromised-account caches.
- The map visualizes geography and discovered nodes/connections; it is an in-game representation, not a real network scanner.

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
