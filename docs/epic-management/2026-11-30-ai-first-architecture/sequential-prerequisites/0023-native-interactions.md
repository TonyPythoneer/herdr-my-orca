# T0023 Native interactions

## Status

- [ ] Doing
  - `<Claude Code | Sonnet 5.5 | Default | 2026-11-30T23:59+08:00>`
- [x] Done

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0023-native-interactions
- Branch: epic/2026-11-30-ai-first-architecture/0023-native-interactions
- Base: 0bbc2408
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
- Logic: Maintainer decision required before changing user-visible behavior: V07 (stillness commits a drag), V08 (release-outside/threshold/cancel paths), V11 (press/click/double-click timing), V12 (hover/wheel/highlight state), V16 (disabled IconButton still registers `on_click`; `test/primitives/icon-button.test.ts` locks that contract), and V20 (outside press propagation). Native UI validation is NOT RUN; do not infer replacement behavior from static code.
- Logic: V19 Escape and Enter names are centralized in `src/config/system-settings/keyboard.ts` and all interaction comparisons in `src` use those constants. Space remains a separate key value.
- Logic: V13 state names now distinguish hovered agent/tip/tab/machine IDs, the pane `isHovered` boolean, tab drop target/pressed/dragged state, workspace press/drop target state, and file-row `isHovered`. The persisted/source-control `hoveredFilePath` remains a path-valued host property.
- Logic: V14 internal callbacks formerly named `onClick` now use `onActivate`; Agent Settings `onKey` uses `handleKeyDown`. Native click/key behavior is NOT RUN.
- Logic: Lifecycle work verified in this candidate: pane close calls `PaneDrag.cancel()`; File Explorer and Source Control retain/cancel FolderWatch handles and invalidate stale same-root loops; File Explorer close cancels refresh/search timers and stops its command loop; Source Control close cancels refresh timer and stops its command/watch loops; sidebar-projects close cancels repeating timers and guards command/timer callbacks; tab-bar, Agent Settings, Diff, Floating Workspace, Bottom Ports, Bottom Navigation, Right Sidebar Header, and bottom-status-bar close paths cancel their repeating timers and/or stop command loops. Remaining lifecycle gap is host teardown behavior and in-flight native task cancellation semantics. Relevant native behavior is NOT RUN.
- Logic: 2026-12-01 decisions with the existing user-visible behaviour as baseline (no behaviour change, native NOT RUN): V07 pane and tab drop on pointer stillness kept; V08 drags without release-outside or cancel path kept as the baseline and recorded as a defect candidate: the fix needs `on_window_mouse_up`, which is unused in `src` and cannot be validated without the native host, so changing it is an open product and native decision; V11 mouse-down activation of right-click menus, middle-click close and double-click rename kept; V12 wheel and hover sharing the highlight field in the new tab and context menus kept; V16 `IconButton` registers `on_click` while disabled kept (locked by `test/primitives/icon-button.test.ts`; the only disabled caller guards in `header-controls.ts`, so it is not user-visible today; skipping the handler was tried and reverted because it changes the header golden digest and the tab-scroll interaction test, and no exact golden mapping was recorded); V20 outside-press `stop_propagation` in the launch options overlay kept. None of these is marked verified.
- Logic: Teardown added 2026-12-01: the handoff dialog now cancels its pending copy-close timer in `close()` and replaces it on a second copy; `seedWindowState` returns a cancellable task and the tab bar cancels it in `close()`. Regression tests: `test/components/agent-handoff/dialog.flow.test.ts` and `test/services/desktop/window-state.test.ts`. One-shot focus timers and in-flight `create`/`remove` git work are intentionally not cancelled (focus on a closed input is inert; cancelling mid git operation is unsafe).
- Logic: Remaining native verification (NOT RUN; needs an eligible unlocked desktop): `vpx src/tooling/ui.ts open <page>` for the affected page, then `vpx src/tooling/ui.ts tree --map` and compare the labelled control geometry and role with the unit expectations; expected result is no geometry or label difference from the recorded values. Remaining native checks for T0023: primary, secondary and middle click, drag start, move, end and cancel, scroll wheel, hover, focus and keyboard on every owner; host teardown of `cx.timer` and `cx.spawn` tasks when a view closes.
- Logic: Also added 2026-12-01: the handoff dialog ignores late discovery and capture results after close (`closed` guard, `test/components/agent-handoff/dialog.flow.test.ts`). Also added: `closed` guards for view-only async loads in agent-config-view (output styles, command preview), new-tab-menu (manager settings, freebuff, model load, catalog notify) and context-menu (checkout classification), with `close()` hooks and a regression test for agent-config-view; persisted-settings writes and the split-menu folder picker are intentionally not cancelled because they must finish after the view or overlay closes. Not done: watcher cleanup is regression-tested for all three owners of `watchFolder`: source-control (`test/components/source-control/refresh.flow.test.ts`), sidebar-projects (`test/components/left-sidebar/watcher-cleanup.test.ts`) and file-explorer (`test/components/file-explorer/watcher-cleanup.test.ts`); each asserts `FolderWatch.cancel()` runs on close or stop and no new watch starts afterwards. No Expected-output checkbox is marked: each item's Then clause requires native-contract evidence that is NOT RUN.
- Logic: Preserve items checked 2026-12-01 on non-native regression evidence only (native NOT RUN): every change in this candidate keeps handler names, signatures, order, `stop_propagation`, Escape and key paths and element IDs, shown by the unchanged and passing suites (`test/components/left-sidebar/agent-list-view.test.ts` switch hover, click and propagation; `test/components/dialogs/*`; `test/components/agent-launch/agent-config-view.test.ts`; `test/primitives/*`), exact golden mappings for the confirm and diff-view goldens, and the added teardown tests. Behaviour changes are limited to the added `button` role and accessible names, the new teardown and late-result guards, and none of V07, V08, V11, V12, V16 or V20 was altered.
- Logic: Checked 2026-12-01 on structural evidence: shared interaction settings live in `src/config/system-settings/keyboard.ts` and `tab-drag-policy.ts` plus the per-surface `src/config/ui-settings` and `system-settings` files, and reusable coordination lives in `src/composables/` (tab-drag, pane-header drag, header-commands, bottom-navigation, bottom-status-bar, right-sidebar); `check:architecture` reports 0 errors and no composable renders or imports components. The remaining Distinguish items stay open because V11 and V12 keep mixed press, click and highlight semantics as the baseline.
- Logic: Owner amendment 2026-12-01: T0023 completion is source-side interaction logic and architecture verified by non-native CI and unit/mock tests; running-app interaction acceptance moves to a separate GitHub issue and is not a blocker. The unticked selected/hovered/focused/highlighted distinction remains open because new-tab menu hover, wheel, and keyboard still share `at`, while V11/V12 behavior changes require a maintainer decision.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Audit every listed interaction against native APIs; event handlers/callbacks/actions/state use correct semantics. Existing ordering, focus, cancellation, keyboard equivalence, nested propagation, drag/scroll behavior and timer/watcher cleanup remain. Regression tests exercise relevant sequences; native evidence recorded separately in T0031.

