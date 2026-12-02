# Compliant declarative UI file explorer evidence

> Historical evidence recorded 2026-12-01. Legacy paths named below (`mods/`, `layouts/`, `themes/`, `orca-ui/`, `src/tooling/`, `tools/vite-plus-pilot/`) were removed or relocated later; current delivery is described in [source-driven delivery contract](source-driven-delivery-contract.md).

Task: [T0038 Use declarations where file-explorer behavior stays independently testable](epic-management/2026-12-01-compliant-declarative-ui-architecture/independent-parallel-tasks/0038-file-explorer-native-boundaries.md). Native and live verification are not acceptance requirements (owner decision, 2026-12-01). Acceptance is the test and check suite.

## Converted composition

- The repeated open-in and more-actions rows were the same `h_flex` row, built once in `openInView` and once in `moreActionItem`.
- Now one typed declaration `fileActionRow(t, row)` in `src/components/file-explorer/native-file-explorer.ts`, with `FileActionRow` (`id`, `label`, `icon`, `height`, `onActivate`).
- Callers pass their surface-specific IDs: `files--open-in-app-item-<app>`, `files--open-in-app-item-customize`, `files--more-action-open-in-terminal`, `files--more-action-reveal-root`. These strings are unchanged.
- Heights stay per caller (26 and 30).

## Retained native owners and reasons

- File rows (`row`, `treeList`, `v_virtual_list`): identity and selection depend on view state.
- Previews (`show`, `loadPreview`, `installPreview`): async lifecycle with stale-result guards.
- Context actions (`menuItem`, `menuView`): own pointer tracking and the submenu. `menuItem` is used by existing tests.
- Watcher cleanup (`watch`, `stopWatching`, `close`): generation-guarded loop.
- `searchToggles`: already one renderer reused three times, so no duplicate to retire.
- `moreFilterToggle`: different anatomy (check column, height 28).

## Lifecycle defect fixed

- A preview read that finished after `close()` installed its result into the closed view.
- Fix: `previewCurrent` returns `false` when the view is closed.
- Covered by `test/components/file-explorer/watcher-cleanup.test.ts` "late preview read after close".

## Test coverage added

- `test/components/file-explorer/native-controls.test.ts`
  - Reorder keeps row IDs and selection. A click on another row selects that row.
  - Context menu opened on a reordered row targets that row, and its items keep their order.
  - Nested actions (copy relative path, copy path) act on the reordered row.
- `test/components/file-explorer/watcher-cleanup.test.ts`
  - Closing stops the watch. A late folder change after close does not refresh.
  - Reopen starts one watch. Only the reopened view's change refreshes.
  - Reopen renders its own preview. A late read from the closed view does not overwrite it.
  - Late preview read after close is ignored.

## Commands and outcome

- `vp test run test/components/file-explorer`: exit 0, 12 tests passed.
- `vp lint src test --type-aware --type-check --max-warnings 0`: exit 0.
- `vp run pack` and `vpx src/tooling/build-orca-ui.ts --check --out .`: the managed copy `mods/orca-files/main.js` was regenerated with `build-orca-ui` (write mode), then the check passed.
- Full suite: exit 0, 260 files, 1807 tests.

## Not verified

- Visual layout of the more-action row on the native renderer. The label changed from a bare `div()` to `flex_1().text_color(foreground)`; both parent containers already set the same foreground colour. Owner waived live checks.
- Rollback in isolation is represented by the reopen and stale-result tests, not by a live reinstall. Owner waived live rollback.
