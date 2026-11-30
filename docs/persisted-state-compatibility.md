# Persisted state compatibility

Keys renamed so far, and how existing user data is handled.

| Old key                            | New key                         | Kind                                | Handling                                                                                                                                                                                                                                                                          |
| ---------------------------------- | ------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `panel.openPx`                     | `right-sidebar.openPx`          | Drawer width (shared runtime value) | Header writes the new key from layout size while the panel is visible. When the panel is hidden and the new key is unset, the header copies the old value once (`syncPanelToggle`). Legacy header and TS source are both updated. The migration branch has no dedicated test yet. |
| `projects.allCollapsed`            | `sidebar-projects.allCollapsed` | Derived                             | Migrated: workspace-settings reads new key, with one-time fallback copy from old key in `init`. Legacy JS delivery copy updated.                                                                                                                                                  |
| `projects.count`                   | `sidebar-projects.count`        | Derived                             | Migrated: workspace-settings reads new key, with one-time fallback copy from old key in `init`. Legacy JS delivery copy updated.                                                                                                                                                  |
| `left-sidebar.*`                   | unchanged                       | Shared runtime values               | Name kept, so no migration.                                                                                                                                                                                                                                                       |
| `projects.saved.v1` (localStorage) | unchanged                       | User data (saved project folders)   | Not renamed. Must be kept as-is or migrated with a read fallback if renamed later.                                                                                                                                                                                                |

Layout IDs renamed in `f9b4183` are stored in `layouts/.state` in the live app. The repo change does not touch live state. Syncing the renamed layouts to live needs the old `.state` entries cleaned or mapped first.

Not verified: whether herdr shared values persist across restarts. The migration is written to be correct either way.

## Layout ids kept on purpose

- `files`, `changes`: the host sets `workspace.panels` (read by `orca-header` and `mods/orca-header/main.js`, never written in this repo). Its values are an external contract, so these names are not renamed.
- `checks`, `ports`, `workspaces`: same tab names as the right-sidebar panels; kept until the host contract for panel names is confirmed.
- `nav`, `body`, `under`, `work-body`, `root`: structural container ids, no approved name.

## Mod ids kept for now

Decision recorded 2026-11-30 (the owner delegated technical decisions to the lead): preserve the six current Mod IDs until a compatible rename is proven. The tracking checklist proposes these targets: `orca-agent-flyout`, `orca-tab-dropdown`, `orca-status-footer`, `orca-status-bar`, `orca-float-workspace`, and `orca-landing`. A current-tree audit found four of the IDs as Mod slots in `layouts/orca.json`; `orca-float-workspace.toggle` is the only one of the six in `keys.json`. The agent-launch and tab-dropdown IDs also prefix shared runtime keys (`orca-agent-flyout`, `orca-tab-dropdown.bounds`). The status bar's `claude-statusline.sh` documents an installed path under `~/.claude/settings.json`. The live `layouts/.state` and installed mod directories were not available to this audit, so their contents and upgrade behavior are unverified.

All six `main.js` entry points are mapped from TypeScript in `src/build-entries.json`; the #37 build-row blocker no longer applies to these entry points. Their current Mod directory names remain the deployed identities, and the separate Pi provider, status-line script, and other unmanaged files need their own compatibility inventory. `src/config/definitions/mod-ids.ts` already lists every deployed Mod ID; `test/config/definitions/mod-ids.test.ts` checks them against `mods/*/mod.json` and layout references. The six requested renames remain open until checked-in callers and any persisted/live installation references have a compatible migration plan.
