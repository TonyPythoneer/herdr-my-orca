# T0030 Non-native validation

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
- Write: src
- Write: test
- Write: scripts
- Write: docs
- Write: mods
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): VERIFIED.
- Logic: Upstream bd6e635 (historical): Upstream reported full suite 214 files/1615 tests, UI IDs 340 definitions, architecture 656 files/435 edges, delivery 368 managed outputs/602 installation files, type/lint/config/build/diff checks passed; native NOT RUN. Not fresh proof for this PR. [Tracker](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md#task-30-execute-all-available-non-native-validation).
- Logic: Run current package/CI equivalents: pnpm check:ts, test:ts, check:ui-ids, check:architecture, pack:ts, pack:delivery; vp check; node scripts/check-config.mjs; vpx src/tooling/build-orca-ui.ts --check --out .; vpx src/tooling/verify-output.ts --delivery; git diff --exit-code (tests must not alter tracked files); git diff --check. Latest upstream gates at 37fff98 (recorded 9f0873c): vp check exit 0 (583 files formatted; existing max-lines warning scripts/orca-ui-fixture.mjs); check:ts exit 0; test:ts 1589/1589 (210 files); Python UI snapshot 34/34, LiteLLM remote health 3/3, quickstart self-check, benchmark pages 24/24; config 67 JSON/24 manifests/1 layout; UI IDs 333/0; architecture 650 files/430 edges/0; pack:ts/build-check/pack:delivery/verify-output passed (365 outputs). Remote run 46351423269: Check/Test/Build/CI and tracked-file guard passed. Context-menu focused lint/type and 25 tests passed. Upstream T0030 verified; this documentation PR requires its own applicable CI. Native NOT RUN.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): Latest local verification for the current uncommitted batch (2026-11-30): `vp test run` passed (214 files, 1,619 tests); `npm run check:ts`, `npm run check:ui-ids` (340 definitions), `npm run check:architecture` (657 files, 435 runtime edges), `node scripts/check-config.mjs`, build check (368 managed files), `npm run pack:delivery` (602 installation files; 368 managed outputs), `verify-output.ts --delivery`, `vp check`, and `git diff --check` passed. `vp check` reports one existing max-lines warning in `scripts/orca-ui-fixture.mjs`. Native validation: NOT RUN.
- Logic: Progress reconciliation on merged base 6c4b210: 19 previously checked source-tracker criteria are retained as historical evidence but not marked passed because this task requires verification against the final candidate/current documentation after the consolidation.

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Fresh final candidate evidence: exact commit/tree, current CI commands and exit codes, full TS/Python counts, architecture/ID/config results, generated/delivery verification, tracked-file guard, diff review and applicable remote CI result. Fix failures; prior green runs are historical, not final proof. Commit/push only as authorized.

- [ ] Type checking passes.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then Type checking passes.

- [ ] Lint passes.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then Lint passes.

- [ ] Unit tests pass.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then Unit tests pass.

- [ ] Logic tests pass.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then Logic tests pass.

- [ ] Relevant Python tests pass.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then Relevant Python tests pass.

- [ ] Configuration validation passes.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then Configuration validation passes.

- [ ] UI ID validation passes.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then UI ID validation passes.

- [ ] Architecture validation passes.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then Architecture validation passes.

- [ ] Circular dependency validation passes (included in architecture validation; 0 errors).
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then Circular dependency validation passes (included in architecture validation; 0 errors).

- [ ] Discovery validation passes (`find`, `where`, `outline`, `pages`, and `config find` for the context-menu surface).
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then Discovery validation passes (`find`, `where`, `outline`, `pages`, and `config find` for the context-menu surface).

- [ ] Existing authorized build verification passes.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then Existing authorized build verification passes.

- [ ] Existing delivery verification passes.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then Existing delivery verification passes.

- [ ] Tests leave tracked files unchanged (remote CI guard passed).
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then Tests leave tracked files unchanged (remote CI guard passed).

- [ ] No new unexplained warnings remain; local `vp check` emits one warning in unchanged `scripts/orca-ui-fixture.mjs`.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then No new unexplained warnings remain; local `vp check` emits one warning in unchanged `scripts/orca-ui-fixture.mjs`.

- [ ] No validation has been weakened.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then No validation has been weakened.

- [ ] Review the complete final diff.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then the candidate and recorded evidence satisfy this requirement: Review the complete final diff.

- [ ] Commit and push verified changes.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then the candidate and recorded evidence satisfy this requirement: Commit and push verified changes.

- [ ] Inspect applicable remote CI results.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then path-specific evidence records the result of the required inspection: Inspect applicable remote CI results.

- [ ] Investigate and fix failures within the authorized scope.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the relevant final-candidate validation command or inspect its recorded exit code and evidence
  - Then path-specific evidence records the result of the required inspection: Investigate and fix failures within the authorized scope.
