# T0021 Primitive reuse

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

## Expected output

- [ ] Complete delivery outcome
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

- [ ] For each applicable primitive — Preserve native lifecycle behavior.
  - Given the current Source and this task's mandatory Scope for For each applicable primitive
  - When the implementer and verifier inspect each primitive family against native capability and exercise geometry, accessibility, behavior and lifecycle checks
  - Then the candidate preserves native lifecycle behavior, as shown by applicable comparison or regression evidence.
