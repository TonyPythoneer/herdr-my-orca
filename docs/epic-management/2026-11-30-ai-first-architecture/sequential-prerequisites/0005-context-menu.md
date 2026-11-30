# T0005 Context Menu

## Status

- [ ] Doing
  - `<Claude Code | Sonnet 5.5 | Medium | 2026-11-30T21:15+08:00>` handoff by owner directive; previous Codex session paused
  - `<Codex | GPT-6 | N/A | 2026-11-30T20:01+08:00>`
- [x] Done `<2026-11-30T22:05+08:00 | 2462aa58>`

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0005-context-menu
- Branch: epic/2026-11-30-ai-first-architecture/0005-context-menu
- Base: 89b72f4ca1ca91ce268fd263837559634bf67827
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src/components/context-menu
- Write: src/services
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Target src/components/context-menu/native-context-menu.ts; inspect checkout() and Git commands. classifyCheckout/GitKind in services/source-control/checkout-kind.ts; rules in services/tabs/context-menu.ts (11 tests). Host reads/rendering remain. Shared MenuProps/MenuTarget/Row/RowArgs now in services/tabs/context-menu-types.ts; no services→native-context-menu reverse imports. Four affected suites: 25 tests; focused lint/type and architecture 650 files/430 edges/0 errors. Evidence 06b9735, 3a8aa3d, 37fff98.
- Logic: Progress reconciliation at `0cf68f9` (source inspection; no new runtime test run): `src/services/source-control/checkout-kind.ts:5–14` owns both `git rev-parse --show-toplevel` and `--git-common-dir`, and `native-context-menu.ts:727` calls `classifyCheckout`. The earlier 06b9735 classification evidence is corroborated; broader domain commands and host reads are still open.
- Logic: Progress reconciliation on merged base 6c4b210: 2 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.

- Logic: 2026-11-30 handoff verification: domain operations live in services/{tabs,terminals,workspaces,worktrees}/_-context-menu-actions.ts (tests under test/services/_), shared types in services/tabs/context-menu-types.ts, stable command identities via itemIdentity (ids.test.ts), dismissal/focus/propagation covered by menu.flow.test.ts; remaining header/root/section dimensions and destructive color moved to config/ui-settings/context-menu.ts. Verified: full suite 1655 pass, lint/type 0, architecture 0 errors, ui-ids 0 errors. Native NOT RUN.
- Logic: 2026-11-30 handoff verification: domain operations live in services/{tabs,terminals,workspaces,worktrees}/_-context-menu-actions.ts (tests under test/services/_), shared types in services/tabs/context-menu-types.ts, stable command identities via itemIdentity (ids.test.ts), dismissal/focus/propagation covered by menu.flow.test.ts; remaining header/root/section dimensions and destructive color moved to config/ui-settings/context-menu.ts. Verified: full suite 1655 pass, lint/type 0, architecture 0 errors, ui-ids 0 errors. Native NOT RUN.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Native context menu composes items/binds events only; Git/domain operations and availability reside in services; shared menu types do not depend on native views. Stable action IDs, focus/dismissal/cancellation/nested propagation survive; regression tests exercise allowed and blocked actions.

- [x] Move Git repository classification into Git services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect context-menu owners and exercise allowed/blocked actions, dismissal and propagation
  - Then the canonical owner for Git repository classification is Git services, not the previous inappropriate owner.

- [x] Move repository root and common-directory queries into Git services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect context-menu owners and exercise allowed/blocked actions, dismissal and propagation
  - Then the canonical owner for repository root and common-directory queries is Git services, not the previous inappropriate owner.

- [x] Move business command execution into the corresponding domain services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect context-menu owners and exercise allowed/blocked actions, dismissal and propagation
  - Then the canonical owner for business command execution is the corresponding domain services, not the previous inappropriate owner.

- [x] Move terminal operations into terminal services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect context-menu owners and exercise allowed/blocked actions, dismissal and propagation
  - Then the canonical owner for terminal operations is terminal services, not the previous inappropriate owner.

- [x] Move workspace operations into workspace services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect context-menu owners and exercise allowed/blocked actions, dismissal and propagation
  - Then the canonical owner for workspace operations is workspace services, not the previous inappropriate owner.

- [x] Move tab operations into tab services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect context-menu owners and exercise allowed/blocked actions, dismissal and propagation
  - Then the canonical owner for tab operations is tab services, not the previous inappropriate owner.

- [x] Move worktree operations into worktree services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect context-menu owners and exercise allowed/blocked actions, dismissal and propagation
  - Then the canonical owner for worktree operations is worktree services, not the previous inappropriate owner.

- [x] Separate business action availability from menu rendering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect context-menu owners and exercise allowed/blocked actions, dismissal and propagation
  - Then business action availability and menu rendering have distinct responsibilities and no inappropriate coupling.

- [x] Keep menu item composition and native menu interaction within the component.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect context-menu owners and exercise allowed/blocked actions, dismissal and propagation
  - Then the candidate retains the required ownership or behavior: menu item composition and native menu interaction within the component.

- [x] Centralize reusable menu dimensions and interaction settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect context-menu owners and exercise allowed/blocked actions, dismissal and propagation
  - Then there is one semantic configuration owner for reusable menu dimensions and interaction settings, with consumers using it and existing values preserved unless approved.

- [x] Replace index-based or ambiguous menu identifiers with stable action identifiers.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect context-menu owners and exercise allowed/blocked actions, dismissal and propagation
  - Then the specified replacement is present and affected consumers use it: index-based or ambiguous menu identifiers with stable action identifiers.

- [x] Preserve menu dismissal, focus, cancellation, nested actions, and event propagation.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect context-menu owners and exercise allowed/blocked actions, dismissal and propagation
  - Then the candidate preserves menu dismissal, focus, cancellation, nested actions, and event propagation, as shown by applicable comparison or regression evidence.
