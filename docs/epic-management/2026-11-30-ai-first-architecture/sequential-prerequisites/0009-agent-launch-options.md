# T0009 Agent Launch Options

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
- Write: src/components/agent-launch
- Write: src/components/agent-settings
- Write: src/services/agent-launch
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Target src/components/agent-launch/agent-config-view.ts and both popup/settings consumers. Split surface-specific rendering and common state without duplication or popup-only rename of entire core. Direct exec/filesystem/config operations belong in services. Existing services/agent-launch/{agent-flyout,model-catalog,agent-configuration,manager-config,output-style}.ts; components/agent-launch/{hover-card-popup,provider-list,model-list,command-preview}.ts. One parseManagerSettings/readManagerSettings, shared mapping to flyout/settings/new-tab; providerList historically lacked production caller. Recheck persistence, provider/model resolution, boundaries/delivery. Evidence e3f5683, 264974b.
- Logic: Progress reconciliation at `0cf68f9` (source inspection; no new runtime test run): `src/components/agent-launch/agent-config-view.ts:693,737` calls `listCustomOutputStyles` and `ensureOutputStyleFile` from `services/agent-launch/output-style.ts`, matching T9-A's existing verification. Other filesystem operations and shared selection ownership still require review.
- Logic: Progress reconciliation on merged base 6c4b210: 1 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Both popup and settings form remain functional, with one shared configuration/selection workflow and service-owned retrieval, persistence, CLI/filesystem/output-style/provider/model/command logic; surface-specific IDs and rendering at boundary. No catch-all rename, duplicated business logic or popup-only implementation. Tests prove both surfaces produce equivalent saved settings and launch arguments; authorized outputs match.

- [ ] Move saved configuration retrieval into agent configuration services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for saved configuration retrieval is agent configuration services, not the previous inappropriate owner.

- [ ] Move configuration writes and persistence into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for configuration writes and persistence is services, not the previous inappropriate owner.

- [x] Move output style file discovery into output style services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for output style file discovery is output style services, not the previous inappropriate owner.

- [ ] Move directory creation and filesystem operations into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for directory creation and filesystem operations is services, not the previous inappropriate owner.

- [ ] Move direct CLI execution into relevant services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for direct CLI execution is relevant services, not the previous inappropriate owner.

- [ ] Move model and provider resolution into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for model and provider resolution is services, not the previous inappropriate owner.

- [ ] Move configuration parsing and business validation into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for configuration parsing and business validation is services, not the previous inappropriate owner.

- [ ] Move launch command construction into launch services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for launch command construction is launch services, not the previous inappropriate owner.

- [ ] Separate reusable loading, saving, selection, and error coordination.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then there is distinct ownership for reusable loading, saving, selection, and error coordination without duplicated logic.

- [ ] Separate independently cohesive product UI sections where doing so improves task locality.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then there is distinct ownership for independently cohesive product UI sections where doing so improves task locality without duplicated logic.

- [ ] Centralize UI settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then there is one semantic configuration owner for UI settings, with consumers using it and existing values preserved unless approved.

- [ ] Centralize system settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then there is one semantic configuration owner for system settings, with consumers using it and existing values preserved unless approved.

- [ ] Centralize identifiers and static definitions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then there is one semantic configuration owner for identifiers and static definitions, with consumers using it and existing values preserved unless approved.

- [ ] Complete legacy Flyout naming migration.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the candidate and verification evidence demonstrate completion of legacy Flyout naming migration.

- [ ] Preserve existing configuration file formats and user data.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the candidate preserves existing configuration file formats and user data, as shown by applicable comparison or regression evidence.
