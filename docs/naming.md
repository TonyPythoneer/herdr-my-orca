# Naming and UI discovery

[Binding rules](../AGENTS.md) · [Owner vocabulary #38](https://github.com/TonyPythoneer/herdr-my-orca/issues/38) · [Historical mappings](https://github.com/TonyPythoneer/herdr-my-orca/blob/3d7714190d393ed4079f4b0139b07d52f90eb137/docs/naming.md). Target names ≠ completed migration.

## Anatomy

Classify actual native behavior; no invented anatomy/framework. Execute a command: Button, IconButton, MenuItem; Choose one value: Select, RadioGroup; Choose multiple values: CheckboxGroup; Text input with value selection: Combobox; Anchored complex content: Popover; Grouped actions: Toolbar; Expandable content: CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel; Boolean track/thumb: SwitchRoot, SwitchTrack, SwitchThumb; Pressable state without track/thumb: Toggle, ToggleGroup; Context-dependent commands: ContextMenu; Short hover hint / rich content: Tooltip / HoverCard; Scrollable content: ScrollArea, Viewport, Scrollbar, Thumb.

## Runtime map

Canonical source owner → View role → stable layout ID. The roles below share the `orca` Mod. Layout references select them with `props.role`. The root terminal menu and pane header can also use their host-injected props. Locate sources and the shared output with `vp run discovery`.

- The header across the top (tabs, sidebar and right-sidebar toggles, window buttons, "Back to app") → `orca-header` → `tabs`; Commands: `orca.header--toggle-sidebar`, `orca.header--toggle-panel`, `orca.header--new-tab`, `orca.header--agent-settings`
- Left sidebar: search, Tasks row, Projects header → `orca-workspace-settings` → `sidebar-top`
- Left sidebar: the project / workspace list and the agent rail → `orca-sidebar-projects` → `projects`; "workspace", "space" and "worktree" are Herdr/Orca words for the rows in it
- Terminal pane title bar (split and close buttons) → `orca-pane-header` → pane `header` of `terminals`; A **pane** is one terminal; not the right sidebar
- Right sidebar (the whole column) → `orca-right-sidebar-header` draws the view switcher; `orca-header` owns its toggle → `panel`, `right-sidebar-header`, `right-sidebar-body`; The UI says "right sidebar"; the node ids still say `panel`
- Right sidebar › Explorer → `orca-files` → `files`
- Right sidebar › Agents (live agents and session history) → `orca-right-sidebar-agents` → `agent-sessions`; Not the Agent Settings page
- Right sidebar › Source Control → `orca-changes` → `changes`
- Right sidebar › Attached worktrees, PR Checks, Checks, Ports → `orca-right-sidebar-placeholders` → `workspaces`, `pr-checks`, `checks`, `ports`; Placeholders for tabs Herdr lacks; this Ports tab is **not** the bottom-bar Ports button
- Centre: Agent Settings page ("Global Agent Settings") and Model providers page → `orca-agent-settings` → `agent-settings`, `model-providers`; The bottom navigation's **Agents** button opens it. Data: `agent-manager.json`, `agent-config.json`
- Centre: Tasks page → `orca-tasks` → `tasks`
- Centre: Welcome page, Diff pane → `orca-welcome-page`, `orca-diff` → `landing`
- Bottom bar, leftmost buttons (Agents, Model providers, Stats, Tasks, Settings, Help) → `orca-bottom-navigation` → `status-footer`; Also runs the task scheduler (`scheduler.js`): only a block that is always on screen starts at launch
- Usage dialog (token stats of the enabled agents, opened by the bottom navigation's **Stats** button) → `orca-bottom-navigation` with `props.route` `usage-stats` → dialog overlay; Data: `usage-stats.json` and `usage-stats-claude-keys.tsv` in the app home, read from the agents' local logs
- Bottom bar: usage and core maintenance → `orca-bottom-status-bar` → `bottom-status-bar`
- Bottom bar: updates and app notice → `orca-bottom-attention` → `bottom-attention`
- Bottom bar: keep awake → `orca-bottom-keep-awake` → `bottom-keep-awake`
- Bottom bar: Resource Manager → `orca-bottom-resource-manager` → `bottom-resource-manager`
- Bottom bar: ports → `orca-status-ports` → `bottom-ports`
- Bottom bar: floating workspace toggle → `orca-bottom-floating-workspace` → `bottom-floating-workspace`
- Bottom bar: workspace cleanup progress → `orca-bottom-workspace-cleanup` → `bottom-workspace-cleanup`
- Bottom bar: Ports button and popover → `orca-status-ports` → `status-ports`
- Floating workspace (Ctrl+Alt+A) → `orca-floating-workspace` → float `float-workspace`
- Right-click menu → `orca-context-menu` → root `terminal_menu`
- `+` menu, Split Terminal menu → `orca-new-tab-menu`, `orca-split-menu` → popups
- Agent options flyout beside an agent row → `orca-agent-launch-options` → popup
- Dialogs: confirm, handoff, worktree → `orca-confirm`, `orca-handoff`, `orca-worktree` → popups

Agent Settings ≠ right-sidebar Agents ≠ left project agent shortcuts. Bottom Ports ≠ right-sidebar Ports placeholder. Preserve agent-config.json, agent-manager.json and persisted keys.

## Product-owned names

- Identifiers carry no product word. Product-owned names come from `APP_PREFIX` in `src/config/definitions/app.ts` (currently `orca`); display text uses `APP_NAME` (currently `Orca`). Do not add a second naming source.
- Physical Mod: `MOD__CORE_ID` derives from `APP_PREFIX`. Logical role IDs: `MOD__<NAME>_ID` in `src/config/definitions/mod-ids.ts` = `` `${APP_PREFIX}-<name>` `` (for example `MOD__AGENT_LAUNCH_OPTIONS_ID` = `orca-agent-launch-options`).
- Assets: `PRODUCT_ASSET__<ICON>_<SURFACE>_<EXT>` in `src/config/definitions/product-assets.ts` points into `mods/${APP_PREFIX}/assets/`. Source files in `src/assets/` are named `<icon>--<surface>.<ext>`.
- Layout and theme names: `${APP_PREFIX}` and `${APP_PREFIX}-dark` / `${APP_PREFIX}-light`.
- Host-fixed and persisted names (Herdr filenames, host command IDs, stable UI IDs, persisted keys) are not derived from the prefix; see [the delivery contract](source-driven-delivery-contract.md#static-naming-contract).

## Vocabulary

Legacy → approved target; context decides.

- Flyout → Agent Launch Options
- Rail → Agent Settings Sidebar
- Drawer / DrawerSpec → Sidebar Visibility Controller / Sidebar Visibility Config (both sidebars)
- Panel → Right Sidebar (when referring to that region)
- Pane → Pane / Terminal Pane when terminal-specific
- Avatar → Agent Logo Button for agent-specific outer logo button; later common agent/provider/global selectable container is Selectable Avatar. Internal Agent Logo Icon / Provider Logo Icon, not confused with container.
- Pill → Selection Indicator
- Tile → Agent Logo Highlight; shared component Avatar Highlight
- Mark → Location-specific Logo Icon (Tab Agent Logo Icon, Floating Workspace Agent Logo Icon, Status Bar Provider Logo Icon)
- Canvas → App Background (native theme key preserved)
- Fillet → Active Tab Bottom Curve
- Own Fills → Agents With Original Logo Colors
- Mono Mark → Theme-Tinted Program Logo
- Hit Area → Clickable Area
- Badge → Purpose-specific Badge (LiteLLM Enabled Badge etc.)
- Glyph → Location-specific Icon
- Tone → Status Color (Provider Health Status Color / Pull Request Status Color)
- Inset → Offset / Padding, depending on actual geometry
- Settle → Layout Stabilization Delay when describing animation waits; do not rename unrelated host tab.settle semantics
- Probe → Purpose-specific Check (Git Repository Check / Usage Reset Check)
- Rail Geometry → Agent Settings Sidebar Row Layout; calculateAgentRowLayout
- New Menu / New Session Menu → New Tab Menu
- Native Clock → Width Transition Driver, invisible width animation helper, not an icon
- Collapse / Expand → Collapse Icon / Expand Icon; toggle trigger as applicable
- Switch knob → Switch Thumb; Switch Track / Root
- ROW / FULL_ROWS / VISIBLE_ROWS → List Item / Fully Visible Item Count / Visible Item Count; Scroll Area / Viewport
- IconButton frame/glyph → Button Root / Icon
- Dock / Slot → Sticky Active Tab / Active Tab Position; stickySide, normalLeft, renderedLeft
- Cover / Slide Offset → Content Overlay / Translate X
- Status Lane → Status Indicator Column
- Lineage → Worktree Hierarchy
- Flush → Edge Aligned Card
- Pullback → Indentation Reduction
- Header Icon Slot → Group Header Icon Container
- Chrome / Surface / Popover / Overlay → Window Chrome / Component Surface / Anchored Popup / Overlay
- Strip / Crew / Footer / Landing / Float Workspace / Handoff → Tab Bar / Agent Group (verify orchestration semantics) / Bottom Navigation / Welcome Page / Floating Workspace / Agent Context Handoff
- Fit / Fallback → Visible Item Count where applicable / specify actual fallback purpose

Applied naming (T0016): Landing→Welcome Page (`syncWelcomePage`, `WELCOME_PAGE_ASSET_DIR`); Strip→`queryInputRow`; Tone→`PULL_REQUEST_STATUS_COLORS`; Cover→`CONTENT_OVERLAY_FADE_*`; Lineage→`WORKTREE_HIERARCHY_*`/`worktreeHierarchyDepth`; Tile→`AgentLogoButton`; Dock→`tabBarCanStickActiveTab`/`stickyActiveTab`/`stickySide`; Flush/Pullback→`EDGE_ALIGNED_CARD__*`, `indentationReduction`; Status Lane→`statusIndicatorColumnHot`; Glyph→icon (`*_ICON_SIZE_PX`, `IconButton` icon, `INSTALL_ACTION__ICON_FRAME_SIZE_PX`); Inset→Offset/Padding/Margin (`surfaceOffset`, `*__OFFSET_PX`, `horizontalMargin`, `INDENTED_COMMANDS`); Settle→Layout Stabilization Delay (`*_STABILIZATION_DELAY_MS`, `stabilizeRows`); Probe→Purpose-specific Check (`git-repository-check.ts`, `checkUsageResets`, `checkLocalUsage`, `*_CHECK_*`); Fallback→default/purpose (`defaultEffort`, `defaultValue`, `defaultPx`, `TAB_DRAG__LEFT_SIDEBAR_DEFAULT_WIDTH_PX`); Panel→Right Sidebar (`right-sidebar-motion.ts`, `right-sidebar-tool-gating.ts`, `right-sidebar-tool-views.ts`, `right-sidebar-restore.ts`, `visibilityControllers.rightSidebar`); Mark→Location-specific Logo Icon (`repositoryLogoIcon`, `status-bar-provider-logo-icons.ts`, `TASK_AGENT_LOGO_ICON_PATHS`) and git status codes (`statusCodes`); New Menu→`NewTabMenu`; Float Workspace→`FLOATING_WORKSPACE__*`; ROW→`DIFF_ROW_KIND`/`SETTINGS_ROW_KIND`; Chrome→`syncWindowChrome`; Flyout→`shared-agent-launch-options.test.ts`.

Documented exceptions (T0016): UI ID constants/values (T0017/T0018), canonical Mod IDs and asset names such as `orca-agent-launch-options`, `orca-bottom-navigation`, `orca-welcome-page` (T0020), the `"landing"` layout page id (T0019), persisted keys (`fallbackEffort` on cached model-catalog entries written by `persistModelCatalog`, `rail.order`, `panels`, `panel.openPx`, `workspace.panels`), host/native names (`tab.settle`, `inset_0()`, native `canvas` theme key, `DiscoveredAgent.tile` carried by `programs.json` and `src/types/herdr/host.d.ts`), the `toggle-panel` command id, genuine dialog/editor footers, `mark_resolved` resolution value and "Mark as read" verbs, `selectableAvatar` (approved target) and project image caching (`ensureAvatar`, `avatarFile`), purpose-named `*Badge` functions, `Collapsible`/`CollapsiblePanel` and `BOTTOM_PORTS__PANEL_*`/`NEW_TAB_MENU__PANEL_*` (other regions), strip verbs (`stripLeadingAgentTitleDecoration`), `measurePanel`/`measureSidebar` (keys of the header mod's `HeaderProps` input contract in `layout-types.ts`, which outside callers may supply), `FLOAT_WORKSPACE__*_ID` UI-ID imports (T0017/T0018), `*FALLBACK*` config constants whose names already state the fallback purpose (`BOTTOM_STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS`, `SIDEBAR_VISIBILITY__MEASURE_FALLBACK_DELAY_MS`, `PROVIDER_LOGO_ICON__*` initial text) per the Vocabulary rule "specify actual fallback purpose", test fixture names that mirror wire keys or test-only ids (`cliFallbacks`/`cli_fallbacks`, the `probe` id suffix in `agent-config-view.test.ts`), test-local `probes`/`probed` fixtures that record mocked check calls, and test-local `settle()` helpers that only drain pending promises and timers (they wait for async completion, not a layout stabilization delay).

## IDs

`src/config/definitions/ui-ids/`: `COMPONENT__PROPERTY_ID[_PREFIX]` → `scope--semantic-identifier[-stable-identity]`. Separate IDs per surface; inject at boundary; complete prefix + stable identity, never index/translated label/generic scopedId. Preserve external/persisted contracts. Run `vp run check:ui-ids`.
