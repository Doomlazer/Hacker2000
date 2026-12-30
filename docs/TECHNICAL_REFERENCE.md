# Technical Reference

## Repository layout

| Path | Purpose |
|---|---|
| `index.html` | Browser entry point, canvas elements, fonts and classic script includes |
| `js/main.js` | Global state, bootstrap, world generation and persistence orchestration |
| `js/draw.js` | Main Canvas drawing and window rendering |
| `js/control.js` | Mouse/keyboard/wheel interaction |
| `js/animate.js` | Animated window and text behavior (`aniRect`) |
| `js/util.js` | Shared helpers, sizing, speech, IP generation, formatting |
| `js/users.js` | `User` and `Player` models |
| `js/computer/computerCommands.js` | Terminal command dispatch and handlers |
| `js/computer/computerUtils.js` | Virtual computer generation, window helpers, accounts and email setup |
| `js/computer/filesystemDB.js` | `ArrayStorage`, `FileSystem` and IndexedDB persistence |
| `js/computer/emailGenerator.js` | Procedural email generation |
| `js/computer/phoneGenerator.js` | Phone number generation |
| `js/computer/logging.js` | Simulated system logging helpers |
| `js/audio.js` | Web Audio DTMF and HTML audio playback |
| `js/cards.js` | Solitaire |
| `js/mineSweeper.js` | Minesweeper |
| `js/nukes.js` | Nuclear simulation and world effects |
| `js/GameTimer.js` | Fictional game clock |
| `js/GLRenderer.js` | Experimental WebGL renderer |
| `js/browser/` | Experimental canvas-based browser |
| `data/locations.json` | World location/homeowner seed data |
| `data/cities.json` | City names, countries and coordinates/population data |
| `data/nodes.json` | Node seed data |
| `data/map.json` | GeoJSON world map |
| `data/passwords.json` | Password wordlist used by cracking simulation |
| `data/text/` | In-world text artifacts |
| `data/tools/` | Source datasets and utility scripts |
| `fonts/`, `pics/`, `sfx/` | Fonts, images and audio assets |

## Terminal command reference

The following commands are exposed by the command dispatcher and/or the in-game manual. Availability can depend on the virtual computer's installed `C:\\System\\bin\\` files.

| Command | Purpose |
|---|---|
| `HELP` | Open Mal90 operations manual |
| `PWD` | Print current working directory |
| `LS [path]` | List directory contents |
| `CD [path]` | Change directory |
| `READ [path]` | Open file in a scrollable reader |
| `TOUCH [path]` | Create an empty file without overwriting an existing entry |
| `WRITE [path] [text]` | Replace the contents of an existing file |
| `DEL [path]` | Delete a file (not a directory) |
| `CLEAR` | Clear terminal output |
| `DATE` / `CLOCK` | Show date / open clock |
| `FULLSCREEN` | Toggle fullscreen |
| `EXIT` | Unwind one remote SSH hop and restore the preceding account; if already local, close the terminal window |
| `ULIST` | List accounts on current computer |
| `REG` | Show registration information |
| `SPEAK [path]` | Toggle speech or read a text file aloud |
| `AUDIO [URL]` | Play random/default audio or a supplied URL |
| `MAP` | Map help and controls |
| `MAP CITY` | Toggle city markers |
| `MAP NODE` | Toggle discovered-node markers |
| `MAP POP [threshold]` | Set city population filter |
| `MAP ZOOM [level]` | Set map zoom |
| `MAP RESET` | Re-center map, set `mapScale` to 5, and reset map-render progress counters; does not reset city/node visibility or the population threshold |
| `DNSLOOKUP [domain]` | Resolve a domain using simulated DNS |
| `SSH [IP]` / `SSH [USER@IP]` | Connect to simulated remote computer |
| `SSH-KEYGEN` | Generate a virtual filesystem-backed simulated key pair for the active account |
| `SSH-COPY-ID [USER@IP]` | Password-authenticate once, install the public key in the target account's `authorized_keys`, then disconnect back to the source computer |
| `MAL [COMMAND]` | Experimental; command availability is checked against the local bin, but handlers still use the terminal's attached node/account in many cases |
| `DIAL number` | Place a simulated phone call; a number is required |
| `HANGUP` | End simulated phone call |
| `SCAN` | Deterministically scan up to 100 undiscovered, non-nuked hosts in the selected country; report simulated SSH, DNS and mail services from existing node metadata; queue results for later lookup; does not connect to hosts |
| `SCAN REG` | Display registration records for all queued hosts in one result; hosts without location records are reported as unavailable |
| `BRUTE [USER]@[IP]` | Attempt simulated password cracking |
| `BRUTE SCAN` | Run brute attempts against scan queue |
| `BRUTE QUIT` | Stop brute operation |
| `SU [username]` | Switch effective account for the current computer session; defaults to root, root can switch without a password, other users authenticate as the target account; filesystem commands use the active account index |
| `MAIL` | Open email client |
| `DECK` / `DECK LOCK` / `DECK QUIT` | Solitaire controls |
| `MS [size]` / `MS QUIT` | Minesweeper controls |
| `NUKE` | Invoke the experimental nuclear simulation; the in-game manual does not document it and the handler does not define a documented argument syntax |
| `SETParam` | Experimental property setter; not documented in the in-game manual and implementation is marked as needing improvement |
| `DELETEALL` | Destructively delete the local IndexedDB game database |

