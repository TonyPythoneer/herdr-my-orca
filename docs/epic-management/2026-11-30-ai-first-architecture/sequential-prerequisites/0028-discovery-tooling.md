# T0028 Discovery tooling

## Status

- [x] Doing
  - `<Claude Code | Sonnet 5.5 | Default | 2026-11-30T23:59+08:00>`
- [x] Done
  - Verified 2026-12-01 on 232de45b: `ui.ts find|where|outline|pages|config find` resolve current owners, IDs and delivery mappings; tooling tests pass. Integrated in refactor/ai-first-ui-architecture. Native validation NOT RUN.

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0021-0023-0028-primitive-native-discovery
- Branch: epic/2026-11-30-ai-first-architecture/0021-0023-0028-primitive-native-discovery
- Base: 6bab647e
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src/tooling
- Write: test/tooling
- Write: docs
- Write: AGENTS.md
- Write: README.md
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Upstream bd6e635 (historical): Header/Agent Launch Options/Agent Settings semantic lookups and agent-flyout shared-source test discovery specifically verified; retain broader component/test discoverability checks unchecked until fully verified. [Tracker](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md#task-28-complete-discovery-tooling-migration).
- Logic: Use AGENTS discovery: find, where, outline/mod, pages, config find. Verify Header, New Tab Menu, Agent Launch Options, Agent Settings, Right Sidebar Agents, SCM, Bottom Status Bar, Workspace Settings, Tasks, Worktree Dialog. where prioritizes canonical src (bde3403; test/tooling/ui.test.ts); rerun prior successful lookups.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): [x] Ensure discovery reflects the current canonical source architecture.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): [x] Ensure identifier lookup resolves the canonical definition.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): [x] Ensure identifier lookup resolves actual consumers.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): [x] Ensure native entry lookup resolves the actual typed entry.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): [x] Ensure configuration lookup resolves the canonical setting.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): [x] Ensure deployment mapping is discoverable.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): [x] Remove stale source-directory assumptions.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): Follow-up lookup fixes: `outline orca-agent-flyout` now prints the typed native entry and its exact `src/build-entries.json` output, even though the file exports a default factory call rather than a named declaration. `where sidebar-projects--workspace-list` now lists its canonical definition and runtime consumer. Regression tests cover both cases. `mods/orca-tab-dropdown/tab-dropdown-ids.js` is unreferenced and absent from current build manifests; the active New Tab Menu definitions already live in `src/config/definitions/ui-ids/new-tab-menu-ids.ts`. The orphan delivery file remains legacy output under #37, not a canonical owner.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): `config find TAB_BAR` resolves the tab bar constants to `src/config/ui-settings/header/tab-bar.ts`; `pages` lists the current layout mounts and mod/native ownership. `find button` returns canonical component controls. `where source-control--discard-cancel-button` resolves the runtime control and lists both its UI ID definition and source consumer.
- Logic: Upstream a6e5cd7 (historical, superseded on this candidate): Follow-up audit of the reported gaps resolved `src/components/agent-launch/native-agent-flyout.ts` to `mods/orca-agent-flyout/main.js`; the current candidate instead maps `src/components/agent-launch/native-agent-launch-options.ts` to that entry, confirmed by `outline orca-agent-flyout` on 2026-12-01. The historical `where sidebar-projects--workspace-list` result lists runtime source consumers and its definition; `outline orca-tab-dropdown` showed the four orphan `TAB_DROPDOWN__*` declarations only in legacy `mods/orca-tab-dropdown/tab-dropdown-ids.js`, while the active owner is `src/components/new-tab-menu/native-new-tab-menu.ts`. The orphan output remains #37 legacy debt.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): Source-directory audit: `knownSources()` covers components, primitives, composables, services, and config; component discovery intentionally scans only render-owning components, primitives, and composables. No stale source-root assumption was found.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): [x] Remove stale identifier mappings.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): [x] Remove obsolete active naming aliases unless compatibility requires them.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): Final alias/mapping audit (2026-11-30): discovery source paths had no stale mappings; all 93 destinations in `docs/migration/src-mods-to-owner.json` now exist and are regression-checked. Updated seven stale destinations to current owners and removed the retired pure-reexport owner. Removed the byte-identical, non-entry `native-agent-launch-options.ts` alias; its tests now import the canonical `native-agent-flyout.ts`. Active UI ID classification paths now use the renamed Right Sidebar Agents source. The `TAB_DROPDOWN__*` references remain only in an unmapped legacy delivered file under #37; current source definitions are canonical.
- Logic: Progress reconciliation on merged base 6c4b210: 9 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.
- Logic: The two specifically checked upstream requirements for Header/Agent Launch Options/Agent Settings lookup and agent-flyout shared-source test discoverability are narrower than this contract's all-surface checks; retain the broader two scenarios unchecked. At 0cf68f9, src/build-entries.json maps orca-agent-flyout-main to src/components/agent-launch/native-agent-launch-options.ts; earlier native-agent-flyout.ts references are historical.
- Logic: Final-candidate verification 2026-12-01 (non-native): `vpx src/tooling/ui.ts find ToggleSwitch` resolves `src/primitives/toggle-switch.ts`; `config find TOGGLE_SWITCH` resolves `src/config/ui-settings/primitives/toggle-switch-geometry.ts`; `where AGENT_SETTINGS__AGENT_ENABLE_SWITCH_ID_PREFIX` resolves its definition and the `agent-list-view.ts` consumer; `where welcome-page--add-project-button` lists source, owner `orca-landing`, tests and consumers; `find "Launch terminal"` resolves both launch controls; `outline orca-sidebar-projects` prints entry and delivery mapping; `pages` lists every mount. `pnpm run check:ts`, `test:ts` (249 files, 1747 tests), `check:herdr-types`, `check:ui-ids`, `check:architecture` and `pack:delivery` pass. `where` now also resolves a fully expanded runtime ID such as `agent-settings--agent-enable-switch-claude` to the control that builds its template (`findEntity` falls back to the longest literal template prefix; `test/tooling/ui-index.test.ts`), and `ToggleSwitch` is a shared control so its ID, label and `switch` role stay indexed.
- Logic: `Done` stays unchecked: the Doing to Done transition requires squash, push, rebase and merge into the Target, which are not authorized here.
- Logic: Rerun lookups 2026-12-01: `config find TAB_BAR`, `where source-control--discard-cancel-button`, `where sidebar-projects--workspace-list`, `find button`, and `outline` for orca-header, orca-agent-settings, orca-agent-flyout, orca-right-sidebar-agents, orca-changes, orca-status-bar, orca-workspace-settings, orca-tasks, orca-worktree and orca-tab-dropdown all resolve a typed entry and its delivery mapping. Not rerun by hand: Right Sidebar Agents, New Tab Menu and Bottom Status Bar by display name (`find` returns config definitions first); they resolve through `outline` of their mods. CI steps run locally: `check:ts`, `test:ts`, `check:ui-ids`, `check:architecture`, `check:herdr-types`, `node scripts/check-config.mjs`, `build-orca-ui --check`, `pack:ts`, `pack:delivery`, `verify-output --delivery`, Python `ui-snapshot` tests. `vp check` reports formatting issues in 21 files that this work did not change (pre-existing at the base commit, also `src/components/dialogs/native-confirm.ts` which was formatted here).

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Current find/where/outline/mod/pages/config queries resolve actual semantic owner, canonical definition, consumers, native entry, config, associated tests and delivery mapping across all named surfaces. Remove stale path assumptions/aliases except compatibility; provide representative command/output and regression tests.

