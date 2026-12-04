# Epic: AI-First Architecture Transformation

Source branch: `feature/bottom-line-ai-first`

## Expected outcome

From the clean source checkpoint `d5b3b726`, make Herdr Orca easier to discover, understand, change, test, and deliver from a cold AI context. Audit changed code first, then the rest of the repository. Preserve user-visible behavior, persisted data and IDs, host commands, accessibility, event order, and runtime delivery. Keep UI Picker absent. Measure cold-start work before and after; mark unavailable metrics `NOT MEASURED`.

## Exit gate

- [ ] Every changed source path since the source branch merge base has an owner, behavior, dependency, state, test, and delivery review.
- [ ] The repository-wide audit covers remaining source owners without moving code solely for appearance.
- [ ] Architecture choices have evidence; unresolved owner decisions are recorded in `architecture-questions.md`.
- [ ] Cold-start benchmark results use comparable tasks and available measurements; unavailable metrics are `NOT MEASURED`.
- [ ] Focused and full applicable tests, type, lint, architecture, UI ID, build, and delivery checks are recorded against one final SHA.
- [ ] All known regressions are fixed or precisely documented with verified evidence; no assertion is weakened to manufacture a pass.
- [ ] No UI Picker source, shortcut, registration, or delivered artifact is present in the candidate.
- [ ] The final candidate is clean and integrated into this local source branch. No push, live apply, or merge to `develop` is part of this Epic.

## Tasks

### Sequential prerequisites

- [x] [T0001 Establish a trustworthy baseline](sequential-prerequisites/0001-establish-trustworthy-baseline.md)
- [x] [T0002 Decide architecture from evidence](sequential-prerequisites/0002-decide-architecture-from-evidence.md)
- [x] [T0003 Pilot File Explorer Search](sequential-prerequisites/0003-pilot-file-explorer-search.md)
- [ ] [T0004 Audit all changed code](sequential-prerequisites/0004-audit-all-changed-code.md)
- [ ] [T0005 Apply the rules to remaining code](sequential-prerequisites/0005-audit-remaining-repository-code.md)
- [ ] [T0006 Simplify discovery, tests, and CI](sequential-prerequisites/0006-simplify-discovery-tests-and-ci.md)
- [ ] [T0007 Simplify and verify build delivery](sequential-prerequisites/0007-simplify-build-and-delivery.md)
- [ ] [T0008 Run final benchmark and acceptance](sequential-prerequisites/0008-final-benchmark-and-acceptance.md)

### Independent parallel tasks
