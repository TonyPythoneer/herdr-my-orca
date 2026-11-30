# T0021 primitive reuse audit (read-only)

Scope: `src/primitives`, `src/components`, `src/composables` in worktree `t21-and-t23` (branch `t21-and-t23`). No source, test, mod or config file was edited. Output of this audit is this file only.

## Method

- Native inventory: `types/herdr/host.d.ts` (Herdr 0.1.18 pinned types). gpui-base exports at lines 20653-22070; herdr host API at 22201+; `NativeElement` methods at 587-20290; `openOverlay`/`OverlaySpec` at 22612-22645; `Window.open_dialog` at 20454; `DialogOptions` at 22119-22122.
- Native usage in repo: `grep` for `X.new(` and `role("...")`. Result: `role("button")` 56 sites, `role("switch")` 5 sites. Native constructors used: `Button.new` 4, `HoverCard.new` 4, `Link.new` several, `Popover.new` 1, `Input.new` many, `Scrollbar.vertical` 6. Zero constructor calls for `Switch`, `Checkbox`, `Radio`, `RadioGroup`, `Toggle`, `ToggleGroup`, `Select`, `Combobox`, `Collapsible`, `Avatar`, `Tabs`, `Progress`, `Popup`, `Table`, `Accordion`.
- Absent from pinned gpui-base exports: `Menu`, `ContextMenu`, `Dialog`, `AlertDialog`, `Tooltip` (only the `.tooltip(text)` method), `Tree`, `Badge`, `Separator`, `Field`, `Toolbar`, `Spinner`.
- Discovery: `vpx src/tooling/ui.ts find button` and `find switch`, `config find switch`. `vpx` was run from the main checkout's `node_modules/.bin` because this worktree has no `node_modules`.
- Every one of the 56 `role("button")` and 5 `role("switch")` sites is mapped to a row below or to the "already reused" list.

## Verdict legend

- `reuse`: an existing native or project primitive covers the behavior; migrate the consumer.
- `reuse (probe required)`: a native equivalent exists in pinned types, but geometry, accessibility, behavior and lifecycle parity are NOT RUN. Not accepted until a native probe passes.
- `reuse (blocked: X)`: reuse after the named fix.
- `consolidate`: the repo duplicates the implementation; merge to one owner.
- `keep custom (documented gap)`: the gap is cited from pinned types or code.
- `keep custom (gap unverified)`: the claimed gap has no evidence in the audit. Under T0021 this is not accepted yet.
- `already reused`: already native or primitive; no action.

## Family coverage (task scope list)

| Family | Verdict and rows |
|---|---|
| Button | C01, C19-C22; native `Button` already reused (see list below) |
| IconButton | C02-C18 (C05 blocked on disabled state) |
| Switch | C28, C29; C32 (ON/OFF pill) |
| Toggle | C30, C31, C32, C34 |
| ToggleGroup | C33 (`queryModeButton`) |
| Checkbox | C35, C37 |
| RadioGroup | C36, C37 |
| Select | C38, C39 (native `Select` unused; probe required) |
| Menu | C43, C44, C45 (no native `Menu`) |
| ContextMenu | C45 (overlay host reused; rows custom) |
| Popover | C42 (already reused), C44 (probe required) |
| Collapsible | C27 (probe required) |
| ScrollArea | C39, C40; native `Scrollbar` already used at 6 sites |
| Dialog | C46 (native `Window.open_dialog` reused; frame custom) |
| AlertDialog | C47 (no native export; buttons via C21) |
| Toolbar | No native export. Toolbar-like groups are `IconButton` compositions (C05, `header-controls.ts`). No separate row. |
| Tooltip | Already reused: native `.tooltip()` (`host.d.ts:961`) across the repo. No custom tooltip component found. |
| HoverCard | Already reused at 4 sites (see list below) |
| Avatar | C25, C48 (probe required) |
| Badge | C49, C50 (no native export) |
| Separator | C51 (no native export) |
| Field | Already reused: `gatewayField` (`agent-settings/page-view.ts:159`) and `inputField` (`provider-view.ts:395`) wrap native `Input` (`Input.new` at `page-view.ts:174`, `provider-view.ts:408`). Only label chrome is custom composition. |
| List | C24 (rows), C40 (`list-viewport`), C41 (`selection-ui`). Native virtual list used in `diff-body.ts:109`. |
| Tree | C55 (no native export) |