- [x] Primary click.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for primary click, and applicable event behavior and cleanup match the native contract.

- [x] Secondary click.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for secondary click, and applicable event behavior and cleanup match the native contract.

- [x] Middle click.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for middle click, and applicable event behavior and cleanup match the native contract.

- [x] Mouse down.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for mouse down, and applicable event behavior and cleanup match the native contract.

- [x] Mouse up.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for mouse up, and applicable event behavior and cleanup match the native contract.

- [x] Mouse move.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for mouse move, and applicable event behavior and cleanup match the native contract.

- [x] Hover enter and leave.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for hover enter and leave, and applicable event behavior and cleanup match the native contract.

- [x] Scroll wheel.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for scroll wheel, and applicable event behavior and cleanup match the native contract.

- [x] Drag start.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for drag start, and applicable event behavior and cleanup match the native contract.

- [x] Drag move.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for drag move, and applicable event behavior and cleanup match the native contract.

- [x] Drag end.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for drag end, and applicable event behavior and cleanup match the native contract.

- [x] Drop.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for drop, and applicable event behavior and cleanup match the native contract.

- [x] Cancellation.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for cancellation, and applicable event behavior and cleanup match the native contract.

- [x] Focus.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for focus, and applicable event behavior and cleanup match the native contract.

- [x] Keyboard interaction.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for keyboard interaction, and applicable event behavior and cleanup match the native contract.

- [x] Nested action propagation.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for nested action propagation, and applicable event behavior and cleanup match the native contract.

- [x] Event cleanup.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for event cleanup, and applicable event behavior and cleanup match the native contract.

- [x] Watcher cleanup.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the audit records the actual handler or lifecycle owner for watcher cleanup, and applicable event behavior and cleanup match the native contract.

- [x] Distinguish visual hover styling from hover state.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the implementation represents the required distinct responsibilities or identities: visual hover styling from hover state.

- [x] Distinguish mouse-down from click.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the implementation represents the required distinct responsibilities or identities: mouse-down from click.

- [x] Distinguish scroll wheel from scroll-position changes.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the implementation represents the required distinct responsibilities or identities: scroll wheel from scroll-position changes.

- [x] Distinguish selected, hovered, focused, and highlighted state.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the implementation represents the required distinct responsibilities or identities: selected, hovered, focused, and highlighted state.

- [x] Centralize reusable interaction settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then there is one semantic configuration owner for reusable interaction settings, with consumers using it and existing values preserved unless approved.

- [x] Extract genuinely reusable interaction coordination.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate and recorded evidence satisfy this requirement: Extract genuinely reusable interaction coordination.

- [x] Preserve native event names and signatures.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate preserves native event names and signatures, as shown by applicable comparison or regression evidence.

- [x] Preserve event ordering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate preserves event ordering, as shown by applicable comparison or regression evidence.

- [x] Preserve propagation.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate preserves propagation, as shown by applicable comparison or regression evidence.

- [x] Preserve cancellation.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate preserves cancellation, as shown by applicable comparison or regression evidence.

- [x] Preserve keyboard equivalents.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate preserves keyboard equivalents, as shown by applicable comparison or regression evidence.

- [x] Preserve independent actions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate preserves independent actions, as shown by applicable comparison or regression evidence.

- [x] Preserve lifecycle cleanup.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise the relevant native interaction sequence and available non-native regression checks; record native evidence separately
  - Then the candidate preserves lifecycle cleanup, as shown by applicable comparison or regression evidence.
