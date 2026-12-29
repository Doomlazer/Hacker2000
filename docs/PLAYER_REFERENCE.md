# Hacker2000 — Player Reference

> Player-facing guide. This page documents controls and commands that are visible in the current source/manual. Some features may be incomplete or behave differently in the playable alpha. Update this reference as gameplay is tested and new milestones are completed.

## Welcome

Hacker2000 is a fictional retro-computing and hacking simulation set in an alternate-history world after the Y2K disaster. You operate a Mal90 computer and explore a simulated network of computers, accounts, files and communications.

The game is an alpha. Expect unfinished features and bugs. The simulated network is fictional: in-game SSH and DIAL do not connect to real computers or place real calls. The AUDIO command can play audio from external URLs.

## Getting started

1. Open the game in a modern browser.
2. Allow the game to initialize its world and simulated computer systems.
3. Use the terminal window to enter commands.
4. Type `HELP` to open the in-game Mal90 manual.
5. Use `MAP` to inspect the world map and its controls.

For local development, the game should be served over HTTP rather than opened as a `file://` URL.

## Terminal basics

| Command | What it does |
|---|---|
| `HELP` | Opens the Mal90 operations manual |
| `PWD` | Shows the current directory |
| `LS [path]` | Lists files and folders |
| `CD [path]` | Changes directory |
| `READ [path]` | Opens a text file in a reader |
| `CLEAR` | Clears terminal output |
| `DATE` | Displays the current game date/time |
| `CLOCK` | Opens the clock window |
| `FULLSCREEN` | Toggles fullscreen |
| `EXIT` | Disconnects the most recent SSH hop; when already on the local computer, closes the terminal window |

Command availability can depend on which virtual computer you are using and which command files are installed there.

## Exploring the network

| Command | What it does |
|---|---|
| `MAP` | Displays map help and controls |
| `MAP CITY` | Toggles city markers |
| `MAP NODE` | Toggles discovered-node markers |
| `MAP POP [threshold]` | Filters city markers by population |
| `MAP ZOOM [level]` | Changes map zoom |
| `MAP RESET` | Re-centers the map and sets its default zoom scale to 5; it does not reset city/node visibility or the population filter |
| `SCAN` | Scans up to 100 undiscovered hosts in the selected country, reports simulated open services, and queues results. Repeat to continue. |
| `SCAN REG` | Displays registration details for all queued scan results |
| `DNSLOOKUP [domain]` | Looks up a domain using simulated DNS |
| `SSH [IP]` | Uses the local account name as the default remote username; tries its installed public key, then a cached successful account, then a username/password prompt |
| `SSH [USER@IP]` | Attempts the exact specified account; uses that account's installed public key when authorized, otherwise prompts for its password |
| `SSH-KEYGEN` | Generate a simulated public/private key pair for the current account |
| `SSH-COPY-ID [USER@IP]` | Install the current account's public key on a remote account after password authentication, then return to the source computer |
| `ULIST` | Lists accounts on the current computer |
| `REG` | Displays registration information |

## Files and accounts

After connecting to a simulated computer, use these commands to explore and manage its virtual filesystem:

| Command | What it does |
|---|---|
| `PWD` | Shows the current directory |
| `LS [path]` | Lists files and folders |
| `CD [path]` | Changes directory |
| `READ [path]` | Opens a text file in a reader |
| `TOUCH [path]` | Creates an empty file without overwriting an existing file or folder |
| `WRITE [path] [text]` | Replaces the contents of an existing file; text may contain spaces |
| `DEL [path]` | Deletes a file; directories cannot be deleted with this command |

These commands use the current account's filesystem permissions. Successful file changes are saved.

SSH sessions can be chained through intermediate computers. Each `EXIT` disconnects only the most recent hop, returning you to the previous computer in the chain. Successful SSH logins are recorded on the source and destination computers with the authentication method (`password`, `cached credentials`, or `publickey`). The key-pair commands simulate SSH key authentication inside the game; they do not create real cryptographic keys or contact real computers.

## Hacking commands

| Command | What it does |
|---|---|
| `BRUTE [USER]@[IP]` | Starts a simulated password-cracking attempt |
| `BRUTE SCAN` | Runs attempts against queued scan results |
| `BRUTE QUIT` | Stops a brute-force operation |
| `SU [username]` | Switches the current session to another account; defaults to root. Non-root users must provide the target account's password. Filesystem permissions follow the active account. |
| `MAL [COMMAND]` | Experimental: checks Mal90's local command list, but many handlers still use the attached remote host/account context; it is not yet a complete local shell |

These are fictional game mechanics and do not perform attacks against real systems.

## Communications and utilities

| Command | What it does |
|---|---|
| `MAIL` | Opens the email client |
| `DIAL number` | Places a simulated phone call; provide a number |
| `HANGUP` | Ends a simulated call |
| `AUDIO [URL]` | Opens audio playback; a supplied URL may stream external audio |
| `SPEAK [path]` | Uses speech output / reads text aloud |

## Side activities

- `DECK` — Solitaire.
- `DECK LOCK` — toggles hide-on-blur behavior; it has no `ON`/`OFF` argument. `DECK QUIT` — closes Solitaire.
- `MS [size]` — Minesweeper.
- `MS QUIT` — exits Minesweeper.
- `NUKE` — invokes the experimental nuclear simulation. The in-game manual does not document this command, and its current targeting behavior is not described here.

## Saving and troubleshooting

The game saves local state in your browser using IndexedDB. Automated browser tests cover the agreed persistence paths, including restoring saved filesystems and world state after a reload. Clearing browser site data can erase the local save.

**Warning:** `DELETEALL` is a destructive debug/reset command that deletes the local `VirtualFileSystemDB` database. Do not use it unless you intend to erase the saved game.

## Known alpha limitations

- Window focus/priority can be unreliable.
- Terminal tab completion is incomplete.
- Persistence has automated regression coverage for the agreed M1 paths; this does not guarantee protection against browser storage loss or corruption.
- Email-provider mailbox persistence has automated regression coverage. Broader manual testing of every email UI interaction has not been established.
- Some experimental systems visible in the source are not active in the current game.

## How this reference is maintained

This is a player-facing guide, not a developer design document. Add instructions only when a feature is available to players and its behavior has been checked in the running game. Mark uncertain behavior clearly. Update this guide when a gameplay milestone changes controls, command syntax, player progression or available activities.
