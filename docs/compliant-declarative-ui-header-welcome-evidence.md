# Compliant declarative UI: header and welcome adoption evidence

> Historical evidence recorded 2026-12-01. Legacy paths named below (`mods/`, `layouts/`, `themes/`, `orca-ui/`, `src/tooling/`, `tools/vite-plus-pilot/`) were removed or relocated later; current delivery is described in [source-driven delivery contract](source-driven-delivery-contract.md).

Task: [T0037 Adopt typed composition for repeated header and welcome controls](epic-management/2026-12-01-compliant-declarative-ui-architecture/independent-parallel-tasks/0037-header-and-welcome-adoption.md). Target: `refactor/compliant-declarative-ui-architecture`.

Native acceptance: **NOT RUN** (no native or live testing was performed for this audit).

## Scope of this document

This document is the read-only audit that precedes the T0037 edits. It records:

1. Retained lifecycle owners and why each stays.
2. Parameter-only wrappers and their consumers.
3. Test files that cover them, and the coverage gaps.
4. An outcome section for the primary agent to fill after the concurrent edits land.

No source or test file was edited by the audit. No test was run by the audit, so no test result is claimed here.

## Baseline and concurrent state

- Audit baseline: `HEAD` = `d668c4357794a6f02b0b2c78fad78b3ee4ee9103` on `epic/2026-12-01-compliant-declarative-ui-architecture/0037-header-and-welcome-adoption`. Contract base: `e9a823f99db7bb73ebfd4a78f7368f6fa679cbfc`.
- All line numbers refer to `HEAD`, not the working tree.
- At audit time the working tree had uncommitted edits from concurrent sub-agents:
  - `src/components/header/header-controls.ts` (102 lines changed)
  - `src/components/welcome-page/native-welcome-page.ts` (`actionButton` changed to an object parameter, 44 lines changed)
  - `test/components/header/interactions.flow.test.ts` (+17 lines, including the uncommitted `TEMP-DUMP window controls` case at about line 1812 of the working tree)
  - `test/components/welcome-page/action-button.test.ts` (56 lines changed)
- The `TEMP-DUMP window controls` case is not in `HEAD`. It has no assertions. It writes JSON from the `T0037_DUMP_DIR` environment variable. It must not be counted as coverage and must be removed before commit.
- Contract path discrepancy: the contract lists `src/test/...` paths. No `src/test/` directory exists. AGENTS.md places tests under `test/`, so the audit uses the `test/` paths.

## 1. Retained lifecycle owners

These stay with their current owners. They hold runtime state, depend on native event order, or derive geometry from measurements.

