# Persisted state compatibility

New key wins; copy old value only if new absent. Verify migration tests and generated delivery.

- `panel.openPx` → `right-sidebar.openPx`: header syncPanelToggle reads old only when hidden/new unset; visible width writes new.
- `projects.allCollapsed`/`projects.count` → `sidebar-projects.allCollapsed`/`sidebar-projects.count`: workspace settings init fallback.
- Keep `left-sidebar.*`, `projects.saved.v1`; preserve user data. Shared-value persistence across restarts unverified.
- Layout IDs: map/clean live `layouts/.state` before syncing renamed layouts (f9b4183). `files`/`changes` are host workspace.panels values; retain `checks`/`ports`/`workspaces` until host contract verified; structural `nav`/`body`/`under`/`work-body`/`root` lack approved targets.
- Mod IDs: current runtime values in `src/config/definitions/mod-ids.ts` tested against manifests/layouts. Project-owned Mod ID renames require compatible live state, `keys.json`, installation paths (`~/.config/herdr-app/mods/`), layout and shared-key migration (`orca-agent-flyout`, `orca-tab-dropdown.bounds`); Native migration proof outstanding; all six main.js entries mapped, so #37 missing-row blocker no longer applies. Four checked-in layout slots; only `orca-float-workspace.toggle` in keys.json. Status-line script documents `~/.claude/settings.json` installed path. Live state/install directories uninspected; unmanaged files need compatibility inventory. [Current audit](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/persisted-state-compatibility.md). Never store competing spellings as canonical.

[Historical evidence](https://github.com/TonyPythoneer/herdr-my-orca/blob/3d7714190d393ed4079f4b0139b07d52f90eb137/docs/persisted-state-compatibility.md).

## T0020 Mod ID migration — pre-implementation audit at 07b7d83

This is a read-only source inventory recorded for the draft PR, not acceptance or an execution ownership claim. All six existing main entries are mapped. Counts below are output path occurrences in the two checked-in manifests, not evidence of a successful build.

- `orca-agent-flyout` → `orca-agent-launch-options`: 2 build entry outputs, 37 shared manifest outputs.
- `orca-tab-dropdown` → `orca-new-tab-menu`: 5 build entry outputs, 12 shared manifest outputs.
- `orca-status-footer` → `orca-bottom-navigation`: 2 build entry outputs, 10 shared manifest outputs.
- `orca-status-bar` → `orca-bottom-status-bar`: 13 build entry outputs, 3 shared manifest outputs.
- `orca-float-workspace` → `orca-floating-workspace`: 1 build entry output, 7 shared manifest outputs.
- `orca-landing` → `orca-welcome-page`: 1 build entry output, 3 shared manifest outputs.

### Concrete consumers requiring coordinated changes

- `src/config/definitions/mod-ids.ts`: six constant names and values. `test/config/definitions/mod-ids.test.ts` compares constants with deployed directories and verifies layout references. Extend tests to cover command, resource and upgrade compatibility, rather than weakening the existing checks.
- `mods/<old-id>/mod.json`: all six manifests use directory-derived identities (no explicit ID field). Preserve popup placement, focusability and titles unless the title is itself an approved rename. Build outputs must be regenerated from existing mappings; do not hand-edit generated JS.
- `src/build-entries.json` and `orca-ui/shared/manifest.json`: 24 build output paths and 72 shared output paths, including ancillary JS. Validate output uniqueness and discovery through `src/tooling/ui-index.ts`; `src/tooling/pack-delivery.ts` derives its installed file set from manifests and tracked files.
- `layouts/orca.json`: four direct mod references (floating workspace, welcome page, bottom navigation, bottom status bar); these are Mod IDs, not Layout IDs. Keep T0019's separate layout migration distinct.
- `keys.json:107`: ctrl-alt-a invokes `orca-float-workspace.toggle`. Migrate the shipped default and preserve custom user bindings to the old command on upgrade. The root file is not listed as a write path in T0020; obtain explicit scope authorization before changing it.
- `src/components/new-tab-menu/native-new-tab-menu.ts`: old popup Mod ID, shared flyout state, menu bounds key, resource paths and shared asset aliases. `src/components/floating-workspace/native-floating-workspace.ts`: old self and new-menu Mod IDs and shared asset paths. `src/components/welcome-page/native-welcome-page.ts`: old asset directory, aliases and popup Mod ID. `src/components/bottom-navigation/native-bottom-navigation.ts`: old icon directory. `src/components/bottom-status-bar/native-bottom-status-bar.ts`: old icon directory and floating-workspace command, open/attention state and keymap lookup.
- `.github/workflows/ci.yml:71`: stub explicitly expects `orca-status-bar.refresh`. This is a read-only scope path under T0020; changing the contract requires a scoped exception or a compatible alias that retains the verified stub behavior. At the audited source, ordinary PR CI only triggered automatically for main/develop/ci/main targets; native E2E targets ci/main. Upstream 7136b8b enables ordinary CI for child PRs. Do not retarget this draft or alter triggers simply to obtain green checks.
- Asset filenames under `mods/orca-assets/` are distinct from Mod IDs; reconcile aliases and physical filenames together only if required, preserving shared consumers and licensed assets.

### Upgrade acceptance still outstanding

Inventory installed mod directories and unmanaged files, user keymaps and layout state, shared keys (including `orca-agent-flyout`, `orca-tab-dropdown.bounds`, `orca-float-workspace.open`, `orca-float-workspace.attention`), and installed status-line script references before removal. Preserve new values when present, copy old values only when new values are absent, keep non-owned data, verify repeated upgrades are idempotent, and ensure old command bindings and installed script paths remain functional or are migrated safely. Verify installation into a clean directory and upgrade from a legacy fixture; verify native restart behavior separately. This remains the final upgrade acceptance requirement.

### Execution blockers at audited source

T0019 is not Done; the Epic classifies T0020 as sequential. A dedicated local worktree could not be created or verified in the current environment (no checkout; GitHub host resolution failed). A remote draft branch alone does not satisfy the Epic's Todo-to-Doing gate. Keep both status boxes unchanged and retain all unchecked BDD scenarios. Resolve prerequisite/worktree and exact scope exceptions before implementation; #37 missing main rows are not a blocker for these six mapped entries.

## Partial implementation evidence

- `3791f2a`: stage six Mod ID mappings for keymap actions and layout Mod references without altering installed files.
- `dda5e7c`: migrate the documented Claude status-line command; prefer the canonical refresh command when its manifest exists and fall back to the legacy command. Preserve custom status-line commands.
- `d7dd9ee`: refuse partial live synchronization on removed or renamed Mod manifests. Eight Python regression tests passed in an isolated fixture; all four runtime/config files and their committed blobs were checked against the tested content. The existing Vitest suite invokes the migration regression suite.
- `284e468`: incorporate upstream `7136b8b`; CI Build passed, Vitest passed, and Check reported formatting in this document. The draft remains incomplete: no canonical Mod directories or generated outputs have been switched, no native upgrade has been verified, and no additional BDD scenario is accepted.
