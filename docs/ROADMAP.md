# Roadmap

This file tracks open work only. Completed changes and their evidence belong in [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) and GitHub history.

## Open work

### Startup progress accounting — CLOSED / SOURCE-AUDITED

- **Status:** **SOURCE-AUDITED; no code change required for the reported 10,009 total.**
- Fresh-world filesystem generation calls `drawFSProgress(end, locations.length)`; checked-in `data/locations.json` contains **9,986** entries. Its denominator matches the number of location-backed filesystems generated.
- The **10,009** total belongs to saved-world resume: `loadAllArrays()` adds 9 coarse progress increments for saved-array loading to `nodes.length` (10,000 filesystem restores). It is a count of progress units, not a literal count of individual IndexedDB reads. DNS servers and DNS keys share one increment; the optional brute-force checkpoint read is not separately counted.
- The shared label currently says “Loading game data” for both paths. The owner confirmed the 10,009 calculation is acceptable and asked to document the finding and move on. No count or label change is currently requested.
- Checked seed data: `data/nodes.json` has 10,000 records; `data/locations.json` has 9,986. Fourteen nodes intentionally have no location-backed generated filesystem. Existing persistence tests cover 10,000 attached in-memory filesystems, 9,986 persisted records and 14 empty nodes.
- Keep fresh-world generation and saved-world resume distinct; their totals are not interchangeable.


### Broader project accuracy review

- **Status:** PLANNED — requested for the near future, not started.
- Review whether player-facing status/progress, diagnostics, tests, feature documentation and technical descriptions accurately reflect actual runtime behavior.
- Start with observable discrepancies and source/test evidence; record findings and proposed corrections before expanding scope. This is an audit request, not approval for gameplay redesign or broad architecture changes.