The in-game manual is the player-facing command guide. This table is a source-level index, not a guarantee that every command works identically on every simulated node.

SSH connections can be chained through intermediate computers. The player's node stack represents the route; each `EXIT` unwinds one hop and restores the preceding hop's effective account. Authentication state is tracked per hop in `player.authAccountStack`; legacy saves without this field are reconstructed from node session state. Successful SSH log entries identify `password`, `cached credentials`, or `publickey` authentication. The simulated key workflow stores the private identity under the source account's `C:\\Users\\<user>\\.ssh` directory and the public identity in the target account's `authorized_keys`. `h2k-sim-rsa` is a game-level key identity/fingerprint format, not production cryptography; no real network connections or cryptographic SSH handshake are performed. Chained SSH / hop-by-hop EXIT behavior is covered by `tests/e2e/authentication.spec.js`.

## Startup progress semantics

- `drawFSProgress(current, total, num, labelOverride)` is a shared display helper, not a single workload counter. Its default case-0 label is “Loading game data” for saved-world resume; fresh-world filesystem generation supplies the override “Creating game world”.
- Fresh-world generation in `createAllFS()` advances by batches of generated location-backed filesystems and uses `locations.length` as its denominator. The checked-in seed data has 9,986 locations, so this path reports 9,986.
- Saved-world resume in `loadAllArrays()` uses `arrayTotal = 9` plus `nodes.length`. With 10,000 node records, its total is 10,009: nine coarse progress increments for array-loading stages plus 10,000 filesystem restores. This is a progress-unit total, not a count of every underlying IndexedDB operation. DNS server and DNS key reads share one increment, and the optional `bruteJobs` read is not separately counted.
- The 10,000 node records versus 9,986 location records is intentional in current seed data; 14 nodes have no generated location-backed filesystem. Persistence tests verify the 10,000 in-memory attachments and 9,986 persisted filesystem records.
- The owner confirmed the 10,009 calculation is acceptable; no counter change was requested. PR #41 now supplies a path-specific label: fresh-world generation shows “Creating game world”, while saved-world resume retains “Loading game data”. The browser regression asserts both labels. Do not treat the two startup paths' totals as equivalent.

## Persistence details

- Database: `VirtualFileSystemDB`
- Current declared schema version: `2`
- Object stores: `arrays`, `filesystems`
- Array values are stored as JSON strings under named keys. Global world snapshots are written through `ArrayStorage.saveMany()` as one readwrite transaction on the `arrays` store; individual `ArrayStorage.save()` calls remain available for one-record writes.
- Individual filesystem loads use `FileSystem.load(nodeID)`. Saved-world resume uses `FileSystem.loadMany(nodeIDs)`: one readonly IndexedDB transaction reads `getAllKeys()` and `getAll()`, then maps records by node ID and returns `FileSystem` instances in the requested order. Missing records still produce loaded empty filesystems with `existsOnDisk === false`. `loadAllArrays()` attaches the returned instances to the matching nodes. This is a read-path optimization only; the IndexedDB schema, key scheme, serialized record shape and save path are unchanged. Fresh-world generation continues to use the individual load path.
- Main save keys include `map`, `locations`, `passwords`, `cities`, `nodes`, `emailProviders`, DNS state, `gUsers` and `nukes`.
- Player data remains stored within `gUsers` alongside game timer and selected window text/voice data, but terminal draft persistence is now separate: PR #68 adds an IndexedDB `terminalState` record containing transcript lines and active input, with debounced keystroke saves and a synchronous localStorage recovery mirror. Legacy `gUsers[3]` transcript data remains a fallback. Brute-force jobs use the dedicated `bruteJobs` record (not a duplicate in the `gUsers` world snapshot); PR #68 adds 250-ms progress checkpoints, a synchronous localStorage recovery mirror, terminal/command-triggered forced checkpoints, empty-list persistence for `BRUTE QUIT`, and best-effort `pagehide` flushing. Display-only brute windows do not append a terminal prompt, and restore filters the legacy literal `"undefined"` artifact. PR #68 was merged as `a077d6fda0a4f0da649f240f6185eebc7702bf0d`; no browser test/CI result is claimed for that PR. The owner reports the brute-window issue appears fixed in manual use. Reader/card/audio/Minesweeper child-window reload behavior remains unresolved and is not blanket-reset.
- New-world filesystem generation runs in batches of 50.
- The README's recovery command `indexedDB.deleteDatabase("VirtualFileSystemDB")` and in-game `DELETEALL` erase local save data.

