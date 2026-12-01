# T0007 Worktree Dialog

## Status

- [ ] Doing
  - <Claude Code | Sonnet 5.5 | Medium | 2026-11-30T21:20+08:00> handoff: prior owner stalled since 18:21; T0005 skipped by owner directive
  - <Claude Code | Haiku 5.5 | High | 2026-11-30T17:57+08:00>
- [x] Done `<2026-11-30T21:50+08:00 | 2493295d>`

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0007-worktree-dialog
- Branch: epic/2026-11-30-ai-first-architecture/0007-worktree-dialog
- Base: cf6f4bd4cc8343536884323e07e1380a801af3b9
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src/components/worktree-dialog
- Write: src/services/worktrees
- Write: src/services
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Maintainer-authorized parallel execution exception (2026-11-30): this task may run alongside T0002 and the other member of the T0006/T0007 pair in its dedicated worktree. Keep changes within this task’s named owners and actual affected consumers. Do not edit shared build/manifest registries or another task’s files; if a shared registry change is required, report via HC before proceeding. T0002 remains assigned to the primary agent. Integration will be serialized.
- Logic: Target src/components/worktree-dialog/native-worktree-dialog.ts. services/worktrees/helpers.ts owns add, branch validation/discovery/switch/blockers, checkouts/repoOf; worktree-policy.ts/worktree-dialog.ts config. remove.ts now implements inspectRemoval/removalBlocker/removeWorktree; tests cover changed/untracked refusal, ignored-file warning/deletion after confirmation, main-checkout protection and status-read failure. Component displays ignored paths before deletion. Never risk new files. Review repository resolution, IDs, state/dimensions. Evidence 83bce62, e8708e2.
- Logic: Progress reconciliation on merged base 6c4b210: 3 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.

- Logic: 2026-11-30 handoff: selection/filter coordination moved to src/composables/worktree-selection (3 tests); repo/checkout/removal loading moved to services/worktrees/repo-state.ts; component keeps state assignment and rendering. Verified: dialog+service tests 78 pass, lint/type 0, architecture 0 errors, ui-ids 0 errors. Full suite: only the 2 pre-existing failures in test/tooling/{build-orca-ui,sync-shared}. Native NOT RUN.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Dialog renders branch/worktree selection and confirmation; services own Git, validation and filesystem operations; coordination owns loading/error/selection. Stable branch/worktree identities and centralized geometry/policy; regression tests preserve safe removal, ignored-file confirmation, cancellation, focus and Git behavior.

- [x] Move Git worktree retrieval into worktree services.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect worktree owners and exercise safe creation, selection, removal, confirmation and cancellation tests
  - Then the canonical owner for Git worktree retrieval is worktree services, not the previous inappropriate owner.

- [x] Move Git branch retrieval into Git services.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect worktree owners and exercise safe creation, selection, removal, confirmation and cancellation tests
  - Then the canonical owner for Git branch retrieval is Git services, not the previous inappropriate owner.

- [x] Move worktree creation and removal operations into worktree services.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect worktree owners and exercise safe creation, selection, removal, confirmation and cancellation tests
  - Then the canonical owner for worktree creation and removal operations is worktree services, not the previous inappropriate owner.

- [x] Move repository validation and filesystem operations into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect worktree owners and exercise safe creation, selection, removal, confirmation and cancellation tests
  - Then the canonical owner for repository validation and filesystem operations is services, not the previous inappropriate owner.

- [x] Separate loading and error handling from dialog rendering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect worktree owners and exercise safe creation, selection, removal, confirmation and cancellation tests
  - Then loading and error handling and dialog rendering have distinct responsibilities and no inappropriate coupling.

- [x] Separate reusable branch and worktree selection coordination.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect worktree owners and exercise safe creation, selection, removal, confirmation and cancellation tests
  - Then there is distinct ownership for reusable branch and worktree selection coordination without duplicated logic.

- [x] Centralize dialog dimensions, spacing, and interaction settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect worktree owners and exercise safe creation, selection, removal, confirmation and cancellation tests
  - Then there is one semantic configuration owner for dialog dimensions, spacing, and interaction settings, with consumers using it and existing values preserved unless approved.

- [x] Centralize runtime limits, retry policy, and timeout settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect worktree owners and exercise safe creation, selection, removal, confirmation and cancellation tests
  - Then there is one semantic configuration owner for runtime limits, retry policy, and timeout settings, with consumers using it and existing values preserved unless approved.

- [x] Replace array-index-based worktree and branch identifiers with stable domain identities.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect worktree owners and exercise safe creation, selection, removal, confirmation and cancellation tests
  - Then the specified replacement is present and affected consumers use it: array-index-based worktree and branch identifiers with stable domain identities.

- [x] Preserve confirmation, cancellation, focus, and existing Git behavior.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect worktree owners and exercise safe creation, selection, removal, confirmation and cancellation tests
  - Then the candidate preserves confirmation, cancellation, focus, and existing Git behavior, as shown by applicable comparison or regression evidence.
