# T0025 Architecture validation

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
- Write: src/tooling/architecture-contract.ts
- Write: test/tooling/architecture-contract.test.ts
- Write: .github/workflows
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): VERIFIED.
- Logic: Previously verified: src/tooling/architecture-contract.ts + test/tooling/architecture-contract.test.ts, CI architecture step. Runtime/transitive edges/cycles/unparseable imports/prohibited layers/folders/cross-mod imports; type-only allowed. Every rule needs valid+invalid fixtures. Evidence 207666b, aab56f0; T0030 recorded 650 files/430 edges/0 errors.

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Executable architecture-contract checker rejects each listed forbidden edge/cycle/folder/rendering/cross-mod case and accepts valid/type-only cases with positive and negative fixtures. Current tree passes the CI check with zero violations; provide exact command/result and fixture evidence.

- [ ] Config importing implementation layers.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Config importing implementation layers) and a corresponding valid fixture passes.

- [ ] Runtime importing tooling.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Runtime importing tooling) and a corresponding valid fixture passes.

- [ ] Primitives importing product components.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Primitives importing product components) and a corresponding valid fixture passes.

- [ ] Primitives importing business services.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Primitives importing business services) and a corresponding valid fixture passes.

- [ ] Composables importing product components.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Composables importing product components) and a corresponding valid fixture passes.

- [ ] Services importing product components.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Services importing product components) and a corresponding valid fixture passes.

- [ ] Prohibited rendering dependencies inside services.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Prohibited rendering dependencies inside services) and a corresponding valid fixture passes.

- [ ] Prohibited rendering dependencies inside composables.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Prohibited rendering dependencies inside composables) and a corresponding valid fixture passes.

- [ ] Circular dependencies among canonical runtime modules.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Circular dependencies among canonical runtime modules) and a corresponding valid fixture passes.

- [ ] Reintroduction of `src/mods/`.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Reintroduction of `src/mods/`) and a corresponding valid fixture passes.

- [ ] Introduction of forbidden generic architecture directories.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Introduction of forbidden generic architecture directories) and a corresponding valid fixture passes.

- [ ] Unsupported runtime cross-mod dependencies.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the architecture-contract checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Unsupported runtime cross-mod dependencies) and a corresponding valid fixture passes.
