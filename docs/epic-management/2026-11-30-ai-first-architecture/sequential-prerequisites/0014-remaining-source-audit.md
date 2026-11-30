# T0014 Remaining source audit

## Status

- [ ] Doing
- [ ] Done

## Metadata

- Worktree:
- Branch:
- Base:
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

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Complete runtime TS audit with path-specific evidence; fix every actionable boundary/duplication/config/naming violation, retain only justified unresolved dependencies with evidence. No speculative layers. Architecture and delivery checks pass; verify diff rows and legacy consumers retain behavior.

- [ ] Inspect every canonical runtime TypeScript file.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Inspect every canonical runtime TypeScript file.

- [ ] Identify any remaining business operations embedded in rendering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify any remaining business operations embedded in rendering.

- [ ] Identify rendering logic inside services or composables.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify rendering logic inside services or composables.

- [ ] Identify product-specific logic inside primitives.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify product-specific logic inside primitives.

- [ ] Identify static configuration inside implementation files.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify static configuration inside implementation files.

- [ ] Identify duplicate business implementations.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify duplicate business implementations.

- [ ] Identify unnecessary wrappers.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify unnecessary wrappers.

- [ ] Identify incorrect dependency direction.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify incorrect dependency direction.

- [ ] Identify legacy naming.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then path-specific evidence records the result of the required inspection: Identify legacy naming.

- [ ] Correct all independently actionable violations.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier audit canonical runtime TypeScript paths and run architecture and delivery checks
  - Then the candidate and recorded evidence satisfy this requirement: Correct all independently actionable violations.
