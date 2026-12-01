# T0014 remaining source audit

Scope: canonical runtime TypeScript under `src/{primitives,components,composables,services,config}` (301 files; `src/tooling` is development tooling and excluded). Base `63993c62`, final candidate on branch `epic/2026-11-30-ai-first-architecture/0014-remaining-source-audit`.

## Method

- Inventory and per-file scan: every runtime file was scanned by one script; the result is the appendix, one row per file with a non-zero value.
- Dependency direction: `pnpm run check:architecture` plus the same script's import check (type-only imports included, which the architecture check ignores).
- Rendering in services/composables: builder calls (`div`, `svg`, `image`, `h_flex`, `v_flex`) per file.
- Embedded I/O and host dispatch in views: `exec`/`readTextFile`/`writeTextFile`/`fetch`, and `run`/`setShared`/`watchFolder`/`hc`/`notify`/`openOverlay`/`closeOverlay`.
- Static configuration: numeric layout literals and hex colors per file.
- Duplicates: function names defined in more than one runtime file, then bodies compared.
- Wrappers: scan for functions whose body only forwards its parameters.
- Legacy naming: `grep -rniE 'crew|footer|landing|lineage|flush|pullback|fillet|\bstrip\b|chrome|float[-_ ]?workspace|orca-float' src`, every hit classified.
- Delivery: every relative import in `mods/*/*.js` checked with `test -f`; `build-orca-ui --check`; `pack-delivery`; `verify-output --delivery`.

## Rule for host calls in views

A component may dispatch one host command or overlay from an event handler without branching (`run`, `openOverlay`, `closeOverlay`, `notify`). Anything that branches on domain state, composes several commands, reads or writes shared keys, or runs a process belongs in a service or composable. The first 228 host calls in components were counted; sites matching the second half of the rule were moved (see Fixes). T0013's `focusPane`, `splitPane` and `closePaneOrTab` stay as services because `closePaneOrTab` branches and all three own the pane command identifiers.

## Findings

| Category                                   | Result                                | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------ | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Business operations embedded in rendering  | Found, fixed except injected adapters | Before: `native-sidebar-projects.ts` 11 `exec`, `native-file-explorer.ts` 19, `native-agent-handoff.ts` 2, `native-right-sidebar-header.ts` 1. After: 6 calls remain in components, all host file adapters passed into services (see Retained).                                                                                                                                                                                                                                                                                                                                                    |
| Rendering inside services or composables   | None                                  | Builder calls in `src/services` and `src/composables`: 0 in every file. The 10 files that import `gpui-kit` import only `Context`, `AsyncContext` or `Task` types.                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Product-specific logic inside primitives   | None                                  | `src/primitives` (6 files) imports no components, services or composables.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Static configuration inside implementation | Found, deferred to T0015              | See Layout and Hex columns; the largest are `file-explorer/native-file-explorer.ts`, `agent-settings/page-view.ts`, `agent-launch/agent-config-view.ts`, `left-sidebar/native-sidebar-projects.ts`.                                                                                                                                                                                                                                                                                                                                                                                                |
| Duplicate business implementations         | Found, justified                      | `sharedAsset` x16 (per-mod delivered asset path map), `fade` x3 and `tint` x4 (different clamping and alpha semantics), `tabLabel` in the context menu versus `services/tabs/tab-label.ts` (different behavior). The git read options array now has one owner (`services/source-control/git-read-options.ts`, shared to `orca-files` and `orca-right-sidebar-header`); `services/source-control/git-options.ts` (`orca-changes` build entry) and the status command in `git-identity.ts` use different option sets and stay separate, and merging them needs shared-manifest rows per mod (T0024). |
| Unnecessary wrappers                       | None                                  | One forwarding function: `isPresent` in `composables/bottom-status-bar/worktree-follow.ts`, a type guard.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Incorrect dependency direction             | Found, fixed                          | Six files imported types from `components/header/types.ts` (five composables and `services/desktop/window-state.ts`). `LayoutNode`, `WindowState`, `ConfirmClose`, `HeaderProps`, `Flag` and `Point` now live in `services/desktop/layout-types.ts`; the header components import them from there. A reverse import (`services/projects/git-identity.ts` from `components/left-sidebar/sidebar-projects-types.ts`) was avoided by defining `Review` in the service.                                                                                                                                |
| Legacy naming                              | Found, deferred to T0016              | `FLOAT_WORKSPACE__*` constants in `config/ui-settings/floating-workspace-layout.ts` (many) and `config/definitions/ui-ids/float-workspace-ids.ts`; `WORKTREE_DIALOG__FOOTER_GAP_PX`; the `"landing"` route string in `composables/agent-settings/agent-settings-route.ts`; legacy mod ids `orca-landing`, `orca-float-workspace`, `orca-status-footer` in `src/build-entries.json` (external mod ids, compatibility preserved per `docs/persisted-state-compatibility.md`). Terms such as "handoff" and "floating-workspace" in file names are the current names.                                  |