**Important:** The save format is an implementation detail and may change. Any change to stored structures or DB_VERSION must include migration/recovery planning and documentation.

## External network behavior

The README says the simulated computers/SSH/DIAL are local fiction and do not connect to real systems or make real calls. The active AUDIO feature can access remote URLs; ordinary startup JSON fetches are same-origin relative paths. The dormant `js/browser/Browser.js` prototype contains XMLHttpRequest support for HTTP(S) resources, but it is not loaded by active startup because its script includes are commented out. Do not reactivate it or add real network activity to simulated hacking commands without explicit owner authorization and corresponding user-facing disclosure.

## Development / execution notes

- Use a local HTTP server for development so relative `fetch()` requests for JSON work consistently.
- Current app uses classic script tags and globals; maintain script order unless deliberately refactoring the bootstrap.
- `package.json` exists but is intentionally minimal: it defines the Playwright `test:e2e` script and its development dependency. There is no application compile/build script or bundling pipeline.
- `jsconfig.json` contains editor/compiler options, but `checkJs` is false.
- The source uses browser APIs including Canvas, IndexedDB, Web Audio, speech synthesis, Fetch, and fullscreen APIs.

## Audit follow-ups

- Confirm the exact `SETParam` parameter list and document valid values.
- Document `NUKE` arguments and all side effects.
- Verify which commands are installed on each generated node and whether availability differs by account.
- Document the full filesystem class API after a focused source review.
- Validate the in-game manual against actual command behavior after runtime tests.


## Development QA and browser tests

