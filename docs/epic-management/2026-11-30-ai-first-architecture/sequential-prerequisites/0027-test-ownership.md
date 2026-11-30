# T0027 Test ownership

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

- [ ] Complete delivery outcome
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

- [ ] Update test fixtures.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the affected test fixtures reflect the current canonical implementation.

- [x] Preserve existing coverage.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the candidate preserves existing coverage, as shown by applicable comparison or regression evidence.

- [ ] Add missing regression coverage for extracted responsibilities.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the required additions exist and applicable tests pass: missing regression coverage for extracted responsibilities.

- [x] Add regression tests for dynamic ID stability.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect test ownership and run relevant regression suites and the tracked-file guard
  - Then the required additions exist and applicable tests pass: regression tests for dynamic ID stability.

- [ ] Add regression tests for independent interactive controls.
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

- Logic: 2026-11-30 progress: every test directory under test/{components,services,composables,primitives,config} has a matching src directory (scripted scan, 0 strays); added tests for workspace-path, text-search, output-style, git-status parseStatus, sidebar-plan. Open: independent-control regression tests and extracted-responsibility coverage for ~62 interactive builders still lacking stable IDs (`ui.ts audit`: 62/140) — blocked on T0017.