| Owner                                                        | Location at HEAD                                                                                                                                                                                                                                                                                                                                         | Reason retained                                                                                                                                                                                                                                                                                    | Covering tests                                                                        |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Tab press, drag start, double-click rename, right-click menu | `src/components/header/tab-item.ts` `tabPressEvents` (216-248)                                                                                                                                                                                                                                                                                           | Writes `view.pressedTabIndex`, `dropTargetTabId`, `pressAt`, `draggedTabId`, `dragTerminal`, `dragPane`. Calls `run(HERDR__COMMAND_ID.tabRename)` on double click and `openOverlay` on right click. Each handler calls `cx.stop_propagation()` or `cx.notify()`. Order and propagation must match. | `interactions.flow.test.ts` 619, 663, 1556                                            |
| Tab move and release                                         | `tab-item.ts` `tabPressEvents` (237-238) to `view.moveOverTab` (`native-tab-bar.ts` 710) and `view.releaseTab` (720)                                                                                                                                                                                                                                     | Reorders tabs and selects on plain click. Shared state read by later renders (drop line, dragging opacity).                                                                                                                                                                                        | 619, 1804                                                                             |
| Hover state for tabs                                         | `tab-item.ts` `tabEvents` (261-294)                                                                                                                                                                                                                                                                                                                      | `on_hover` writes `view.hoveredTabId` and calls `cx.notify()`. Visual hover is separate from press and drag state.                                                                                                                                                                                 | 663                                                                                   |
| Middle-click close and close button                          | `tab-item.ts` `tabEvents` (283-286), `closeButton` (374-395)                                                                                                                                                                                                                                                                                             | Calls `view.requestCloseTab`, which runs the close-dialog owner.                                                                                                                                                                                                                                   | 480, 509, 663                                                                         |
| Drag to drop overlay, poll, pane split drops                 | `native-tab-bar.ts` `initDropOverlay` (336), `handOffToDropOverlay` (412), `renderDrop` (923)                                                                                                                                                                                                                                                            | Time-dependent poll and native handoff. Pointer position and release are native events.                                                                                                                                                                                                            | 795, 861, 904, 922-1078, 1079, 1141                                                   |
| Sticky active tab                                            | `header-controls.ts` `tabBarList` hidden mode (130-131) and `tabBarViewport` sticky overlay (158-165). `tab-item.ts` `mode.overlay` selects `HEADER__STICKY_*` prefixes (176, 190, 355, 377, 441). `composables/tab-bar/tab-bar-scroll.ts` `tabBarCanStickActiveTab` (80) and `tabBarStickyActiveTabLeft` (84).                                          | Sticky slot position comes from measured widths and scroll offset. The sliding transition depends on `view.sliding()`. The ID prefix is derived from the mode, not from a static value.                                                                                                            | 725-794 (sticky root id at 748); golden overflow scenarios (`golden.test.ts` 341-354) |
| Dynamic overflow                                             | `header-controls.ts` `addTabTrack` (199-228): `geometry.arrows.hasOverflow` gates the arrows. `tabBarViewport` `on_size_change` (151-155) writes `view.viewportWidth`. `tab-item.ts` `renderTabItem` `on_size_change` (450) calls `view.measureTabWidth` (`native-tab-bar.ts` 493). `tabBarArrowState` (`tab-bar-scroll.ts` 50) computes disabled state. | Widths are measured by native size callbacks at runtime, so overflow is not known until measurement.                                                                                                                                                                                               | 725-794; golden overflow scenarios                                                    |
| Scroll wheel                                                 | `header-controls.ts` `tabBarViewport` `on_scroll_wheel` (156) to `view.wheelTabBar` (`native-tab-bar.ts` 570)                                                                                                                                                                                                                                            | Native scroll event. Writes scroll offset.                                                                                                                                                                                                                                                         | 725-794                                                                               |
| Scroll arrows, callee                                        | `header-controls.ts` `tabScrollButton` `onActivate` (105-107) to `view.scrollTabBar` (`native-tab-bar.ts` 559)                                                                                                                                                                                                                                           | The state owner is `scrollTabBar`. The arrow wrapper only forwards to it.                                                                                                                                                                                                                          | 777-789                                                                               |
| Press-count toggles                                          | `header-controls.ts` sidebar toggle (63) and right sidebar toggle (335)                                                                                                                                                                                                                                                                                  | Presses increment `view.wantToggle` or `view.wantRightSidebarToggle`, and the next render consumes them. Stateful contract.                                                                                                                                                                        | 1181-1254 (header buttons), 1256 (`toggles only count a press`)                       |
| Event propagation boundary                                   | `tab-item.ts` `handleMouseDown` (72). Used in `header-controls.ts` at 69, 112, 259, 313, 341, 404, and in `tab-item.ts` at 371, 387.                                                                                                                                                                                                                     | Child buttons stop mouse-down so the tab press owner does not start a drag. Native propagation order must be preserved.                                                                                                                                                                            | 663, 1181                                                                             |
| New-tab menu anchor                                          | `header-controls.ts` `tabNew` mouse-down (257-260) writes `view.plusBounds`, read by `view.newTabMenuAt()`                                                                                                                                                                                                                                               | Stateful write from a native event. The `tabNew` closure is not a wrapper candidate.                                                                                                                                                                                                               | 1181 (anchor assertions)                                                              |

## 2. Parameter-only candidates and consumers

A candidate is parameter-only when its body only forwards its parameters to an existing primitive and writes no view state beyond the forwarded callbacks.

### 2a. Candidates for retirement

