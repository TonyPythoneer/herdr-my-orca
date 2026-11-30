# T0006 Tasks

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
- Write: src/components/tasks
- Write: src/services/tasks
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Target src/components/tasks/native-tasks.ts. services/tasks/tasks.ts owns saveTaskMutation/saveTasksText, optimistic conflict retry, commit/scan; task-policy.ts/task-providers.ts/task-layout.ts. Set saved only after complete save; preserve shared keys. Review scheduling, editor/selection, controls. Evidence 00bf0b9.
- Logic: Progress reconciliation at `0cf68f9` (source inspection; no new runtime test run): `src/components/tasks/native-tasks.ts:345–373,398–400` calls `saveTaskMutation`, `toggleTask`, `removeTask`, `addDefaultTask`, `requestTaskRun`, and `saveTasksText`; `src/services/tasks/tasks.ts:345,535–609` owns execution, mutation and persistence. The component still reads shared snapshots and holds editor state, so the broader retrieval/editor and scheduling-policy requirements stay open.
- Logic: Progress reconciliation on merged base 6c4b210: 1 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Task UI renders editor/list and independent enable switches/status badges; services own CRUD/execution/scheduling/persistence and preserve conflict-safe save and scheduling semantics. Config owns defaults/limits/geometry/IDs; regression tests prove save, reset, toggle and execution behavior.

- [ ] Separate task retrieval and persistence from rendering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then task retrieval and persistence and rendering have distinct responsibilities and no inappropriate coupling.

- [x] Move task creation, update, deletion, and execution operations into task services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then the canonical owner for task creation, update, deletion, and execution operations is task services, not the previous inappropriate owner.

- [ ] Move scheduling calculations and task policy into appropriate services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then the canonical owner for scheduling calculations and task policy is appropriate services, not the previous inappropriate owner.

- [ ] Move static scheduling defaults and runtime limits into system settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then the canonical owner for static scheduling defaults and runtime limits is system settings, not the previous inappropriate owner.

- [ ] Separate reusable task editor and selection coordination where appropriate.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then there is distinct ownership for reusable task editor and selection coordination where appropriate without duplicated logic.

- [ ] Centralize task UI dimensions, spacing, and identifiers.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then there is one semantic configuration owner for task UI dimensions, spacing, and identifiers, with consumers using it and existing values preserved unless approved.

- [ ] Rename ambiguous task controls according to their actual behavior.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then the required semantic naming is reflected in ambiguous task controls according to their actual behavior, with affected consumers updated.

- [ ] Distinguish task enable toggles from visual status badges.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then the implementation represents the required distinct responsibilities or identities: task enable toggles from visual status badges.

- [ ] Preserve task scheduling, reset, enablement, and execution behavior.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then the candidate preserves task scheduling, reset, enablement, and execution behavior, as shown by applicable comparison or regression evidence.
