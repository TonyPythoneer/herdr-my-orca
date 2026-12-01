# T0032 Validate canonical option references and typed UI bindings

## Status

- [ ] Doing
- [x] Done
  - `Claude Code | Haiku 5.5 | Default | 2026-12-01T21:51+0800`
  - Integrated locally into `refactor/compliant-declarative-ui-architecture` at `e7d0fb2e7b15999381462e7ca73a07bf37971e78` (fast-forward). Owner instruction: merge locally and delete the worktree and branch. The branch push step was not performed.

## Metadata

- Worktree: .worktrees/2026-12-01-compliant-declarative-ui-architecture/0032-typed-declaration-contract
- Branch: epic/2026-12-01-compliant-declarative-ui-architecture/0032-typed-declaration-contract
- Base: b70e71f6077e99b4903caa6c6a7c2f317a62c020
- Target: refactor/compliant-declarative-ui-architecture

## Scope

- Read: src/config/definitions/agent-launch-specs.ts :: SPECS
- Read: src/config/definitions/agent-launch-specs.ts :: AgentSpec
- Read: src/services/agent-launch/agent-launch.ts :: sectionsOf
- Read: src/services/agent-launch/agent-launch.ts :: defaultValues
- Read: src/components/agent-launch/agent-config-view.ts :: AgentConfigCore
- Read: src/primitives/icon-button.ts :: IconButton
- Read: src/primitives/select.ts :: SelectTrigger
- Read: src/tooling/architecture-contract.ts :: checkArchitecture
- Read: src/tooling/ui-id-contract.ts :: checkContract
- Read: test/services/agent-launch/argv.golden.test.ts
- Read: src/test/services/agent-launch/argv.golden.test.ts
- Read: docs/compliant-declarative-ui-migration-baseline.md
- Write: src/config/definitions/agent-launch-specs.ts
- Write: test/config/definitions/agent-launch-specs.test.ts
- Write: src/test/config/definitions/agent-launch-specs.test.ts
- Write: test/tooling/ui-id-contract.test.ts
- Write: src/test/vite-plus/ui-id-contract.test.ts
- Write: test/tooling/architecture-contract.test.ts
- Write: src/test/vite-plus/architecture-contract.test.ts
- Logic: Use the test/ ownership path that AGENTS.md requires (tests mirror source under test/). After T0031, bind canonical section and row option references to the owning agent's option keys. Use the existing definitions to derive any necessary reference checks. Preserve the array order, option defaults, service-visible shape and launch argv. Keep launch eligibility and mutable values in existing runtime owners.
- Logic: Establish local typed function imports, typed props and element slots as the authoring contract. Use actual signatures. Existing native methods require no facade. Use strict checking for native accessibility and event arguments in downstream call sites. Use the existing UI ID and architecture validators for cross-file collisions, invalid dynamic identities and runtime import cycles.
- Logic: Put negative fixtures at their existing test boundaries. Choose the current or relocated test paths listed above using the T0031 record. Avoid creating a generator or a runtime catalog for supported TypeScript composition.

## Completion notes

- Per-agent references are enforced by a declaration-contract test that runs against the real `SPECS` and fails with the agent, position and foreign option. Injecting `advisorModel` into the Codex launch produced `codex launch: advisorModel`. Compile-time enforcement was not added: typing the production literal changed the managed copies `mods/orca-agent-launch-options`, `mods/orca-agent-settings` and `mods/orca-new-tab-menu` `agent-launch-specs.js` (unmapped #37 debt), so `build-orca-ui --check` drifted. The production file is unchanged.
- Skipped Write entries: the `src/test/...` paths are not created. AGENTS.md requires tests to mirror source under `test/`, and T0031 recorded that the `test/` paths are the owner.
- Callback and slot diagnostics are type-only fixtures against `SelectTriggerOptions`. Collision and dynamic-ID cases are single-fault additions. The runtime import-cycle case already exists and is reused.
- `SPECS` JSON is byte-identical to `b70e71f6`. `argv.golden.test.ts` ran unmodified and passed. The delivery digest matches the T0031 baseline (`b884db3298056bb57dc02332a872af1bce9db1bcdcebe762800851cd822d16e5`).

## Expected output

- [x] Per-agent references
  - Given A static section or row uses an option key outside its owning agent
  - When Type checking or the declaration contract runs
  - Then The check rejects the reference and identifies the source agent and option

- [x] Stable application contract
  - Given Every current default specification and argv fixture
  - When Option definition validation runs
  - Then Values, option ordering, defaults and generated argv agree with the baseline

- [x] Native and source diagnostics
  - Given A bad callback or slot type, a colliding static ID, an unstable dynamic ID, and a runtime import cycle in independent fixtures
  - When The appropriate TypeScript, UI ID, or architecture check runs
  - Then Each invalid fixture is independently rejected with an actionable diagnostic
