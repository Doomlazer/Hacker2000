# Hacker2000 Documentation

Welcome to the Hacker2000 project reference. Start with [GAME_BIBLE.md](GAME_BIBLE.md), then use the focused references below.

## Reading order

1. [Game Bible](GAME_BIBLE.md) — project identity, premise, principles, current state and authoritative status.
2. [Feature Inventory](FEATURES.md) — what exists in the current source and how confidently it is verified.
3. [Roadmap](ROADMAP.md) — confirmed work, audit findings and candidate future directions.
4. [Architecture](ARCHITECTURE.md) — runtime structure, systems and dependencies.
5. [Technical Reference](TECHNICAL_REFERENCE.md) — commands, data, persistence and important implementation details.
6. [Development Log](DEVELOPMENT_LOG.md) — dated milestones and audit history.
7. [LLM Handoff](LLM_HANDOFF.md) — how a new developer or LLM should resume work.

## Developer testing

- [Ordinary-browser smoke check](ORDINARY_BROWSER_SMOKE_TEST.md) — short manual baseline check; excludes deferred filesystem persistence retests.
- [Browser QA tests](../tests/README.md) — temporary QA credentials, Playwright setup and cleanup requirements.

## Documentation rules

- These documents describe the checked-in source, not assumptions about intended behavior.
- Distinguish **implemented in source** from **tested in a running browser**. Do not mark a feature verified merely because a function exists.
- Every completed milestone must update this index if needed, the feature/roadmap status, the development log, and any affected architecture or technical reference.
- Record the commit SHA and date for each audit or milestone.
- Preserve unresolved questions as questions. Do not silently turn guesses into requirements.
- Update docs in the same commit as meaningful implementation changes whenever practical.
