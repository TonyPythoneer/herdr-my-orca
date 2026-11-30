# T0025 Architecture validation

## Status

- [ ] Doing
  - `<Claude Code | Sonnet 5.5 | Medium | 2026-11-30T23:30+08:00>`
- [x] Done `<2026-11-30T23:45+08:00 | 43ba1fce>`

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0025-architecture-validation
- Branch: epic/2026-11-30-ai-first-architecture/0025-architecture-validation
- Base: 63993c62
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src/tooling/architecture-contract.ts
- Write: test/tooling/architecture-contract.test.ts
- Write: .github/workflows
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): VERIFIED.
- Logic: Previously verified: src/tooling/architecture-contract.ts + test/tooling/architecture-contract.test.ts, CI architecture step. Runtime/transitive edges/cycles/unparseable imports/prohibited layers/folders/cross-mod imports; type-only allowed. Every rule needs valid+invalid fixtures. Evidence 207666b, aab56f0; T0030 recorded 650 files/430 edges/0 errors.
- Logic: Progress reconciliation on merged base 6c4b210: 12 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Executable architecture-contract checker rejects each listed forbidden edge/cycle/folder/rendering/cross-mod case and accepts valid/type-only cases with positive and negative fixtures. Current tree passes the CI check with zero violations; provide exact command/result and fixture evidence.
  - Evidence 2026-11-30 on Base 63993c62: `vpx src/tooling/architecture-contract.ts` → `architecture: 731 files, 550 runtime edges, 0 errors`; `vp test run test/tooling/architecture-contract.test.ts` → 19 passed (added primitives→services positive/negative fixture); CI step `npm run check:architecture` present in .github/workflows/ci.yml. Native validation: NOT RUN.

- [x] Config importing implementation layers.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Config importing implementation layers) and a corresponding valid fixture passes.

- [x] Runtime importing tooling.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Runtime importing tooling) and a corresponding valid fixture passes.

- [x] Primitives importing product components.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Primitives importing product components) and a corresponding valid fixture passes.

- [x] Primitives importing business services.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Primitives importing business services) and a corresponding valid fixture passes.

- [x] Composables importing product components.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Composables importing product components) and a corresponding valid fixture passes.

- [x] Services importing product components.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Services importing product components) and a corresponding valid fixture passes.

- [x] Prohibited rendering dependencies inside services.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Prohibited rendering dependencies inside services) and a corresponding valid fixture passes.

- [x] Prohibited rendering dependencies inside composables.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Prohibited rendering dependencies inside composables) and a corresponding valid fixture passes.

- [x] Circular dependencies among canonical runtime modules.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Circular dependencies among canonical runtime modules) and a corresponding valid fixture passes.

- [x] Reintroduction of `src/mods/`.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Reintroduction of `src/mods/`) and a corresponding valid fixture passes.

- [x] Introduction of forbidden generic architecture directories.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Introduction of forbidden generic architecture directories) and a corresponding valid fixture passes.

- [x] Unsupported runtime cross-mod dependencies.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Unsupported runtime cross-mod dependencies) and a corresponding valid fixture passes.
