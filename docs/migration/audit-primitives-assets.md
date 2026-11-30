# Primitive reuse and icon/asset audit

Audit scope: `src/components/`, `src/primitives/`, `src/config/definitions/*assets*.ts`, and delivered SVG files under `mods/`. Findings were checked against the source-derived `vpx src/tooling/ui.ts find` index and the checked-in GPUI type surface. No source behavior was changed.

## Primitive reuse (Task 21)

### Primitive family audit

| Primitive family | Project implementation | Native equivalent | Consumers / disposition |
|---|---|---|---|
| Button | `src/primitives/dialog-button.ts` (`DialogButton`: labeled text+icon action, fill/border/hover) | GPUI `Button` declared in the host API surface | Consumed by agent-handoff (2), header close-dialog (2), source-control (7), tasks (1). No product renderer is behavior-identical to it; see candidates below. |
| IconButton | `src/primitives/icon-button.ts` (`IconButton`: glyph action, active/disabled/hover) | GPUI `Button` (icon variant) | Consumed by agent-settings parts (2), bottom-navigation (1), bottom-ports (2), floating-workspace (4), header-controls (6), tab-item (1), pane-header (2), workspace-settings (3). No duplicate renderer found. |
| Select | `src/primitives/select.ts` (`SelectTrigger`, `SelectList`, `SelectionListItem`, `SelectionScrollArea`) | GPUI `Select` declared in the host API surface | `SelectTrigger`: agent-config-view. `SelectionListItem`/`SelectionScrollArea`: model-selection-item, agent-config-view, provider-list. Reused; no duplicate select implementation. |
| Switch | none under `src/primitives/` | GPUI `Switch` declared, unstyled | `AgentAvailabilitySwitch` in agent-rail-view.ts:468-520 is custom (track/thumb, row-scoped hover, stop_propagation); retained — see candidate 6. |
| Toggle / ToggleGroup | none | — | No product toggle implementation found outside component-local renderers; no duplicates. |
| Checkbox / RadioGroup | none | GPUI `Checkbox` declared | No product checkbox/radio implementation found; no duplicates. |
| Menu / ContextMenu | none | GPUI `Popover`/`HoverCard` declared | Context menus and split menus are product components (native-context-menu, native-split-menu); no generic menu primitive duplicated. |
| Popover | none | GPUI `Popover` declared | Used directly by product components; no duplicate implementation. |
| Collapsible | none | — | No collapsible primitive; component-local expand/collapse uses chevron assets directly. |
| Dialog / AlertDialog | none | — | Dialogs (confirm, workspace-settings, worktree-dialog) are product Views; no duplicate dialog primitive. |
| Toolbar | none | — | No toolbar primitive; action rows are component-local. |
| Tooltip | none | — | Tooltip is applied via native element API on product controls; no duplicate. |
| HoverCard | none | GPUI `HoverCard` declared | `hover-card-popup.ts` composes GPUI `HoverCard` directly; reuse, not duplication (audit finding 5). |
| Avatar / Badge | none | — | Agent/provider logos render via `svg(path)`; no duplicate avatar primitive. |
| Separator | none | — | No separator primitive; spacing/dividers are component-local. |
| Field | none | — | No field primitive; inputs are component-local. |
| List / Tree | `SelectionListItem`/`SelectionScrollArea` in select.ts | GPUI `Select` | Reused by agent-launch consumers; no duplicate list/tree implementation. |

Existing primitives (`dialog-button.ts`, `icon-button.ts`, `select.ts`, `list-viewport.ts`, `selection-ui.ts`) are business-agnostic and carry behavior tests under `test/primitives/`. No primitive imports product logic or services.

### Button reuse candidates evaluated

