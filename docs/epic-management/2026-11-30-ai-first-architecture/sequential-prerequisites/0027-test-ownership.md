# T0027 Test ownership

## Status

- [x] Doing
  - `<Codex | GPT-6 | 2026-12-01T13:31+08:00>`
- [x] Done
  - Integrated into refactor/ai-first-ui-architecture, 2026-12-01 (local fast-forward; not pushed). Verified by t1rp: full suite 1772 passed, build-orca-ui --check, check:ts/ui-ids/architecture. Native validation NOT RUN.

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0027-test-ownership
- Branch: epic/2026-11-30-ai-first-architecture/0027-test-ownership
- Base: 69000e7f1c9a29a237f272aaacc799f82371e469
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: test
- Write: src
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Upstream bd6e635 (historical): All 135 mirror destinations exist. Primitive Select and workspace-card identity/interaction tests added; upstream full suite 214 files/1615 tests; native dispatch not exercised. [Tracker](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md#task-27-complete-test-ownership-and-regression-coverage).
- Logic: test/shared removed; helpers/support/stubs shared test infrastructure; delivered-only fixtures test/delivered. Mirror remaining owners; SCM/agent-handoff goldens component-owned. Keep mapping JSON and exact golden proof; no removing/weakening tests or excessive mocks. Evidence 389ffa4, 74140b4; 37fff98: 210 files, 1589 tests passed, tracked-file guard passed.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): Source Control interaction coverage (2026-11-30): added separate-control assertions for file discard and discard-all dialogs. They verify Cancel closes without a git command and Confirm re-verifies before discard. The recorder harness does not dispatch native events; native UI validation remains NOT RUN. The existing render goldens are checked after reversing only the three exact discard ID mappings.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): Latest local result after the nested interaction and discovery changes: full Vitest suite 214 files / 1,619 tests passed. Type/lint, strict UI-ID validation (340 definitions), architecture (657 files, 435 runtime edges), config validation, build check (368 managed outputs), delivery verification, formatting and diff checks passed. `vp check` retains one existing max-lines warning in `scripts/orca-ui-fixture.mjs`.
- Logic: Progress reconciliation on merged base 6c4b210: 10 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Tests and fixtures mirror actual source owners; delivered-only tests remain isolated; imports/mocks/mappings follow moves. Existing coverage retained and missing extracted behavior, stable IDs and independent controls covered. Full test suite passes and leaves tracked files unchanged.

- [x] Ensure tests mirror the final source ownership.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then tests mirror the final source ownership.

- [x] Move business operation tests alongside corresponding service ownership.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the source and all consumers reflect the required relocation: business operation tests alongside corresponding service ownership.

- [x] Move state coordination tests alongside corresponding composable ownership.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the source and all consumers reflect the required relocation: state coordination tests alongside corresponding composable ownership.

- [x] Keep product UI tests alongside corresponding component ownership.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the candidate retains the required ownership or behavior: product UI tests alongside corresponding component ownership.

- [x] Keep primitive tests alongside primitive ownership.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the candidate retains the required ownership or behavior: primitive tests alongside primitive ownership.

- [x] Keep delivered-only tests under `test/delivered/`.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the candidate retains the required ownership or behavior: delivered-only tests under `test/delivered/`.

- [x] Update moved imports.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the affected moved imports reflect the current canonical implementation.

- [x] Update mocked module paths.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the affected mocked module paths reflect the current canonical implementation.

- [x] Update dynamic imports.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the affected dynamic imports reflect the current canonical implementation.

- [x] Update test fixtures.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the affected test fixtures reflect the current canonical implementation.

- [x] Preserve existing coverage.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the candidate preserves existing coverage, as shown by applicable comparison or regression evidence.

- [x] Add missing regression coverage for extracted responsibilities.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the required additions exist and applicable tests pass: missing regression coverage for extracted responsibilities.

- [x] Add regression tests for dynamic ID stability.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the required additions exist and applicable tests pass: regression tests for dynamic ID stability.

- [x] Add regression tests for independent interactive controls.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the required additions exist and applicable tests pass: regression tests for independent interactive controls.

- [x] Add regression tests for architecture validation.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the required additions exist and applicable tests pass: regression tests for architecture validation.

- [x] Verify tests do not unexpectedly modify tracked files.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then recorded verification demonstrates that tests do not unexpectedly modify tracked files.

- Logic: Regression coverage added on the mirrored component test paths for recorded duplicate IDs, independent controls, and extracted behavior: Tasks Run/Delete; File Explorer toolbar; workspace settings host filters; Right Sidebar agents and header; bottom status bar, ports, floating workspace; split menu; Agent Settings provider page, agent views, and launch/settings model/provider IDs; Handoff picker; diff close isolation; Welcome Page; bottom navigation; Left Sidebar workspace-card agent rows and list. Fast and boolean toggle IDs are checked in option-toggles; provider/model surface IDs are checked in agent-config-view; workspace-card agent row identity and action are checked in workspace-card tests. The split menu and Handoff additions dispatch two distinct actions from a single recorded render. Diff has one interactive close control; its existing tab-isolation regression verifies it only closes its own pane.

- Logic: Final candidate verification (2026-12-01): `npm ci --no-audit --no-fund` exit 0; `npm run pack:ts` exit 0; `vpx src/tooling/build-orca-ui.ts --check --out .` exit 0 (515 managed files match); `npm run pack:delivery` exit 0 (750 installation files, 14 excluded test files); `vpx src/tooling/verify-output.ts --delivery` exit 0; `npm run check:ts` exit 0; `npm run check:ui-ids` exit 0 (398 definitions); `npm run check:architecture` exit 0 (866 files, 708 runtime edges); `node scripts/check-config.mjs` exit 0 (66 JSON files, 24 manifests, 1 layout); full Vitest exit 0 (256 files, 1,772 tests). `vp check` exits 1 only for existing `vite.config.ts` formatting; all changed files pass formatting and the existing config is untouched. Focused component tests passed, including the Agent Settings provider-page and view regressions. Test runs left no test-generated tracked changes. Native event dispatch: NOT RUN. Integrated SHA: pending serialized integration by t1rp.