- Playwright is used for browser-level regression checks; see [tests/README.md](../tests/README.md).
- Run with `npm install`, `npx playwright install chromium`, then `npm run test:e2e`.
- Add `?testMode=1` to a fresh game URL to create temporary QA accounts on node 0 and node 3. Credentials are displayed in the game terminal and documented in the test README.
- The test-only `window.__H2K_TEST__` bridge exists only when test mode is explicitly enabled and drives the normal SSH/command-handler login path.
- **Release cleanup requirement:** remove test-mode account injection, the test bridge, credentials, Playwright scaffolding and QA documentation before release or before implementing player registration. These accounts are temporary and must never become normal game content.
- The Playwright E2E suite runs on headed Microsoft Edge (`H2K_BROWSER_CHANNEL=msedge`, `H2K_HEADLESS=0`) on self-hosted `win11-arm-h2k`, Windows x64. PR #37 head `8d0c84ec2c4b18efed38e416d5c1544992e3d054` passed in Actions runs [#388](https://github.com/Doomlazer/Hacker2000/actions/runs/52601281577) and [#389](https://github.com/Doomlazer/Hacker2000/actions/runs/52601507577); merged main revision `5cbe4307a0fe4513f7de5cb0c1c65304c43d5d6d` passed in [run #390](https://github.com/Doomlazer/Hacker2000/actions/runs/52601717765). The later progress-label change in PR #41, tested head `659e3f9dc39c6fe08b8355a13a77b832376938fc`, passed PR run [#394](https://github.com/Doomlazer/Hacker2000/actions/runs/52606376838) and merged-main run [#395](https://github.com/Doomlazer/Hacker2000/actions/runs/52606665772) on the same headed-Edge runner. The authentication/reload test covers saved-world restore, 10,000 filesystem attachments, sparse records, player/world state, terminal transcript, brute-force resume, email/filesystem persistence, remote filesystem reads after reconnect, save-failure recovery and DELETEALL. It enforces a 3,000 ms upper bound for the 10,000-filesystem restore on this dedicated runner. `startup-performance.spec.js` remains a separate fresh-world diagnostic and is excluded from `npm run test:e2e`; it must not be used as a saved-world reload benchmark.
- Subsequent accuracy-audit changes also passed full E2E: PR #42 command-help corrections in [run #398](https://github.com/Doomlazer/Hacker2000/actions/runs/52608465053) and merged main [#399](https://github.com/Doomlazer/Hacker2000/actions/runs/52608657116); PR #43 explicit SSH username/account-index and no-credential-console-log regression in [#402](https://github.com/Doomlazer/Hacker2000/actions/runs/52608850939) and merged main [#403](https://github.com/Doomlazer/Hacker2000/actions/runs/52609085919); PR #44 MAP RESET/command-listing help corrections in [#407](https://github.com/Doomlazer/Hacker2000/actions/runs/52609453831) and merged main [#408](https://github.com/Doomlazer/Hacker2000/actions/runs/52609669737). PR #43 specifically asserts that `SSH USER@IP` selects the matching account object/index before the password prompt and emits no credential console log. Owner-authorized follow-up PR #45: Actions [run #415](https://github.com/Doomlazer/Hacker2000/actions/runs/52612134167) verified MAP RESET scale 5 and deterministic SCAN; [run #462](https://github.com/Doomlazer/Hacker2000/actions/runs/52618071717) verified SU/per-hop identity and the simulated SSH key workflow; final exact-username public-key matching and full-suite regression passed in [run #466](https://github.com/Doomlazer/Hacker2000/actions/runs/52619294411) on code/test commit `92e275bedb37075539417f51821279bfc9b976f8`. The post-merge main suite also passed in [run #467](https://github.com/Doomlazer/Hacker2000/actions/runs/52619706733) on merge commit `2d1183f73701e8fc060a8800dd38103ae5ba9786`. Subsequent SSH help/one-shot key-install behavior passed in [run #469](https://github.com/Doomlazer/Hacker2000/actions/runs/52620363073) and [run #471](https://github.com/Doomlazer/Hacker2000/actions/runs/52620833396). Further in-game help checks for EXIT, DECK LOCK, DIAL and MAL passed in [run #474](https://github.com/Doomlazer/Hacker2000/actions/runs/52621528850) and [run #476](https://github.com/Doomlazer/Hacker2000/actions/runs/52621859755).


### M1 atomic-save boundary

- `saveAllArrays()` commits the ten existing world-array records in one transaction on the `arrays` object store using `ArrayStorage.saveMany()`.
- Serialization is completed before opening the transaction; a serialization failure therefore writes none of the batch.
- An IndexedDB transaction abort rolls back all writes in that batch.
- This does **not** make per-computer filesystem records atomic with the world-array snapshot. Filesystem records are stored separately in the `filesystems` object store and retain their per-instance save queue.
- Runtime verification status is tracked in `docs/ROADMAP.md` and `docs/LLM_HANDOFF.md`; implementation alone is not proof.


### Player child-window reload behavior

- **Brute force — VERIFIED by Actions run #52464050008:** `player.bruteWindow` stores active job/window state. Saved entries are rehydrated with `aniRect.prototype`, reattached to `cast`, and retained in the simulation list so `doBrute()` continues. Invalid target/account references are skipped with a warning.
- **Terminal — VERIFIED by Actions #52466063471:** `gUsers[3]` remains a JSON string containing the saved `displayLines` array. The earlier test's manual marker plus explicit save did not validate ordinary command persistence. Current code awaits the command-triggered save and tests an actual Enter-key command across reload. Resume now waits for all filesystem loads and compatibility migrations before appending/speaking `Welcome back...`; no save-record format change is made.
- **Reader/card/audio/Minesweeper:** Their window and gameplay-state semantics differ. They are not restored by this change and must be handled separately after their intended reload behavior is defined.
- Brute-job restoration was VERIFIED by Actions #52464050008; the stronger command-driven transcript persistence and filesystem-before-welcome ordering were VERIFIED by Actions #52466063471. Owner-run manual fresh-world/resume validation remains pending.


## File storage, command identity and inspection — current source audit (2026-12-29)

**Current implementation (SOURCE-AUDITED):**