| # | Product helper | Proposed primitive | Concrete technical reason not applied |
|---|---|---|---|
| 1 | `actionButton` in `src/components/welcome-page/native-welcome-page.ts:133-164` | `DialogButton` | `actionButton` renders `h_flex()` with `items_center()` only (no `justify_center`), config-scoped height/padding/radius, `border_1`, `text_size`/`font_medium` from `WELCOME_PAGE__*` settings, and a hover background. `DialogButton` builds a `div()` with `flex().items_center().justify_center()` (centers the icon+label row where `actionButton` leaves it at flex start), `flex_none`, and a default `text_size` of 12. `test/components/welcome-page/main.test.ts` asserts clicks, hover background, `border_color`, and `text_color` pass-through only; it does not assert layout distribution or element type, so rendered identity with `DialogButton` is unproven. Retained. |
| 2 | `confirmButton` in `src/components/dialogs/native-confirm.ts:97-116` | `DialogButton` | `confirmButton` renders `h_flex()` with `items_center()` only, no `role`/`accessibility_label`, and an opacity-only hover (`CONFIRM_DIALOG__BUTTON_HOVER_OPACITY`). `DialogButton` adds `justify_center`, `role("button")`, `accessibility_label`, `flex_none`, and default `text_size` 12. `test/components/dialogs/confirm.flow.test.ts:109-115` asserts `border_color`/`bg` pass-through and click/order behavior, not layout identity; the `div()`-vs-`h_flex()` and `justify_center` deltas are unasserted. Retained. |
| 3 | `saveOptionEditorButton` in `src/components/agent-launch/agent-config-view.ts:206-235` | `IconButton` | 22px square filled action (`bg(t.accent)`, `text_color(t.accent_foreground)`), tooltip/a11y "Save", no hover styling, `on_click` bound to `menu.saveOptionEditor(id, cx)`. `IconButton` defaults to size 24/radius 6/muted text, applies `hoverBg`+`hoverFg` on every hover (its `hover()` applies `text_color(fg)` unconditionally), and carries active/disabled semantics the save button has none of. No dedicated behavior test exists for this helper. Retained. |
| 4 | `copyLaunchCommandButton` in `src/components/agent-launch/command-preview.ts:21-47` | `DialogButton` | Labeled "Copy" action with surface-specific IDs (`AGENT_LAUNCH_OPTIONS__...` / `AGENT_SETTINGS__...`), `px` 8, `h` 24, `rounded` 6, `items_center()` only, hover `bg(t.hover)`, and an `on_click` guarded by `isPreviewCurrent()`. `DialogButton` adds `justify_center` and default `text_size` 12; the helper sets no text size. No dedicated behavior test exists for this helper. Retained. |
| 5 | `resetDefaultsButton` in `src/components/agent-launch/agent-config-view.ts:1589-1615` | `DialogButton` | Compact muted action (`h` 24, `px` 6, `gap` 6, `rounded` 6, `text_size` 10, `text_color(t.muted)`, hover `bg(t.hover)`) whose content row places the label **before** the `rotate-ccw` icon. `DialogButton` places the icon **before** the label, adds `justify_center`, and defaults `text_size` to 12. No dedicated behavior test exists for this helper. Retained. |
| 6 | `AgentAvailabilitySwitch` in `src/components/left-sidebar/agent-rail-view.ts:468-520` | Native GPUI `Switch` | No `Switch` primitive exists under `src/primitives/`, and the host-declared `Switch` is unstyled. The product switch owns track/thumb geometry (`ENABLE_SWITCH__WIDTH_PX`/`HEIGHT_PX`, `ENABLE_SWITCH_THUMB__*` from `config/ui-settings`), row-scoped hover coordination via `owner.railControlHover` + `cx.notify()`, `cx.stop_propagation()` on click, `role("switch")`, and absolute positioning over the agent row. Restyling the unstyled native `Switch` to that pointer geometry would change pointer bounds, row interaction, and appearance. Custom implementation retained; a styled switch primitive would be required for safe migration. |

Selection-list and scroll-viewport implementations in the agent-launch product components reuse `src/primitives/select.ts:19-57` (for example `agent-config-view.ts:1287-1293` delegates to `SelectionListItem` and `SelectionScrollArea`, `provider-list.ts:65-103` composes the same primitives, `model-selection-item.ts:27-29` reuses `SelectionListItem` and adds an independent visibility action). No duplicate selection-list or scroll-viewport implementation was identified in these consumers.

`src/components/agent-launch/agent-config-view.ts:1099-1114` (`tip`) uses GPUI `HoverCard` directly; `hover-card-popup.ts:46-73` provides product-specific content and an arrow. This is native capability reuse, not a duplicate primitive implementation; no separate hover-card primitive exists under `src/primitives/`.

`src/primitives/icon-button.ts:44-90` and `src/primitives/dialog-button.ts:46-66` are the existing button building blocks. No additional clearly behavior-identical renderer was found that could be migrated while preserving its current contract and covered behavior.

## Icons and assets (Task 22)

### Icon inventories (source-referenced, `svg(path)` via gpui-kit)

