# Native primitive, icon and mouse event inventory

Source-derived counts, measured with `grep` at commit HEAD on `refactor/ai-first-ui-architecture`. Re-measure after changes; these are not targets.

## Event handler usage

| Handler                     | src TS | legacy mods JS |
| --------------------------- | -----: | -------------: |
| `.on_click(`                |     86 |            151 |
| `.on_mouse_down(`           |     25 |             32 |
| `.on_hover(`                |     18 |             25 |
| `.on_key_down(`             |     17 |             25 |
| `.on_mouse_move(`           |      9 |             11 |
| `.on_mouse_up(`             |      6 |             11 |
| `.on_size_change(`          |      5 |              7 |
| `.on_scroll_wheel(`         |      5 |              7 |
| `.on_mouse_down_out(`       |      3 |              4 |
| `.on_open_change(`          |      1 |              1 |
| `.on_key_up(`               |      1 |              1 |
| `.on_item_click(`           |      0 |              1 |
| `.on_item_secondary_click(` |      0 |              1 |

Named raw handlers in src TS (AGENTS.md contract: `handleClick`, `handleMouseDown`, `handleHoverChange`):

- `handleClick` 11, `handleMouseDown` 10, `handleMouseDownOut` 2, `handleKeyDown` 2
- Sidebar drag: `handleSidebarDragStart` 2, `handleSidebarDragMove` 3, `handleSidebarDragEnd` 3
- Editor keys: `handleEditorEscapeKey` 3, `handleEditorSubmitKey` 2

Gap: `handleHoverChange` is not used anywhere in src. Hover is still wired with `.on_hover(` (18 in TS).

## Shared primitives

`src/primitives/`: `dialog-button.ts`, `icon-button.ts`, `list-viewport.ts`, `select.ts`, `selection-ui.ts`, `theme-color.ts`.

Duplicated copies in `mods/` (generated per mod by the managed-output manifest, because a mod cannot import another mod):

- `icon-button.js`: 7 copies, all byte-identical (`orca-agent-settings`, `orca-float-workspace`, `orca-header`, `orca-pane-header`, `orca-status-footer`, `orca-status-ports`, `orca-workspace-settings`).
- `dialog-button.js`: 4 copies, all byte-identical (`orca-changes`, `orca-handoff`, `orca-header`, `orca-tasks`).

The copies are generated, so the duplication is a build-design cost, not a hand-edit risk. Owner decision needed on whether this stays.

## Icons

- 190 SVG files in `mods/orca-assets/`.
- Many icon names are suffixed per mod (`chevron-down--orca-agent-settings.svg`, `close--orca-pane-header.svg`). These are per-surface identities, not duplicates, under the naming rule that different surfaces are different identities.
- No inline `<path>` / `viewBox` icon drawing was found in `src/`. Icons come from the SVG assets only.

## Legacy callback rename (regression reference)

Commit `376d191` renamed the `IconButton` / `DialogButton` option `onClick` to `onActivate`. Legacy callers were fixed in `e01b349`. Any future rename of a primitive option must update the legacy `mods/**/*.js` callers in the same commit, then pass `herdr-app check` for each affected `mods/<mod>/main.js`.

## Not measured here

- Native hit-testing, pointer behavior and visual output need an unlocked desktop and `herdr-app` interaction (`open`, `click`, `shot`). Not run.
