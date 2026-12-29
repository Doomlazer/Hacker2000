# Hacker2000

<img src="./pics/intro.png" width="800" alt="Game intro screen"></img>

IMPORTANT NOTICE TO THE PLAYER: The simulated computers and network are fictional and run locally in your browser. In-game SSH does NOT connect to real computers, and DIAL does NOT place real-world phone calls. AUDIO is the documented exception: it can stream audio from external URLs over the internet. The game also loads its own game data and assets from the site hosting it.

<img src="./pics/ssh.png" width="800" alt="SSH command tunneling through multible nodes"></img>

# Playable alpha: [Click Here](https://doomlazer.github.io/Hacker2000)

Lots of bugs and missing features.

Game state is saved locally in your browser using IndexedDB. Automated browser regression tests cover the agreed persistence paths, including filesystem and world-state restoration across reloads. This does not make browser storage immune to corruption, user-cleared site data, or every possible failure.

**Destructive full reset:** If you intentionally want to erase this browser's local game save, use the in-game `DELETEALL` command or delete the `VirtualFileSystemDB` database from browser developer tools. This permanently removes the local save; it is not a routine troubleshooting step.

LLM Disclosure: code was generated from an LLM for traversing filesystems, junk email/phone number generation, and the audio player design.

## Project documentation

The **[Hacker2000 Game Bible](./docs/GAME_BIBLE.md)** is the authoritative project overview and resume point. The complete documentation index is in [docs/README.md](./docs/README.md), including the feature inventory, roadmap, architecture, technical reference, development log and LLM handoff guide.