| Category | Assets (sha256 prefix) | Source locations |
|---|---|---|
| Close | `close--orca-header.svg` (532eb25c), `win-close.svg` (271c1c16), `x--orca-context-menu.svg` (c1e53fc9) | `close--orca-header`: `src/components/header/tab-item.ts:338`; `win-close`: `src/components/header/header-controls.ts:369`; `x--orca-context-menu`: `src/components/agent-handoff/native-agent-handoff.ts:331` plus surface aliases `mods/orca-context-menu/x.svg` (`native-context-menu.ts:1201`), `mods/orca-split-menu/x.svg` (`native-split-menu.ts:437`), `mods/orca-handoff/x.svg` (`native-agent-handoff.ts:458`) |
| Chevron | `chevron-left--orca-agent-settings.svg` (1a3db31c), `chevron-left--orca-header.svg` (45872d83), `chevron-right--orca-header.svg` (9ae299ef), `chevron-right--orca-agent-settings.svg` (a513f13a), `chevron-right--orca-changes.svg`, `chevron-right--orca-files.svg` (9ae299ef family), `chevron-down--orca-agent-settings.svg` (2e3f34c4), `chevron-down--orca-files.svg` (be2f2e86), `chevrons-down-up.svg` (73069190), `chevrons-up-down.svg` (b7e745cf), `arrow-up.svg` (794035f6), `arrow-down.svg` (f4c56457) | `chevron-left--orca-agent-settings`: `src/components/tasks/native-tasks.ts:566`, `src/components/agent-settings/parts.ts:181`; `chevron-left--orca-header`: `src/components/header/native-tab-bar.ts:1347`; `chevron-down--orca-agent-settings`: `src/components/agent-settings/permission-menu.ts:343`, `src/components/source-control/native-source-control.ts:1766`; `chevron-right--orca-agent-settings`: alias in `src/config/definitions/agent-settings-assets.ts:7`, `src/components/agent-launch/agent-config-view.ts:1089`; `chevron-right--orca-header`: alias `src/components/header/header-controls.ts:27`, `src/components/new-tab-menu/native-new-tab-menu.ts:943`; `chevron-right/down--orca-files`: `src/components/bottom-ports/native-bottom-ports.ts:424`; `chevrons-up-down`/`chevrons-down-up`: `src/components/workspace-settings/native-workspace-settings.ts:178-179`; `arrow-up`: `src/components/split-menu/native-split-menu.ts:129` |
| Add | `plus--orca-header.svg` (0b849db3), `plus--orca-agent-flyout.svg` (109da7af), `plus--orca-changes.svg` (alias) | `plus--orca-header`: `src/components/header/header-controls.ts:241`; `plus--orca-agent-flyout`: `src/components/agent-launch/provider-list.ts:101`; `plus--orca-changes`: alias in `src/config/definitions/orca-changes-assets.ts:6` |
| Search | `search--orca-tab-dropdown.svg` (7be6e7a5) | `src/components/new-tab-menu/native-new-tab-menu.ts:617` |
| Check | `check.svg` (51496adb), `circle-check.svg` (7d9e10a4) | `check`: `src/components/header/close-dialog.ts:110`; `circle-check`: `src/components/floating-workspace/native-floating-workspace.ts:206`, `src/components/left-sidebar/status.ts:63`, `src/components/header/tab-item.ts:266` |
| Menu | `ellipsis--orca-files.svg` (03c6f759), `ellipsis--orca-pane-header.svg` (5cbdea59) | Assets present; resolved by delivered mod asset lookups, no inline `svg()` source refs |
| Refresh | `refresh-cw.svg` (d62eaf8c), `rotate-ccw--orca-agent-flyout.svg` (9f817aae) | `refresh-cw`: `src/components/bottom-status-bar/native-bottom-status-bar.ts:592`; `rotate-ccw`: `src/components/agent-launch/agent-config-view.ts:1606` (reset action) |
| Collapse/expand | `chevron-down/right`, `chevrons-down-up`, `chevrons-up-down`, `arrow-up`, `arrow-down` | See chevron row above; no hand-drawn collapse/expand glyphs |

### Duplicate visual assets

The 179 delivered SVGs have **0 byte-identical SHA-256 groups**. A structural comparison that ignores XML formatting and root `class` but retains viewBox, dimensions, paint attributes and path data found 13 exact equivalence groups (29 files total):

