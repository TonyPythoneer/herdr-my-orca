# Persisted state compatibility

New key wins; copy old value only if new absent. Verify migration tests and generated delivery.

- `panel.openPx` → `right-sidebar.openPx`: header syncPanelToggle reads old only when hidden/new unset; visible width writes new.
- `projects.allCollapsed`/`projects.count` → `sidebar-projects.allCollapsed`/`sidebar-projects.count`: workspace settings init fallback.
- Keep `left-sidebar.*`, `projects.saved.v1`; preserve user data. Shared-value persistence across restarts unverified.
- Layout IDs (T0019): preserve click state from old node IDs through `src/services/desktop/layout-click-state-migration.ts`, which reads app-owned `layouts/.state/orca.json` and sends supported `layout.resize/show/hide/select` commands only when canonical values are absent. It never writes `.state`; canonical state wins and unrelated `file` data remains untouched. The implementation and fixture test are under `test/services/desktop/layout-click-state-migration.test.ts`.
  - Exact changed IDs: `header` → `header-tab-bar`; `sidebar-top` → `left-sidebar-navigation`; `sidebar-projects` → `left-sidebar-projects`; `center-stack` → `main-content`; `terminals` → `terminal-page`; `landing` → `welcome-page`; `agent-settings` → `agent-settings-page`; `model-providers` → `model-providers-page`; `tasks` → `tasks-page`; `right-sidebar-body` → `right-sidebar-content`; `files` → `right-sidebar-explorer`; `agents` → `right-sidebar-agent-sessions`; `workspaces` → `right-sidebar-attached-worktrees`; `pr-checks-tab` → `right-sidebar-pr-checks`; `changes` → `right-sidebar-source-control`; `checks` → `right-sidebar-checks`; `ports` → `right-sidebar-ports`; `status-indicators` → `bottom-status-bar`; `ports-button` → `bottom-ports`.
  - Unchanged project-owned IDs: `right-sidebar`, `right-sidebar-header`, `bottom-navigation`, `floating-workspace`. Unchanged structural IDs without approved canonical targets: `root`, `body`, `left-area`, `under`, `left-sidebar`, `nav`, `work-body`, `bottom-bar`.
  - External host identities remain `workspace.panels` values: `files`, `agents`, `workspaces`, `pr-checks-tab`, `changes`, `checks`, `ports`; `src/composables/right-sidebar/right-sidebar-tool-views.ts` maps those values at the host/layout boundary. Live read-only inventory on 2026-12-01 found `layouts/.state/orca.json` with `nodes` and `file` roots and saved node keys `bottom-bar`, `center-stack`, `left-sidebar`, and `right-sidebar`; no live state was edited or synchronized. Native restart/installation upgrade behavior remains NOT RUN without native infrastructure.
- Mod IDs (T0020): canonical values in `src/config/definitions/mod-ids.ts` match all shipped mod manifests and layout references. Renames: `orca-agent-flyout` → `orca-agent-launch-options`; `orca-tab-dropdown` → `orca-new-tab-menu`; `orca-status-footer` → `orca-bottom-navigation`; `orca-status-bar` → `orca-bottom-status-bar`; `orca-float-workspace` → `orca-floating-workspace`; `orca-landing` → `orca-welcome-page`. The shipped `keys.json` action, four `layouts/orca.json` mod slots, `orca-ui` discovery, all `src/build-entries.json` and shared-manifest outputs, runtime resource paths and tests use canonical values. `scripts/migrate-mod-id-config.py` converts legacy keymap actions, layout Mod references and only the documented Claude status-line command from stdin to stdout; tests verify unrelated/custom data is retained and reruns are idempotent. The status-line script prefers `orca-bottom-status-bar.refresh` when installed, then accepts the old `orca-status-bar.refresh`; old status-line settings paths can be migrated with the same script. `mods/orca-assets` filenames remain unchanged because they are asset identities, not Mod IDs. No live install/state was inspected, edited, or synchronized; native restart/upgrade and unmanaged installed-file behavior remain NOT RUN. Never store competing spellings as canonical.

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

## T0020 implementation evidence — 2026-12-01

- All six Mod IDs, directory-derived `mod.json` manifests, layout references, build entry output paths and pack IDs, shared-manifest output paths, `orca-ui` discovery/edges, runtime asset and popup paths, shared runtime keys, shipped key binding, command references, source tests, and delivered fixtures were migrated together. The previous status-line and keymap/layout spellings remain only where the migration or compatibility tests need their exact legacy inputs.
- The Mod ID definition test asserts one definition per shipped Mod directory and one shipped directory per definition; the layout assertion still covers every referenced Mod. Build and delivered-package checks verify the generated install paths and that removed legacy directories are not shipped.
- Scope extensions applied as exact direct-consumer mappings: `keys.json` (`orca-float-workspace.toggle` → `orca-floating-workspace.toggle`), `.github/workflows/ci.yml` (refresh stub command), and `orca-ui/app.mjs` Mod IDs, shared keys and `mods/<id>/...` discovery paths. No control flow changed in those files.
- Live app state, installed Mod directories and unmanaged files remain uninspected; app restart and installation upgrade behavior remain NOT RUN without the native environment. The config migration utility stages JSON to stdout and never writes installed files.