## Delivery finding

New single-mod service modules are not inlined by `vp pack`: the generated `main.js` imported `./services/.../*.js`, which no manifest wrote, and `build-orca-ui --check` and `pack-delivery` did not notice. Each new service now has a shared-manifest row with an output in its consuming mod, and a scan of every relative import in `mods/*/*.js` reports one missing file: `mods/orca-sidebar-projects/left-sidebar-agents.js` imports `./agent-rail-view.js` (hand-written legacy JS from T0008, unmapped; hand edits are out of scope under #37).

T0013 regression found while running `verify-output --delivery`: after the ports refactor, `main.js` no longer imported `clip.js` (the service did), so the status-ports delivery invariant failed. The same defect was fixed on the target in `16a80d70` (the view imports `copyText` again), so this task leaves `verify-output.ts` unchanged.

## Fixes applied

- `native-sidebar-projects.ts`: every git, gh, test and opener command moved to `services/projects/git-identity.ts`.
- `native-file-explorer.ts`: git decorations, workspace path listing, text search, clipboard copy, open-with and directory listing moved to `services/files/{workspace-files,open-in-apps,directory-listing}.ts`.
- `native-agent-handoff.ts` and `native-right-sidebar-header.ts`: git probes moved to `services/agent-handoff/fork-tab-name.ts` and `services/source-control/work-tree-probe.ts`.
- Layout types moved to `services/desktop/layout-types.ts`.
- Tests added: `test/services/projects/git-identity.test.ts`, `test/services/files/{workspace-files,open-in-apps,directory-listing}.test.ts`.

## Retained with justification

- `native-file-explorer.ts` `writeTextFile` (2 sites) and `readTextFile` (2 sites), `fileShellExec`, and `native-tab-bar.ts` `writeTextFile`: host adapters injected into services (`writeEditorFile`, `queueSave`, `SidebarVisibilityEnv.write`); the draft arbitration around `readTextFile` in `readPreview` is view state. Moving them would add rename-only wrappers.
- Static literals, legacy names and duplicated helpers: routed to T0015, T0016 and T0024 above.

## Appendix: per-file results

Columns: IO = `exec`/`readTextFile`/`writeTextFile`/`fetch` calls; Host = `run`/`setShared`/`watchFolder`/`hc`/`notify`/overlay calls; Render = builder calls (`div`, `svg`, `image`, `h_flex`, `v_flex`); Layout = numeric layout literals; Hex = hex color literals; Legacy = hits for legacy terms; Direction = layer violation. Generated by the scan in Method on the final candidate; only files with a non-zero value are listed, every other runtime file scored zero in every column.

| File                                                          | IO  | Host | Render | Layout | Hex | Legacy | Direction |
| ------------------------------------------------------------- | --- | ---- | ------ | ------ | --- | ------ | --------- |
| components/agent-handoff/native-agent-handoff.ts              | 0   | 8    | 24     | 32     | 0   | 2      | -         |
| components/agent-launch/agent-config-view.ts                  | 0   | 21   | 63     | 97     | 0   | 0      | -         |
| components/agent-launch/command-preview.ts                    | 0   | 0    | 6      | 6      | 0   | 0      | -         |
| components/agent-launch/hover-card-popup.ts                   | 0   | 0    | 5      | 10     | 3   | 0      | -         |
| components/agent-launch/model-list.ts                         | 0   | 0    | 5      | 6      | 0   | 0      | -         |
| components/agent-launch/model-selection-item.ts               | 0   | 0    | 3      | 4      | 0   | 0      | -         |
| components/agent-launch/option-editor.ts                      | 0   | 0    | 10     | 15     | 7   | 0      | -         |
| components/agent-launch/option-toggles.ts                     | 0   | 0    | 6      | 0      | 0   | 0      | -         |
| components/agent-launch/provider-list.ts                      | 0   | 0    | 10     | 15     | 0   | 0      | -         |
| components/agent-settings/native-agent-settings.ts            | 0   | 9    | 38     | 51     | 1   | 2      | -         |
| components/agent-settings/page-view.ts                        | 0   | 0    | 85     | 110    | 3   | 0      | -         |
| components/agent-settings/parts.ts                            | 0   | 0    | 14     | 3      | 0   | 0      | -         |
| components/agent-settings/permission-menu.ts                  | 0   | 0    | 21     | 27     | 2   | 0      | -         |
| components/agent-settings/provider-view.ts                    | 0   | 0    | 49     | 70     | 1   | 0      | -         |
| components/agent-settings/views.ts                            | 0   | 0    | 30     | 54     | 4   | 9      | -         |
| components/bottom-navigation/native-bottom-navigation.ts      | 0   | 4    | 4      | 1      | 0   | 1      | -         |
| components/bottom-ports/native-bottom-ports.ts                | 0   | 6    | 33     | 6      | 0   | 0      | -         |
| components/bottom-status-bar/native-bottom-status-bar.ts      | 0   | 2    | 31     | 2      | 0   | 4      | -         |
| components/context-menu/native-context-menu.ts                | 0   | 5    | 15     | 4      | 0   | 0      | -         |
| components/dialogs/native-confirm.ts                          | 0   | 4    | 7      | 2      | 0   | 0      | -         |
| components/diff/diff-body.ts                                  | 0   | 0    | 9      | 2      | 0   | 0      | -         |
| components/diff/native-diff.ts                                | 0   | 1    | 10     | 20     | 0   | 0      | -         |
| components/file-explorer/native-file-explorer.ts              | 5   | 28   | 87     | 161    | 8   | 3      | -         |
| components/floating-workspace/native-floating-workspace.ts    | 0   | 5    | 34     | 9      | 1   | 131    | -         |
| components/header/close-dialog.ts                             | 0   | 4    | 12     | 14     | 4   | 2      | -         |
| components/header/header-controls.ts                          | 0   | 5    | 18     | 27     | 4   | 0      | -         |
| components/header/native-tab-bar.ts                           | 1   | 31   | 14     | 15     | 3   | 14     | -         |
| components/header/tab-item.ts                                 | 0   | 3    | 23     | 30     | 5   | 6      | -         |
| components/header/types.ts                                    | 0   | 0    | 0      | 0      | 0   | 1      | -         |
| components/left-sidebar/agent-list-host.ts                    | 0   | 2    | 0      | 0      | 0   | 0      | -         |
| components/left-sidebar/agent-list-view.ts                    | 0   | 0    | 49     | 28     | 0   | 0      | -         |
| components/left-sidebar/focus.ts                              | 0   | 10   | 1      | 0      | 0   | 0      | -         |
| components/left-sidebar/indentation.ts                        | 0   | 0    | 0      | 0      | 0   | 29     | -         |
| components/left-sidebar/native-sidebar-projects.ts            | 0   | 20   | 53     | 81     | 11  | 5      | -         |
| components/left-sidebar/project-mark.ts                       | 0   | 0    | 3      | 2      | 1   | 0      | -         |
| components/left-sidebar/repo-mark.ts                          | 0   | 0    | 3      | 1      | 0   | 0      | -         |
| components/left-sidebar/sidebar-projects-types.ts             | 0   | 1    | 0      | 0      | 0   | 1      | -         |
| components/left-sidebar/status.ts                             | 0   | 0    | 7      | 1      | 4   | 0      | -         |
| components/left-sidebar/tip.ts                                | 0   | 0    | 5      | 6      | 0   | 2      | -         |
| components/left-sidebar/workspace-card.ts                     | 0   | 6    | 39     | 64     | 16  | 5      | -         |
| components/logo-icon.ts                                       | 0   | 0    | 3      | 0      | 0   | 0      | -         |
| components/new-tab-menu/native-new-tab-menu.ts                | 0   | 11   | 32     | 4      | 6   | 0      | -         |
| components/pane-header/agent-group-card.ts                    | 0   | 0    | 16     | 1      | 0   | 0      | -         |
| components/pane-header/native-pane-header.ts                  | 0   | 6    | 19     | 0      | 16  | 0      | -         |
| components/pane-header/status.ts                              | 0   | 0    | 6      | 0      | 4   | 0      | -         |
| components/right-sidebar/native-right-sidebar-agents.ts       | 0   | 0    | 52     | 20     | 1   | 0      | -         |
| components/right-sidebar/native-right-sidebar-header.ts       | 0   | 3    | 3      | 9      | 1   | 0      | -         |
| components/right-sidebar/native-right-sidebar-placeholders.ts | 0   | 0    | 5      | 5      | 0   | 0      | -         |
| components/right-sidebar/panel-motion.ts                      | 0   | 0    | 3      | 0      | 0   | 0      | -         |
| components/source-control/change-list-view.ts                 | 0   | 1    | 35     | 51     | 0   | 1      | -         |
| components/source-control/commit-form-view.ts                 | 0   | 0    | 12     | 0      | 0   | 0      | -         |
| components/source-control/create-pr-dialog.ts                 | 0   | 0    | 5      | 6      | 0   | 0      | -         |
| components/source-control/dialog-shell.ts                     | 0   | 0    | 2      | 3      | 0   | 0      | -         |
| components/source-control/entry-menu-view.ts                  | 0   | 2    | 7      | 9      | 0   | 0      | -         |
| components/source-control/native-source-control.ts            | 0   | 7    | 9      | 12     | 0   | 0      | -         |
| components/split-menu/native-split-menu.ts                    | 0   | 10   | 10     | 2      | 2   | 0      | -         |
| components/tasks/native-tasks.ts                              | 0   | 1    | 43     | 4      | 1   | 0      | -         |
| components/welcome-page/native-welcome-page.ts                | 0   | 2    | 17     | 1      | 6   | 7      | -         |
| components/workspace-settings/native-workspace-settings.ts    | 0   | 6    | 25     | 3      | 6   | 0      | -         |
| components/worktree-dialog/native-worktree-dialog.ts          | 0   | 4    | 34     | 3      | 0   | 9      | -         |
| composables/agent-settings/agent-settings-route.ts            | 0   | 0    | 0      | 0      | 0   | 2      | -         |
| composables/bottom-navigation/scheduler.ts                    | 4   | 3    | 0      | 0      | 0   | 0      | -         |
| composables/pane-header/pane-drag.ts                          | 0   | 3    | 0      | 0      | 0   | 0      | -         |
| composables/tab-drag/tab-drop.ts                              | 1   | 9    | 0      | 0      | 0   | 0      | -         |
| config/definitions/mod-ids.ts                                 | 0   | 0    | 0      | 0      | 0   | 6      | -         |
| config/definitions/ui-ids/float-workspace-ids.ts              | 0   | 0    | 0      | 0      | 0   | 8      | -         |
| config/system-settings/floating-workspace.ts                  | 0   | 0    | 0      | 0      | 0   | 1      | -         |
| config/system-settings/task-policy.ts                         | 0   | 0    | 0      | 0      | 0   | 1      | -         |
| config/ui-settings/agent-launch-options.ts                    | 0   | 0    | 0      | 0      | 2   | 0      | -         |
| config/ui-settings/bottom-status-bar-layout.ts                | 0   | 0    | 0      | 0      | 4   | 0      | -         |
| config/ui-settings/context-menu.ts                            | 0   | 0    | 0      | 0      | 2   | 0      | -         |
| config/ui-settings/floating-workspace-layout.ts               | 0   | 0    | 0      | 0      | 0   | 53     | -         |
| config/ui-settings/repo-mark.ts                               | 0   | 0    | 0      | 0      | 1   | 0      | -         |
| config/ui-settings/source-control-status-colors.ts            | 0   | 0    | 0      | 0      | 9   | 0      | -         |
| config/ui-settings/worktree-dialog.ts                         | 0   | 0    | 0      | 0      | 0   | 1      | -         |
| primitives/dialog-button.ts                                   | 0   | 0    | 1      | 0      | 0   | 0      | -         |
| primitives/select.ts                                          | 0   | 0    | 12     | 2      | 0   | 0      | -         |
| primitives/selection-ui.ts                                    | 0   | 0    | 4      | 0      | 0   | 0      | -         |
| services/agent-discovery/catalog.ts                           | 1   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-handoff/fork-tab-name.ts                       | 2   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-launch/agent-configuration.ts                  | 9   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-launch/agent-launch.ts                         | 0   | 1    | 0      | 0      | 0   | 0      | -         |
| services/agent-launch/manager-config.ts                       | 2   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-launch/model-catalog.ts                        | 2   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-launch/model-gateway.ts                        | 1   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-launch/option-expansions.ts                    | 1   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-launch/output-style.ts                         | 4   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-sessions/live-agent-discovery.ts               | 0   | 1    | 0      | 0      | 0   | 0      | -         |
| services/agent-sessions/omp-session-history.ts                | 2   | 1    | 0      | 0      | 0   | 0      | -         |
| services/agent-settings/install-status.ts                     | 4   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-settings/install.ts                            | 1   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-settings/inventory.ts                          | 1   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-settings/litellm.ts                            | 9   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-settings/persistence.ts                        | 6   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-settings/provider-icon.ts                      | 6   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-settings/provider-operations.ts                | 5   | 0    | 0      | 0      | 0   | 0      | -         |
| services/agent-settings/sidebar-order.ts                      | 0   | 1    | 0      | 0      | 0   | 0      | -         |
| services/desktop/clip.ts                                      | 2   | 0    | 0      | 0      | 0   | 0      | -         |
| services/files/delete-target.ts                               | 1   | 0    | 0      | 0      | 0   | 0      | -         |
| services/files/directory-listing.ts                           | 2   | 0    | 0      | 0      | 0   | 0      | -         |
| services/files/editor-path.ts                                 | 1   | 0    | 0      | 0      | 0   | 0      | -         |
| services/files/file-mutation.ts                               | 1   | 0    | 0      | 0      | 0   | 0      | -         |
| services/files/open-in-apps.ts                                | 6   | 1    | 0      | 0      | 0   | 0      | -         |
| services/files/workspace-files.ts                             | 6   | 0    | 0      | 0      | 0   | 0      | -         |
| services/model-providers/codex-provider.ts                    | 6   | 0    | 0      | 0      | 0   | 2      | -         |
| services/new-tab-menu/model-cache.ts                          | 1   | 0    | 0      | 0      | 0   | 0      | -         |
| services/panes/pane-actions.ts                                | 0   | 4    | 0      | 0      | 0   | 0      | -         |
| services/ports/scan.ts                                        | 4   | 6    | 0      | 0      | 0   | 0      | -         |
| services/projects/git-identity.ts                             | 11  | 0    | 0      | 0      | 0   | 0      | -         |
| services/projects/project.ts                                  | 6   | 0    | 0      | 0      | 36  | 0      | -         |
| services/source-control/checkout-kind.ts                      | 2   | 0    | 0      | 0      | 0   | 0      | -         |
| services/source-control/create-pr.ts                          | 0   | 1    | 0      | 0      | 0   | 0      | -         |
| services/source-control/diff-data.ts                          | 1   | 0    | 0      | 0      | 0   | 0      | -         |
| services/source-control/discard-snapshot.ts                   | 2   | 0    | 0      | 0      | 0   | 0      | -         |
| services/source-control/git-commands.ts                       | 2   | 0    | 0      | 0      | 0   | 0      | -         |
| services/source-control/repository-status.ts                  | 0   | 3    | 0      | 0      | 0   | 0      | -         |
| services/source-control/review-store.ts                       | 0   | 1    | 0      | 0      | 0   | 0      | -         |
| services/source-control/work-tree-probe.ts                    | 1   | 0    | 0      | 0      | 0   | 0      | -         |
| services/tabs/close-request.ts                                | 0   | 3    | 0      | 0      | 0   | 0      | -         |
| services/tabs/new-tab.ts                                      | 0   | 1    | 0      | 0      | 0   | 0      | -         |
| services/tabs/tab-context-menu-actions.ts                     | 0   | 4    | 0      | 0      | 0   | 0      | -         |
| services/tasks/tasks.ts                                       | 2   | 7    | 0      | 0      | 0   | 0      | -         |
| services/terminals/terminal-context-menu-actions.ts           | 0   | 13   | 0      | 0      | 0   | 0      | -         |
| services/usage/gateway-usage.ts                               | 1   | 0    | 0      | 0      | 0   | 0      | -         |
| services/usage/usage-sources.ts                               | 0   | 1    | 0      | 0      | 0   | 0      | -         |
| services/workspace-settings/workspace-options.ts              | 0   | 4    | 0      | 0      | 0   | 0      | -         |
| services/workspaces/workspace-context-menu-actions.ts         | 0   | 9    | 0      | 0      | 0   | 0      | -         |
| services/worktrees/checkout-query.ts                          | 0   | 1    | 0      | 0      | 0   | 0      | -         |
| services/worktrees/follow-terminal.ts                         | 0   | 11   | 0      | 0      | 0   | 0      | -         |
| services/worktrees/helpers.ts                                 | 3   | 0    | 0      | 0      | 0   | 0      | -         |
| services/worktrees/wt-follow.ts                               | 1   | 11   | 0      | 0      | 0   | 0      | -         |