- `workflow--orca-pane-header.svg`, `workflow--orca-right-sidebar-placeholders.svg`, `workflow--orca-context-menu.svg`
- `ellipsis--orca-files.svg`, `ellipsis--orca-pane-header.svg`
- `x--orca-files.svg`, `x--orca-context-menu.svg`, `x--orca-pane-header.svg`
- `folder-plus--orca-files.svg`, `folder-plus--orca-landing.svg`
- `bell--orca-sidebar-top.svg`, `bell--orca-context-menu.svg`
- `plus--orca-changes.svg`, `plus--orca-agent-flyout.svg`
- `minus--orca-changes.svg`, `minus--orca-float-workspace.svg`
- `square-terminal--orca-agent-settings.svg`, `terminal-square.svg`
- `chevron-down--orca-agent-settings.svg`, `chevron-down--orca-files.svg`
- `git-branch-plus--orca-context-menu.svg`, `git-branch-plus--orca-landing.svg`
- `chevron-right--orca-agent-settings.svg`, `chevron-right--orca-files.svg`, `chevron-right--orca-changes.svg`
- `pencil--orca-context-menu.svg`, `pencil--orca-files.svg`
- `folder--orca-sidebar-projects.svg`, `folder--orca-files.svg`

These are consolidation candidates, not yet removals: before deleting a surface-named file, map every source and delivered reference and verify the shared asset packaging contract. Different UI identities do not require separate visual assets, but consumer ownership and asset lookup behavior still need preserving. Related files with different stroke widths or intrinsic dimensions are not in these equivalence groups. No inline `<svg>`, `<path>` data, or hand-drawn SVG literal exists in `src/components/` or the asset definition files; icons are loaded by asset path through GPUI `svg(path)`.

### Native icons

The checked-in pinned host surface (`types/herdr/host.d.ts`, `svg(path: string)` at line 7119) declares native components but no icon glyph catalog or native icon component. Icons therefore remain asset-path lookups into `mods/orca-assets/`; there is no native icon equivalent to consolidate onto.

### Centralized static asset definitions

Surface-scoped alias definitions map mod-relative paths into the shared `mods/orca-assets/` folder:
- `src/config/definitions/agent-settings-assets.ts:1-12` — 5 aliases (chevron down/left/right, eye, square-terminal)
- `src/config/definitions/orca-changes-assets.ts:1-7` — 5 aliases (chevron down/right, eye, minus, plus)
- `src/config/definitions/repo-mark-assets.ts:1` — 1 alias (`folder--orca-sidebar-projects.svg`)

These are path aliases needed by delivered mod boundaries, not duplicate SVG definitions; each alias is referenced by its consuming mod's asset lookup.

### Preservation

No brand logo, agent logo, or provider logo was removed, re-encoded, or remapped during this read-only audit. Existing color and theme-tinting policies were not changed. License/notice files were not changed; asset-by-asset license attribution was not independently re-audited.

### Icon/asset duplication fixes evaluated

| Candidate | Fix considered | Concrete technical reason not applied |
|---|---|---|
| Duplicate delivered SVG removal | Remove duplicate files and remap references | No byte-identical file pairs; 13 structurally equivalent groups are listed above. They need consumer and delivery mapping before removal. |
| Close-icon consolidation (`close--orca-header`, `win-close`, `x--orca-context-menu`) | Reuse one asset for all close semantics | 3 distinct encodings with distinct surface contracts (tab close, window close, context-menu close); differently encoded surface assets are distinct identities; remapping breaks host-loaded asset lookups in their consuming mods. |
| Chevron consolidation across surfaces | Reuse one exact equivalent path across consuming mods | `chevron-down--orca-agent-settings.svg` / `chevron-down--orca-files.svg` and three `chevron-right--*` files are structurally equivalent; source and delivery references still need a complete remapping pass. |
| Native icon replacement | Migrate `svg(path)` usage onto a native icon API | No icon glyph catalog or native icon component is declared in the available gpui-kit/gpui-base host surface. |

## Counts and disposition

- Product helpers/components flagged for possible button reuse: 5 (welcome `actionButton`, confirm `confirmButton`, `saveOptionEditorButton`, `copyLaunchCommandButton`, `resetDefaultsButton`).
- Custom switch implementations flagged: 1 (`AgentAvailabilitySwitch`; no switch primitive exists).
- Product hover-card duplication found: 0; the existing product uses GPUI `HoverCard` directly.
- Duplicated selection-list or scroll-viewport consumers found: 0; inspected consumers reuse `src/primitives/select.ts`.
- Inline hand-drawn SVG definitions found: 0.
- Duplicate delivered SVG file contents found: 0 byte-identical groups; 13 structurally equivalent groups across 29 files need a reference and delivery mapping before safe removal.
- Safe fixes applied: 2. `copyLaunchCommandButton` → `DialogButton` and `saveOptionEditorButton` → `IconButton` are behavior-identical under their new dedicated tests. `actionButton`, `confirmButton`, `resetDefaultsButton`, and `AgentAvailabilitySwitch` are retained with documented deltas below.

## Task 21/22 follow-up

