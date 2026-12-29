# Roadmap

This file tracks open work only. Completed changes and their evidence belong in [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) and GitHub history.

## Open work

### Correct fresh-world progress wording

- **Status:** OPEN — requested, not implemented.
- In `js/util.js`, the world-generation progress label currently says “Loading game data”. The owner wants it to say that the game/world is being created; proposed wording is “Creating game world”.
- Keep this as a small, separate UI-copy change. It must not alter progress accounting, world generation, or saved-world reload behavior.
- The saved-world reload optimization is complete and documented separately; do not reopen or conflate that work with this label correction.
