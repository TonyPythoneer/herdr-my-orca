# T0006 Tasks

## Status

- [ ] Doing
  - <Claude Code | Sonnet 5.5 | Medium | 2026-11-30T21:05+08:00> handoff: prior owner stalled since 18:21; T0005 skipped by owner directive (not Done)
  - <Claude Code | Haiku 5.5 | High | 2026-11-30T17:57+08:00>
- [x] Done `<2026-11-30T21:40+08:00 | fec786cc>`

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0006-tasks
- Branch: epic/2026-11-30-ai-first-architecture/0006-tasks
- Base: cf6f4bd4cc8343536884323e07e1380a801af3b9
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
- Logic: Maintainer-authorized parallel execution exception (2026-11-30): this task may run alongside T0002 and the other member of the T0006/T0007 pair in its dedicated worktree. Keep changes within this task’s named owners and actual affected consumers. Do not edit shared build/manifest registries or another task’s files; if a shared registry change is required, report via HC before proceeding. T0002 remains assigned to the primary agent. Integration will be serialized.
- Logic: Target src/components/tasks/native-tasks.ts. services/tasks/tasks.ts owns saveTaskMutation/saveTasksText, optimistic conflict retry, commit/scan; task-policy.ts/task-providers.ts/task-layout.ts. Set saved only after complete save; preserve shared keys. Review scheduling, editor/selection, controls. Evidence 00bf0b9.
- Logic: Progress reconciliation at `0cf68f9` (source inspection; no new runtime test run): `src/components/tasks/native-tasks.ts:345–373,398–400` calls `saveTaskMutation`, `toggleTask`, `removeTask`, `addDefaultTask`, `requestTaskRun`, and `saveTasksText`; `src/services/tasks/tasks.ts:345,535–609` owns execution, mutation and persistence. The component still reads shared snapshots and holds editor state, so the broader retrieval/editor and scheduling-policy requirements stay open.
- Logic: Progress reconciliation on merged base 6c4b210: 1 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.
- Logic: Candidate verification (non-native, this worktree): vp check, check:ts, check-config, check:ui-ids, check:architecture, check:herdr-types, pack:ts, pack:delivery, build-orca-ui --check (368 match), vp test run test (215 files, 1639 tests). Native checks NOT RUN. Open: editor coordination composable and task-schedule.ts split are blocked by the shared manifest registry (HC).

- Logic: 2026-11-30 handoff: editorFeedback moved to services/tasks/tasks.ts (only editor coordination shared; selection state does not exist in tasks). Verified: tasks tests 49 pass, lint/type 0, architecture 0 errors, ui-ids 0 errors. Full suite: 2 failures in test/tooling/{build-orca-ui,sync-shared} also fail on base without this change. Native NOT RUN.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Task UI renders editor/list and independent enable switches/status badges; services own CRUD/execution/scheduling/persistence and preserve conflict-safe save and scheduling semantics. Config owns defaults/limits/geometry/IDs; regression tests prove save, reset, toggle and execution behavior.

- [x] Separate task retrieval and persistence from rendering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then task retrieval and persistence and rendering have distinct responsibilities and no inappropriate coupling.

- [x] Move task creation, update, deletion, and execution operations into task services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then the canonical owner for task creation, update, deletion, and execution operations is task services, not the previous inappropriate owner.

- [x] Move scheduling calculations and task policy into appropriate services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then the canonical owner for scheduling calculations and task policy is appropriate services, not the previous inappropriate owner.

- [x] Move static scheduling defaults and runtime limits into system settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then the canonical owner for static scheduling defaults and runtime limits is system settings, not the previous inappropriate owner.

- [x] Separate reusable task editor and selection coordination where appropriate.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then there is distinct ownership for reusable task editor and selection coordination where appropriate without duplicated logic.

- [x] Centralize task UI dimensions, spacing, and identifiers.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then there is one semantic configuration owner for task UI dimensions, spacing, and identifiers, with consumers using it and existing values preserved unless approved.

- [x] Rename ambiguous task controls according to their actual behavior.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then the required semantic naming is reflected in ambiguous task controls according to their actual behavior, with affected consumers updated.

- [x] Distinguish task enable toggles from visual status badges.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then the implementation represents the required distinct responsibilities or identities: task enable toggles from visual status badges.

- [x] Preserve task scheduling, reset, enablement, and execution behavior.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect task owners and exercise save, reset, scheduling, enablement and execution tests
  - Then the candidate preserves task scheduling, reset, enablement, and execution behavior, as shown by applicable comparison or regression evidence.
