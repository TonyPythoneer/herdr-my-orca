# T0023 Native interactions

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
- Write: src/components
- Write: src/primitives
- Write: src/composables
- Write: src/config
- Write: src/services
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Root timers retain/cancel on close in diff, ports, floating workspace, right-sidebar agents, tasks, pane-header. Nested views lack documented drop hook; nextCommand loops lack per-view stop. Verify lifecycle, keyboard equivalents (Ports/model/provider; no double activation), propagation beyond agent-settings header, callbacks/highlight state, pane drag/cancel, wheel-as-selection. Key/hover renames started; native NOT RUN.
- Logic: Raw handler naming: `handleClick`, `handleMouseDown`, `handleMouseUp`, `handleMouseMove`, `handleHoverChange`, `handleScrollWheel`, `handleDragStart`, `handleDragMove`, `handleDragEnd`, `handleDrop`. Public callbacks: `onSelect`, `onValueChange`, `onOpenChange`, `onActivate`, `onReorder`, `onContextMenu`. Business actions: `selectAgent`, `closeTab`, `openFileDiff`. State: `isHovered`, `isPressed`, `isDragging`, `hoveredItemId`, `selectedItemId`, `draggedItemId`, `dropTargetId`.

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Audit every listed interaction against native APIs; event handlers/callbacks/actions/state use correct semantics. Existing ordering, focus, cancellation, keyboard equivalence, nested propagation, drag/scroll behavior and timer/watcher cleanup remain. Regression tests exercise relevant sequences; native evidence recorded separately in T0031.

- [ ] Primary click.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for primary click, and applicable event behavior and cleanup match the native contract.

- [ ] Secondary click.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for secondary click, and applicable event behavior and cleanup match the native contract.

- [ ] Middle click.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for middle click, and applicable event behavior and cleanup match the native contract.

- [ ] Mouse down.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for mouse down, and applicable event behavior and cleanup match the native contract.

- [ ] Mouse up.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for mouse up, and applicable event behavior and cleanup match the native contract.

- [ ] Mouse move.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for mouse move, and applicable event behavior and cleanup match the native contract.

- [ ] Hover enter and leave.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for hover enter and leave, and applicable event behavior and cleanup match the native contract.

- [ ] Scroll wheel.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for scroll wheel, and applicable event behavior and cleanup match the native contract.

- [ ] Drag start.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for drag start, and applicable event behavior and cleanup match the native contract.

- [ ] Drag move.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for drag move, and applicable event behavior and cleanup match the native contract.

- [ ] Drag end.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for drag end, and applicable event behavior and cleanup match the native contract.

- [ ] Drop.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for drop, and applicable event behavior and cleanup match the native contract.

- [ ] Cancellation.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for cancellation, and applicable event behavior and cleanup match the native contract.

- [ ] Focus.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for focus, and applicable event behavior and cleanup match the native contract.

- [ ] Keyboard interaction.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for keyboard interaction, and applicable event behavior and cleanup match the native contract.

- [ ] Nested action propagation.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for nested action propagation, and applicable event behavior and cleanup match the native contract.

- [ ] Event cleanup.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for event cleanup, and applicable event behavior and cleanup match the native contract.

- [ ] Watcher cleanup.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for watcher cleanup, and applicable event behavior and cleanup match the native contract.

- [ ] Distinguish visual hover styling from hover state.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the implementation represents the required distinct responsibilities or identities: visual hover styling from hover state.

- [ ] Distinguish mouse-down from click.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the implementation represents the required distinct responsibilities or identities: mouse-down from click.

- [ ] Distinguish scroll wheel from scroll-position changes.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the implementation represents the required distinct responsibilities or identities: scroll wheel from scroll-position changes.

- [ ] Distinguish selected, hovered, focused, and highlighted state.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the implementation represents the required distinct responsibilities or identities: selected, hovered, focused, and highlighted state.

- [ ] Centralize reusable interaction settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then there is one semantic configuration owner for reusable interaction settings, with consumers using it and existing values preserved unless approved.

- [ ] Extract genuinely reusable interaction coordination.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate and recorded evidence satisfy this requirement: Extract genuinely reusable interaction coordination.

- [ ] Preserve native event names and signatures.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate preserves native event names and signatures, as shown by applicable comparison or regression evidence.

- [ ] Preserve event ordering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate preserves event ordering, as shown by applicable comparison or regression evidence.

- [ ] Preserve propagation.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate preserves propagation, as shown by applicable comparison or regression evidence.

- [ ] Preserve cancellation.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate preserves cancellation, as shown by applicable comparison or regression evidence.

- [ ] Preserve keyboard equivalents.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate preserves keyboard equivalents, as shown by applicable comparison or regression evidence.

- [ ] Preserve independent actions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate preserves independent actions, as shown by applicable comparison or regression evidence.

- [ ] Preserve lifecycle cleanup.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate preserves lifecycle cleanup, as shown by applicable comparison or regression evidence.