- `FileSystem.createFileObject()` stores the complete content as `String(content)` in each file object. `size` is `String(content).length`, not a binary byte count.
- `FileSystem.save()` structured-clones the complete filesystem root and writes it to the `filesystems` store under the node ID. The store has one record per computer filesystem; there is no separate shared content store or cross-node deduplication.
- The file object's `extension` is inferred from the filename. No file magic-number parser, type registry or binary inspector was found in the audited path.
- `READ` opens a generic reader using the file's text content. It does not select a viewer based on format.
- Generated command files contain generated gibberish placeholder strings. The terminal dispatcher checks whether the lowercased command name appears in the current `C:\\System\\bin` directory listing and then invokes a hard-coded handler. It does not validate file bytes or a trusted executable identity. This is a known gap against the owner's command security decision, not a verified exploit test.
- The current command dispatcher has no general `CP`/`COPY` or `SCP` case. Existing file commands cover create, write, delete and read; ordinary copy and SCP are roadmap work.
- **No duplication percentage or byte savings has been measured.** The source structure proves payloads are embedded per filesystem; actual savings require profiling representative generated and saved worlds.

**Target design (ACCEPTED FOR DESIGN; not implemented):**

- A shared, local-to-the-save content repository stores immutable payload records once. Per-computer filesystem entries reference content records but retain independent path/name, owner, permissions and attributes.
- Editing creates a new content version/reference (copy-on-write). Deleting one filesystem entry must not delete content still referenced elsewhere; orphan collection must be safe and transactional.
- A format registry identifies file types using defined magic/header bytes where applicable and selects format-aware inspectors. Unknown formats retain generic binary/hex inspection. Extension is advisory, not authoritative.
- Simulated command bytecode is a player-inspectable representation and identity marker, not a faithful encoding of the JavaScript handler. Trusted canonical command metadata maps authorized executable IDs to internal handlers. Copying files is allowed; copying alone never installs or authorizes a command. The player's terminal-installed command set remains the availability boundary in local and remote sessions.
- SCP is staged after shared content references and ordinary copy semantics. It must use simulated SSH authorization and preserve chained SSH/hop-by-hop EXIT behavior. Email attachments/downloads are explicitly deferred.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full source findings, design constraints and unresolved details.


### Measured content duplication baseline — E2E #479

- Headed Microsoft Edge 159.0.4402.78 on Windows x64 runner `win11-arm-h2k`.
- Fresh world: 10,000 nodes, 9,986 filesystems, 209,526 files.
- Total file string payload: 15,565,381 UTF-8 bytes; unique exact payloads: 15,551,084 bytes; theoretical exact-content duplicate payload: 14,297 bytes (~0.092%). Cross-node repeated payload estimate: 13,416 bytes.
- Command payloads: 179,765 command-file entries, 34 names, 10,363,588 UTF-8 bytes. One representative existing payload per command name: 3,498 bytes; estimated canonical-payload reduction: 10,360,090 bytes before filesystem reference/record overhead.
- This benchmark measures UTF-8 string payloads only, not actual IndexedDB physical storage or quota consumption. The generated world is random; a separate E2E profile showed 209,532 files and 14,605 duplicate bytes. Use as a baseline range, not a fixed invariant.
- Evidence: [GitHub Actions run #479](https://github.com/Doomlazer/Hacker2000/actions/runs/52626433749), commit `75e182f2cccab6bd1076341e969f48b387d5aea8`.

### IndexedDB transaction helpers

- H2KIndexedDB.withTransaction(storeName, mode, enqueue, openDatabase?) remains the existing single-store API used by ArrayStorage and FileSystem.
- H2KIndexedDB.withTransactionStores(storeNames, mode, enqueue, openDatabase?) is an additional multi-store API. Its callback receives (stores, transaction, setResult, fail), where stores[name] is the native object store for each requested name. Requests must be enqueued synchronously while the transaction is active; do not await asynchronous work inside the callback.
- Both helpers resolve on transaction completion and reject on failure/abort. The multi-store helper is currently unused by production persistence code and has not yet passed browser regression verification.


### FileSystem persistence ordering

`FileSystem._enqueueNodePersistence(nodeID, operation)` serializes filesystem writes and deletes by node ID across instances in the current JavaScript realm. `save()` captures its structured-clone snapshot synchronously at invocation, then queues persistence; `delete()` enters the same queue. The returned operation promise rejects on its own failure, while the internal queue tail recovers so subsequent operations can proceed. This is not cross-tab coordination.