Also covered outside the 24-family list: Progress (C52, C53), Tabs (C54).

## Candidate table

| # | Candidate (file:line) | What it duplicates | Native / existing equivalent | Verdict | Evidence |
|---|---|---|---|---|---|
| C01 | `src/primitives/dialog-button.ts:47-66` (`DialogButton`) | Custom div-based text button (role, label, tooltip, disabled, hover) | Native `Button` (`host.d.ts:20722`), already used at `native-agent-settings.ts:1960`, `page-view.ts:756`, `provider-view.ts:462`, `native-right-sidebar-header.ts:155` | reuse internals (native `Button`), keep the primitive as the stable API (probe required) | The primitive is a custom duplicate of native `Button`. No documented gap was found, since native `Button` takes the same NativeElement style chain (`.h .px .bg .hover .disabled .tooltip .on_click`, `host.d.ts:708,961`). Custom geometry stays only if the parity probe fails. 13 call sites in 6 files (`native-source-control.ts` x5, `create-pr-dialog.ts` x2, `close-dialog.ts` x2, `native-agent-handoff.ts` x2, `native-tasks.ts` x1, `command-preview.ts` x1). |
| C02 | `src/primitives/icon-button.ts:47-96` (`IconButton`) | Custom div-based icon-only button | Native `Button` with icon child (same as C01) | reuse internals (native `Button`), keep the primitive as the stable API (probe required) | Same as C01. Consumer rows C03-C18 reuse this primitive, so they reach native `Button` once its internals move. 19 call sites in 9 files: `header-controls.ts` x6, `native-workspace-settings.ts` x3, `native-bottom-ports.ts` x2, `native-floating-workspace.ts` x2, `native-pane-header.ts` x2, `tab-item.ts`, `native-bottom-navigation.ts`, `agent-settings/parts.ts`, `agent-config-view.ts`. |
| C03 | `src/components/diff/native-diff.ts:149-163` (`closeButton`) | Icon-only 22x22 ghost button with role, label, tooltip, hover | `IconButton` | reuse | `IconButton` options cover size, radius, hover bg, color, tooltip, role and label (`icon-button.ts:21-37, 84-95`). |
| C04 | `src/components/agent-settings/views.ts:218-240` (`agentCommandEditorTrigger`) | Icon-only edit trigger, role=button at 235 | `IconButton` (`active` prop for expanded state) | reuse | Same chrome pattern as C03. |
| C05 | `src/components/file-explorer/native-file-explorer.ts:2038-2056` (`toolbarButton`) | Icon toolbar action gated by `.disabled(!enabled)` and `on_click` only when enabled | `IconButton` | reuse (blocked: no native disabled state) | `IconButton` never sets native `.disabled()`, and it attaches `on_click(onActivate)` even when `disabled` (`icon-button.ts:92-95`; `test/primitives/icon-button.test.ts:97-108` asserts `on_click` is defined). The precedent is `header-controls.ts:106`, where the caller guards inside the handler. Migrate C05 with a guarded handler, and chain `.disabled(!enabled)` on the returned element to restore the native state. |
| C06 | `src/components/left-sidebar/native-sidebar-projects.ts:1645-1665` (`workspaceGroupCollapseAction`), `:1679-1700` (`workspaceGroupMenuAction`), `:1718-1735` (`newWorkspaceAction`) | Three 20x20 icon ghost buttons (role at 1662, 1697, 1730) | `IconButton` | reuse | Identical size, radius and muted color. |
| C07 | `native-sidebar-projects.ts:1396-1425` (`newWorkspaceOnHostButton`), `:1780-1830` (`savedProjectRow` remove control, role at 1823) | Icon ghost buttons with hover glow / remove action | `IconButton` (chain `.on_hover` / `.on_click`) | reuse (probe required) | `IconButton` returns a NativeElement, so the glow and click handlers can be chained. Glow parity NOT RUN. |
| C08 | `src/components/source-control/change-list-view.ts:158-185` (`actionButton`) | Icon-only action with size constant and tooltip | `IconButton` | reuse | Same pattern as C03. |
| C09 | `change-list-view.ts:438-460` (`viewAllButton`) | Text "View all" button with `track_focus` | native `Button` / `DialogButton` | reuse (probe required) | Keep `track_focus` (`change-list-view.ts:457`). |
| C10 | `src/components/left-sidebar/workspace-card.ts:350-385` (`workspaceStatusIndicatorColumn`, mark read/unread, role at 376) | Icon ghost button with tooltip | `IconButton` | reuse | Same pattern as C03. |
| C11 | `src/components/header/native-tab-bar.ts:1129-1155` (`settingsWindowControls`, role at 1146) | Icon header control with `on_mouse_down` stop-propagation | `IconButton` (`header-controls.ts` already uses it for header icons) | reuse (probe required) | Keep the stop-propagation handler when chaining. |
| C12 | `native-tab-bar.ts:1092-1115` (`settingsBack`, "Back to app" pill, role at 1108) | Text pill button | native `Button` / `DialogButton` | reuse (probe required) | Same geometry class as C01. |
| C13 | `src/components/bottom-status-bar/native-bottom-status-bar.ts:493-512` (`refreshUsageButton`, role at 501) | Icon refresh button | `IconButton` | reuse | Same pattern as C03. |
| C14 | `native-bottom-status-bar.ts:181-215` (`floatToggle`, role at 202) | Icon toggle with attention state and tooltip | `IconButton` (`active`) | reuse (probe required) | `bottom-navigation` already uses `IconButton` for the same kind of control. |
| C15 | `src/components/tasks/native-tasks.ts:522-550` (`pageHeader` back control, role at 544) | Icon back button | `IconButton` | reuse | Same pattern as C03. |
| C16 | `src/components/new-tab-menu/native-new-tab-menu.ts:732-760` (`iconButton`, role at 747) | Agent grid cell (label, tip, config state). Not icon chrome. | None (product cell) | keep custom (documented gap) | No native grid or cell component in pinned gpui-base. Name collides with the `IconButton` primitive; rename recommended. |
| C17 | `native-new-tab-menu.ts:916-935` (`agentArrow`, role at 924) | Scroll arrow with hover auto-scroll | `IconButton` (chain `.on_hover`) | reuse (probe required) | Keep the hover auto-scroll handler. |
| C18 | `src/components/agent-launch/agent-config-view.ts:1677-1715` (`header` open-settings, 26x26, role at 1705) | Icon button | `IconButton` | reuse | Same pattern as C03. |
| C19 | `src/components/welcome-page/native-welcome-page.ts:137-165` (`actionButton`, role at 159) | Icon + label action | `DialogButton` (icon option, `dialog-button.ts:29-40`) | reuse (probe required) | T0021 log keeps welcome `actionButton` until structure, alignment, role and order parity. Role and label already exist; only geometry parity is open. |
| C20 | `agent-launch/agent-config-view.ts:1820-1870` (`settingsLaunchActions`, "Launch terminal", role at 1849) | Primary text button, h30 | `DialogButton` / native `Button` | reuse (probe required) | T0021 log keeps this pending parity. |
| C21 | `src/components/dialogs/native-confirm.ts:97-111` (`confirmButton`, used in `dialogActions` 119-140) | Text button with no role, no accessibility label, no tooltip | `DialogButton` | reuse | Concrete accessibility gap: `confirmButton` sets no `role("button")` and no `accessibility_label`. `DialogButton` sets both (`dialog-button.ts:53`). T0021 log keeps it pending parity. |
| C22 | `native-workspace-settings.ts:305-325` (search trigger "Search worktrees", role at 315), `native-sidebar-projects.ts:1350-1395` (`connectWorkspaceHostButton`, role at 1383), `native-bottom-ports.ts:201-245` (`renderButton`, role at 225) | Text pill buttons with spinner or count children | native `Button` with children | reuse (probe required) | Composition only; no custom behavior. |
| C23 | `native-bottom-status-bar.ts:142-170` (`segment`, role at 160), `:452-480` (`usageCluster`, role at 470) | Clickable status-text segments | None | keep custom (gap unverified) | Inline status text with usage bars. The gap needs a native probe before it is accepted. |
| C24 | `src/components/right-sidebar/native-right-sidebar-agents.ts:342-400` (rows, roles at 356, 382); `src/components/floating-workspace/native-floating-workspace.ts:261-290` (role 275), `:509-540` (role 526); `native-sidebar-projects.ts:1556-1600` (group header, role 1579), `:1780-1830` (saved project row, role 1796); `workspace-card.ts:519-560` (card, role 559); `agent-rail-view.ts:400-450` (`providerAddItem`, role 446) | Full-width list rows, cards and dashed add tiles | None (no native row or card in pinned types; `Table` 21040 and virtual lists 21336 are containers) | keep custom (documented gap) | Absence from pinned gpui-base exports. |
| C25 | `src/components/left-sidebar/agent-rail-view.ts:211-240` (`agentLogoButton`, role 233), `:326-360` (`providerLogo`, role 339) | Clickable 28px image tiles with tooltip | native `Avatar` (`host.d.ts:20817-20834`) for the image | keep custom (gap unverified) | `NativeElement.on_click` and `.tooltip` exist generically. A probe is needed to show an Avatar tile can keep click and tooltip behavior. |
| C26 | `agent-rail-view.ts:539-575` (`installAction`, role 560 fallback) | Action button when there is no homepage (Link is used when there is one) | `Link` (already used for homepage, line 554) and `IconButton` for the fallback | reuse (probe required) | Link is already native. Only the fallback div is custom. |
| C27 | `src/components/left-sidebar/agent-rail-view.ts:595-625` (`agentGroupCollapsibleTrigger`, role 612); `workspace-card.ts:172-200` (`workspaceAgentListTrigger`, role 196); `src/components/bottom-ports/native-bottom-ports.ts:461-485` (`ExternalPortsCollapsibleTrigger`, role 475); `agent-config-view.ts:1206-1230` (`sectionHeading`, role 1219); `native-sidebar-projects.ts:1203-1230` (`workspaceHostGroupHeader`, role 1226); `agent-settings/views.ts:145-180` (`agentCommandTitle`, role 170) | Disclosure triggers built as role=button divs with a chevron | native `Collapsible` (`host.d.ts:21114`, PartType) | reuse (probe required) | `Collapsible` is unused in the repo. Its composition contract is not documented in pinned types. |
| C28 | `src/components/agent-settings/page-view.ts:68-106` (`environmentSwitch`, role 86); `page-view.ts:273-310` (`gatewayToggle`, role 286); `src/components/agent-settings/native-agent-settings.ts:1986-2030` (`toggle`, role 2002) | 36x20 switch: role=switch track, 16px thumb, checked, tooltip. Three copies of the same shape. | native `Switch` (`host.d.ts:20728`) with `.checked` (974) and `.on_change` (896) | consolidate, then reuse (probe required) | Repo has zero `Switch.new` calls. The two `page-view` copies are identical except for ids and labels. |
| C29 | `src/components/left-sidebar/agent-rail-view.ts:484-540` (`AgentAvailabilitySwitch`, role 501) | 27x17 switch with animated thumb and hover border | native `Switch` (`host.d.ts:20728`) | keep custom (gap unverified) | T0021 log says native Switch lacks 27x17 geometry. Pinned types give only `Switch: ComponentType` (`new(id)`), with no size or animation contract. The claim has no evidence in this audit. Native probe NOT RUN. |
| C30 | `src/components/tasks/native-tasks.ts:411-430` (`taskEnabledSwitch`, role=switch at 426) | Text "On/Off" pill with role=switch | native `Toggle` (`host.d.ts:21013`, `pressed` at 976) | reuse (probe required) | The visual is a pressed toggle, not a switch. |
| C31 | `src/components/agent-launch/option-toggles.ts:29-50` (`fastModeButton`, role at 40) | Icon toggle with on/off state | native `Toggle` (`pressed`) | reuse (probe required) | |
| C32 | `option-toggles.ts:51-80` (`booleanOptionToggle`) | ON/OFF pill with no role, no accessibility label, no tooltip | native `Switch` / `Toggle` | reuse (probe required) | Concrete accessibility gap: no role or label in lines 51-80. |
| C33 | `src/components/file-explorer/native-file-explorer.ts:2299-2322` (`queryModeButton`, role at 2310) | Two-state segmented control ("Names" / "Contents") | native `ToggleGroup` (`host.d.ts:21028`) or `RadioGroup` (21023) | reuse (probe required) | |
| C34 | `native-file-explorer.ts:2400-2430` (`searchToggles`, role at 2408); `:2468-2495` (`filterToggleRow`, role at 2488) | Pressed-state icon toggles (accent when active) | native `Toggle`; `IconButton` (`active`) for 2488 | reuse (probe required) | |
| C35 | `agent-launch/agent-config-view.ts:1451-1500` (`checkboxGroup`, 14px box with "✓" text) | Checkbox with no role and no checked state | native `Checkbox` (`host.d.ts:20726`) | reuse (probe required) | Concrete accessibility gap. Row click stays the owning action; the native checkbox must not add a second handler. |
| C36 | `agent-config-view.ts:1606-1616` (`effortRadioGroup`, which renders `effortList` at 1253) | Single-select list with ✓ mark and no radio role | native `RadioGroup` (`host.d.ts:21023`) / `Radio` (21004) | reuse (probe required) | Partial reuse already: `SelectionListItem` and `selectionMark` from the primitives are used. |
| C37 | `src/components/workspace-settings/native-workspace-settings.ts:461-464` (`checkMark`, glyph ✓ / ●, used in option rows at 844) | Check and radio marks as text glyphs with no role or checked state | native `Checkbox` / `Radio` | reuse (probe required) | Concrete accessibility gap. |
| C38 | `src/primitives/select.ts:56-101` (`SelectTrigger`); `:103-125` (`SelectList`) | Custom dropdown trigger and option list | native `Select` (`host.d.ts:21211`) / `Combobox` (21219). Zero `Select.new` calls in repo. | keep custom (gap unverified) | Pinned types give `Select: ComponentType` only, with no option, value or trigger signature. A native probe is required. |
| C39 | `src/primitives/select.ts:19-35` (`SelectionListItem`); `:37-54` (`SelectionScrollArea`) | List row and scroll area | native `Scrollbar.vertical` (`host.d.ts:21270`) with `overflow_y_scroll` | already reused | Native composition is already used (`select.ts:53`). |
| C40 | `src/primitives/list-viewport.ts:1-13` (`ROW`, `FULL_ROWS`, `viewportHeight`) | Fixed visible-row sizing | native `v_virtual_list` (`host.d.ts:21336`, used at `diff-body.ts:109`) | keep custom (documented gap) | Row-count cap is not virtualization. Constants are also placed outside `src/config` (separate debt). |
| C41 | `src/primitives/selection-ui.ts:17-30` (`hoverHighlight`), `:31-48` (`selectedCheck`), `:49-57` (`selectionMark`) | List-row hover and selected decoration | None | keep custom (documented gap) | No native row decoration in pinned types. |
| C42 | `src/components/agent-settings/permission-menu.ts:320-366` (`permissionSelect`, Popover at 349) | Popover menu trigger | native `Popover` (`host.d.ts:21132`) | already reused | |
| C43 | `permission-menu.ts:253-285` (`menuItem`, role at 273) | Menu rows inside the native popover | None (no `Menu` or `MenuItem` in pinned types) | keep custom (documented gap) | Rows live inside native Popover content. |
| C44 | `src/components/source-control/commit-form-view.ts:135-160` (`commitActionsMenuTrigger`); `:192-225` (`commitActionMenuList`) | Inline dropdown list. Disabled items have no role. | native `Popover` (precedent: `permission-menu.ts:349`); native `Popup` (`host.d.ts:21166`, unused) | reuse (probe required) | Same pattern as C42. |
| C45 | `src/components/source-control/entry-menu-view.ts:64-100` (menu items); `src/components/context-menu/native-context-menu.ts:365-500` (`openOverlay` mod `orca-context-menu`); `native-split-menu.ts:330-350`; `native-new-tab-menu.ts:636` (`openOverlay`) | Menu surfaces | `openOverlay` / `OverlaySpec` (`host.d.ts:22612, 22645`) for the surface; no native `Menu` | keep custom (documented gap) | The overlay host is already reused. Only the rows are custom. |
| C46 | `src/components/source-control/dialog-shell.ts:8-19` (`dialogShell`, used at `native-source-control.ts:412,733,775` and `create-pr-dialog.ts:39`) | Title and card frame inside `Window.open_dialog` | `Window.open_dialog` (`host.d.ts:20454`), already reused | keep custom (documented gap) | `DialogOptions` has only `escape_dismissable` and `backdrop_dismissable` (`host.d.ts:22119-22122`). No title or frame API. |
| C47 | `src/components/dialogs/native-confirm.ts:142-180` (`Confirm`, AlertDialog-like) | Confirm dialog body | `openOverlay` / `closeOverlay` host reused | keep custom (documented gap) | No `AlertDialog` export in pinned gpui-base. Its buttons are covered by C21. |
| C48 | `src/components/left-sidebar/project-mark.ts:7-24` (`repoMark`) vs `src/components/left-sidebar/repo-mark.ts:10-27` (`repoMark`) | Duplicate avatar or folder mark with the same name | native `Avatar` (`host.d.ts:20817-20834`) for the image path (probe) | consolidate | `project-mark.ts` is imported by production (`native-sidebar-projects.ts:45`). `repo-mark.ts` is consumed only by `test/components/left-sidebar/repo-mark.test.ts:8`. `repo-mark.ts` is the config-correct copy; `project-mark.ts` hardcodes `#737373`, 14 and an asset path. |
| C49 | `src/components/agent-settings/parts.ts:54-77` (`badge`); `src/components/tasks/native-tasks.ts:434-447` (`taskNoFiveHourLimitBadge`) | Pill badge (h, px, radius, border, text) duplicated | None (no `Badge` export in pinned gpui-base) | consolidate | Two near-identical pills. |
| C50 | `src/components/workspace-settings/native-workspace-settings.ts:345-362` (count badge on IconButton) | Absolute-positioned count badge | None | keep custom (documented gap) | Positioned overlay; no native Badge. |
| C51 | Separators: `permission-menu.ts:260`; `entry-menu-view.ts:64-66`; `native-split-menu.ts:340-345`; `commit-form-view.ts:210-214`; `agent-config-view.ts:1235`; `native-workspace-settings.ts:436-440` | 1px divider | None (no `Separator` export) | keep custom (documented gap) | One-line `div`. Merging them would be cosmetic-only consolidation. |
| C52 | `src/components/bottom-status-bar/native-bottom-status-bar.ts:246-266` (`usageBar`, 5 segments) | Segmented usage meter | native `Progress` (`host.d.ts:20788`, track 20794, indicator 20799) | keep custom (documented gap) | Native Progress is one continuous track and indicator. No contract for N discrete segments in pinned types. |
| C53 | `src/components/agent-settings/page-view.ts:46-49` (`spinner`); `native-worktree-dialog.ts:434` (spinner frames); `native-bottom-ports.ts:239` (`.spin`) | Indeterminate spinner glyphs | None (`Progress` is determinate) | keep custom (documented gap) | No native Spinner export. |
| C54 | `src/components/header/native-tab-bar.ts` and `tab-item.ts` (tab strip; drag and drop in `src/composables/tab-drag/*`) | Tab strip | native `Tabs` / `Tab` (`host.d.ts:20776-20778`), unused | keep custom (gap unverified) | Pinned types do not give the Tabs signature. Drag-reorder and split-drop need a native probe. |
| C55 | `src/components/file-explorer/native-file-explorer.ts:1589` (`role("tree")`); `:1640-1660` (tree rows, role at 1653) | Tree | None (`Table` at 21040 only) | keep custom (documented gap) | No `Tree` export in pinned gpui-base. |

