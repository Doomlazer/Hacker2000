# Hacker2000 Documentation

Welcome to the Hacker2000 project reference. Start with [GAME_BIBLE.md](GAME_BIBLE.md), then use the focused references below.

## Reading order

1. [Game Bible](GAME_BIBLE.md) — project identity, premise, principles, current state and authoritative status.
2. [Feature Inventory](FEATURES.md) — what exists in the current source and how confidently it is verified.
3. [Roadmap](ROADMAP.md) — confirmed work, audit findings and candidate future directions.
4. [Architecture](ARCHITECTURE.md) — runtime structure, systems and dependencies.
5. [Technical Reference](TECHNICAL_REFERENCE.md) — commands, data, persistence and important implementation details.
6. [Development Log](DEVELOPMENT_LOG.md) — append-only dated discoveries, decisions, changes, verification and corrections.
7. [LLM Handoff](LLM_HANDOFF.md) — concise current pickup for the next session.
8. [Documentation and Handoff Strategy](DOCUMENTATION_STRATEGY.md) — source-of-truth hierarchy, evidence labels, provenance requirements, performance-baseline rules and handoff workflow.

## Developer testing

- [Ordinary-browser smoke check](ORDINARY_BROWSER_SMOKE_TEST.md) — short manual baseline check; excludes deferred filesystem persistence retests.
- [Browser QA tests](../tests/README.md) — temporary QA credentials, Playwright setup and cleanup requirements.

## Documentation rules

- These documents describe checked-in source and recorded evidence, not assumptions about intended behavior.
- Distinguish implemented-in-source from tested-in-a-running-browser. Do not mark a feature verified merely because a function exists.
- Keep one current pickup in LLM_HANDOFF; preserve chronology and corrections in DEVELOPMENT_LOG.
- Keep ROADMAP limited to open work. Keep ARCHITECTURE and TECHNICAL_REFERENCE source-grounded.
- Record exact commit identities and verification provenance. Never guess missing runner, browser, revision, timing or test details.
- Keep performance workloads separate: fresh-world generation, saved-world reload/resume, navigation/browser launch and first-frame readiness are different measurements.
- Preserve unresolved questions as questions. Do not silently turn guesses into requirements.
- Update affected docs in the same change as meaningful implementation work whenever practical. Follow DOCUMENTATION_STRATEGY.md for the full workflow.
