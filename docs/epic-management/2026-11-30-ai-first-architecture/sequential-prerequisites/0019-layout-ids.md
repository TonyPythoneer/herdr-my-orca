# T0019 Layout IDs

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
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Definitions src/config/definitions/layout-ids.ts. Existing center/terminal/tasks/settings/provider/right-sidebar-body values consumed by typed surfaces; header main entry mapped (T0024); verify remaining shared consumers. [Compatibility](../../../persisted-state-compatibility.md); map live layouts/.state before renames. Evidence 06b9735, aab56f0.
- Logic: Canonical definitions go in `src/config/definitions/layout-ids.ts`. Target layout IDs: `header-tab-bar`, `left-sidebar-navigation`, `left-sidebar-projects`, `main-content`, `terminal-page`, `welcome-page`, `agent-settings-page`, `model-providers-page`, `tasks-page`, `right-sidebar`, `right-sidebar-header`, `right-sidebar-content`, `right-sidebar-explorer`, `right-sidebar-agent-sessions`, `right-sidebar-attached-worktrees`, `right-sidebar-pr-checks`, `right-sidebar-source-control`, `right-sidebar-checks`, `right-sidebar-ports`, `bottom-navigation`, `bottom-status-bar`, `bottom-ports`, `floating-workspace`.

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Layout JSON, definitions, runtime consumers, discovery, native interaction mappings and tests agree on the specified target layout IDs. Provide a complete old→new map with persisted-state migration and external host identities explicitly preserved; installation/upgrade tests show user state survives.

- [ ] Inventory all current Layout IDs.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then path-specific evidence records the result of the required inspection: Inventory all current Layout IDs.

- [ ] Identify every consumer.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then path-specific evidence records the result of the required inspection: Identify every consumer.

- [ ] Classify project-owned versus external host identities.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the candidate and recorded evidence satisfy this requirement: Classify project-owned versus external host identities.

- [ ] Identify persisted state dependencies.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then path-specific evidence records the result of the required inspection: Identify persisted state dependencies.

- [ ] Implement compatible migrations for project-owned identities.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the candidate contains a working, verified implementation of compatible migrations for project-owned identities.

- [ ] Update layout JSON.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the affected layout JSON reflect the current canonical implementation.

- [ ] Update runtime consumers.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the affected runtime consumers reflect the current canonical implementation.

- [ ] Update configuration definitions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the affected configuration definitions reflect the current canonical implementation.

- [ ] Update tests.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the affected tests reflect the current canonical implementation.

- [ ] Update discovery.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the affected discovery reflect the current canonical implementation.

- [ ] Update native interaction definitions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the affected native interaction definitions reflect the current canonical implementation.

- [ ] Preserve installation and upgrade behavior.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the candidate preserves installation and upgrade behavior, as shown by applicable comparison or regression evidence.

- [ ] Preserve existing user data.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the candidate preserves existing user data, as shown by applicable comparison or regression evidence.