| Candidate                          | HEAD location                                                           | Parameters                               | Body                                                                                                                                                               | Consumers (repo grep)                                                                                                                      | Covering tests                                                                                                                                                                                                                                                                          |
| ---------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `windowControlButton`              | `src/components/header/header-controls.ts` 379-405 (not exported)       | `id`, `label`, `icon`, `action`, `close` | `IconButton` with `w: 46`, `h: "full"`, `radius: null`, tooltip = label, `hoverBg` and `hoverFg` chosen by `close`, then `.on_mouse_down("left", handleMouseDown)` | `windowControls` (344-377) at 349, 358, 369 only. Not used elsewhere.                                                                      | `interactions.flow.test.ts` 1181-1255 (ids `header--minimize-window-button`, `header--maximize-window-button`, `header--close-window-button` clicked, run log checked at 1220; maximize id on windows at 1253); `golden.test.ts` scenarios `linux` (224) and `windows maximized` (225). |
| `actionButton` (welcome)           | `src/components/welcome-page/native-welcome-page.ts` 140-164 (exported) | `id`, `icon`, `label`, `onActivate`, `t` | `DialogButton` with fixed geometry constants and `BUTTON_BACKGROUND` and `BUTTON_HOVER_BACKGROUND`. Icon resolved through `sharedAsset`.                           | `actionRow` (166-195) at 172 and 181. Direct test import: `test/components/welcome-page/action-button.test.ts` line 7 and call at line 51. | `test/components/welcome-page/action-button.test.ts` (whole file, 83 lines at HEAD); `test/components/welcome-page/main.test.ts` 114-127 (add project runs `space.new`, create workspace opens menu), 161-165 (border and text colour), 186-189 (hover).                                |
| `item` closure in `tabBarViewport` | `src/components/header/header-controls.ts` 139-143                      | `tab`, `index`, `mode`                   | Rename-only forwarder to `renderTabItem(view, frame, tab, index, mode)`                                                                                            | One call, at line 160 (the sticky overlay).                                                                                                | `interactions.flow.test.ts` 748 (sticky root id), golden overflow scenarios.                                                                                                                                                                                                            |

Notes on 2a:

- `windowControlButton` is only reached from `windowControls`, which is only rendered when `w.platform !== "macos"` (gate at `addEndControls` line 277). The `MAC` golden scenarios do not render it.
- `actionButton` has a name collision. `src/components/source-control/change-list-view.ts` line 172 exports a different function named `actionButton`. `test/components/source-control/section-view.test.ts` line 123 mocks that one. Grep results must be filtered by path.
- `ui-snapshot/interactions.json` line 1125 mentions `actionButton at line 480`. That note refers to the `orca-changes` Stage button, not the welcome page. It is not a consumer of the welcome `actionButton`.
- The welcome `actionButton` is also bundled into `mods/orca-welcome-page/main.js`. Managed output must be regenerated, not hand-edited.

### 2b. Conditional candidate

