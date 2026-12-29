# Hacker2000 — Game Bible

> Authoritative high-level reference for the Hacker2000 game. For exact source-level details, follow the linked technical documents.

## Project identity

- **Name:** Hacker2000
- **Repository:** [Doomlazer/Hacker2000](https://github.com/Doomlazer/Hacker2000)
- **Live playable alpha:** https://doomlazer.github.io/Hacker2000/
- **Genre / format:** Browser-based retro hacking simulation with a simulated operating system, network exploration, computer interactions and side activities.
- **Implementation:** Plain JavaScript and HTML Canvas; no build pipeline is evident in the current root.
- **Current declared state:** Playable alpha. Bugs and unfinished features remain. IndexedDB persistence is implemented, with the agreed M1 persistence paths covered by automated browser regression; this is not a guarantee against every browser-storage failure.

## High-concept premise

The opening narrative establishes an alternate history in which a catastrophic Y2K failure disables most of the world's computer, transportation and military infrastructure. Seven months later, in July 2000, systems are gradually returning and the player owns a Mal90 homebrew computer platform.

The game presents the player with a fictional computer terminal and a simulated global network. The central fantasy is exploring interconnected computers, discovering accounts and systems, navigating files, using hacking utilities, and uncovering a retro internet-like world.

## Experience pillars visible in the current build

1. **A convincing fictional computer environment.** The player interacts through a terminal-like Mal90 OS, command vocabulary, directories, files, accounts and remote sessions.
2. **Exploration of a simulated global network.** A world map, cities, network nodes, IP addresses, DNS and remote SSH connections form the exploration layer.
3. **Hacking as a playful systems activity.** Scanning, registration lookups, password cracking, proxy routing and log cleanup are represented as in-game systems.
4. **A lived-in retro world.** Generated users, email accounts/messages, phone calls, BBS/text content, sound effects and period music support the setting.
5. **A multitasking desktop feel.** The game uses movable/animated windows and includes utilities and diversions such as an audio player, clock, solitaire and Minesweeper.

These are observations of the current source, not a complete approved design specification. The intended long-term narrative, progression, win conditions and economy have not yet been established by the checked-in documentation.

## Safety and simulation boundary

The README states that simulated computers are created locally and that in-game SSH and DIAL do not connect to real computers or place real calls. The AUDIO feature is an exception: it streams audio from real URLs, including external services and user-provided URLs. Preserve this distinction in all future documentation and UI messaging.

## Current state snapshot

Audit baseline: **2026-12-29** (repository/source and documentation review started from `main` at `d87833dbbf738e4b2104484acece509d3804322e`).

- The repository describes the game as a **playable alpha**.
- A substantial canvas-based game shell and many gameplay systems are present.
- The terminal command dispatcher and in-game Mal90 manual expose the core interaction vocabulary.
- Procedural world, node, user, filesystem and email setup is present.
- IndexedDB-backed persistence is implemented. The M1 acceptance paths have automated Playwright coverage (Actions #233); saved-world filesystem restoration was subsequently batched in PR #37 and has a dedicated performance regression guard. The owner reports local reload is now almost instant. These facts do not imply every game feature or browser-storage failure mode is covered.
- The codebase contains experimental browser-rendering and WebGL components that are not integrated into the active startup/render loop.
- A Playwright browser E2E suite and GitHub Actions workflow are present. Run `npm run test:e2e` after installing dependencies and Playwright browsers; the workflow runs headed Microsoft Edge on the configured self-hosted Windows runner. The fresh-world startup performance diagnostic is intentionally excluded from the default E2E command. No build/bundling pipeline is evident.
- This snapshot was checked against source, documentation, test definitions and recorded Actions results. The current accuracy review did not itself launch the live game or run a new E2E workflow.

See [FEATURES.md](FEATURES.md) for evidence-based status and [ROADMAP.md](ROADMAP.md) for open work.

## Design decisions currently evidenced

- The main interaction surface is a full-window canvas, not a DOM-based application UI.
- The player operates through the Mal90 terminal and its installed command files.
- Remote systems and their filesystems are simulated in local browser storage.
- The world data is seeded from JSON datasets and transformed/connected during initialization.
- The game clock begins from a fictional date of 2000-07-05.
- In-game terminal commands generally save game arrays after execution.
- The game is intended to be playable in a modern browser; compatibility targets have not been formally documented.

## Open design questions — do not assume answers

- What is the intended core progression loop and ultimate player objective?
- Is the game primarily a sandbox, a narrative campaign, a mission-based game, or a blend?
- What should cash, crypto and other player/economy fields do? They exist in the Player model, but their complete gameplay role is not established by this audit.
- What is the intended scope of email, phone, browser and social-engineering gameplay?
- Is the nuclear simulation a core game system, a world-event sandbox, or an experimental side system?
- Which planned systems are committed design goals versus abandoned experiments?

Resolve these with the project owner and record decisions here.

## Milestone policy

This document is the high-level source of truth. When a milestone changes the premise, pillars, major system status, design decisions or current state, update this file and append an entry to [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md). Keep detailed implementation notes in the technical references.


## M1 persistence milestone status — 2026-12-28

The M1 persistence acceptance paths have passed automated regression in [GitHub Actions #233](https://github.com/Doomlazer/Hacker2000/actions/runs/52476375786) on the project's self-hosted Windows runner. Coverage includes local and remote filesystem changes across real reloads, email-provider mailbox data, player/world/DNS state, game-clock continuity, exact brute-force checkpoint restoration, terminal transcript restoration before the resume announcement, direct access to the player's mailbox, representative save-failure recovery, and atomic world-array batch rollback.

This is automated verification of the covered paths, not a claim that every game feature has been manually tested or that browser storage is immune to all failure modes. The owner has explicitly deferred repeating filesystem persistence tests manually. Broader browser interaction checks and unrelated P0 backlog items remain separate from the agreed M1 persistence scope. See [ROADMAP.md](ROADMAP.md) for the remaining work and [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) for test evidence.
