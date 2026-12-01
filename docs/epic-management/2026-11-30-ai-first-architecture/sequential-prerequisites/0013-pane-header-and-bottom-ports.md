# T0013 Pane Header and Bottom Ports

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
- Write: src/components/pane-header
- Write: src/components/bottom-ports
- Write: src/services
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Targets src/components/{pane-header,bottom-ports}/. services/ports/scan.ts owns process discovery/open/terminate; pane-header.ts/pane-header-policy.ts config. Review remaining polling, IDs, lifecycle/pane ownership; preserve canStop guard. Evidence 00bf0b9.
- Logic: Progress reconciliation at `0cf68f9` (source inspection; no new runtime test run): `src/components/bottom-ports/native-bottom-ports.ts:186,325` delegates to `scanListeningProcesses` and `terminatePortProcess` in `src/services/ports/scan.ts`; the earlier T13-A recorded both lsof queries and the kill operation moved. Browser opening is also delegated (line 304). Native behavior, external-port coverage and refresh coordination still require acceptance.
- Logic: Progress reconciliation on merged base 6c4b210: 2 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Pane header renders title/actions, delegates pane/terminal/group operations and preserves independent close/split actions. Ports renders popover/list, delegates scan/open/stop and refresh/watcher lifecycle; stable identities, canStop guard and external-port behavior remain. Canonical config/names/IDs and regression tests.

- [ ] Pane Header — Separate pane and terminal business operations from rendering.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then pane and terminal business operations and rendering have distinct responsibilities and no inappropriate coupling.

- [ ] Pane Header — Separate agent group discovery and membership operations.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then there is distinct ownership for agent group discovery and membership operations without duplicated logic.

- [ ] Pane Header — Separate reusable interaction coordination where appropriate.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then there is distinct ownership for reusable interaction coordination where appropriate without duplicated logic.

- [ ] Pane Header — Centralize pane header dimensions, icon sizes, and spacing.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then there is one semantic configuration owner for pane header dimensions, icon sizes, and spacing, with consumers using it and existing values preserved unless approved.

- [ ] Pane Header — Centralize pane action identifiers.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then there is one semantic configuration owner for pane action identifiers, with consumers using it and existing values preserved unless approved.

- [ ] Pane Header — Distinguish close-pane from close-tab behavior.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the implementation represents the required distinct responsibilities or identities: close-pane from close-tab behavior.

- [ ] Pane Header — Distinguish title controls from toolbar controls.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the implementation represents the required distinct responsibilities or identities: title controls from toolbar controls.

- [ ] Pane Header — Preserve split-right and split-down behavior.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the candidate preserves split-right and split-down behavior, as shown by applicable comparison or regression evidence.

- [ ] Pane Header — Preserve independent nested actions.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the candidate preserves independent nested actions, as shown by applicable comparison or regression evidence.

- [ ] Pane Header — Complete legacy Crew terminology migration.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the candidate and verification evidence demonstrate completion of legacy Crew terminology migration.

- [x] Bottom Ports — Move port and process discovery into services.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the canonical owner for port and process discovery is services, not the previous inappropriate owner.

- [ ] Bottom Ports — Move external port operations into services.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the canonical owner for external port operations is services, not the previous inappropriate owner.

- [x] Bottom Ports — Move process inspection and termination operations into services.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the canonical owner for process inspection and termination operations is services, not the previous inappropriate owner.

- [ ] Bottom Ports — Separate refresh and watcher coordination.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then there is distinct ownership for refresh and watcher coordination without duplicated logic.

- [ ] Bottom Ports — Centralize polling intervals and resource limits.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then there is one semantic configuration owner for polling intervals and resource limits, with consumers using it and existing values preserved unless approved.

- [ ] Bottom Ports — Centralize list dimensions and interaction settings.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then there is one semantic configuration owner for list dimensions and interaction settings, with consumers using it and existing values preserved unless approved.

- [ ] Bottom Ports — Use stable port/process identities.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the applicable implementation uses stable port/process identities.

- [ ] Bottom Ports — Preserve external port behavior.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the candidate preserves external port behavior, as shown by applicable comparison or regression evidence.

- [ ] Bottom Ports — Preserve existing popover and collapsible behavior.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the candidate preserves existing popover and collapsible behavior, as shown by applicable comparison or regression evidence.