| Candidate         | HEAD location                                     | Parameters                           | Consumers                                      | Notes                                                                                                                                            |
| ----------------- | ------------------------------------------------- | ------------------------------------ | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tabScrollButton` | `src/components/header/header-controls.ts` 83-113 | `view`, `t`, `direction`, `disabled` | `addTabTrack` at 209 (`start`) and 223 (`end`) | `direction` selects ID, label, icon, and margins. Conversion can be two typed declarations. The callee `view.scrollTabBar` stays with the owner. |

Removing the duplicate `.id(...)` at 210 and 224 is **not a free deletion**. The rendered chain is `on_mouse_down` then `id` then `relative`. The `withRemovedIdRestored` regex in `golden.test.ts` (just before the `GOLDEN` hash assertion) matches `on_mouse_down(left, fn)` immediately followed by `relative` and inserts the `header--new-tab-menu-trigger` id after it. Removing the `.id()` calls would make the enabled scroll buttons match that pattern, and the hash would fail for a misleading reason. Reading of the regex only; not run. Removing the duplicate requires a scroll-button-specific mapping in the golden with reverse-mapping proof, or the duplicate stays.

Coverage gap: no assertion of the `on_mouse_down` presence, the margins (`ml 2 / mr 16` and `ml 16 / mr 2`), or the disabled-state `on_mouse_down` omission.

### 2c. Not candidates

| Function                                 | Location                                                      | Reason                                                                                                                       |
| ---------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `tabNew` closure                         | `header-controls.ts` 242-260                                  | Single use, but writes `view.plusBounds`. Stateful.                                                                          |
| `collapseButton` (header)                | `header-controls.ts` 295-314                                  | Calls `panes()` and `run` at activate time. Not parameter-only.                                                              |
| `collapseButton` (tab)                   | `tab-item.ts` 353-372                                         | Same zoom-restore action as the header version, with different ID, size and hover. Not parameter-only.                       |
| `closeButton`                            | `tab-item.ts` 374-395                                         | Built on `div`, not `IconButton`. No `role`. Different accessibility contract. Converting it changes the accessibility tree. |
| `addSidebarToggle`, `rightSidebarToggle` | `header-controls.ts` 46-81, 316-342                           | Press-count owners (see section 1).                                                                                          |
| `dropIndicator`                          | `header-controls.ts` 280-293                                  | Static leaf renderer with one consumer. No wrapper.                                                                          |
| `sharedAsset`                            | `header-controls.ts` 32-37 and `native-welcome-page.ts` 63-68 | Two copies of the same fallback logic with different tables. Not a wrapper. See section 4.                                   |

## 3. Covering test files

| File                                                             | Lines at HEAD | What it covers for this task                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `test/components/header/interactions.flow.test.ts`               | 1809          | Tab press, move, release, hover, middle click, close (619-794); tab scroll arrows and wheel (725-794); drag and drop overlay (795-1078); header buttons and window controls (1181-1254); toggles (1256-1290); settings page window controls (1636-1681).                                         |
| `test/components/header/golden.test.ts`                          | 600           | SHA-256 pin of the full header render over the scenario matrix. Scenarios include `MAC`, `linux`, `windows maximized`, and overflow and scrolled tab states. Its `GOLDEN` constant (line 511) must not be replaced by a new hash; any change needs an exact mapping and a reverse-mapping proof. |
| `test/components/header/sidebar-native.test.ts`                  | 229           | Sidebar motion. Not directly on the candidates.                                                                                                                                                                                                                                                  |
| `test/support/header-test-host.ts`                               | 164           | Shared host and node helpers for the header tests.                                                                                                                                                                                                                                               |
| `test/components/welcome-page/action-button.test.ts`             | 83            | Direct `actionButton` test: id, geometry, colours, role, label, hover, click handler, icon and label children.                                                                                                                                                                                   |
| `test/components/welcome-page/main.test.ts`                      | 191           | Welcome page render: button ids and clicks (114-127), keycap order (129-152), theme pass-through (154-170), missing projects (172-184), hover (186-189).                                                                                                                                         |
| `test/primitives/icon-button.test.ts`                            | n/a           | Primitive contract for `IconButton`. Used by all wrapper candidates.                                                                                                                                                                                                                             |
| `test/primitives/dialog-button.test.ts`                          | n/a           | Primitive contract for `DialogButton`. Used by welcome `actionButton`.                                                                                                                                                                                                                           |
| `test/config/ui-settings/welcome-page-layout.test.ts`            | n/a           | Welcome layout constants.                                                                                                                                                                                                                                                                        |
| `test/tooling/ui-id-contract.test.ts`, `test/tooling/ui.test.ts` | n/a           | ID contract tooling. Relevant only if an ID changes.                                                                                                                                                                                                                                             |

### Coverage gaps

- `tabScrollButton` has no direct test for its label, margins, or `on_mouse_down` presence. Coverage is by ID click only.
- `windowControlButton` has no direct assertion of the close button hover colours (`#c42b1c`, `#ffffff`) or of its `on_mouse_down` stop. The golden hash covers them only implicitly.
- The `TEMP-DUMP window controls` case has no assertions and must not be counted.

## 4. Duplicates outside this task's scope

These are recorded for follow-up. They are not wrapper retirements and must not be merged inside T0037 without approval.

- Settings page window buttons: `src/components/header/native-tab-bar.ts` `settingsWindowControls` (1169) with a local `winControl` (1170). It duplicates the role, label, icon and action mapping of `windowControlButton` with a different structure (`div`, absolute layout, `on_mouse_down` stop).
- Two `sharedAsset` resolvers: header (`header-controls.ts` 32-37) and welcome (`native-welcome-page.ts` 63-68). Same fallback directory, different tables.
- Two bottom-curve renderers: `tab-item.ts` `ActiveTabBottomCurve` (141-164) and `header-controls.ts` `activeTabBottomCurve` (168-195). Different geometry and IDs.
- Two zoom-restore collapse buttons: `header-controls.ts` `collapseButton` (295) and `tab-item.ts` `collapseButton` (353). Both find the zoomed pane and run `PANE__COMMAND_ID.zoom`.

## 5. Build and delivery surfaces

- Build entries that produce the managed copies (from `src/build-entries.json`):
  - `orca-header-main`: `native-tab-bar.ts` to `mods/orca-header/main.js`
  - `orca-header-header-controls`: `header-controls.ts` to `mods/orca-header/header-controls.js`
  - `orca-header-tab-item`: `tab-item.ts` to `mods/orca-header/tab-item.js`
  - `orca-welcome-page-main`: `native-welcome-page.ts` to `mods/orca-welcome-page/main.js`