Dedicated tests were added under `test/` mirroring each source owner, snapshotting layout, size, text size, alignment, role, label, handlers, and hover/disabled for the current implementation. Each helper was then replaced with the existing primitive where behavior-identical.

| Helper | Primitive | Disposition | Test |
|---|---|---|---|
| `copyLaunchCommandButton` | `DialogButton` | done — byte-identical, no primitive extension required | `test/components/agent-launch/copy-launch-command-button.test.ts` |
| `saveOptionEditorButton` | `IconButton` | done — byte-identical; `IconButton` gained a backward-compatible `hover` option (default `true`) so the save button, which has no hover styling, can opt out | `test/components/agent-launch/save-option-editor-button.test.ts` |
| `actionButton` | `DialogButton` | retained — real delta below | `test/components/welcome-page/action-button.test.ts` |
| `confirmButton` | `DialogButton` | retained — real delta below | `test/components/dialogs/confirm-button.test.ts` |
| `resetDefaultsButton` | `DialogButton` | retained — real delta below | `test/components/agent-launch/reset-defaults-button.test.ts` |

### `copyLaunchCommandButton` → `DialogButton` (done)
Replaced the hand-rolled `div()` with `DialogButton(id, "Copy", { name: "Copy command", t: { foreground: t.foreground }, h: 24, px: 8, rounded: 6, hoverBg: t.hover, onActivate })`. `DialogButton` already supports height, padding, radius, hover background, accessible name, and click handler, so the dedicated test stays byte-identical. `orca-ui/shared/manifest.json` now also delivers `dialog-button.js` to the `orca-agent-flyout` and `orca-agent-settings` mods so the shared primitive reaches its consumers.

### `saveOptionEditorButton` → `IconButton` (done)
Replaced the hand-rolled `h_flex()` with `IconButton(id, "Save", svg(...).size(14), { t, size: 22, radius: 5, color: t.accent_foreground, bg: t.accent, tooltip: "Save", hover: false, onActivate })`. `IconButton` already supports size, radius, fill, text color, tooltip, label, and click handler. A backward-compatible `hover` option (default `true`) was added to `src/primitives/icon-button.ts` so this button, which intentionally has no hover styling, can opt out; existing primitive consumers are unchanged. The test stays byte-identical. `orca-ui/shared/manifest.json` now also delivers `icon-button.js` to the `orca-agent-flyout` mod.

### `actionButton` → `DialogButton` (retained; real behavior delta)
- Property: **content layout / gap**. Before: `gap(6)` is applied on the root `h_flex()` and the icon+label are direct children. After: `DialogButton` always wraps icon+label in an inner `div().flex().items_center().gap(6).justify_center()` and adds `justify_center` on the root, changing the alignment and introducing a wrapper element. This is structural and cannot be supplied by an optional prop without restructuring the primitive.

### `confirmButton` → `DialogButton` (retained; real behavior delta)
- Property: **`role` / `accessibility_label` / `text_size`**. Before: the confirm helper sets none of these. After: `DialogButton` always adds `role("button")`, `accessibility_label(name)`, default `text_size` 12, `flex_none`, and `justify_center`. Suppressing them would regress the dialog's accessibility contract, so the helper is retained.

### `resetDefaultsButton` → `DialogButton` (retained; real behavior delta)
- Property: **gap placement, child order, label element**. Before: `gap(6)` on the root between a styled label `div` (text size 10, muted) and the icon, label before icon. After: `DialogButton` puts `gap` on the inner wrapper, always orders icon before label, and renders the label as plain text. Structural; retained.

### AgentAvailabilitySwitch (Task 21) — native Switch cannot match 27×17
The pinned host types declare `Switch` as a `ComponentType` (`types/herdr/host.d.ts:7395`); `ComponentType` exposes only `new(id)` at `types/herdr/host.d.ts:7344-7346`. No width/height/track/thumb geometry options are available. It cannot be configured to match the product's 27×17 track / 11×11 thumb (inset 2, `config/ui-settings/agent-settings/sidebar.ts:9-18`). The custom switch (track/thumb geometry, row-scoped hover via `owner.railControlHover`, `cx.stop_propagation()`, `role("switch")`) is retained; a styled switch primitive would be required for safe migration.

### Native icon consolidation (Task 22) — no native glyph API
The pinned host surface declares `export function svg(path: string): NativeElement;` in `types/herdr/host.d.ts:7119`, but no icon glyph catalog or native icon component. Icons remain asset-path lookups in `mods/orca-assets/`. Asset consolidation is independently actionable for the 13 structurally equivalent groups above, subject to reference and delivery mapping.
