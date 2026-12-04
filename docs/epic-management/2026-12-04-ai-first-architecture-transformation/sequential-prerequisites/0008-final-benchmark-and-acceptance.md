# T0008 Run final benchmark and acceptance

## Status

- [ ] Doing
- [ ] Done — [Check T0008 at L31](../epic-entry.md#L31)

## Metadata

- Worktree:
- Branch:
- Base:
- Target: `feature/bottom-line-ai-first`

## Scope

### Batch Read

- `architecture-questions.md`
- `docs/epic-management/2026-12-04-ai-first-architecture-transformation/epic-entry.md`
- `docs/epic-management/2026-12-04-ai-first-architecture-transformation/sequential-prerequisites/`
- `src/build-entries.json`
- `src/vite-plus/tasks/check/`
- `src/test/`

### Write

- `architecture-questions.md`
- `docs/epic-management/2026-12-04-ai-first-architecture-transformation/epic-entry.md`
- `docs/epic-management/2026-12-04-ai-first-architecture-transformation/sequential-prerequisites/`

### Logic

- Rerun the cold-start tasks under the same protocol and compare only available measurements.
- Run all applicable verification on one exact clean final SHA and resolve regressions before marking points complete.
- Distinguish host command acceptance, runtime loading, and observable behavior; mark retired or unavailable native checks `NOT RUN`.
- Do not push, deploy to live, or merge to `develop`.

## Expected output (Points)

- [ ] Before and after AI reasoning costs are compared honestly
  - Given the benchmark protocol and baseline captured in T0001 and T0003
  - When the same cold tasks run on the final candidate
  - Then available file, line, call, time, and token measures are compared and unavailable measures say `NOT MEASURED`
- [ ] Final verification matches one clean candidate SHA
  - Given all required code and task points are integrated into the local source branch
  - When formatting, lint, types, architecture, UI IDs, focused tests, the full suite, build, and delivery checks run
  - Then every result names the same SHA and all applicable gates pass
- [ ] Runtime limitations are reported precisely
  - Given native runtime acceptance, screenshots, and native benchmarks are retired or unavailable
  - When the final report is written
  - Then each is labeled `NOT RUN` and no preview or build result is presented as live behavior
- [ ] Epic scope and remaining work are explicit
  - Given all task checklists and measured outcomes
  - When final acceptance is recorded
  - Then completed, blocked, unmeasured, and deferred work are distinguished without claiming unfinished mandatory work as done
