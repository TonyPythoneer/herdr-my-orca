# Persisted state compatibility

New key wins; copy old value only if new absent. Verify migration tests and generated delivery.

- `panel.openPx` → `right-sidebar.openPx`: header syncPanelToggle reads old only when hidden/new unset; visible width writes new.
- `projects.allCollapsed`/`projects.count` → `sidebar-projects.allCollapsed`/`sidebar-projects.count`: workspace settings init fallback.
- Keep `left-sidebar.*`, `projects.saved.v1`; preserve user data. Shared-value persistence across restarts unverified.
- Layout IDs: map/clean live `layouts/.state` before syncing renamed layouts (f9b4183). `files`/`changes` are host workspace.panels values; retain `checks`/`ports`/`workspaces` until host contract verified; structural `nav`/`body`/`under`/`work-body`/`root` lack approved targets.
- Mod IDs: current runtime values in `src/config/definitions/mod-ids.ts` tested against manifests/layouts. Project-owned Mod ID renames require compatible live state, `keys.json`, installation paths (`~/.config/herdr-app/mods/`), layout and shared-key migration (`orca-agent-flyout`, `orca-tab-dropdown.bounds`); Native migration proof outstanding; all six main.js entries mapped, so #37 missing-row blocker no longer applies. Four checked-in layout slots; only `orca-float-workspace.toggle` in keys.json. Status-line script documents `~/.claude/settings.json` installed path. Live state/install directories uninspected; unmanaged files need compatibility inventory. [Current audit](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/persisted-state-compatibility.md). Never store competing spellings as canonical.

[Historical evidence](https://github.com/TonyPythoneer/herdr-my-orca/blob/3d7714190d393ed4079f4b0139b07d52f90eb137/docs/persisted-state-compatibility.md).