- [x] Ensure discovery reflects the current canonical source architecture.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the relevant find, where, outline, pages and config queries and discovery regression tests
  - Then discovery reflects the current canonical source architecture.

- [x] Ensure identifier lookup resolves the canonical definition.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the relevant find, where, outline, pages and config queries and discovery regression tests
  - Then identifier lookup resolves the canonical definition.

- [x] Ensure identifier lookup resolves actual consumers.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the relevant find, where, outline, pages and config queries and discovery regression tests
  - Then identifier lookup resolves actual consumers.

- [x] Ensure component lookup resolves the correct semantic owner.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the relevant find, where, outline, pages and config queries and discovery regression tests
  - Then component lookup resolves the correct semantic owner.

- [x] Ensure native entry lookup resolves the actual typed entry.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the relevant find, where, outline, pages and config queries and discovery regression tests
  - Then native entry lookup resolves the actual typed entry.

- [x] Ensure configuration lookup resolves the canonical setting.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the relevant find, where, outline, pages and config queries and discovery regression tests
  - Then configuration lookup resolves the canonical setting.

- [x] Ensure associated tests are discoverable.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the relevant find, where, outline, pages and config queries and discovery regression tests
  - Then associated tests are discoverable.

- [x] Ensure deployment mapping is discoverable.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the relevant find, where, outline, pages and config queries and discovery regression tests
  - Then deployment mapping is discoverable.

- [x] Remove stale source-directory assumptions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the relevant find, where, outline, pages and config queries and discovery regression tests
  - Then the specified obsolete or redundant items are absent: stale source-directory assumptions.

- [x] Remove stale identifier mappings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the relevant find, where, outline, pages and config queries and discovery regression tests
  - Then the specified obsolete or redundant items are absent: stale identifier mappings.

- [x] Remove obsolete active naming aliases unless compatibility requires them.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the relevant find, where, outline, pages and config queries and discovery regression tests
  - Then the specified obsolete or redundant items are absent: obsolete active naming aliases unless compatibility requires them.

- Logic: 2026-11-30 closure: `ui.ts where <component>` now prints owner mod and mirrored tests (e.g. `where Menu` → owner orca-context-menu, tests test/components/context-menu/*). Regression: test/tooling/ui.test.ts. find/where/outline/mod/pages/config queries exercised; vp test 224+ files pass.
- Logic: Current `vpx src/tooling/ui.ts outline orca-agent-flyout` output confirms `src/components/agent-launch/native-agent-launch-options.ts -> mods/orca-agent-flyout/main.js`; `native-agent-flyout.ts` does not exist in this worktree. Retain the current canonical entry and its tests rather than applying the stale rename note.
- Logic: Final-candidate discovery pass (2026-12-01): `find button`, `where` for Header, New Tab Menu, Agent Launch Options, Agent Settings, Right Sidebar Agents, SCM, Bottom Status Bar, Workspace Settings, Tasks and Worktree Dialog, `outline` for all ten named mods, `pages`, and `config find` for all ten named surfaces resolved their current owners, consumers/tests, source entries, layout mounts and settings. Right Sidebar Agents uses the existing `agent-sessions-ids.ts` definitions (`agent-sessions--root`, `agent-sessions--live-agents-list`, and `agent-sessions--search-clear-button`); `where` resolves their source, owner, tests, definition and consumers, so no new UI IDs were added. `test/tooling/ui.test.ts` and the full tooling suite pass.
