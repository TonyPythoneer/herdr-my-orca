# T0016 Semantic naming

## Status

- [x] Doing
  - <Claude Code | Sonnet 5.5 | Unknown | 2026-12-01T11:00+08:00>
  - <Claude Code | Sonnet 5.5 | Unknown | 2026-12-01T00:30+08:00>
- [x] Done
  - Integrated 3c02ee91eaaca3f3b416c57610993e90ef351918 into refactor/ai-first-ui-architecture, 2026-12-01. Reopened earlier: first Done (7de0e85c) lacked per-item evidence.

## Metadata

- Worktree: /Users/tonyyang/git/herdr-my-orca/.worktrees/2026-11-30-ai-first-architecture/0016-semantic-naming
- Branch: epic/2026-11-30-ai-first-architecture/0016-semantic-naming
- Base: f8ee7c5b12b4f59d60f987e35ccf8fbff237caa9
- Target: refactor/ai-first-ui-architecture

## Evidence

Naming audit covered the full `docs/naming.md` Vocabulary across src, test, docs, skills, discovery maps and manifests. Every rename and the exceptions table (with owners/evidence) is recorded in `docs/naming.md` "Applied naming (T0016)" and "Documented exceptions (T0016)". UI IDs, Mod IDs, Layout IDs, persisted keys, host/native names and values are unchanged; generated delivery was regenerated through the existing build mappings and stale generated files for renamed sources were removed.

Checks on the candidate: `pnpm run test:ts` 1756/1756; `check:ts`, `check:architecture`, `check:ui-ids`, `check:herdr-types`, `node scripts/check-config.mjs`, `vpx src/tooling/ui.ts config audit` pass; `build-orca-ui --check` 515 managed files match.

Native validation: NOT RUN (no native infrastructure in this environment).

Independent checker (round 5, read-only) verified all 12 Expected output items individually with evidence: PASS. Earlier rounds found and fixed unrenamed vocabulary, stale generated files, a persisted `fallbackEffort` key rename (reverted, documented exception) and a golden-test historical mapping.

Open reviewer-flagged pre-existing issue, not introduced here: `src/components/left-sidebar/project-repository-logo-icon.ts` and `repository-logo-icon.ts` both define a repository logo icon (duplicate implementation); the `OWN_FILLS` table was defined in three files.

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src
- Write: test
- Write: docs
- Write: AGENTS.md
- Write: README.md
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Upstream bd6e635 (historical): Drawer/DrawerEnv/DrawerSpec/TAB_STRIP_SLIDE_MS absent from active source; gitStatusColor, WelcomePage/appBackground/activeTabBottomCurve and BottomNavigation naming slices landed. [Tracker](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md#task-16-complete-semantic-naming-migration).
- Logic: Apply [naming](../../../naming.md) by behavior; preserve native/persisted contracts. Prior flyoutX→agentLaunchOptionsX, railUnofficialOrder→unofficialAgentGroupOrder. Recheck Drawer/DrawerEnv/DrawerSpec/TAB_STRIP_SLIDE_MS (header), gitTone (SCM) with current delivery mappings (T0024); main rows now exist.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): Agent Settings logo-button naming slice (2026-11-30): renamed the agent-list avatar helper, hover state, geometry fields, and size/radius settings to describe the logo button; generated sidebar outputs were regenerated through `pack:ts`. UI ID values and the avatar-highlight prefix were preserved. Focused tests, all 1,619 TypeScript tests, architecture/UI-ID checks, delivery build and pack verification passed. `check:ts` did not effectively lint this worktree; `check:herdr-types` reports the pre-existing stale pinned-host snapshot. Native validation: `NOT RUN`.
- Logic: Progress reconciliation on merged base 6c4b210: 3 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Actual files, directories, components, types, functions, state and constants use the naming vocabulary for their behavior; discovery and documentation resolve the renamed owners. No obsolete alias except documented compatibility. All imports/consumers updated; behavior and persisted/native contracts unchanged.

- [x] Rename applicable files.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect semantic names and consumers and run relevant discovery and behavior checks
  - Then the required semantic naming is reflected in applicable files, with affected consumers updated.

- [x] Rename applicable directories.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect semantic names and consumers and run relevant discovery and behavior checks
  - Then the required semantic naming is reflected in applicable directories, with affected consumers updated.

- [x] Rename applicable component names.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect semantic names and consumers and run relevant discovery and behavior checks
  - Then the required semantic naming is reflected in applicable component names, with affected consumers updated.

- [x] Rename applicable types.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect semantic names and consumers and run relevant discovery and behavior checks
  - Then the required semantic naming is reflected in applicable types, with affected consumers updated.

- [x] Rename applicable functions in the built new-tab menu.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect semantic names and consumers and run relevant discovery and behavior checks
  - Then the required semantic naming is reflected in applicable functions in the built new-tab menu, with affected consumers updated.

- [x] Rename applicable state variables.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect semantic names and consumers and run relevant discovery and behavior checks
  - Then the required semantic naming is reflected in applicable state variables, with affected consumers updated.

- [x] Rename applicable configuration constants.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect semantic names and consumers and run relevant discovery and behavior checks
  - Then the required semantic naming is reflected in applicable configuration constants, with affected consumers updated.

- [x] Update all consumers in the built new-tab menu.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect semantic names and consumers and run relevant discovery and behavior checks
  - Then the affected all consumers in the built new-tab menu reflect the current canonical implementation.

- [x] Existing new-tab behavior tests exercise the renamed functions through their public behavior.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect semantic names and consumers and run relevant discovery and behavior checks
  - Then Existing new-tab behavior tests exercise the renamed functions through their public behavior.

- [x] Update discovery mappings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect semantic names and consumers and run relevant discovery and behavior checks
  - Then the affected discovery mappings reflect the current canonical implementation.

- [x] Update active documentation.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect semantic names and consumers and run relevant discovery and behavior checks
  - Then the affected active documentation reflect the current canonical implementation.
