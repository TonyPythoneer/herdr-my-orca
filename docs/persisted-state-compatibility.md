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

Decision recorded 2026-11-30 (the owner delegated technical decisions to the lead). The six legacy mod ids in the tracking checklist (`orca-agent-flyout`, `orca-tab-dropdown`, `orca-status-footer`, `orca-status-bar`, `orca-float-workspace`, `orca-landing`) are not renamed in this branch. They appear in `layouts/orca.json`, in the live `layouts/.state`, in `~/.config/herdr-app/mods/` directory names, in keymaps and in shared runtime keys (`orca-agent-flyout`, `orca-tab-dropdown.bounds`). A rename needs a live state migration that cannot be verified without the native app (NOT RUN), and the delivered mods without a build row are still hand-written (#37). The rename waits for #37 and a verified native environment. `src/config/definitions/mod-ids.ts` is created together with that rename, not before, so it never holds two competing spellings.

`src/config/definitions/mod-ids.ts` now holds every deployed mod id with its current runtime value, checked against `mods/*/mod.json` and `layouts/orca.json` by `test/config/definitions/mod-ids.test.ts`. No id is renamed: unresolved compatibility item remains that the six legacy ids above need a verified live `layouts/.state` migration (NOT RUN, native).
