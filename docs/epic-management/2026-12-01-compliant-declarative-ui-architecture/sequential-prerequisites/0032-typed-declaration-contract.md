# T0032 Validate canonical option references and typed UI bindings

## Status

- [ ] Doing
- [ ] Done

## Metadata

- Worktree:
- Branch:
- Base:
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
- Logic: Use exactly the test ownership path that matches the integrated #60 state. After T0031, bind canonical section and row option references to the owning agent's option keys. Use the existing definitions to derive any necessary reference checks. Preserve the array order, option defaults, service-visible shape and launch argv. Keep launch eligibility and mutable values in existing runtime owners.
- Logic: Establish local typed function imports, typed props and element slots as the authoring contract. Use actual signatures. Existing native methods require no facade. Use strict checking for native accessibility and event arguments in downstream call sites. Use the existing UI ID and architecture validators for cross-file collisions, invalid dynamic identities and runtime import cycles.
- Logic: Put negative fixtures at their existing test boundaries. Choose the current or relocated test paths listed above using the T0031 record. Avoid creating a generator or a runtime catalog for supported TypeScript composition.

## Expected output

- [ ] Per-agent references
  - Given A static section or row uses an option key outside its owning agent
  - When Type checking or the declaration contract runs
  - Then The check rejects the reference and identifies the source agent and option

- [ ] Stable application contract
  - Given Every current default specification and argv fixture
  - When Option definition validation runs
  - Then Values, option ordering, defaults and generated argv agree with the baseline

- [ ] Native and source diagnostics
  - Given A bad callback or slot type, a colliding static ID, an unstable dynamic ID, and a runtime import cycle in independent fixtures
  - When The appropriate TypeScript, UI ID, or architecture check runs
  - Then Each invalid fixture is independently rejected with an actionable diagnostic
