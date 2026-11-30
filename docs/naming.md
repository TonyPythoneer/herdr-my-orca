# Semantic naming contract

The binding policy is in [AGENTS.md](../AGENTS.md). The target vocabulary is defined by [#38](https://github.com/TonyPythoneer/herdr-my-orca/issues/38). Existing legacy identifiers in the mapping below describe the current runtime, not permission to introduce new ones.

## Current source ownership

- `src/primitives/` owns business-agnostic UI and intrinsic interactions.
- `src/components/` owns product UI.
- `src/composables/` owns reusable stateful coordination.
- `src/services/` owns business operations and I/O.
- `src/config/` owns static settings and definitions.
- `src/tooling/` owns development and validation.

Static settings live in `src/config/ui-settings/`, `src/config/system-settings/`, or `src/config/definitions/`.
Run `vpx src/tooling/ui.ts find <term>` to locate a component or identifier. Run `where <id>` to find its canonical definition and consumers. Run `mod <name>` to find pages and associated tests. Run `config find <term>` to locate a static declaration.
Native TypeScript entry points stay beside their semantic owner as `native-<role>.ts`. Deployment mappings live in `src/build-entries.json`. Tests mirror source ownership under `test/`; delivered-only tests live under `test/delivered/`.

| Behavior                            | Preferred anatomy                                     |
| ----------------------------------- | ----------------------------------------------------- |
| Execute a command                   | Button, IconButton, MenuItem                          |
| Choose one value                    | Select, RadioGroup                                    |
| Choose multiple values              | CheckboxGroup                                         |
| Text input with value selection     | Combobox                                              |
| Anchored complex content            | Popover                                               |
| Grouped actions                     | Toolbar                                               |
| Expandable content                  | CollapsibleRoot, CollapsibleTrigger, CollapsiblePanel |
| Boolean track/thumb                 | SwitchRoot, SwitchTrack, SwitchThumb                  |
| Pressable state without track/thumb | Toggle, ToggleGroup                                   |
| Context-dependent commands          | ContextMenu                                           |
| Short hover hint / rich content     | Tooltip / HoverCard                                   |
| Scrollable content                  | ScrollArea, Viewport, Scrollbar, Thumb                |

Actual native behavior determines the name. Do not add a web dependency or claim unsupported anatomy. IDs: scope--semantic-identifier[-stable-target-identity], e.g. left-sidebar--search-worktrees-trigger, agent-settings--group-trigger-official. Native external IDs and persisted keys must be migrated deliberately. Use handleMouseDown for a raw event, onSelect for a callback and selectAgent for the domain action; distinguish isHovered from hoveredItemId and selectedModelId. Configuration uses COMPONENT__PROPERTY_UNIT. Preserve agent/provider logos; use verified native icons for equivalent generic controls.

## Legacy runtime location map

This map describes runtime mod names and layout node IDs. Use the UI discovery commands above to find current TypeScript sources. Mod names follow `orca-<screen area>-<what it draws>`. Layout node IDs are older and shorter; the third column maps them.

| What you see                                                                                       | Mod (`mods/…`)                                                                     | Layout node id                                        | Notes                                                                                                                   |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| The header across the top (tabs, sidebar and right-sidebar toggles, window buttons, "Back to app") | `orca-header`                                                                      | `tabs`                                                | Commands: `orca-header.toggle-sidebar`, `orca-header.toggle-panel`, `orca-header.new-tab`, `orca-header.agent-settings` |
| Left sidebar: search, Tasks row, Projects header                                                   | `orca-workspace-settings`                                                          | `sidebar-top`                                         |                                                                                                                         |
| Left sidebar: the project / workspace list and the agent rail                                      | `orca-sidebar-projects`                                                            | `projects`                                            | "workspace", "space" and "worktree" are Herdr/Orca words for the rows in it                                             |
| Terminal pane title bar (split and close buttons)                                                  | `orca-pane-header`                                                                 | pane `header` of `terminals`                          | A **pane** is one terminal; not the right sidebar                                                                       |
| Right sidebar (the whole column)                                                                   | `orca-right-sidebar-header` draws the view switcher; `orca-header` owns its toggle | `panel`, `right-sidebar-header`, `right-sidebar-body` | The UI says "right sidebar"; the node ids still say `panel`                                                             |
| Right sidebar › Explorer                                                                           | `orca-files`                                                                       | `files`                                               |                                                                                                                         |
| Right sidebar › Agents (live agents and session history)                                           | `orca-right-sidebar-agents`                                                        | `agent-sessions`                                      | Not the Agent Settings page                                                                                             |
| Right sidebar › Source Control                                                                     | `orca-changes`                                                                     | `changes`                                             |                                                                                                                         |
| Right sidebar › Attached worktrees, PR Checks, Checks, Ports                                       | `orca-right-sidebar-placeholders`                                                  | `workspaces`, `pr-checks`, `checks`, `ports`          | Placeholders for tabs Herdr lacks; this Ports tab is **not** the bottom-bar Ports button                                |
| Centre: Agent Settings page ("Global Agent Settings") and Model providers page                     | `orca-agent-settings`                                                              | `agent-settings`, `model-providers`                   | The bottom navigation's **Agents** button opens it. Data: `agent-manager.json`, `agent-config.json`                     |
| Centre: Tasks page                                                                                 | `orca-tasks`                                                                       | `tasks`                                               |                                                                                                                         |
| Centre: Welcome page, Diff pane                                                                    | `orca-landing`, `orca-diff`                                                        | `landing`                                             |                                                                                                                         |
| Bottom bar, leftmost buttons (Agents, Model providers, Tasks, Settings, Help)                      | `orca-status-footer`                                                               | `status-footer`                                       | Also runs the task scheduler (`scheduler.js`): only a block that is always on screen starts at launch                   |
| Bottom bar: usage, updates, float toggle                                                           | `orca-status-bar`                                                                  | `status-bar`                                          |                                                                                                                         |
| Bottom bar: Ports button and popover                                                               | `orca-status-ports`                                                                | `status-ports`                                        |                                                                                                                         |
| Floating workspace (Ctrl+Alt+A)                                                                    | `orca-float-workspace`                                                             | float `float-workspace`                               |                                                                                                                         |
| Right-click menu                                                                                   | `orca-context-menu`                                                                | root `terminal_menu`                                  |                                                                                                                         |
| `+` menu, Split Terminal menu                                                                      | `orca-tab-dropdown`, `orca-split-menu`                                             | popups                                                |                                                                                                                         |
| Agent options flyout beside an agent row                                                           | `orca-agent-flyout`                                                                | popup                                                 |                                                                                                                         |
| Dialogs: confirm, handoff, worktree                                                                | `orca-confirm`, `orca-handoff`, `orca-worktree`                                    | popups                                                |                                                                                                                         |

Three things the UI calls "Agents" or "Ports" are different on purpose; always say which one:

- **Agents button (bottom bar)** → Agent Settings page. **Agents tab (right sidebar)** → live agents and history. **Agent rail (left sidebar)** → the per-agent shortcuts in the projects list.
- **Ports button (bottom bar)** → `orca-status-ports`. **Ports tab (right sidebar)** → placeholder.

Stored data keeps its original names on purpose, so nothing the person saved is lost: `agent-config.json`, `agent-manager.json`, and the `localStorage` / shared keys such as `projects.saved.v1`.

| Legacy term                                                 | Approved name                                                                                                                                                                                                     | Status    |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Flyout                                                      | Agent Launch Options                                                                                                                                                                                              | (applied) |
| Rail                                                        | Agent Settings Sidebar                                                                                                                                                                                            | (applied) |
| Drawer / DrawerSpec                                         | Sidebar Visibility Controller / Sidebar Visibility Config (both sidebars)                                                                                                                                         | (applied) |
| Panel                                                       | Right Sidebar (when referring to that region)                                                                                                                                                                     | (applied) |
| Pane                                                        | Pane / Terminal Pane when terminal-specific                                                                                                                                                                       | (applied) |
| Avatar                                                      | Agent Logo Button for agent-specific outer logo button; later common agent/provider/global selectable container is Selectable Avatar. Internal Agent Logo Icon / Provider Logo Icon, not confused with container. | (applied) |
| Pill                                                        | Selection Indicator                                                                                                                                                                                               | (applied) |
| Tile                                                        | Agent Logo Highlight; shared component Avatar Highlight                                                                                                                                                           | (applied) |
| Mark                                                        | Location-specific Logo Icon (Tab Agent Logo Icon, Floating Workspace Agent Logo Icon, Status Bar Provider Logo Icon)                                                                                              | (applied) |
| Canvas                                                      | App Background (native theme key preserved)                                                                                                                                                                       | (applied) |
| Fillet                                                      | Active Tab Bottom Curve                                                                                                                                                                                           | (applied) |
| Own Fills                                                   | Agents With Original Logo Colors                                                                                                                                                                                  | (applied) |
| Mono Mark                                                   | Theme-Tinted Program Logo                                                                                                                                                                                         | (applied) |
| Hit Area                                                    | Clickable Area                                                                                                                                                                                                    | (applied) |
| Badge                                                       | Purpose-specific Badge (LiteLLM Enabled Badge etc.)                                                                                                                                                               | (applied) |
| Glyph                                                       | Location-specific Icon                                                                                                                                                                                            | (applied) |
| Tone                                                        | Status Color (Provider Health Status Color / Pull Request Status Color)                                                                                                                                           | (applied) |
| Inset                                                       | Offset / Padding, depending on actual geometry                                                                                                                                                                    | (applied) |
| Settle                                                      | Layout Stabilization Delay when describing animation waits; do not rename unrelated host tab.settle semantics                                                                                                     | (applied) |
| Probe                                                       | Purpose-specific Check (Git Repository Check / Usage Reset Check)                                                                                                                                                 | (applied) |
| Rail Geometry                                               | Agent Settings Sidebar Row Layout; calculateAgentRowLayout                                                                                                                                                        | (applied) |
| New Menu / New Session Menu                                 | New Tab Menu                                                                                                                                                                                                      | (applied) |
| Native Clock                                                | Width Transition Driver, invisible width animation helper, not an icon                                                                                                                                            | (applied) |
| Collapse / Expand                                           | Collapse Icon / Expand Icon; toggle trigger as applicable                                                                                                                                                         | (applied) |
| Switch knob                                                 | Switch Thumb; Switch Track / Root                                                                                                                                                                                 | (applied) |
| ROW / FULL_ROWS / VISIBLE_ROWS                              | List Item / Fully Visible Item Count / Visible Item Count; Scroll Area / Viewport                                                                                                                                 | (applied) |
| IconButton frame/glyph                                      | Button Root / Icon                                                                                                                                                                                                | (applied) |
| Dock / Slot                                                 | Sticky Active Tab / Active Tab Position; stickySide, normalLeft, renderedLeft                                                                                                                                     | (applied) |
| Cover / Slide Offset                                        | Content Overlay / Translate X                                                                                                                                                                                     | (applied) |
| Status Lane                                                 | Status Indicator Column                                                                                                                                                                                           | (applied) |
| Lineage                                                     | Worktree Hierarchy                                                                                                                                                                                                | (applied) |
| Flush                                                       | Edge Aligned Card                                                                                                                                                                                                 | (applied) |
| Pullback                                                    | Indentation Reduction                                                                                                                                                                                             | (applied) |
| Header Icon Slot                                            | Group Header Icon Container                                                                                                                                                                                       | (applied) |
| Chrome / Surface / Popover / Overlay                        | Window Chrome / Component Surface / Anchored Popup / Overlay                                                                                                                                                      | (applied) |
| Strip / Crew / Footer / Landing / Float Workspace / Handoff | Tab Bar / Agent Group (verify orchestration semantics) / Bottom Navigation / Welcome Page / Floating Workspace / Agent Context Handoff                                                                            | (applied) |
| Fit / Fallback                                              | Visible Item Count where applicable / specify actual fallback purpose                                                                                                                                             | (applied) |

## UI identifiers

- Static project-owned UI IDs live in `src/config/definitions/ui-ids/`, grouped by UI surface. Each is an exported complete string literal, named `COMPONENT__PROPERTY_ID`, or `COMPONENT__PROPERTY_ID_PREFIX` for a prefix.
- Values follow `scope--semantic-identifier[-stable-identity]`. Surfaces are different identities: `agent-launch-options--refresh-model-list-button` and `agent-settings--refresh-model-list-button` are both valid and are not duplicates.
- Shared components receive surface-specific definitions at the surface boundary. There is no generic `scopedId` helper.
- Dynamic IDs use a complete prefix plus a stable identity: `agent-launch-options--model-hover-card-trigger-{modelId}`. Never put the identity before the suffix.
- Array positions are never UI identities. A stable domain identity that happens to contain a number is valid.
- Static identities are defined statically. Only genuinely dynamic identities are resolved at runtime.
- Enforced by `pnpm check:ui-ids`, which runs `vpx src/tooling/ui-id-contract.ts --strict`.

## Historical naming record

下表是舊遷移提交留下的識別字重命名紀錄，不是目前的原始碼位置索引。請用上方的 UI discovery 指令查找現行來源。表中的歷史分支、提交、行號與舊檔案路徑不保證對應目前工作樹。§13 layout ID 與 §14 mod 目錄名稱的歷史決策見 [layout and mod migration plan](layout-mod-migration-plan.md)。

### §1：Agent settings view names（views.ts、provider-view.ts）

| 舊名                             | 新名                             | 位置                                             | 類別     | 狀態      |
| -------------------------------- | -------------------------------- | ------------------------------------------------ | -------- | --------- |
| `rowView`                        | `agentSettingsListItem`          | `src/components/agent-settings/views.ts`         | Function | (applied) |
| `rowTitle`                       | `agentCommandTitle`              | `src/components/agent-settings/views.ts`         | Function | (applied) |
| `editToggle`                     | `agentCommandEditorTrigger`      | `src/components/agent-settings/views.ts`         | Function | (applied) |
| `rowActions`                     | `agentSettingsItemActions`       | `src/components/agent-settings/views.ts`         | Function | (applied) |
| `editorView`                     | `agentCommandEditorForm`         | `src/components/agent-settings/views.ts`         | Function | (applied) |
| `editorFooter`                   | `agentCommandEditorActions`      | `src/components/agent-settings/views.ts`         | Function | (applied) |
| `uninstallSectionView`           | `agentUninstallSection`          | `src/components/agent-settings/views.ts`         | Function | (applied) |
| `UninstallConfirmationContent`   | `uninstallConfirmationContent`   | `src/components/agent-settings/views.ts`         | Function | (applied) |
| `UninstallProgressStatus`        | `uninstallProgressStatus`        | `src/components/agent-settings/views.ts`         | Function | (applied) |
| `AddModelProviderForm`           | `addModelProviderForm`           | `src/components/agent-settings/provider-view.ts` | Function | (applied) |
| `ModelProviderDetail`            | `modelProviderDetail`            | `src/components/agent-settings/provider-view.ts` | Function | (applied) |
| `ProviderModelList`              | `providerModelList`              | `src/components/agent-settings/provider-view.ts` | Function | (applied) |
| `ProviderEditorHeader`           | `providerIdentityHeader`         | `src/components/agent-settings/provider-view.ts` | Function | (applied) |
| `ProviderApiKeyField`            | `providerApiKeyField`            | `src/components/agent-settings/provider-view.ts` | Function | (applied) |
| `ToggleApiKeyVisibilityButton`   | `toggleApiKeyVisibilityButton`   | `src/components/agent-settings/provider-view.ts` | Function | (applied) |
| `ModelProviderConfigurationForm` | `modelProviderConfigurationForm` | `src/components/agent-settings/provider-view.ts` | Function | (applied) |
| `ProviderFormActions`            | `providerFormActions`            | `src/components/agent-settings/provider-view.ts` | Function | (applied) |

### §3/§4：orca-sidebar-projects（agent-rail-view.ts）

| 舊名                           | 新名                           | 位置                                             | 類別            | 狀態      |
| ------------------------------ | ------------------------------ | ------------------------------------------------ | --------------- | --------- |
| `railAction`                   | `agentAvailabilityAction`      | `src/components/left-sidebar/agent-rail-view.ts` | Function        | (applied) |
| `groupView`                    | `agentCategoryGroup`           | `src/components/left-sidebar/agent-rail-view.ts` | Function        | (applied) |
| `providerGroupView`            | `modelProviderGroup`           | `src/components/left-sidebar/agent-rail-view.ts` | Function        | (applied) |
| `AgentGroupCollapsibleTrigger` | `agentGroupCollapsibleTrigger` | `src/components/left-sidebar/agent-rail-view.ts` | Component       | (applied) |
| `AgentGroupCollapsible`        | `agentGroupCollapsible`        | `src/components/left-sidebar/agent-rail-view.ts` | Component       | (applied) |
| —                              | `agentGroupCollapsiblePanel`   | `src/components/left-sidebar/agent-rail-view.ts` | Component (new) | (applied) |

### §6：orca-changes（main.ts）

| 舊名                        | 新名                        | 位置                                                     | 類別     | 狀態      |
| --------------------------- | --------------------------- | -------------------------------------------------------- | -------- | --------- |
| `ChangeItemActionToolbar`   | `changeItemActionToolbar`   | `src/components/source-control/native-source-control.ts` | Function | (applied) |
| `CommitForm`                | `commitForm`                | `src/components/source-control/native-source-control.ts` | Method   | (applied) |
| `CommitActionGroup`         | `commitActionGroup`         | `src/components/source-control/native-source-control.ts` | Method   | (applied) |
| `CommitPrimaryActionButton` | `commitPrimaryActionButton` | `src/components/source-control/native-source-control.ts` | Method   | (applied) |
| `CommitActionsMenuTrigger`  | `commitActionsMenuTrigger`  | `src/components/source-control/native-source-control.ts` | Method   | (applied) |
| `CommitActionMenuList`      | `commitActionMenuList`      | `src/components/source-control/native-source-control.ts` | Method   | (applied) |

### §7：右側欄與 header

| 舊名                           | 新名                           | 位置                                                          | 類別           | 狀態      |
| ------------------------------ | ------------------------------ | ------------------------------------------------------------- | -------------- | --------- |
| `toolButton`                   | `sidebarViewTrigger`           | `src/components/right-sidebar/native-right-sidebar-header.ts` | Function       | (applied) |
| `toolGroup`                    | `sidebarViewSwitcher`          | `src/components/right-sidebar/native-right-sidebar-header.ts` | Function       | (applied) |
| `AgentSessionScopeToggleGroup` | `agentSessionScopeToggleGroup` | `src/components/right-sidebar/native-right-sidebar-agents.ts` | Method         | (applied) |
| `trackViewport`                | `tabBarList`                   | `src/components/header/header-controls.ts`                    | Function       | (applied) |
| —                              | `tabBarViewport`               | `src/components/header/header-controls.ts`                    | Function (new) | (applied) |
| `winButton`                    | `windowControlButton`          | `src/components/header/header-controls.ts`                    | Function       | (applied) |
| `stop`                         | `handleMouseDown`              | `src/components/header/tab-item.ts`                           | Function       | (applied) |
| `edgeFillet`                   | `activeTabBottomCurve`         | `src/components/header/header-controls.ts`                    | Function       | (applied) |
| `Landing`                      | `WelcomePage`                  | `src/components/welcome-page/native-welcome-page.ts`          | Component      | (applied) |
| `LandingTheme`                 | `WelcomePageTheme`             | `src/components/welcome-page/native-welcome-page.ts`          | Type           | (applied) |
| `landingTheme`                 | `welcomePageTheme`             | `src/components/welcome-page/native-welcome-page.ts`          | Function       | (applied) |
| `canvas`                       | `appBackground`                | `src/components/welcome-page/native-welcome-page.ts`          | State property | (applied) |

### §8：Tasks 與狀態控制

| 舊名                | 新名                  | 位置                                                             | 類別         | 狀態      |
| ------------------- | --------------------- | ---------------------------------------------------------------- | ------------ | --------- |
| `TaskEnabledToggle` | `taskEnabledToggle`   | `src/components/tasks/native-tasks.ts`                           | Method       | (applied) |
| `TaskDisabledBadge` | `taskDisabledBadge`   | `src/components/tasks/native-tasks.ts`                           | Method       | (applied) |
| `mark`              | `taskAgentLogoIcon`   | `src/components/tasks/native-tasks.ts`                           | Method       | (applied) |
| —                   | `taskScheduleIcon`    | `src/components/tasks/native-tasks.ts`                           | Method (new) | (applied) |
| `emptyRow`          | `emptyStateAction`    | `src/components/floating-workspace/native-floating-workspace.ts` | Function     | (applied) |
| `listBar`           | `agentListHeader`     | `src/components/floating-workspace/native-floating-workspace.ts` | Function     | (applied) |
| `keyCap`            | `keyboardShortcutKey` | `src/components/welcome-page/native-welcome-page.ts`             | Function     | (applied) |

### §9：對話框 DialogDescription

| 舊名         | 新名                | 位置                                       | 類別     | 狀態      |
| ------------ | ------------------- | ------------------------------------------ | -------- | --------- |
| `dialogBody` | `dialogDescription` | `src/components/dialogs/native-confirm.ts` | Function | (applied) |

### §16：agent-config-view 方法（src/components/agent-launch/agent-config-view.ts）

| 舊名                | 新名                                 | 位置                                               | 類別     | 狀態      |
| ------------------- | ------------------------------------ | -------------------------------------------------- | -------- | --------- |
| `loadSaved`         | `loadSavedConfiguration`             | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `applySaved`        | `applySavedConfiguration`            | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `paintCached`       | `applyCachedModelCatalog`            | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `pickSaved`         | `restoreSavedModelSelection`         | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `saveCatalog`       | `persistModelCatalog`                | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `persist`           | `enqueueConfigurationWrite`          | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `settingsWriteBase` | `readConfigurationWriteBase`         | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `remember`          | `persistModelSelectionAndVisibility` | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `rememberGroup`     | `persistModelGroupSelection`         | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `rememberPreset`    | `persistLaunchPreset`                | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `setValue`          | `setLaunchOptionValue`               | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `toggleItem`        | `toggleCheckboxOption`               | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `setAllItems`       | `setAllCheckboxOptions`              | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `saveEditor`        | `saveOptionEditor`                   | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `resetPreset`       | `resetLaunchDefaults`                | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `loadStyles`        | `loadOutputStyles`                   | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `openStyleFile`     | `openOutputStyleFile`                | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `createStyle`       | `createOutputStyle`                  | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `cancelNaming`      | `cancelOutputStyleCreation`          | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `pickChoice`        | `selectOptionChoice`                 | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `toggleHidden`      | `toggleModelVisibility`              | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `buildLaunch`       | `buildAgentLaunchCommand`            | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `readEditors`       | `readAndValidateOptionEditors`       | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `expandItems`       | `resolveSelectedOptionExpansions`    | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `modelRow`          | `modelSelectionItem`                 | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |
| `previewGeneration` | `commandPreviewGeneration`           | `src/components/agent-launch/agent-config-view.ts` | Property | (applied) |
| `selectControl`     | `renderOptionField`                  | `src/components/agent-launch/agent-config-view.ts` | Method   | (applied) |

### §21：Agent group（與 §3/§4 共用 agent-rail-view.ts）

已在 §3/§4 表中列出：`railAction`、`groupView`、`providerGroupView`、`AgentGroupCollapsibleTrigger`、`AgentGroupCollapsible`、`agentGroupCollapsiblePanel`。

### §32：Bottom Navigation（native-bottom-navigation.ts）

| 舊名              | 新名                         | 位置                                                           | 類別      | 狀態      |
| ----------------- | ---------------------------- | -------------------------------------------------------------- | --------- | --------- |
| `WorkspaceChrome` | `BottomNavigation`           | `src/components/bottom-navigation/native-bottom-navigation.ts` | Component | (applied) |
| `FooterTheme`     | `BottomNavigationTheme`      | `src/components/bottom-navigation/native-bottom-navigation.ts` | Type      | (applied) |
| `footer()`        | `bottomNavigation()`         | `src/components/bottom-navigation/native-bottom-navigation.ts` | Method    | (applied) |
| `footerBar`       | `bottomNavigationBar`        | `src/components/bottom-navigation/native-bottom-navigation.ts` | Variable  | (applied) |
| `FOOTER_ICON_DIR` | `BOTTOM_NAVIGATION_ICON_DIR` | `src/components/bottom-navigation/native-bottom-navigation.ts` | Constant  | (applied) |

### §31：具名 handler（handleClick、handleMouseDown、onActivate）

| 舊名                   | 新名                      | 位置                                                                                 | 類別         | 狀態      |
| ---------------------- | ------------------------- | ------------------------------------------------------------------------------------ | ------------ | --------- |
| `onClick` (parameter)  | `onActivate` (parameter)  | `src/primitives/icon-button.ts` (`frame`)                                            | Parameter    | (applied) |
| `onClick` (parameter)  | `onActivate` (parameter)  | `src/primitives/dialog-button.ts` (`DialogButton`)                                   | Parameter    | (applied) |
| `onClick` (parameter)  | `handleClick` (parameter) | `src/components/dialogs/native-confirm.ts` (`confirmButton`)                         | Parameter    | (applied) |
| `onClick` (parameter)  | `handleClick` (parameter) | `src/components/floating-workspace/native-floating-workspace.ts` (`EmptyRowOptions`) | Parameter    | (applied) |
| `onClick:` (inline)    | `onActivate:` (inline)    | `src/components/header/header-controls.ts`                                           | Handler prop | (applied) |
| `onClick:` (inline)    | `onActivate:` (inline)    | `src/components/header/close-dialog.ts`                                              | Handler prop | (applied) |
| `onClick:` (inline)    | `onActivate:` (inline)    | `src/components/header/tab-item.ts`                                                  | Handler prop | (applied) |
| `onClick:` (inline)    | `onActivate:` (inline)    | `src/components/bottom-navigation/native-bottom-navigation.ts`                       | Handler prop | (applied) |
| `onClick:` (inline)    | `onActivate:` (inline)    | `src/components/bottom-ports/native-bottom-ports.ts`                                 | Handler prop | (applied) |
| `onClick:` (inline)    | `onActivate:` (inline)    | `src/components/welcome-page/native-welcome-page.ts`                                 | Handler prop | (applied) |
| `onClick` (type field) | `onActivate` (type field) | `src/primitives/icon-button.ts` (`IconButtonOptions`)                                | Type field   | (applied) |
| `onClick` (type field) | `onActivate` (type field) | `src/primitives/dialog-button.ts` (`DialogButtonOptions`)                            | Type field   | (applied) |

### 已確認的名稱（Applied names）

下列名稱來自 `docs/naming.md` 的 Approved name 表，皆為 `(applied)`，已獲使用者確認並納入正式命名契約：

| #     | Legacy term                                                 | Approved name                                                                                         | Status    |
| ----- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | --------- |
| E6-1  | Flyout                                                      | Agent Launch Options                                                                                  | (applied) |
| E6-2  | Rail                                                        | Agent Settings Sidebar                                                                                | (applied) |
| E6-3  | Drawer / DrawerSpec                                         | Sidebar Visibility Controller / Sidebar Visibility Config                                             | (applied) |
| E6-4  | Panel                                                       | Right Sidebar                                                                                         | (applied) |
| E6-5  | Pane                                                        | Pane / Terminal Pane                                                                                  | (applied) |
| E6-6  | Avatar                                                      | Agent Logo Button / Selectable Avatar                                                                 | (applied) |
| E6-7  | Pill                                                        | Selection Indicator                                                                                   | (applied) |
| E6-8  | Tile                                                        | Agent Logo Highlight / Avatar Highlight                                                               | (applied) |
| E6-9  | Mark                                                        | Location-specific Logo Icon                                                                           | (applied) |
| E6-10 | Canvas                                                      | App Background                                                                                        | (applied) |
| E6-11 | Fillet                                                      | Active Tab Bottom Curve                                                                               | (applied) |
| E6-12 | Hit Area                                                    | Clickable Area                                                                                        | (applied) |
| E6-13 | Dock / Slot                                                 | Sticky Active Tab / Active Tab Position                                                               | (applied) |
| E6-14 | Strip / Crew / Footer / Landing / Float Workspace / Handoff | Tab Bar / Agent Group / Bottom Navigation / Welcome Page / Floating Workspace / Agent Context Handoff | (applied) |

§13 layout id 與 §14 mod 目錄名稱亦為 `(applied)`，詳見 docs/layout-mod-migration-plan.md。
