# T0014 Remaining source audit

## Status

- [ ] Doing
- [x] Done
  - Integrated 49e5f65c2fe92ba2784ffb092e0227e1ca23440d into refactor/ai-first-ui-architecture, 2026-11-30T23:12+0800

## Metadata

- Worktree: /Users/tonyyang/git/herdr-my-orca/.worktrees/2026-11-30-ai-first-architecture/0014-remaining-source-audit
- Branch: epic/2026-11-30-ai-first-architecture/0014-remaining-source-audit
- Base: 16a80d70577526648b627ea46b0e8a9040bffb54
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Diff boundary violation resolved: services/source-control/diff-rows.ts owns parsing/ROW; existing delivery row unchanged; UI width in diff-viewer.ts config. Earlier diff-lines.ts extraction broke delivery (ERR_MODULE_NOT_FOUND); do not repeat. Prior moves: new-tab-models→config; focus/repoMark→components; tab geometry→composables. repoMark legacy delivery needs #37. No arbitrary splitting/forced abstractions. T0024/25.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): Refresh-policy slice (2026-11-30): `native-bottom-status-bar.ts` now imports its 2,000ms minimum and 300,000ms fallback refresh intervals from `config/system-settings/status-bar.ts`, removing duplicate local definitions without changing values. Focused status-flow and refresh-gate tests passed (30 tests); full test suite passed (214 files / 1,619 tests), architecture check passed (657 files / 436 runtime edges), strict UI IDs passed, delivery pack and verifier passed, and generated-output check reports 368 managed files match. Native validation: `NOT RUN`.
- Logic: 2026-11-30 audit evidence and per-file appendix in docs/epic-management/2026-11-30-ai-first-architecture/audits/0014-remaining-source-audit.md. Verified on this branch: vp lint --type-aware --max-warnings 0 exit 0; vp test run test 245 files / 1734 tests pass; check:architecture 747 files / 0 errors; check:ui-ids 365 definitions / 0 errors; scripts/check-config.mjs, check:herdr-types, pack-delivery, verify-output --delivery and vp check exit 0; build-orca-ui --check 420 match; every relative import in mods/_/_.js resolves except mods/orca-sidebar-projects/left-sidebar-agents.js -> ./agent-rail-view.js (hand-written legacy JS from T0008, unmapped, out of scope under #37). The T0013 clip.js delivery regression was fixed on the target in 16a80d70. Native checks NOT RUN. Static literals remain for T0015, legacy names for T0016, helper duplication for T0024. T0015 is Doing in another worktree and also edits native-file-explorer.ts and native-sidebar-projects.ts; the second task to integrate must rebase.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Complete runtime TS audit with path-specific evidence; fix every actionable boundary/duplication/config/naming violation, retain only justified unresolved dependencies with evidence. No speculative layers. Architecture and delivery checks pass; verify diff rows and legacy consumers retain behavior.

- [x] Inspect every canonical runtime TypeScript file.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Inspect every canonical runtime TypeScript file.

- [x] Identify any remaining business operations embedded in rendering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify any remaining business operations embedded in rendering.

- [x] Identify rendering logic inside services or composables.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify rendering logic inside services or composables.

- [x] Identify product-specific logic inside primitives.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify product-specific logic inside primitives.

- [x] Identify static configuration inside implementation files.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify static configuration inside implementation files.

- [x] Identify duplicate business implementations.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify duplicate business implementations.

- [x] Identify unnecessary wrappers.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify unnecessary wrappers.

- [x] Identify incorrect dependency direction.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify incorrect dependency direction.

- [x] Identify legacy naming.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify legacy naming.

- [x] Correct all independently actionable violations.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then the candidate and recorded evidence satisfy this requirement: Correct all independently actionable violations.
