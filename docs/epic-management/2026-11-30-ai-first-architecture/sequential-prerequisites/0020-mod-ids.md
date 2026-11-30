# T0020 Mod IDs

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
- Write: layouts
- Write: mods
- Write: docs/persisted-state-compatibility.md
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: scripts
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Upstream bd6e635 (historical): Six main.js rows mapped; checked-in layout/keymap/shared-key/install-path consumers audited; live compatibility still unverified. No actual mod rename. [Tracker](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md#task-20-complete-mod-id-migration).
- Logic: Definitions src/config/definitions/mod-ids.ts. Retain runtime values until compatible migration verified; six renames below remain required. [Compatibility](../../../persisted-state-compatibility.md); verify layout/state/keymaps/commands/paths/assets/manifests/install/upgrade. #37 only blocks affected delivery.
- Logic: - `orca-agent-flyout` → `orca-agent-launch-options`
- Logic: - `orca-tab-dropdown` → `orca-new-tab-menu`
- Logic: - `orca-status-footer` → `orca-bottom-navigation`
- Logic: - `orca-status-bar` → `orca-bottom-status-bar`
- Logic: - `orca-float-workspace` → `orca-floating-workspace`
- Logic: - `orca-landing` → `orca-welcome-page`
- Logic: Progress reconciliation on merged base 6c4b210: 1 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then All six specified mod renames reach manifests, layout, command/keymap, delivery, resource and installation/upgrade consumers consistently. One canonical spelling per identity; compatibility migration preserves live user data. Verify authorized build and upgrade behavior, document real #37 dependencies rather than inventing delivery.

- [x] Audit all remaining Mod IDs.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then path-specific evidence records the result of the required inspection: Audit all remaining Mod IDs.

- [ ] Update applicable mod manifests.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected applicable mod manifests reflect the current canonical implementation.

- [ ] Update applicable layout references.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected applicable layout references reflect the current canonical implementation.

- [ ] Update applicable build manifests.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected applicable build manifests reflect the current canonical implementation.

- [ ] Update command references.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected command references reflect the current canonical implementation.

- [ ] Update keymaps.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected keymaps reflect the current canonical implementation.

- [ ] Update resource paths.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected resource paths reflect the current canonical implementation.

- [ ] Update asset references.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected asset references reflect the current canonical implementation.

- [ ] Update installation references.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected installation references reflect the current canonical implementation.

- [ ] Update upgrade references.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected upgrade references reflect the current canonical implementation.

- [ ] Update discovery mappings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected discovery mappings reflect the current canonical implementation.

- [ ] Update tests.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected tests reflect the current canonical implementation.

- [ ] Preserve compatibility and user data.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the candidate preserves compatibility and user data, as shown by applicable comparison or regression evidence.
