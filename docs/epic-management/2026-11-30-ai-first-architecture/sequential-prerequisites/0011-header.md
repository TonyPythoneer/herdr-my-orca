# T0011 Header

## Status

- [ ] Doing
- [x] Done

## Metadata

- Worktree: .worktrees/refactor-ai-first-ui-architecture
- Branch: epic/2026-11-30-ai-first-architecture/0011-header
- Base: refactor/ai-first-ui-architecture
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src/components/header
- Write: src/services
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Upstream bd6e635 (historical): Header main entry is mapped and pack:delivery verifies it; remaining source responsibilities open. [Tracker](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md#task-11-complete-header-responsibility-separation).
- Logic: Target src/components/header/native-tab-bar.ts. Existing tab drag/sidebar visibility/services/settings extractions; main entry mapped (T0024); verify remaining shared outputs. Preserve SIDEBAR_STEP_MS=16, SIDEBAR_RESIZE_SETTLE_MS=80, SIDEBAR_SHOW_SETTLE_MS=50, SIDEBAR_HIDE_SETTLE_MS=80, LEAVE_RENDER_MS=1, SIDEBAR_DEFAULT_OPEN=259, DRAWER_MIN_OPEN_PX=120, SETTINGS_BUTTON_INSET=4, TAB_DRAG_DISTANCE=12, WINDOW_RETRY_MS=50, PANEL_RESTORE_TIMEOUT_MS=1000, WINDOW_RETRIES=20, OVERLAY_PROBE_MS=300, SLIDE_GRACE_MS=60, DRAG_POLL_MS=16.
- Logic: Progress reconciliation at `0cf68f9` (source inspection; no new runtime test run): `src/components/header/native-tab-bar.ts:55–60,247–276` imports and instantiates `SidebarVisibilityController` from `composables/sidebar-visibility/sidebar-visibility-controller.ts` for both sidebar and panel. Native transitions and broader layout/drag acceptance are not newly verified.
- Logic: Progress reconciliation on merged base 6c4b210: 1 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Tab bar composition owns native bindings; sidebar visibility, drag/reorder and layout restore coordinated separately; host/tab operations in correct services; canonical names/IDs and unchanged animation/retry constants. Active tab, all mouse buttons, nested close, reorder and sidebar transitions preserve behavior; regression evidence.

- [x] Move sidebar visibility coordination into the existing sidebar visibility composable.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then the canonical owner for sidebar visibility coordination is the existing sidebar visibility composable, not the previous inappropriate owner.

- [x] Rename legacy `Drawer` terminology.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then the required semantic naming is reflected in legacy `Drawer` terminology, with affected consumers updated.

- [x] Separate reusable drag and reorder coordination.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then there is distinct ownership for reusable drag and reorder coordination without duplicated logic.

- [x] Separate layout restoration logic from rendering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then layout restoration logic and rendering have distinct responsibilities and no inappropriate coupling.

- [x] Move window retry and host operations into their correct semantic owners.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then the canonical owner for window retry and host operations is their correct semantic owners, not the previous inappropriate owner.

- [x] Move tab business operations into tab services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then the canonical owner for tab business operations is tab services, not the previous inappropriate owner.

- [x] Separate tab label and agent identity resolution from rendering where appropriate.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then tab label and agent identity resolution and rendering where appropriate have distinct responsibilities and no inappropriate coupling.

- [x] Keep tab bar composition and product-specific event bindings within components.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then the candidate retains the required ownership or behavior: tab bar composition and product-specific event bindings within components.

- [x] Centralize header and sidebar animation settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then there is one semantic configuration owner for header and sidebar animation settings, with consumers using it and existing values preserved unless approved.

- [x] Centralize retry, polling, and timeout settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then there is one semantic configuration owner for retry, polling, and timeout settings, with consumers using it and existing values preserved unless approved.

- [x] Complete header-related naming migration.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then the candidate and verification evidence demonstrate completion of header-related naming migration.

- [x] Complete header-related UI identifier migration.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then the candidate and verification evidence demonstrate completion of header-related UI identifier migration.

- [x] Preserve sticky active tabs.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then the candidate preserves sticky active tabs, as shown by applicable comparison or regression evidence.

- [x] Preserve tab drag-and-drop behavior.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then the candidate preserves tab drag-and-drop behavior, as shown by applicable comparison or regression evidence.

- [x] Preserve left, right, and middle-click behavior.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then the candidate preserves left, right, and middle-click behavior, as shown by applicable comparison or regression evidence.

- [x] Preserve nested close-button propagation.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then the candidate preserves nested close-button propagation, as shown by applicable comparison or regression evidence.

- [x] Preserve sidebar animation and width transitions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect header owners and exercise tab, mouse, sidebar, reorder and transition regression tests
  - Then the candidate preserves sidebar animation and width transitions, as shown by applicable comparison or regression evidence.
