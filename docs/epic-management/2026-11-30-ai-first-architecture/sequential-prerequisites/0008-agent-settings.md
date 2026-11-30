# T0008 Agent Settings

## Status

- [ ] Doing
  - <Claude Code | Haiku 5.5 | High | 2026-11-30T22:50+08:00>
  - <Claude Code | Haiku 5.5 | High | 2026-11-30T21:20+08:00>
- [x] Done `<2026-11-30T23:55+08:00 | 8a5ba60f>`

## Metadata

- Worktree: /Users/tonyyang/git/herdr-my-orca/.worktrees/2026-11-30-ai-first-architecture/0008-agent-settings
- Branch: epic/2026-11-30-ai-first-architecture/0008-agent-settings
- Base: 89b72f4ca1ca91ce268fd263837559634bf67827
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src/components/agent-settings
- Write: src/components/left-sidebar
- Write: src/primitives
- Write: src/services/agent-settings
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Batch 1 (rename, Point "Rename legacy Agent Rail terminology"): left-sidebar rail modules renamed to agent-list.ts, agent-list-view.ts, agent-list-host.ts; duplicate left-sidebar-agents.ts deleted (no runtime importer) and its test retargeted; railRows alias, railSelection/selectRail, NEW_TAB_MENU__AGENT_RAIL_TRANSITION_MS and unused SIDEBAR_PROJECTS__AGENT_RAIL_* IDs removed or renamed; persisted "rail.order" value kept (docs/persisted-state-compatibility.md). Managed mods regenerated from source (build-orca-ui --check: 376 match). Evidence: vp test on affected left-sidebar, agent-settings, tooling suites (386 passed); vp lint exit 0; architecture 0 errors; ui-id-contract 0 errors. Native NOT RUN.
- Logic: Batch 2 (switch, geometry, selection, IDs): switch track and clickable area are 27x17 from config (ENABLE_SWITCH__WIDTH_PX/HEIGHT_PX); position unchanged (left = logo right - 27, top 38); no 34x27 switch hit area remains (grep). The 30x27 install hit area is a separate control and is unchanged. Added tests: switch position, Global gear button label/click, stable drag/group ids, selection-keys round trip. Existing tests cover switch-click vs avatar-click separation. Native hit-test NOT RUN.
- Logic: Batch 2 selection: provider key "provider:add" collided with the add tile when a provider id is "add" (slugId("Add") = "add"). Add tile key is now "provider-add" in services/agent-settings/selection-keys.ts (manifest row, both mods). Manager and sidebar use the same owner. Shared "agent-manager.selected" wire format keeps the "provider:<id>" and "global" spellings.
- Logic: Batch 2 geometry: literal sidebar geometry in agent-list-view.ts moved to config/ui-settings/agent-settings/sidebar.ts with _PX/_OPACITY names, values unchanged. Static group trigger and panel ids replace title-derived ids. Evidence: vp test run test 220 files / 1649 tests passed; vp lint exit 0; architecture 0 errors; ui-id-contract 0 errors; build-orca-ui --check 378 managed match; vp pack exit 0.
- Logic: Points NOT ticked, with blockers. Separate persistence/install-status/inventory/provider operations: state.ts still mixes persistence with view geometry (listViewportHeight) and install-status scripts; AgentManager (native-agent-settings.ts, ~2800 lines) owns I/O and provider CRUD. Splitting needs new delivered modules (manifest rows) and native-only verification; not done in this batch. Selectable Avatar and Agent/Provider Logo reuse across mods: runtime cross-mod imports are forbidden, so sharing needs a shared primitive via the manifest; the sidebar now has one selectableAvatar, but agent-settings page and agent-launch provider-list still have their own logo tiles. Global UI-ID audit duplicate agent-settings--page-root (page-view.ts and provider-view.ts) remains.
- Logic: Targets src/components/agent-settings/, left-sidebar agent list. Existing services/agent-settings and agent-settings-page-layout.ts; switch geometry test/config/ui-settings/agent-settings/agent-rail.test.ts. Main entry mapped (T0024); verify remaining shared outputs and native behavior (NOT RUN). Evidence 90b7324.
- Logic: Batch A (de8d38b9, handoff 2026-11-30T22:50): provider screen uses its own AGENT_SETTINGS__PROVIDER_PAGE_ROOT_ID = "agent-settings--provider-page-root" (distinct surface; the value "agent-settings--page-root" now belongs only to the agent settings page; no references outside docs/ui-id-classification.md). Dead agentsPageView chain removed from page-view.ts. Inline copy launch command button literal moved to the ui-ids owner. Evidence: ui-id-contract --strict 0 errors, 0 hardcoded ID sites.
- Logic: Batch B (307428e5): install-status.ts owns command/fresh-check probe scripts, npm-managed detection and link resolution; install.ts keeps install and uninstall plans; inventory.ts owns splitInventory/applyFreshInstalled; list row/header geometry in config/ui-settings/agent-settings/agent-settings-page-layout.ts; listViewportHeight in components/agent-settings/list-viewport-height.ts. Three shared manifest rows added; routine count updates 133->136 shared files, 378->381 managed, 251->254 shared copies. Evidence: install-status and inventory tests added; relative-import closure of orca-agent-settings checked.
- Logic: Batch C (d28e6afa): readDiskInventory, probeFreshInstalled, loginShellPath, commandPathOf, realPathOf and npmInstallStatus now live in services; persistence.ts owns settings paths, readSettingsFile, removeSettingsFile and ownedProviderIcon; probe timeouts in config/system-settings/agent-settings-probes.ts. AgentManager keeps state and notifications. Benchmark instrumentation expectation for knownAgents moved from main.js to inventory.js. Evidence: vp pack exit 0; build-orca-ui --check 383 managed match; vp test run test 223 files / 1652 tests passed; vp lint src test --type-aware --type-check --max-warnings 0 exit 0; architecture-contract 0 errors; ui-id-contract --strict 0 errors; python scripts/benchmark-pages-test.py 24 OK.
- Logic: Ticked with evidence: Selectable Avatar (the sidebar selectableAvatar is the only implementation; its three consumers agentLogoButton, providerLogo and providerAddItem use it; the agent settings page has no selectable avatar tile to migrate). Centralized UI IDs (zero hardcoded sites; provider and copy-button IDs in config). Inventory retrieval (inventory.ts owns disk read, fresh probe and merge; AgentManager only orchestrates generation and state).
- Logic: Still unchecked, concrete remaining work: (1) persistence writes still in AgentManager (writeRun, writePrograms, writePermissions, manager writes, provider file save/delete, LiteLLM and icon file writes). (2) Installation: runUninstall, confirm and cancel execute npm uninstall inside AgentManager. (3) Provider configuration operations and (4) add/modify/delete: not started; makeCard, fillCard, saveCard, saveProvider and deleteProvider remain in AgentManager. (5) Agent Logo and Provider Logo: parts.ts icon() and left-sidebar agent-list-view icon() are duplicate implementations (3px radius, equivalent fallback) that should be one shared component mapped to both mods; the provider logo in components/agent-launch/provider-list.ts is outside this Scope and owned by T0009, so it is not edited. (6) Complete delivery outcome depends on 1-5.
- Logic: Merge of refactor/ai-first-ui-architecture (2026-11-30, merge commits 5482fa7b and 4a55d140; the coordinator asked for a rebase, but 26 replayed commits conflicted, so the target was merged once instead). Sidebar conflict resolved by taking the target agent list view and agent list modules under the renamed agent-list paths; selection keys consolidated onto config/definitions/agent-settings-selection.ts (services selection-keys.ts removed); AGENT_SETTINGS__PROVIDER_PAGE_ROOT_ID kept (approved). Generated mods regenerated from source, never hand-merged. node_modules was a symlink into another worktree; replaced with a local copy-on-write clone.
- Logic: Batch D (persistence and provider operations): settings and provider file reads/writes go through services/agent-settings/persistence.ts (readSettingsText, writeSettingsText, readProvidersText, writeProvidersText, readProgramsText). Uninstall execution is runNpmUninstall in services/agent-settings/install.ts with timeout in config/system-settings/agent-settings-probes.ts. Provider file operations are in services/agent-settings/provider-operations.ts: addProviderRecord, updateProviderRecord and deleteProviderRecord share readProviderFile and commitProviders (validation once); testProviderModels replaces the class curl probe. AgentManager keeps card state and messages. Tests: test/services/agent-settings/provider-operations.test.ts (damaged file, unknown delete, failed host write) and install.test.ts (uninstall argv).
- Logic: Batch D logos: components/logo-icon.ts (logoIcon) is the single agent and provider logo renderer, used by components/agent-settings views, provider-view and native entry and by the sidebar agent list; parts.ts icon() and the sidebar private icon() were removed. Manifest rows deliver logo-icon.js to orca-agent-settings and orca-sidebar-projects. Exception recorded: components/agent-launch/provider-list.ts providerLogoIcon (T0009-owned) uses a different fallback and 4px radius; it was not changed.
- Logic: Batch D avatars: the sidebar selectableAvatar helper is re-extracted in components/left-sidebar/agent-list-view.ts after the merge inlined it again; agent logo button, provider logo and the add-provider tile use it (the add tile keeps its dashed border and text chains after the helper).
- Logic: Still unchecked after batch D, concrete remaining work: (1) persistence: LiteLLM status and credential staging (mktemp, chmod, writeTextFile of the API key file, python3 status and mode calls) and provider icon download (mkdir, curl, xxd, sips, mv) still run in AgentManager. (2) Provider configuration operations: LiteLLM mode and toggle operations (setLiteLLMMode, toggleLiteLLM, refreshLiteLLMStatus) remain in AgentManager. (3) Complete delivery outcome is blocked by 1 and 2.
- Logic: Gate at the final candidate of batch D: vp pack exit 0; build-orca-ui --force then --check 402 managed match; vp test run test 230 files / 1686 tests passed; vp lint src test --type-aware --type-check --max-warnings 0 exit 0; architecture-contract 0 errors; ui-id-contract --strict 0 errors; python3 scripts/benchmark-pages-test.py OK; delivered relative imports resolve for orca-agent-settings, orca-sidebar-projects, orca-agent-flyout and orca-header except the pre-existing legacy left-sidebar-agents.js (unmapped #37 debt).
- Logic: Batch E (LiteLLM and icons): services/agent-settings/litellm.ts owns the gateway status read, mode and enable/disable calls, remote credential staging (private directory, chmod, key file) and remote save with staging cleanup; LiteLLM status types moved there from components. services/agent-settings/provider-icon.ts owns GitHub avatar and page icon resolution, the curl probe, and icon download with magic-byte validation, sips conversion and move. Timeouts and byte limits are in config/system-settings/agent-settings-probes.ts. AgentManager keeps busy, error and notify state only; grep confirms no direct exec, readTextFile, writeTextFile, knownAgents or appHome calls remain in native-agent-settings.ts, page-view.ts, views.ts or provider-view.ts.
- Logic: Batch E tests: test/services/agent-settings/litellm.test.ts (status parse, failed status, gateway error text, remote staging cleanup on success and failure), provider-icon.test.ts (GitHub avatar resolution, rejected icon, PNG move) and test/components/logo-icon.test.ts (image sizing and radius, tinted svg, letter fallback). Persistence and provider-operation tests from batch D still apply.
- Logic: Delivery outcome gate for the final candidate (batch E): vp pack exit 0; build-orca-ui --force then --check 404 managed files match; vp test run test 233 files and 1697 tests passed; vp lint src test --type-aware --type-check --max-warnings 0 exit 0; architecture-contract 0 errors after staging new files; ui-id-contract --strict 0 errors; python3 scripts/benchmark-pages-test.py OK; delivered relative-import closure resolves except the pre-existing legacy left-sidebar-agents.js (unmapped #37 debt). Native hit-test and switch geometry NOT RUN.
- Logic: Complete delivery outcome ticked after every other Expected output Point was checked and the batch E gate passed. Status Done is not set; the task is awaiting the owner's integration decision.
- Logic: Native NOT RUN: switch 27x17 hit geometry, avatar/switch cross-trigger and the provider page root value change in a live window. Pre-existing legacy debt (not introduced here): mods/orca-sidebar-projects/left-sidebar-agents.js imports missing ./agent-rail-view.js; it is unmapped legacy under #37 and was left unchanged.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Agent Settings sidebar and provider screens use semantic names, service-owned inventory/install/persistence/provider CRUD, reusable selection and logo/avatar UI. Global/agent/provider identities and independent actions remain distinct. Switch visual AND hit area exactly 27×17 px; avatar and switch do not cross-trigger. Provide regression evidence and native hit-test evidence when available (T0031).

- [x] Rename legacy Agent Rail terminology according to actual Agent Settings Sidebar or agent-list responsibilities.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the required semantic naming is reflected in legacy Agent Rail terminology according to actual Agent Settings Sidebar or agent-list responsibilities, with affected consumers updated.

- [x] Separate agent configuration persistence from rendering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then agent configuration persistence and rendering have distinct responsibilities and no inappropriate coupling.

- [x] Separate agent installation and installation-status detection.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then there is distinct ownership for agent installation and installation-status detection without duplicated logic.

- [x] Separate agent inventory retrieval.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then there is distinct ownership for agent inventory retrieval without duplicated logic.

- [x] Separate provider configuration operations.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then there is distinct ownership for provider configuration operations without duplicated logic.

- [x] Separate model provider addition, modification, and deletion operations.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then there is distinct ownership for model provider addition, modification, and deletion operations without duplicated logic.

- [x] Separate reusable agent/provider selection coordination.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then there is distinct ownership for reusable agent/provider selection coordination without duplicated logic.

- [x] Preserve global selection as a distinct semantic identity.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the candidate preserves global selection as a distinct semantic identity, as shown by applicable comparison or regression evidence.

- [x] Reuse existing Selectable Avatar implementations.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the applicable consumers reuse existing Selectable Avatar implementations and preserve equivalent behavior.

- [x] Reuse existing Agent Logo and Provider Logo components where appropriate.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the applicable consumers reuse existing Agent Logo and Provider Logo components where appropriate and preserve equivalent behavior.

- [x] Preserve independent avatar selection, enablement, and installation actions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the candidate preserves independent avatar selection, enablement, and installation actions, as shown by applicable comparison or regression evidence.

- [x] Centralize remaining sidebar geometry, row dimensions, avatar dimensions, selection indicators, and switch geometry.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then there is one semantic configuration owner for remaining sidebar geometry, row dimensions, avatar dimensions, selection indicators, and switch geometry, with consumers using it and existing values preserved unless approved.

- [x] Centralize all remaining project-owned UI identifiers.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then there is one semantic configuration owner for all remaining project-owned UI identifiers, with consumers using it and existing values preserved unless approved.

- [x] Mandatory enable switch geometry — Visible switch width is exactly 27px.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then Visible switch width is exactly 27px.

- [x] Mandatory enable switch geometry — Visible switch height is exactly 17px.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then Visible switch height is exactly 17px.

- [x] Mandatory enable switch geometry — Clickable area is exactly 27 × 17px.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then Clickable area is exactly 27 × 17px.

- [x] Mandatory enable switch geometry — Remove the previous oversized invisible clickable area of approximately 34 × 27px.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the specified obsolete or redundant items are absent: the previous oversized invisible clickable area of approximately 34 × 27px.

- [x] Mandatory enable switch geometry — Preserve switch position and appearance.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the candidate preserves switch position and appearance, as shown by applicable comparison or regression evidence.

- [x] Mandatory enable switch geometry — Preserve thumb geometry.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the candidate preserves thumb geometry, as shown by applicable comparison or regression evidence.

- [x] Mandatory enable switch geometry — Preserve the surrounding selectable avatar dimensions.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the candidate preserves the surrounding selectable avatar dimensions, as shown by applicable comparison or regression evidence.

- [x] Mandatory enable switch geometry — Clicking the switch does not accidentally select the avatar.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then Clicking the switch does not accidentally select the avatar.

- [x] Mandatory enable switch geometry — Clicking the avatar does not accidentally toggle the switch.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then Clicking the avatar does not accidentally toggle the switch.

- [x] Mandatory enable switch geometry — Add or update relevant non-native regression tests.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the required additions exist and applicable tests pass: or update relevant non-native regression tests.
