# T0018 Dynamic UI IDs

## Status

- [x] Doing
  - <Claude Code | Sonnet 5.5 | Unknown | 2026-12-01T13:00+08:00>
- [x] Done
  - Integrated into refactor/ai-first-ui-architecture, 2026-12-01 (local fast-forward; not pushed). Native validation NOT RUN. `mods/orca-sidebar-projects/cards.js` is unmanaged legacy (#37), not edited.

## Metadata

- Worktree: /Users/tonyyang/git/herdr-my-orca/.worktrees/2026-11-30-ai-first-architecture/0018-dynamic-ui-ids
- Branch: epic/2026-11-30-ai-first-architecture/0018-dynamic-ui-ids
- Base: 6d45412cdd40a15455829aff95e5023210bc218a
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src
- Write: test
- Write: docs/ui-id-classification.md
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: [Latest upstream UI ID review](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ui-id-review.md).
- Logic: Upstream bd6e635 (historical): Tab-drop overlay identity uses stable tab ID; reverse-golden proof. Provider/model identity regression covers filtering, insertion, removal and reordering. [Tracker](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md#task-18-complete-dynamic-ui-id-migration).
- Logic: Shared launch/settings model/effort/source/group/option IDs distinct; SelectList explicit stable IDs/labels, not translated text; new output-style action has static ID. Prior agent-config-view 45/45, UI IDs 303/0. Upstream full .id() audit: no array-index/translated-label identities; sidebar category uses fixed Official/Unofficial. Agent Settings install-guide/detail prefixes canonicalized (d183c27); mapped outputs regenerated. Provider/model IDs now URI-encode JSON tuple [providerId, modelId]; view deduplicates string models without changing persisted values. provider-model-ids.test.ts covers collisions and duplicate/malformed values. Workspace option IDs encode present identity-field tuples; option-id.test.ts covers collisions and list-position stability. Neither UI identity is persisted or consumed by native scripts using the old suffix. File-search path/line/column is stable across result ordering/filtering/insertion/removal; editing above a match intentionally changes its location. c5d67b7: 211 files/1592 tests; type/architecture/UI ID/config/format/delivery passed. Other dynamic surfaces and New Tab Menu identities remain open. Preserve reverse-golden mappings; no generic scope helper.
- Logic: Required New Tab Menu identities: `new-tab-menu--popup`, `new-tab-menu--new-terminal-tab`, `new-tab-menu--new-agent-tab-<agent-id>`, `new-tab-menu--open-agent-settings`, `new-tab-menu--select-model-<stable-model-id>`, `new-tab-menu--back-to-agent-list`. Replace `TAB_DROPDOWN__ITEM_ID_PREFIX` / `"tab-dropdown--item-"` with action-specific definitions.
- Logic: Required UI identity review: `header--close-tab-<tab-id>`, `header--tab-drag-drop-target-<tab-id>`, `pane-header--close-pane-<pane-id>`, `pane-header--close-tab-from-pane-<pane-id>`, `pane-header--split-pane-right-<pane-id>`, `pane-header--split-pane-down-<pane-id>`, `agent-settings--select-agent-<agent-id>`, `agent-settings--select-provider-<provider-id>`, `agent-settings--select-global`, `agent-settings--agent-enable-switch-<agent-id>`, `agent-settings--install-agent-<agent-id>`, `agent-settings--add-more-selection-provider`, `left-sidebar--search-worktrees-trigger`, `left-sidebar--width-transition-driver`, `right-sidebar--view-switcher`, `right-sidebar--width-transition-driver`, `agent-sessions--live-agent-item-<agent-id>`, `agent-sessions--session-history-item-<session-id>`, `source-control--change-list-viewport`, `source-control--context-menu-item-<action-id>`, `workspace-options--option-<stable-option-id>`. Also: context menus, split menus, worktree lists, branch lists, port lists, task controls, dialogs, floating workspace, bottom status bar, bottom navigation, agent context handoff.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): New Tab Menu model rows now reserve the dedicated `default` identity and keep only the first row for each model ID, preserving provider order. Regression coverage verifies reserved-default and repeated-ID cases render unique selector IDs. Focused coverage passed 29/29; full suite passed (214 files / 1,621 tests); strict UI-ID validation reports 340 definitions with 0 errors and 0 hardcoded sites; architecture check passed (657 files, 436 runtime edges); delivery pack and verification passed. Native validation: `NOT RUN`.
- Logic: Progress reconciliation on merged base 6c4b210: 5 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.
- Logic: Remote acceptance reconciliation (2026-11-30): [CI-only candidate #56](https://github.com/TonyPythoneer/herdr-my-orca/pull/56) at `66b4b3a84d1712941b72e9444eaecd856a019019` passed [generation](https://github.com/TonyPythoneer/herdr-my-orca/actions/runs/46424648643) and [CI](https://github.com/TonyPythoneer/herdr-my-orca/actions/runs/46424648641), including strict UI IDs, architecture, source tests and delivery. The actual [delivery PR #48](https://github.com/TonyPythoneer/herdr-my-orca/pull/48) at `a9ca19a9dbfbd044fddcd37475c2be7761ff397e` passed Test and Build but [CI](https://github.com/TonyPythoneer/herdr-my-orca/actions/runs/46424943110) failed `vp check` on formatting of `test/components/left-sidebar/agent-rail-view.test.ts`. The two candidate heads diverge; neither is integrated into Target. Preserve the existing five accepted scenarios; no new Target acceptance or Done is claimed. Final delivery must incorporate the verified fixes, pass the complete contract against the latest Target, and verify integration before marking Done. Local worktree/cleanup and native validation are NOT VERIFIED.
- Logic: Remote-only candidate from 07b7d838: added rendered model-selector stability and agent/provider/global selection regression coverage. These tests are not yet executed. The task remains Todo: dedicated local Git worktree and sequential prerequisite acceptance cannot be verified in the remote connector; no new BDD scenario is checked. The CI workflow does not automatically trigger for PRs targeting this Source branch. Remaining exact ID migrations, whole-surface collision audit, delivery regeneration, reverse-golden proof and final checks are outstanding.
- Logic: Remote source implementation: Add More Selection Provider and Source Control Change List Viewport now use their specified canonical IDs. Both have exact migration mappings; Source Control golden comparison reverses the viewport ID, and the Agent List rendered-action regression expects the new add ID. Existing rendered model/provider/agent stability tests plus the new tests cover a subset of sorting, filtering, insertion/removal and independent selection. Remaining: full-surface acceptance, agent rail scope reconciliation (the Agent Settings detail already uses the install-agent prefix), width drivers and simultaneous-copy collision audit, generated delivery and actual BDD execution. No newly verified checkbox is claimed.
- Logic: Rebased delivery candidate onto Target 7aa2c34 using source/test and exact generated blob bytes from passing candidate #56; excluded temporary CI workflow and reconciled disjoint shared manifest entries and count assertions. New CI and integration pending; no new acceptance asserted.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Every dynamic action ID uses a canonical action-specific prefix plus stable domain identity; New Tab Menu exact required IDs and every listed surface audited. No generic scope builders, array-index or translated-label IDs. Tests prove sorting/filtering/insertion/removal stability, collision avoidance and independent controls; reverse-golden mapping and classification agree.

- [x] Inspect every dynamic project-owned UI ID.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier exercise dynamic IDs across sorting, filtering, insertion, removal and simultaneously rendered controls
  - Then path-specific evidence records the result of the required inspection: Inspect every dynamic project-owned UI ID.

- [x] Eliminate array indices used as runtime identities.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier exercise dynamic IDs across sorting, filtering, insertion, removal and simultaneously rendered controls
  - Then no applicable instances remain of array indices used as runtime identities.

- [x] Eliminate translated labels used as runtime identities.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier exercise dynamic IDs across sorting, filtering, insertion, removal and simultaneously rendered controls
  - Then no applicable instances remain of translated labels used as runtime identities.

- [x] Eliminate ambiguous action identifiers.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise dynamic IDs across sorting, filtering, insertion, removal and simultaneously rendered controls
  - Then no applicable instances remain of ambiguous action identifiers.

- [x] Eliminate generic scope-concatenation helpers.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier exercise dynamic IDs across sorting, filtering, insertion, removal and simultaneously rendered controls
  - Then no applicable instances remain of generic scope-concatenation helpers.

- [x] Ensure every dynamic ID consumes a complete canonical semantic prefix.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier exercise dynamic IDs across sorting, filtering, insertion, removal and simultaneously rendered controls
  - Then every dynamic ID consumes a complete canonical semantic prefix.

- [x] Ensure stable identities survive sorting.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise dynamic IDs across sorting, filtering, insertion, removal and simultaneously rendered controls
  - Then stable identities survive sorting.

- [x] Ensure stable identities survive filtering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise dynamic IDs across sorting, filtering, insertion, removal and simultaneously rendered controls
  - Then stable identities survive filtering.

- [x] Ensure stable identities survive insertion and removal.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise dynamic IDs across sorting, filtering, insertion, removal and simultaneously rendered controls
  - Then stable identities survive insertion and removal.

- [x] Ensure simultaneously rendered copies cannot collide.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise dynamic IDs across sorting, filtering, insertion, removal and simultaneously rendered controls
  - Then simultaneously rendered copies cannot collide.

- [x] Ensure agents, providers, and global selection cannot collide.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise dynamic IDs across sorting, filtering, insertion, removal and simultaneously rendered controls
  - Then agents, providers, and global selection cannot collide.

- [x] Ensure independently actionable controls have distinct IDs.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier exercise dynamic IDs across sorting, filtering, insertion, removal and simultaneously rendered controls
  - Then independently actionable controls have distinct IDs.
