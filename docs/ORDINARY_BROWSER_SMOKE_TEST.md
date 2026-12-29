# Ordinary-browser smoke check

**Purpose:** confirm that the merged M1 baseline starts and that the main player-facing interaction loop works in a normal browser. This is a short manual smoke check, not a replacement for the automated Playwright regression.

## Test setup

- Record browser name/version and operating system.
- Use either the deployed [playable alpha](https://doomlazer.github.io/Hacker2000) or a local HTTP server from the repository root (for example, `python3 -m http.server 8000`, then open `http://localhost:8000`). Do not open `index.html` as a `file://` URL.
- To avoid disturbing an existing save, use a private/incognito browser window for the clean-world portion. Do not run `DELETEALL` in the user's normal profile.
- Open the browser developer console and note any uncaught errors. Do not treat unrelated browser-extension messages as game failures.

## Checklist

1. **Clean fresh-world startup**
   - [ ] Start in the private/incognito context with no existing game database.
   - [ ] Confirm the intro/startup completes and the game becomes interactive.
   - [ ] Note approximate time to first interactive frame and any visible errors or stalls.

2. **Saved-world resume**
   - [ ] Reload the same private/incognito tab after the world has initialized.
   - [ ] Confirm the game resumes instead of generating a second fresh world or remaining stuck.
   - [ ] Confirm the terminal and desktop are usable after loading.

3. **Terminal input**
   - [ ] Dismiss the intro using the normal in-game interaction.
   - [ ] Type a simple command (for example, `HELP`) and press Enter.
   - [ ] Confirm input is accepted and output appears in the terminal.

4. **Primary network / filesystem loop**
   - [ ] Run `SCAN` and inspect the returned targets.
   - [ ] Run `SCAN REG` and inspect the registered/available results.
   - [ ] Select a target shown by the game and connect using `SSH` with that target's address, following the in-game prompts.
   - [ ] Authenticate using credentials available through normal game progression/test setup.
   - [ ] Run a read-only filesystem command such as `DIR` (or the equivalent shown by `HELP`).
   - [ ] Exit the remote session using `EXIT`.
   - [ ] Confirm the terminal returns to the expected local context.

   Do not create, write, or delete files for this smoke check. Those persistence paths are already covered by automated tests and manual repetition is deferred.

5. **Direct player mailbox**
   - [ ] Run `MAIL`.
   - [ ] Confirm the player's mailbox opens without an unexpected provider/account/password prompt.
   - [ ] Confirm the mail window is responsive. Do not use clicking in the message body as a pass/fail criterion; that selection behavior is a separately recorded known issue.

6. **Brute-force window behavior**
   - [ ] If the current game flow provides a valid brute-force task, start one and confirm its window appears and visibly progresses.
   - [ ] Confirm closing the window behaves normally and does not leave a stale window behind.
   - [ ] Do not use this smoke check to repeat the detailed checkpoint/persistence regression; that is covered by automation.

7. **Basic desktop interaction**
   - [ ] Move focus between the terminal and another open window.
   - [ ] Drag a window by its title bar.
   - [ ] Scroll within a scrollable area, where available.
   - [ ] Interact with the map and confirm it responds.
   - [ ] Close a child window and confirm the desktop remains responsive.

## Record results

For each failed or ambiguous item, record exact steps, expected behavior, actual behavior, and any console error. Record the browser/OS, tested URL or local revision, and date. Mark an item VERIFIED only after it was actually executed; skipped or unavailable steps remain unverified.

| Field | Result |
|---|---|
| Date/time | |
| Browser and version | |
| OS/version | |
| URL or local commit | |
| Fresh startup | PASS / FAIL / SKIPPED |
| Reload/resume | PASS / FAIL / SKIPPED |
| Terminal and network loop | PASS / FAIL / SKIPPED |
| MAIL | PASS / FAIL / SKIPPED |
| Brute window | PASS / FAIL / UNAVAILABLE |
| Desktop interactions | PASS / FAIL / SKIPPED |
| Console errors / notes | |

## Explicit exclusions

- Do not repeat filesystem create/write/delete persistence tests.
- Do not run `DELETEALL` in the user's normal browser profile.
- Do not treat this smoke check as verification of full email send/receive, active nuclear-event persistence, every background-save failure path, audio autoplay/URL behavior, or reader/card/audio/Minesweeper reload lifecycle.
