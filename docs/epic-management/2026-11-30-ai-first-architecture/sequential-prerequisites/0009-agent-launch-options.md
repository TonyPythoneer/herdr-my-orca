# T0009 Agent Launch Options

## Status

- [ ] Doing
  - `<Claude Code | Haiku 5.5 | High | 2026-11-30T21:20+08:00>`
- [x] Done `<2026-11-30T23:10+08:00 | 736b9e71>`

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0009-agent-launch-options
- Branch: epic/2026-11-30-ai-first-architecture/0009-agent-launch-options
- Base: 89b72f4ca1ca91ce268fd263837559634bf67827
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src/components/agent-launch
- Write: src/components/agent-settings
- Write: src/services/agent-launch
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Target src/components/agent-launch/agent-config-view.ts and both popup/settings consumers. Split surface-specific rendering and common state without duplication or popup-only rename of entire core. Direct exec/filesystem/config operations belong in services. Existing services/agent-launch/{agent-flyout,model-catalog,agent-configuration,manager-config,output-style}.ts; components/agent-launch/{hover-card-popup,provider-list,model-list,command-preview}.ts. One parseManagerSettings/readManagerSettings, shared mapping to flyout/settings/new-tab; providerList historically lacked production caller. Recheck persistence, provider/model resolution, boundaries/delivery. Evidence e3f5683, 264974b.
- Logic: Progress reconciliation at `0cf68f9` (source inspection; no new runtime test run): `src/components/agent-launch/agent-config-view.ts:693,737` calls `listCustomOutputStyles` and `ensureOutputStyleFile` from `services/agent-launch/output-style.ts`, matching T9-A's existing verification. Other filesystem operations and shared selection ownership still require review.
- Logic: Progress reconciliation on merged base 6c4b210: 1 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.
- Logic: Batch 1 (2026-11-30, T0009 Primary Agent): added cross-surface characterization in test/components/agent-launch/agent-config-view.test.ts ("saves the same codex selection and launch arguments from the popup and the settings page": identical saved entry and tab.new argv; settings-only layout.select navigation asserted separately) and a preset-retention test. Found the popup replaced the saved preset and dropped unknown keys (user data loss) while the settings surface merged; the popup now merges as well, so both surfaces share one writer (`mergeLaunchPreset`). Behavior change: popup no longer drops unknown saved preset keys; keys the spec produces are written identically. Writers moved into services/agent-launch/agent-configuration.ts: `mergeAgentFields`, `mergeLaunchPreset`, `setCatalogEntry`. Evidence: `vp test run test/components/agent-launch test/services/agent-launch` 171/171 passed; `vp lint src test --type-aware --type-check --max-warnings 0` exit 0; `vpx src/tooling/architecture-contract.ts` 0 errors; `vpx src/tooling/ui-id-contract.ts --strict` 0 errors.
- Logic: Batch 2 (T0009 Primary Agent): model and provider resolution moved to services/agent-launch/agent-launch.ts (`pickModel`, `filterModelsByGroup`, `reconcileProviderId`); the view's saved/cached/refresh/provider-switch picks and the group filter now call them. Launch construction moved to new services/agent-launch/launch-command.ts (`buildLaunchCommand`: expansions, provider branch, gateway route only when not previewing, `providerMissing` signal); the view keeps only the `providerId = "none"` reset and editor validation UI state. The provider-branch snapshot (`providerId`, `values.model`) is now taken before the expansion await; previously the non-preview path re-read `this.providerId`/`this.model` after it. Pi and OpenCode capability rules are tested through exported `providerLaunchArgv` (tests no longer call the removed view method). Evidence: `vp test run test/components/agent-launch test/services/agent-launch test/composables/agent-launch test/services/model-providers` 243/243 passed; strict lint exit 0; architecture 0 errors; ui-id strict 0 errors.
- Logic: Batch 3 (T0009 Primary Agent): the save chain moved into composables/agent-launch/settings-write-queue.ts (`enqueueSettingsWrite(owner, mutate)`; the view passes itself and keeps `saving`, `snapshot`, `settingsSaveError` names used by tests). The name rule `/^[\w-]+$/` moved to services/agent-launch/output-style.ts (`isValidOutputStyleName`). Option-editor UI section moved to components/agent-launch/option-editor.ts (`optionEditorElements(owner, id, t)`, `saveOptionEditorButton`), and the shared theme helpers to components/agent-launch/theme-tokens.ts (`ThemeTokens`, `themeTokens`, `dangerColor`); tests import from the new modules. Point 8 stays open: loading (`loadSavedConfiguration`) and error state are still coupled to view methods (`applySavedConfiguration`, `checkCatalog`, `failLaunch`), so the loading/error coordination is not yet a distinct owner. Evidence: 174/174 in test/components/agent-launch, test/services/agent-launch, test/composables/agent-launch; strict lint exit 0.
- Logic: Batch 4 (T0009 Primary Agent): config owners now hold the reusable values: `config/ui-settings/agent-launch-options.ts` (`AGENT_LAUNCH_OPTIONS__HOVER_CARD_OPEN_DELAY_MS`=150, `..._CLOSE_DELAY_MS`=0, `AGENT_LAUNCH_OPTIONS__DANGER_COLOR_DARK/LIGHT`); `config/definitions/agent-launch-storage.ts` (`AGENT_MANAGER_FILE`, `LITELLM_GATEWAY_SCRIPT` and `PI_PROVIDER_SCRIPT` derived from `MOD__ORCA_AGENT_FLYOUT_ID`, `AGENT_LOGO_ICON_FILES`). Consumers: agent-config-view, model-list, theme-tokens, manager-config, model-gateway, native-agent-settings (4 gateway paths and the MANAGER path). Left inline by rule: one-off layout pixels, the single-use JSON badge palette, and native-agent-settings' own timeouts (T0008 boundary). System settings: all launch timeouts and TTLs are consumed from `config/system-settings/agent-launch-policy.ts`. Evidence: strict lint exit 0; architecture 0 errors; ui-id strict 0 errors; 261/261 in agent-launch, agent-settings, model-providers test folders.
- Logic: Batch 4b (naming, Point 13 partial): test-only identifiers renamed in test/components/agent-launch, test/services/agent-launch and test/services/model-providers (`Flyout`→`AgentLaunchOptions`, `flyoutView`→`agentLaunchOptionsView`, `FlyoutKey`/`FlyoutView`/`FlyoutState`/`FlyoutOptions` renamed, `flyout()` helper→`agentLaunchOptions()`); test titles say "popup"; test files renamed `flyout.behavior.test.ts`→`agent-launch-options.behavior.test.ts`, `agent-flyout-options.test.ts`→`agent-launch-options.test.ts`. Kept as external contracts (not renamed here): mod id `orca-agent-flyout` (MOD__ORCA_AGENT_FLYOUT_ID, `mods/orca-agent-flyout/*` delivered paths and build-entries ids), the `setShared("orca-agent-flyout")` runtime key read by new-tab-menu, `*--orca-agent-flyout.svg` asset names, the claude probe request_id, and test/tooling/shared-agent-flyout.test.ts. Blocked: `NEW_TAB_MENU__FLYOUT_*` in config/ui-settings/new-tab-menu.ts is consumed by components/new-tab-menu (outside this task's Write paths), so Point 13 stays open until a maintainer approves that scope or the mod-id/key rename.
- Logic: Batch 5 (delivery constraint, Points 9 and 8 reopened): a source module is delivered only through an existing row in `orca-ui/shared/manifest.json` or `src/build-entries.json`; the new files `composables/agent-launch/settings-write-queue.ts`, `services/agent-launch/launch-command.ts`, `components/agent-launch/option-editor.ts` and `components/agent-launch/theme-tokens.ts` had no rows, so the bundled popup and settings modules imported files that were never delivered (`Cannot find module ./composables/agent-launch/settings-write-queue.js`). Adding rows is a new build mapping, which is not authorized here, so the code was folded into already-mapped modules: the save queue (`enqueueSettingsWrite`, `SettingsWriteOwner`) into `services/agent-launch/agent-configuration.ts`, the launch builder (`buildLaunchCommand`) into `services/agent-launch/model-gateway.ts`, and the option editor and theme tokens back into `components/agent-launch/agent-config-view.ts`. Consequence: Point 9 is reopened (the editor split is no longer a separate module); Point 8 stays open because loading and error state remain view methods. Maintainer decision needed: approve shared-manifest rows for the split modules if Point 9 must stay a separate module. Also kept literal for the same reason: `manager-config.ts` (`agent-manager.json`, shared to three mods; the tab-dropdown mod has no row for `agent-launch-storage.ts`) and the mod directory in `agent-launch-storage.ts` (`mod-ids.ts` has no row for flyout/settings). Duplicate remains between `manager-config.ts` and `native-agent-settings.ts`'s `AGENT_MANAGER_FILE`. Evidence: `vp pack` exit 0; `vpx src/tooling/build-orca-ui.ts --out . --force` exit 0 (regenerated the delivered copies under mods/orca-agent-flyout, mods/orca-agent-settings, mods/orca-tab-dropdown); `build-orca-ui --out . --check` exit 0 (376 managed files match); no unresolved relative imports in mods/_/_.js; `vp test run test` exit 0 (218 files, 1646 tests, including test/tooling/build-orca-ui and sync-shared); strict lint exit 0; architecture 0 errors; ui-id strict 0 errors. Native checks: NOT RUN.
- Logic: Batch 6 (owner decisions a-d applied): (a) Point 9 restored with the option editor (`components/agent-launch/option-editor.ts`) and theme tokens (`components/agent-launch/theme-tokens.ts`) as separate modules, each with a shared-manifest row to flyout and settings, and `agent-launch-storage.ts` gained a tab-dropdown row; (b) Point 8: loading and error coordination moved out of the view into `composables/agent-launch/configuration-loading.ts` (`loadAgentConfiguration` with explicit steps: read, store, parse, apply, catalog check, error policy), with the I/O in `services/agent-launch/agent-configuration.ts` (`readStoredAgentConfiguration`, `parseLoadedAgentConfiguration`) and the message in `services/agent-launch/model-catalog.ts` (`modelListErrorMessage`); the view keeps `loadSavedConfiguration` as a delegate used by tests and init; new row for the composable; (c) Point 13: `NEW_TAB_MENU__FLYOUT_*` renamed to `NEW_TAB_MENU__AGENT_LAUNCH_OPTIONS_*` in its owner and the one consumer, and test-only flyout identifiers and titles renamed in test/components/agent-launch, test/services/agent-launch, test/services/model-providers, test/components/new-tab-menu, and test/tooling; kept as external contracts: mod id and `mods/orca-agent-flyout/*` paths, `orca-agent-flyout` shared key and `*--orca-agent-flyout.svg` assets, the `overlay: "flyout"` runtime id in the launch test fixture, the `out.flyout` golden key in menu.golden.test.ts, the claude probe request_id, and test/tooling/shared-agent-flyout.test.ts; (d) manager file: `manager-config.ts` now imports `AGENT_MANAGER_FILE` from config, with a tab-dropdown row for `agent-launch-storage.ts`, so the duplicate with the settings page is gone. Count assertions updated routinely: shared files 132 to 135, managed outputs 376 to 383, shared-kind outputs 249 to 256 (test/tooling/orca-ui-manifests.test.ts, test/tooling/sync-shared.test.ts). Evidence: `vp pack` exit 0; `build-orca-ui --force` exit 0; `--check` exit 0 (383 managed files match); no unresolved relative imports in mods/_/_.js; new tests test/composables/agent-launch/configuration-loading.test.ts (4) and model-catalog error test; strict lint exit 0; architecture 0 errors; ui-id strict 0 errors. Native checks: NOT RUN.
- Logic: Point 'direct CLI execution' satisfied: `exec` calls in the launch UI (components/agent-launch, composables/agent-launch) count 0; CLI version and model discovery live in services/agent-launch/model-catalog.ts, gateway preparation in model-gateway.ts, and style directory commands in output-style.ts. The settings page's own exec calls remain a T0008 boundary.
- Logic: Points 3 and 4 satisfied (fs/exec grep of components/agent-launch and composables/agent-launch returns none; output-style, CLI, gateway, manager I/O in services). Point 14 satisfied: argv.golden and render.golden pass without regeneration; saved-entry equivalence test; the only persisted change is the popup preset merge (keeps unknown user keys), which is recorded in batch 1.
- Logic: Progress on Points 1, 2, 5, 7 recorded from source inspection plus the surface-equivalence test (saved entry and tab.new argv identical on popup and settings). Points 3 and 4: no `exec`/`readTextFile`/`writeTextFile`/`appHome` calls in `src/components/agent-launch` or `src/composables/agent-launch`; the output-style, CLI, gateway and manager file operations live in `services/agent-launch/*`. The settings page (`src/components/agent-settings/native-agent-settings.ts`) still performs its own file/exec I/O for programs.json, agent-manager.json, uninstall, realpath, npm root and the provider test; that is outside the launch owners named by these Points and is recorded as a T0008 boundary, not claimed here.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Both popup and settings form remain functional, with one shared configuration/selection workflow and service-owned retrieval, persistence, CLI/filesystem/output-style/provider/model/command logic; surface-specific IDs and rendering at boundary. No catch-all rename, duplicated business logic or popup-only implementation. Tests prove both surfaces produce equivalent saved settings and launch arguments; authorized outputs match.

- [x] Move saved configuration retrieval into agent configuration services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for saved configuration retrieval is agent configuration services, not the previous inappropriate owner.

- [x] Move configuration writes and persistence into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for configuration writes and persistence is services, not the previous inappropriate owner.

- [x] Move output style file discovery into output style services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for output style file discovery is output style services, not the previous inappropriate owner.

- [x] Move directory creation and filesystem operations into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for directory creation and filesystem operations is services, not the previous inappropriate owner.

- [x] Move direct CLI execution into relevant services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for direct CLI execution is relevant services, not the previous inappropriate owner.

- [x] Move model and provider resolution into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for model and provider resolution is services, not the previous inappropriate owner.

- [x] Move configuration parsing and business validation into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for configuration parsing and business validation is services, not the previous inappropriate owner.

- [x] Move launch command construction into launch services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the canonical owner for launch command construction is launch services, not the previous inappropriate owner.

- [x] Separate reusable loading, saving, selection, and error coordination.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then there is distinct ownership for reusable loading, saving, selection, and error coordination without duplicated logic.

- [x] Separate independently cohesive product UI sections where doing so improves task locality.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then there is distinct ownership for independently cohesive product UI sections where doing so improves task locality without duplicated logic.

- [x] Centralize UI settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then there is one semantic configuration owner for UI settings, with consumers using it and existing values preserved unless approved.

- [x] Centralize system settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then there is one semantic configuration owner for system settings, with consumers using it and existing values preserved unless approved.

- [x] Centralize identifiers and static definitions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then there is one semantic configuration owner for identifiers and static definitions, with consumers using it and existing values preserved unless approved.

- [x] Complete legacy Flyout naming migration.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the candidate and verification evidence demonstrate completion of legacy Flyout naming migration.

- [x] Preserve existing configuration file formats and user data.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect shared launch owners and exercise both popup and settings forms through saved configuration and launch arguments
  - Then the candidate preserves existing configuration file formats and user data, as shown by applicable comparison or regression evidence.
