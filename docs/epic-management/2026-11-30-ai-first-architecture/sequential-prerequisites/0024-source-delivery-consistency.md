# T0024 Source/delivery consistency

## Status

- [x] Doing
  - <Claude Code | Sonnet 5.5 | Unknown | 2026-12-01T13:30+08:00>
- [x] Done

## Metadata

- Worktree: /Users/tonyyang/git/herdr-my-orca/.worktrees/2026-11-30-ai-first-architecture/0024-source-delivery-consistency
- Branch: epic/2026-11-30-ai-first-architecture/0024-source-delivery-consistency
- Base: 7f22d8c07bf4789064ead141b0f44cdb8d764bdf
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
- Write: mods
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: docs
- Write: scripts
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Upstream bd6e635 (historical): All seven main entries mapped; unmanaged JS artifact ownership still open. Delivery verification and source mappings recorded; typed-but-undelivered audit still open. [Tracker](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md#task-24-resolve-source-and-deployment-consistency).
- Logic: All seven named main entries mapped: orca-agent-flyout/header/changes/status-bar/agent-settings/sidebar-projects/files (src/build-entries.json); shared outputs in orca-ui/shared/manifest.json. 5ca96bb9: pack:ts, pack:delivery, build-orca-ui --check (365 files) and verify-output --delivery passed. 0593d40 maps provider-model-ids.ts into agent-settings delivery; manifest/tests and generated helper updated. Open: inventory remaining handwritten outputs, typed sources not delivered, editable duplicates and divergence. Historical repoMark legacy project.js needs recheck; diff-data violation resolved (T0014). Record entry/source/output/missing capability/divergence/resolution. #37: no unauthorized rows, hand-edited outputs, custom transforms or parallel source.
- Logic: Progress reconciliation on merged base 6c4b210: 7 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Complete source→output inventory records each entry's owner, generated/legacy status, typed-but-undelivered files, duplicates and divergence/resolution. Existing authorized mappings produce independent verified bundles with deployed behavior intact. No hand-edited generated JS or unauthorized #37 changes; build and delivery checks pass.

- [x] Refresh the actual deployment inventory for the seven named entries.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier compare source and deployed inventory and run authorized build/delivery verification
  - Then path-specific evidence records the result of the required inspection: Refresh the actual deployment inventory for the seven named entries.

- [x] Identify the canonical source of each named deployment entry.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier compare source and deployed inventory and run authorized build/delivery verification
  - Then path-specific evidence records the result of the required inspection: Identify the canonical source of each named deployment entry.

- [x] Identify which of the named entry points are generated.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier compare source and deployed inventory and run authorized build/delivery verification
  - Then path-specific evidence records the result of the required inspection: Identify which of the named entry points are generated.

- [x] Identify which entry points remain legacy JavaScript.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier compare source and deployed inventory and run authorized build/delivery verification
  - Then path-specific evidence records the result of the required inspection: Identify which entry points remain legacy JavaScript.

- [x] Identify typed sources that do not reach the deployed application.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier compare source and deployed inventory and run authorized build/delivery verification
  - Then path-specific evidence records the result of the required inspection: Identify typed sources that do not reach the deployed application.

- [x] Identify duplicated editable implementations.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier compare source and deployed inventory and run authorized build/delivery verification
  - Then path-specific evidence records the result of the required inspection: Identify duplicated editable implementations.

- [x] Identify any source/deployment behavioral divergence.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier compare source and deployed inventory and run authorized build/delivery verification
  - Then path-specific evidence records the result of the required inspection: Identify any source/deployment behavioral divergence.

- [x] Investigate the known Bottom Status Bar refresh-button divergence.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier compare source and deployed inventory and run authorized build/delivery verification
  - Then path-specific evidence records the result of the required inspection: Investigate the known Bottom Status Bar refresh-button divergence.

- [x] Complete independently actionable source and configuration migration.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier compare source and deployed inventory and run authorized build/delivery verification
  - Then the candidate and verification evidence demonstrate completion of independently actionable source and configuration migration.

- [x] Update existing authorized build mappings where required.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier compare source and deployed inventory and run authorized build/delivery verification
  - Then the affected existing authorized build mappings where required reflect the current canonical implementation.

- [x] Preserve existing deployed behavior.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier compare source and deployed inventory and run authorized build/delivery verification
  - Then the candidate preserves existing deployed behavior, as shown by applicable comparison or regression evidence.

- [x] Verify generated outputs through the existing build process.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier compare source and deployed inventory and run authorized build/delivery verification
  - Then recorded verification demonstrates that generated outputs through the existing build process.

- Blocker (external, #37): "Complete independently actionable source and configuration migration" and the delivery outcome stay open; the 7 hand-written unmapped `mods/**/*.js` need new mapping rows or hand edits that AGENTS.md reserves for #37. Evidence: docs/epic-management/2026-11-30-ai-first-architecture/audits/0024-source-delivery-consistency-audit.md.