- Regeneration must use `build-orca-ui` in write mode, not hand edits. The `--check` mode is the only mode to run in this audit.

## 6. Verification commands and outcome

Commands come from `.github/workflows/ci.yml`, in the order CI runs them within each job. `package.json` has an empty `scripts` object, and tasks are defined in `vite.config.ts`. The audit ran none of these commands.

The primary agent must record the exit code of each command. Expected exit code is `0` for every row. A non-zero code is a failure and must be reported, not silenced.

| #   | CI job                    | Command                                                                                         | Expected exit | Recorded exit code |
| --- | ------------------------- | ----------------------------------------------------------------------------------------------- | ------------- | ------------------ |
| 1   | check                     | `vp check`                                                                                      | 0             | TODO               |
| 2   | check                     | `vp lint src test --type-aware --type-check --max-warnings 0`                                   | 0             | TODO               |
| 3   | check                     | `vpx src/tooling/check-config.ts`                                                               | 0             | TODO               |
| 4   | check                     | `vp run check:ui-ids`                                                                           | 0             | TODO               |
| 5   | check                     | `vp run check:architecture`                                                                     | 0             | TODO               |
| 6   | development only (not CI) | `vp test run test/components/header test/components/welcome-page test/primitives`               | 0             | TODO               |
| 7   | test                      | `vp pack` (primary agent only; CI packs before tests, because some tests read compiled modules) | 0             | TODO               |
| 8   | test                      | `vp test run test --coverage`                                                                   | 0             | TODO               |
| 9   | test                      | `python3 -m unittest discover -s ui-snapshot -p 'test_*.py'`                                    | 0             | TODO               |
| 10  | test                      | `python3 -I scripts/litellm-remote-health-test.py`                                              | 0             | TODO               |
| 11  | test                      | `python3 -I scripts/litellm-quickstart-test.py`                                                 | 0             | TODO               |
| 12  | test                      | `python3 -I scripts/benchmark-pages-test.py`                                                    | 0             | TODO               |
| 13  | test                      | `git diff --exit-code` (confirms tests did not modify tracked files)                            | 0             | TODO               |
| 14  | delivery                  | `vp pack` (primary agent only)                                                                  | 0             | TODO               |
| 15  | delivery                  | `vpx src/tooling/build-orca-ui.ts --check --out .`                                              | 0             | TODO               |
| 16  | delivery                  | `vp run pack:delivery` (primary agent only)                                                     | 0             | TODO               |
| 17  | delivery                  | `vpx src/tooling/verify-output.ts --delivery`                                                   | 0             | TODO               |

Native checks (`native-*`, UI E2E, screenshots, benchmarks): **NOT RUN**.

### Outcome of concurrent edits

TODO (primary agent to fill after the concurrent sub-agents finish):

- Commit list and which candidates were applied (2a and 2b):
  - `windowControlButton`: TODO
  - `actionButton` (welcome): TODO
  - `item` closure in `tabBarViewport`: TODO
  - `tabScrollButton` (conditional): TODO
- Reverted candidates and reason: TODO
- Status of the header `GOLDEN` hash: TODO (unchanged, or mapped with reverse-mapping proof; never a blind replacement)
- Status of the `TEMP-DUMP window controls` case: TODO (must be removed before commit)
- Regenerated managed copies (`mods/orca-header/header-controls.js`, `mods/orca-header/tab-item.js`, `mods/orca-header/main.js`, `mods/orca-welcome-page/main.js`): TODO
- Rollback payload (one independently revertible commit per surface): TODO
- Exit codes from section 6: TODO

## Outcome

- Window controls: `windowControlButton` deleted. `windowControls` declares three typed controls rendered with `IconButton` through a `.child` chain. The recorded tree is identical before and after for both window states.
- Welcome action row: `actionButton` takes one typed declaration and renders through the existing `DialogButton`. The recorded tree is identical before and after.
- Retained: tab drag, sticky tracking, dynamic overflow, scroll state, and `tabScrollButton` (the golden hash pins its IDs).
- Managed copies regenerated with `build-orca-ui`: `mods/orca-header/header-controls.js`, `mods/orca-welcome-page/main.js`.
- Full suite: 260 files, 1802 tests, exit 0. `vp check`, lint, the managed-copy check, `pack:delivery` and `verify-output --delivery` all exit 0.
- Epic-introduced formatting debt fixed in a separate commit (`vp check` gate).
