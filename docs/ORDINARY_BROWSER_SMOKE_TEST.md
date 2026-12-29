# Ordinary-browser smoke check

**Goal:** catch obvious player-facing or browser/deployment problems that automated regression cannot. Target: **about 5–10 minutes of hands-on checking**, plus the one-time world-generation wait. This is not a full QA pass.

**Test URL:** [GitHub Pages playable alpha](https://doomlazer.github.io/Hacker2000/)

## Before starting

- Use a private/incognito window so the test does not alter your normal save.
- Record browser/version and OS.
- Do not run `DELETEALL` in your normal profile. Do not clear databases unless you intentionally want to discard the private test world.

## The short checklist

- [ ] **1. Fresh launch:** Open the GitHub Pages URL. Let initial world generation finish; confirm the intro/startup completes and the game becomes interactive. Note a blank canvas, missing assets, obvious console errors or a genuine stall (not just slow first-time generation).
- [ ] **2. Resume:** Reload that same tab. Confirm the saved world loads and the desktop/terminal becomes usable again.
- [ ] **3. Terminal:** Dismiss the intro normally. Run `HELP` and one simple local command such as `DIR`. Confirm input, output and scrolling work.
- [ ] **4. Network, if credentials are already available:** Run `SCAN`, connect to a reachable target with `SSH`, authenticate, run a read-only command such as `DIR`, then `EXIT`. Confirm you return to the expected local terminal. **Do not spend time grinding for credentials**; mark this step SKIPPED if no suitable account is readily available. Chained SSH and its per-hop `EXIT` behavior already have automated handler-level regression coverage.
- [ ] **5. Desktop/map:** Move focus between two windows, drag one by its title bar, close a child window, and pan or otherwise interact with the map. Confirm the desktop remains responsive.

## Report only actionable results

Record the date, browser/OS, URL, and PASS / FAIL / SKIPPED for each item. For a failure, include the exact action, expected result, actual result, and any relevant console error. A skipped step is not a failure and must not be called verified.

| Check | Result |
|---|---|
| Fresh launch | PASS / FAIL |
| Reload/resume | PASS / FAIL |
| Terminal | PASS / FAIL |
| Network (SSH) | PASS / FAIL / SKIPPED |
| Desktop/map | PASS / FAIL |
| Browser / OS / date | |
| Failure details / console errors | |

## Deliberately not repeated here

- Filesystem create/write/delete and persistence across reloads: covered by automated M1 regression; manual repetition is low ROI.
- Chained SSH stack/unwind behavior and remote filesystem reads after reconnect: covered by automated regression (PRs #33 and #36).
- Mailbox/provider persistence, brute-force checkpoint restoration, save-failure recovery and world-state snapshots: covered by automated M1 regression.
- Every command, every window type, audio playback, nuclear-event edge cases and every browser/OS combination: broad exploratory QA, not a release gate for this smoke check.

If a real defect appears, capture it and investigate that specific path. Do not expand this checklist into a general feature audit.
