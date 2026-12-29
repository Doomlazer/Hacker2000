# Roadmap

This file tracks open work only. Completed changes and their evidence belong in [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) and GitHub history.

## Open work

### Correct fresh-world progress wording

- **Status:** OPEN — requested, not implemented.
- In `js/util.js`, the world-generation progress label currently says “Loading game data”. Change it to “Creating game world”.
- **USER-REPORTED accuracy issue:** the progress bar displayed a maximum of 10,009 items to load. That total is inaccurate. Audit the progress denominator and completed-item accounting against the actual world-generation workload; do not simply relabel the existing count.
- Keep the correction separate from saved-world reload performance work. Preserve generation behavior and verify the displayed label, total and progress updates against the actual work.
- The saved-world reload optimization is complete and documented separately; do not reopen or conflate that work with this label correction.


### Broader project accuracy review

- **Status:** PLANNED — requested for the near future, not started.
- Review whether player-facing status/progress, diagnostics, tests, feature documentation and technical descriptions accurately reflect actual runtime behavior.
- Start with observable discrepancies and source/test evidence; record findings and proposed corrections before expanding scope. This is an audit request, not approval for gameplay redesign or broad architecture changes.
