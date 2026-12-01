# T0003 Workspace Settings

## Status

- [ ] Doing
  - `<Codex | GPT-6 | N/A | 2026-11-30T19:06+08:00>`
- [x] Done `<2026-11-30T19:25+08:00 | d1cb7b89>`

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0003-workspace-settings
- Branch: epic/2026-11-30-ai-first-architecture/0003-workspace-settings
- Base: 48fbba2cd260957f96b351fe9ddb7d9069161882
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src/components/workspace-settings
- Write: src/components/left-sidebar/native-sidebar-projects.ts
- Write: src/services
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Maintainer directive on 2026-11-30 to complete all task lists authorizes the T0003 affected-consumer scope expansion to `src/components/left-sidebar/native-sidebar-projects.ts` and the two outputs `mods/orca-workspace-settings/sidebar-animation.js` and `mods/orca-sidebar-projects/sidebar-animation.js` on the existing `sidebar-animation.ts` shared manifest row. This keeps the shared 28px translate in its semantic owner and allows both consumers to use it without cross-mod imports or duplicate settings.
- Logic: Target src/components/workspace-settings/native-workspace-settings.ts. services/workspace-settings/workspace-options.ts handles choices, saved folders and projects.* key migration; config/ui-settings/workspace-settings-layout.ts. Preserve git.cache.v2, projects.saved.v1; review aliases and remaining I/O/state. Evidence aab56f0, 757849e.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): [x] Move workspace discovery and retrieval into workspace services.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): [x] Move workspace creation, modification, and deletion operations into workspace services where applicable.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): [x] Move configuration persistence and filesystem operations into services.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): [x] Centralize remaining project-owned identifiers.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): [x] Preserve existing workspace selection and configuration behavior.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): [x] Update tests and authorized deployment mappings.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): Workspace Settings service follow-up (2026-11-30): moved live `spaces()` / `machines()` host inventory reads and the folder-to-`space.new` operation into `services/workspace-settings/workspace-options.ts`; persistence remains there. Focused component and service tests pass (30 tests), and the prescribed build regenerated two mapped outputs with all 368 managed files matching. UI IDs pass strict validation. Remaining boundary: `sidebarFrame` still uses the shared 28px slide offset, whose owner is `sidebar-animation.ts`; mapping that setting into this mod needs #37 scope.
- Logic: Progress reconciliation on merged base 6c4b210: 6 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.
- Logic: Final T0003 verification after rebase (2026-11-30): shared sidebar translate is `SIDEBAR_ANIMATION__CONTENT_TRANSLATE_X_PX` in `config/ui-settings/sidebar-animation.ts`; both workspace settings and sidebar projects consume it, with generated copies mapped through the existing shared manifest row. `workspace-options.ts` owns discovery, selection, persistence and the picker → save → `space.new` flow. No polling, retry, timeout or refresh policy exists; refresh dispatches an explicit command, so no runtime setting was available to move. Tests pass: full suite 218 files / 1,642 tests; focused workspace, sidebar, config and build registry suite 16 files / 150 tests. `check:ts`, `check:herdr-types`, architecture (665 files / 445 edges), strict UI IDs (360 definitions / 0 errors), config (66 JSON / 24 manifests / 1 layout), `pack:ts`, `pack:delivery`, `verify-output.ts --delivery`, `build-orca-ui.ts --check --out .` (374 managed files), format and `git diff --check` pass. Native validation: NOT RUN.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Workspace Settings component renders and binds events; service owns discovery/mutations/persistence, reusable selection/async workflow is separated, dimensions/policy/IDs are canonical. Existing selection, saved folders and project keys behave identically; tests and delivery reflect changes.

- [x] Move workspace discovery and retrieval into workspace services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Workspace Settings owners and exercise workspace selection, persistence and regression tests
  - Then the canonical owner for workspace discovery and retrieval is workspace services, not the previous inappropriate owner.

- [x] Move workspace creation, modification, and deletion operations into workspace services where applicable.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Workspace Settings owners and exercise workspace selection, persistence and regression tests
  - Then the canonical owner for workspace creation, modification, and deletion operations is workspace services where applicable, not the previous inappropriate owner.

- [x] Move configuration persistence and filesystem operations into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Workspace Settings owners and exercise workspace selection, persistence and regression tests
  - Then the canonical owner for configuration persistence and filesystem operations is services, not the previous inappropriate owner.

- [x] Separate reusable workspace selection and asynchronous workflow coordination from rendering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Workspace Settings owners and exercise workspace selection, persistence and regression tests
  - Then reusable workspace selection and asynchronous workflow coordination and rendering have distinct responsibilities and no inappropriate coupling.

- [x] Move static workspace settings UI dimensions and interaction geometry into UI settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Workspace Settings owners and exercise workspace selection, persistence and regression tests
  - Then the canonical owner for static workspace settings UI dimensions and interaction geometry is UI settings, not the previous inappropriate owner.

- [x] Move runtime policy, retry, timeout, and refresh settings into system settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Workspace Settings owners and exercise workspace selection, persistence and regression tests
  - Then the canonical owner for runtime policy, retry, timeout, and refresh settings is system settings, not the previous inappropriate owner.

- [x] Centralize remaining project-owned identifiers.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Workspace Settings owners and exercise workspace selection, persistence and regression tests
  - Then there is one semantic configuration owner for remaining project-owned identifiers, with consumers using it and existing values preserved unless approved.

- [x] Preserve existing workspace selection and configuration behavior.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Workspace Settings owners and exercise workspace selection, persistence and regression tests
  - Then the candidate preserves existing workspace selection and configuration behavior, as shown by applicable comparison or regression evidence.

- [x] Update tests and authorized deployment mappings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Workspace Settings owners and exercise workspace selection, persistence and regression tests
  - Then the affected tests and authorized deployment mappings reflect the current canonical implementation.
