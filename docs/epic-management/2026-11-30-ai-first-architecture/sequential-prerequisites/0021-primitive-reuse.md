# T0021 Primitive reuse

## Status

- [x] Doing
  - `<Codex | GPT-6 | Default | 2026-12-01T14:59+08:00>`
  - `<Claude Code | Sonnet 5.5 | Default | 2026-11-30T23:59+08:00>`
- [x] Done

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0021-primitive-reuse
- Branch: epic/2026-11-30-ai-first-architecture/0021-primitive-reuse
- Base: 369ab80ff2c9b53d6b6c8555802c43d50c912476
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src/primitives
- Write: src/components
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: [Latest upstream asset/primitive audit](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/audit-primitives-assets.md).
- Logic: Upstream bd6e635 (historical): Native Button reused for right-sidebar toggles and Agent Settings refresh; custom switch geometry still needed. Consumer behavior/labels/click tests recorded; native lifecycle NOT RUN. [Tracker](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md#task-21-complete-primitive-reuse-audit).
- Logic: DialogButton/IconButton/Select/list viewport/native HoverCard reused. copyLaunchCommandButton→DialogButton, saveOptionEditorButton→IconButton tested. Keep welcome actionButton, confirmButton, resetDefaultsButton until structure/alignment/role/order parity; native Switch lacks exact 27×17 behavior/geometry. Family inventory complete; two behavior-compatible cases reused; native event/accessibility/lifecycle and remaining acceptance open. [Primitive audit](https://github.com/TonyPythoneer/herdr-my-orca/blob/37fff98eaebed27827cc8c81460cde3dbbc0719f/docs/migration/audit-primitives-assets.md). Native NOT RUN; no speculative primitives.
- Logic: Primitive families to audit: Button, IconButton, Switch, Toggle, ToggleGroup, Checkbox, RadioGroup, Select, Menu, ContextMenu, Popover, Collapsible, ScrollArea, Dialog, AlertDialog, Toolbar, Tooltip, HoverCard, Avatar, Badge, Separator, Field, List, Tree.
- Logic: Progress reconciliation on merged base 6c4b210: 11 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.
- Logic: Native lifecycle remains unverified (NOT RUN). The pinned `types/herdr/host.d.ts` exposes `Switch` only as `ComponentType` with `new(id)` and provides no geometry, animation, focus, or teardown contract. The 27×17 custom switch therefore has no source-verifiable equivalent; native comparison evidence is still required before lifecycle acceptance.
- Logic: Rechecked pending primitive cases C19–C21 against `DialogButton`: the welcome action and launch-terminal actions still need geometry/alignment parity evidence before replacement; `confirmButton` still lacks role/accessibility label while `DialogButton` supplies both. These remain unchanged pending parity review; native UI validation is NOT RUN. Existing source/test coverage for prior `DialogButton` and `IconButton` reuse remains applicable.
- Logic: 2026-12-01 candidate: new reusable `ToggleSwitch` (`src/primitives/toggle-switch.ts`, geometry in `src/config/ui-settings/primitives/toggle-switch-geometry.ts`) preserves the 27x17 track, 11px thumb, hover border, `switch` role, checked state, label, hover callback and click-stop of the sidebar enable switch; `test/primitives/toggle-switch.test.ts` and the delivered geometry test cover it. Welcome `actionButton` and `confirmButton` now use `DialogButton`; the geometry values (heights, padding, radius, gap, text size, colours, hover) are unchanged and `confirmButton` now has the `button` role and accessible name (golden delta verified as exactly those additions). `diff` close and agent command editor triggers now use `IconButton`; diff-view golden mapping: div to Button, `w/h(22)` to `size(22)`, added `flex_none`, hover now also sets the same muted `text_color`, every other recorded call (id, role, label, tooltip, radius 6, colours, hover background, click) identical. Delivery manifest rows were added for the new copies.
- Logic: Retained custom: Launch terminal settings button keeps its own element because `DialogButton` disabled dims to 0.4 opacity and drops the pointer, while the current control keeps muted colours and its tooltip when disabled; the Launch terminal action bar keeps its icon, flexible label and key hint, and gained the missing `button` role and accessible name. The two 36x20 settings switches in `page-view.ts` and `native-agent-settings.ts` remain duplicates of each other pending a primitive with that geometry; the Tasks On/Off pill remains a toggle. Remaining audit rows marked probe required (C05, C07, C09, C11, C12, C14, C17, C22, C26 to C28, C30 to C37, C44) are not migrated.
- Logic: Remaining native verification (NOT RUN; needs an eligible unlocked desktop): `vpx src/tooling/ui.ts open <page>` for the affected page, then `vpx src/tooling/ui.ts tree --map` and compare the labelled control geometry and role with the unit expectations; expected result is no geometry or label difference from the recorded values. Remaining native lifecycle check for T0021: confirm the sidebar enable switch, welcome buttons and confirm buttons dispose cleanly when their overlay closes.
- Logic: Not migrated in this candidate, with reasons: audit rows C08, C10 and C13 (IconButton candidates) are kept custom: C08 has no stable ID and uses native `.disabled()` with 0.5 opacity, and C10 and C13 inherit their glyph colour from the parent while `IconButton` sets its own colour and a hover foreground, so visual parity cannot be shown without the native host (NOT RUN); C15 (Tasks back button) and C18 (agent launch options settings shortcut) now use `IconButton` with unchanged id, size, label, tooltip and hover; C06 as named in the audit is a saved-project row, not an icon button; C28 is done: both 36x20 agent switches now use `SettingsToggleSwitch` (`src/primitives/settings-toggle-switch.ts`, geometry in `settings-toggle-switch-geometry.ts`, tests in `test/primitives/settings-toggle-switch.test.ts`); C48 is done: `repo-mark.ts` (test-only, config-driven) replaced the hard-coded `project-mark.ts`, so production now uses the config constants and the test covers the production file; C49 is kept: the agent-settings badge and the Tasks badge differ in background, text colour and constants, so merging them would change appearance. T0021 therefore stays open.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then For every listed family, actual consumers use equivalent native capability, existing primitive, or native composition in that order; each remaining custom implementation has concrete missing-capability evidence. No cosmetic-only consolidation. Regression evidence preserves geometry, accessibility, independent actions and lifecycle.

- [x] For each applicable primitive — Identify existing implementations.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation for For each applicable primitive
  - When the implementer and verifier inspect each primitive family against native capability and exercise geometry, accessibility, behavior and lifecycle checks
  - Then path-specific evidence records the result of the required inspection: Identify existing implementations.

- [x] For each applicable primitive — Identify actual native equivalents.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation for For each applicable primitive
  - When the implementer and verifier inspect each primitive family against native capability and exercise geometry, accessibility, behavior and lifecycle checks
  - Then path-specific evidence records the result of the required inspection: Identify actual native equivalents.

- [x] For each applicable primitive — Identify duplicate implementations.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation for For each applicable primitive
  - When the implementer and verifier inspect each primitive family against native capability and exercise geometry, accessibility, behavior and lifecycle checks
  - Then path-specific evidence records the result of the required inspection: Identify duplicate implementations.

- [x] For each applicable primitive — Identify existing consumers.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation for For each applicable primitive
  - When the implementer and verifier inspect each primitive family against native capability and exercise geometry, accessibility, behavior and lifecycle checks
  - Then path-specific evidence records the result of the required inspection: Identify existing consumers.

- [x] For each applicable primitive — Reuse native functionality where equivalent.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation for For each applicable primitive
  - When the implementer and verifier inspect each primitive family against native capability and exercise geometry, accessibility, behavior and lifecycle checks
  - Then the applicable consumers reuse native functionality where equivalent and preserve equivalent behavior.

- [x] For each applicable primitive — Otherwise reuse existing project primitives where behavior matches.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation for For each applicable primitive
  - When the implementer and verifier inspect each primitive family against native capability and exercise geometry, accessibility, behavior and lifecycle checks
  - Then the candidate and recorded evidence satisfy this requirement: Otherwise reuse existing project primitives where behavior matches.

- [x] For each applicable primitive — Otherwise compose existing native functionality.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation for For each applicable primitive
  - When the implementer and verifier inspect each primitive family against native capability and exercise geometry, accessibility, behavior and lifecycle checks
  - Then the candidate and recorded evidence satisfy this requirement: Otherwise compose existing native functionality.

- [x] For each applicable primitive — Retain custom implementations only when a genuine missing capability justifies them.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation for For each applicable primitive
  - When the implementer and verifier inspect each primitive family against native capability and exercise geometry, accessibility, behavior and lifecycle checks
  - Then the candidate and recorded evidence satisfy this requirement: Retain custom implementations only when a genuine missing capability justifies them.

- [x] For each applicable primitive — Update consumers.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation for For each applicable primitive
  - When the implementer and verifier inspect each primitive family against native capability and exercise geometry, accessibility, behavior and lifecycle checks
  - Then the affected consumers reflect the current canonical implementation.

- [x] For each applicable primitive — Preserve behavior and appearance.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation for For each applicable primitive
  - When the implementer and verifier inspect each primitive family against native capability and exercise geometry, accessibility, behavior and lifecycle checks
  - Then the candidate preserves behavior and appearance, as shown by applicable comparison or regression evidence.

- [x] For each applicable primitive — Preserve accessibility.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation for For each applicable primitive
  - When the implementer and verifier inspect each primitive family against native capability and exercise geometry, accessibility, behavior and lifecycle checks
  - Then the candidate preserves accessibility, as shown by applicable comparison or regression evidence.
- Logic: 2026-12-01 owner amendment moves native Application interaction acceptance to a separate GitHub issue; the T0021 completion basis is logic migration, architecture, non-native CI, and unit/mock tests. The native lifecycle point remains unchecked, is moved to the native issue, and is NOT RUN.
- Logic: 2026-12-01 (Codex): verified after rebase onto `369ab80ff2c9b53d6b6c8555802c43d50c912476`; `npm ci` exit 0. Gates: `npm run pack:ts` 0; `vpx src/tooling/build-orca-ui.ts --out . --check` 0; `npm run pack:delivery` 0; `vpx src/tooling/verify-output.ts --delivery` 0; `npm run check:ts` 0; `npm run check:ui-ids` 0; `npm run check:architecture` 0; `vpx src/tooling/check-config.ts` 0; `vp test run test` 0 (259 files, 1787 tests). The attempted live tree lookup found no visible Herdr window; native interaction/lifecycle evidence is NOT RUN.
