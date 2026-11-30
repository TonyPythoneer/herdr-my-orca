# T0028 Discovery tooling

## Status

- [ ] Doing
- [ ] Done

## Metadata

- Worktree:
- Branch:
- Base:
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
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): Follow-up audit of the reported gaps: current `outline orca-agent-flyout` resolves `src/components/agent-launch/native-agent-flyout.ts` to `mods/orca-agent-flyout/main.js`; `where sidebar-projects--workspace-list` lists runtime source consumers and its definition; `outline orca-tab-dropdown` shows the four orphan `TAB_DROPDOWN__*` declarations only in legacy `mods/orca-tab-dropdown/tab-dropdown-ids.js`, while the active owner is `src/components/new-tab-menu/native-new-tab-menu.ts`. These findings are already covered by the current index; the orphan output is retained as #37 legacy debt.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): Source-directory audit: `knownSources()` covers components, primitives, composables, services, and config; component discovery intentionally scans only render-owning components, primitives, and composables. No stale source-root assumption was found.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): [x] Remove stale identifier mappings.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): [x] Remove obsolete active naming aliases unless compatibility requires them.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): Final alias/mapping audit (2026-11-30): discovery source paths had no stale mappings; all 93 destinations in `docs/migration/src-mods-to-owner.json` now exist and are regression-checked. Updated seven stale destinations to current owners and removed the retired pure-reexport owner. Removed the byte-identical, non-entry `native-agent-launch-options.ts` alias; its tests now import the canonical `native-agent-flyout.ts`. Active UI ID classification paths now use the renamed Right Sidebar Agents source. The `TAB_DROPDOWN__*` references remain only in an unmapped legacy delivered file under #37; current source definitions are canonical.
- Logic: Progress reconciliation on merged base 6c4b210: 9 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.
- Logic: The two specifically checked upstream requirements for Header/Agent Launch Options/Agent Settings lookup and agent-flyout shared-source test discoverability are narrower than this contract's all-surface checks; retain the broader two scenarios unchecked. At 0cf68f9, src/build-entries.json maps orca-agent-flyout-main to src/components/agent-launch/native-agent-launch-options.ts; earlier native-agent-flyout.ts references are historical.

## Expected output

- [ ] Complete delivery outcome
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
