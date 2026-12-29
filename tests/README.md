# Browser tests

The browser regression tests use Playwright against the unbundled game.

## Setup

```sh
npm install
npx playwright install chromium
npm run test:e2e
```

The test runner starts a local static HTTP server. The first test boot creates a fresh world in an isolated browser context and can take several minutes because the game generates and stores many virtual filesystems.

## Development-only QA mode

Open the game with `?testMode=1` to create two temporary accounts on a newly generated world:

| Computer | Username | Password |
|---|---|---|
| Player's starting computer (node 0) | `qa-local` | `H2K-local-2000` |
| Dedicated remote test computer (node 3) | `qa-remote` | `H2K-remote-2000` |

The accounts replace the generated secondary account on those two computers only. They are not added to normal game worlds. The game exposes a small `window.__H2K_TEST__` bridge only in this mode so Playwright can exercise the actual SSH and command-handler authentication path.

**Temporary development aid:** remove the QA account configuration, test bridge, Playwright scaffolding and this documentation before release or before player registration is implemented. These credentials are public test values, not secure player credentials.

For a clean manual QA run, use a fresh browser profile or delete the complete `VirtualFileSystemDB` database first. Deleting it removes the entire local game save, not just the QA accounts.


## Terminal file-management commands

Standard virtual computers now include:

- `TOUCH [path]` — create an empty file without overwriting an existing file or folder.
- `WRITE [path] [text]` — replace the contents of an existing file; text may contain spaces.
- `DEL [path]` — delete a file, never a directory.

These commands use the current computer's filesystem permissions and save successful changes. Existing saved worlds receive the command entries when loaded.
