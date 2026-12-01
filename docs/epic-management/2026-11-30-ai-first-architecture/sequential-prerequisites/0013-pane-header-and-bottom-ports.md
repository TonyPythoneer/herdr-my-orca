# T0013 Pane Header and Bottom Ports

## Status

- [ ] Doing
  - <Claude Code | Sonnet 5.5 | Unknown | 2026-11-30T22:20+08:00>
- [x] Done
  - Integrated 0245721fbe734c4948582475be04940a4029abfc into refactor/ai-first-ui-architecture, 2026-11-30 (local merge, not pushed)

## Metadata

- Worktree: /Users/tonyyang/git/herdr-my-orca/.worktrees/2026-11-30-ai-first-architecture/0013-pane-header-and-bottom-ports
- Branch: epic/2026-11-30-ai-first-architecture/0013-pane-header-and-bottom-ports
- Base: 0d3159c7c818de4d0574e859f845ec5a20ea73eb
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
- Logic: 2026-11-30 maintainer authorized starting T0013 out of sequence while T0008 is Doing in its own worktree; the shared files orca-ui/shared/manifest.json and the manifest pin tests were reconciled when this branch was rebased onto 7ab1340c.
- Logic: 2026-11-30 delivery (non-native, this worktree): pane-actions service, PaneDrag composable, agent-group pane resolution in the membership composable, PANE__COMMAND_ID, title close-tab ID; ports operations/cache/shared keys in services/ports/scan.ts, startPortRefresh composable, panel geometry in bottom-ports-layout config. Golden mappings verified by reverse mapping: close-tab-from-pane-title- -> close-pane-title- (10 sites) and 'agent group' -> 'crew' (7 sites) both reproduce the previous hashes. Verified: vp lint --type-aware --max-warnings 0, vp test run test (233 files, 1703 tests), check:ui-ids (364/0), check:architecture (0 errors), check:herdr-types, build-orca-ui --check (398 match), pack-delivery. Native checks NOT RUN. Open: Done requires push, rebase and merge into the target, which were not authorized; other literal color/label strings in native-pane-header.ts remain for T0015; PANE_HEADER__ACTION_SHARED_KEY duplicates CONTEXT_MENU__EXTERNAL_KEY.headerAction (both "orca-header.action") and is an open duplicate for T0015. PANE__COMMAND_ID is now the single owner of pane.focus/pane.split/pane.close/tab.close; CONTEXT_MENU__COMMAND_ID derives from it. Read herdr-app-always-goes-live and persisted-state-compatibility: shared values orca-header.pane-drag, orca-header.action, orca-status-ports.scan and orca-status-ports.overlay and the "unsplit-to-tab" kind are unchanged; live sync to ~/.config/herdr-app was NOT performed (not authorized). Repo-wide git grep of the changed single-pane title-close ID finds no consumer outside source, tests and docs/ui-id-classification.md, including on the T0031 branch. check-config, ui.ts config validate, check:herdr-types and check:ts exit 0.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Pane header renders title/actions, delegates pane/terminal/group operations and preserves independent close/split actions. Ports renders popover/list, delegates scan/open/stop and refresh/watcher lifecycle; stable identities, canStop guard and external-port behavior remain. Canonical config/names/IDs and regression tests.

- [x] Pane Header — Separate pane and terminal business operations from rendering.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then pane and terminal business operations and rendering have distinct responsibilities and no inappropriate coupling.

- [x] Pane Header — Separate agent group discovery and membership operations.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then there is distinct ownership for agent group discovery and membership operations without duplicated logic.

- [x] Pane Header — Separate reusable interaction coordination where appropriate.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then there is distinct ownership for reusable interaction coordination where appropriate without duplicated logic.

- [x] Pane Header — Centralize pane header dimensions, icon sizes, and spacing.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then there is one semantic configuration owner for pane header dimensions, icon sizes, and spacing, with consumers using it and existing values preserved unless approved.

- [x] Pane Header — Centralize pane action identifiers.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then there is one semantic configuration owner for pane action identifiers, with consumers using it and existing values preserved unless approved.

- [x] Pane Header — Distinguish close-pane from close-tab behavior.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the implementation represents the required distinct responsibilities or identities: close-pane from close-tab behavior.

- [x] Pane Header — Distinguish title controls from toolbar controls.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the implementation represents the required distinct responsibilities or identities: title controls from toolbar controls.

- [x] Pane Header — Preserve split-right and split-down behavior.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the candidate preserves split-right and split-down behavior, as shown by applicable comparison or regression evidence.

- [x] Pane Header — Preserve independent nested actions.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the candidate preserves independent nested actions, as shown by applicable comparison or regression evidence.

- [x] Pane Header — Complete legacy Crew terminology migration.
  - Given the current Source and this task's mandatory Scope for Pane Header
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the candidate and verification evidence demonstrate completion of legacy Crew terminology migration.

- [x] Bottom Ports — Move port and process discovery into services.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the canonical owner for port and process discovery is services, not the previous inappropriate owner.

- [x] Bottom Ports — Move external port operations into services.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the canonical owner for external port operations is services, not the previous inappropriate owner.

- [x] Bottom Ports — Move process inspection and termination operations into services.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the canonical owner for process inspection and termination operations is services, not the previous inappropriate owner.

- [x] Bottom Ports — Separate refresh and watcher coordination.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then there is distinct ownership for refresh and watcher coordination without duplicated logic.

- [x] Bottom Ports — Centralize polling intervals and resource limits.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then there is one semantic configuration owner for polling intervals and resource limits, with consumers using it and existing values preserved unless approved.

- [x] Bottom Ports — Centralize list dimensions and interaction settings.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then there is one semantic configuration owner for list dimensions and interaction settings, with consumers using it and existing values preserved unless approved.

- [x] Bottom Ports — Use stable port/process identities.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the applicable implementation uses stable port/process identities.

- [x] Bottom Ports — Preserve external port behavior.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the candidate preserves external port behavior, as shown by applicable comparison or regression evidence.

- [x] Bottom Ports — Preserve existing popover and collapsible behavior.
  - Given the current Source and this task's mandatory Scope for Bottom Ports
  - When the implementer and verifier inspect pane-header and port owners and exercise independent pane actions, port lifecycle and stop guards
  - Then the candidate preserves existing popover and collapsible behavior, as shown by applicable comparison or regression evidence.