## Already reused (no action)

- `Button.new`: `native-agent-settings.ts:1960` (`button` helper), `page-view.ts:756` (`refreshButton`), `provider-view.ts:462` and `:474` (API-key reveal), `native-right-sidebar-header.ts:155`.
- `HoverCard.new`: `left-sidebar/tip.ts:74`, `native-new-tab-menu.ts:790`, `agent-launch/model-list.ts:69`, `agent-config-view.ts:1091`.
- `Link.new`: `agent-settings/views.ts:76,196`, `page-view.ts:410`, `native-agent-settings.ts:2550`, `agent-rail-view.ts:554`.
- `Popover.new`: `permission-menu.ts:349`.
- `Scrollbar.vertical`: 6 sites.
- `DialogButton` / `IconButton` consumers listed under C01 and C02.
- `Window.open_dialog`: `native-source-control.ts:397,524,732,774`.
- `.tooltip(text)`: native method used across the repo. No custom tooltip component found.

## Findings

1. Largest reuse gap: pinned gpui-base exports `Switch`, `Checkbox`, `Radio` / `RadioGroup`, `Toggle` / `ToggleGroup`, `Select`, `Collapsible`, `Avatar`, `Tabs` and `Progress`, but the repo constructs none of them. Roughly 20 custom switch, toggle, checkbox, radio and disclosure implementations (C27-C37) use div plus role. Every verdict in that group is `probe required` because native parity is NOT RUN.
2. `DialogButton` and `IconButton` are custom duplicates of native `Button`. Native `Button` is already used in 4 places. The path under AGENTS.md is native first: keep the two primitives as the stable API, rebuild their internals on native `Button` composition (C01, C02), and keep custom geometry only where the parity probe fails. The owner should confirm this path.
3. `IconButton` does not set native `.disabled()` and always attaches `on_click`; the test asserts that (`icon-button.test.ts:97-108`). Callers must guard the handler, as `header-controls.ts:106` already does, and chain `.disabled()` for the native state. This is the blocker for C05 only, not a defect in the other consumers.
4. Concrete accessibility gaps (no role or label): `confirmButton` (C21), `booleanOptionToggle` (C32), `checkboxGroup` (C35), `checkMark` rows (C37), commit-action disabled items (C44).
5. Duplicates inside the repo: three identical switch copies (C28); `repo-mark.ts` and `project-mark.ts` (C48), where `repo-mark.ts` is test-only; two pill badges (C49).
6. Name collision: `new-tab-menu` `iconButton` (C16) vs the `IconButton` primitive.
7. Two dialog mechanisms exist: `Window.open_dialog` (source control) and `openOverlay` with `kind: "dialog"` (confirm, context menu). Not a primitive duplicate, but an owner decision.
8. Out of scope but noted: `project-mark.ts` literals (`#737373`, 14, asset path) and `primitives/list-viewport.ts` constants sit outside `src/config`.

## Not verified

- No native parity was tested. Geometry, accessibility, behavior and lifecycle for every `probe required` row are NOT RUN, not PASSED.
- `types/herdr/host.d.ts` is generated by `src/tooling/herdr-types.ts`, which strips comments (`stripComments`). The upstream docs for Switch, Select, Collapsible, Tabs, Avatar and Toggle may exist but are not in the pinned file. The gap claims for those controls are therefore unverified here, not disproven. No upstream source was available locally to grep.
- No tests, `vp` lint, type check or build were run. This was a read-only audit.
- `docs/migration/audit-primitives-assets.md` is only a remote link in the task (commit `37fff98`) and was not read.
- Icon sizes are cited where read in code. Not every row was checked for pixel-exact geometry.
