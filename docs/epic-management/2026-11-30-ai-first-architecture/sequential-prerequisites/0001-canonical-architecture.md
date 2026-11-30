# T0001 Canonical architecture

## Status

- [x] Doing
  - `<Codex | GPT-6 | N/A | 2026-11-30T17:00+08:00>`
- [ ] Done

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0001-canonical-architecture
- Branch: epic/2026-11-30-ai-first-architecture/0001-canonical-architecture
- Base: 6c4b210c86b5a0a66e0a6dcbd917760c1593b92b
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
- Write: src/build-entries.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Six canonical source layers; src/mods removed. test/shared migrated; helpers/support/stubs are shared test infrastructure (T0027).
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): [x] Ensure the canonical source structure remains: `src/primitives/`, `src/components/`, `src/composables/`, `src/services/`, `src/config/`, `src/tooling/`.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): [x] Ensure `src/mods/` does not exist.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): [x] Keep root `mods/` as the deployment destination only.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): [x] Keep native entry points colocated with their semantic component owners using `native-<role>.ts`.
- Logic: Upstream 0cf68f9 (historical, reverify final candidate): Current audit (2026-11-30): top-level `src/` still contains only the six canonical layers plus `build-entries.json`; `src/mods/` is absent; all 24 `main.js` build entries point to a `native-*.ts` under `src/components/`; root `mods/` remains deployment outputs. The remaining source-directory and test-mirror audit stays open under Task 14/27.
- Logic: Progress reconciliation on merged base 6c4b210: 4 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then A canonical six-layer source tree; no src/mods or deployment-shaped source; native entry beside its semantic owner; tests mirror owners, delivered-only tests remain under test/delivered. Deliver actual moves/import updates and passing architecture checks, not a proposed tree.

- [x] Ensure the canonical source structure remains: `src/primitives/`, `src/components/`, `src/composables/`, `src/services/`, `src/config/`, `src/tooling/`.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect the six-layer tree, imports, mirrored tests and architecture checker
  - Then the canonical source structure remains: `src/primitives/`, `src/components/`, `src/composables/`, `src/services/`, `src/config/`, `src/tooling/`.

- [x] Ensure `src/mods/` does not exist.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect the six-layer tree, imports, mirrored tests and architecture checker
  - Then `src/mods/` does not exist.

- [x] Keep root `mods/` as the deployment destination only.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect the six-layer tree, imports, mirrored tests and architecture checker
  - Then the candidate retains the required ownership or behavior: root `mods/` as the deployment destination only.

- [x] Keep native entry points colocated with their semantic component owners using `native-<role>.ts`.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect the six-layer tree, imports, mirrored tests and architecture checker
  - Then the candidate retains the required ownership or behavior: native entry points colocated with their semantic component owners using `native-<role>.ts`.

- [x] Eliminate any remaining source organization that mirrors deployment mod directories rather than actual responsibilities.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect the six-layer tree, imports, mirrored tests and architecture checker
  - Then no applicable instances remain of any remaining source organization that mirrors deployment mod directories rather than actual responsibilities.

- [x] Ensure tests mirror their canonical source owners.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect the six-layer tree, imports, mirrored tests and architecture checker
  - Then tests mirror their canonical source owners.

- [x] Preserve `test/delivered/` exclusively for delivered-only implementations.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect the six-layer tree, imports, mirrored tests and architecture checker
  - Then the candidate preserves `test/delivered/` exclusively for delivered-only implementations, as shown by applicable comparison or regression evidence.

## Verification evidence

- `src/` has exactly the six canonical layer directories and `build-entries.json`; no nested source directory matches a root deployment mod name, and `src/mods/` is absent.
- All 24 `main.js` entries map to existing `src/components/native-*.ts` owners. The deployment tree contains no TypeScript implementation files.
- Canonical test files remain under their corresponding source-owner directories. Moved host/recorder fixtures to `test/support/` or their component test owner; moved source-owned goldens alongside their tests. The remaining `test/delivered/` files test deployment artifacts, keys, or recorded delivery snapshots.
- `npm run check:architecture`: 656 files, 435 runtime edges, 0 errors. `vp test run test/tooling/architecture-contract.test.ts`: 1 file, 18 tests passed.
- `pnpm run pack:ts` passed; `vpx src/tooling/build-orca-ui.ts --check --out .` reports 368 managed files match.
- `vp test run test`: 215 files, 1,634 tests passed. `npm run check:ts` exited 0. `vp fmt --check test` and `git diff --check` passed.
- Native UI validation: NOT RUN; it is recorded in T0031 and remains a separate acceptance stage.
