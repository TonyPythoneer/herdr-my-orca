# T0005 Program/settings and static specification normalization

## Status

- [ ] Doing
  - `<Codex | GPT-6 | Default | 2026-12-01 14:50 UTC>`
- [x] Done <2026-12-01T23:00:00+08:00 | 0b5b35eb064716909dd294558945c255f434782d> — [Check T0005 in Epic entry](../epic-entry.md#tasks)

## Metadata

- Worktree: .worktrees/2026-12-01-source-driven-delivery/0005-program-settings-generation
- Branch: epic/2026-12-01-source-driven-delivery/0005-program-settings-generation
- Base: 1e6cb0c280c63f22e206a8fded339dd2dc076eeb
- Target: refactor/source-driven-delivery
- Integrated SHA: 0b5b35eb064716909dd294558945c255f434782d
- Finished: 2026-12-01T23:00:00+08:00

## Scope

### Batch Read

- docs/source-driven-delivery-contract.md
- programs.json
- settings.json
- src/config/definitions/product.ts
- src/config/definitions/agent-catalog.ts
- src/config/definitions/agent-launch-specs.ts
- src/config/definitions/agent-launch-storage.ts
- src/config/system-settings/agent-launch-policy.ts
- src/config/system-settings/
- src/services/agent-settings/state.ts :: defaultRun
- src/services/agent-settings/state.ts :: programsUpdate
- src/services/agent-settings/state.ts :: readRunOverride
- src/services/agent-settings/state.ts :: writeRunOverrides
- src/services/agent-launch/agent-configuration.ts
- src/services/agent-launch/agent-launch.ts :: sectionsOf
- src/services/agent-launch/agent-launch.ts :: defaultValues
- src/services/agent-launch/agent-launch.ts :: optionArgs
- src/services/agent-launch/agent-launch.ts :: buildArgv
- src/services/agent-launch/
- src/components/agent-launch/agent-config-view.ts :: AgentConfigCore
- src/components/agent-launch/
- src/vite-plus/
- src/test/services/agent-settings/state.test.ts
- src/test/services/agent-launch/
- src/test/components/agent-launch/

### Write

- src/config/programs.ts
- src/config/settings.ts
- src/config/definitions/agent-catalog.ts :: AGENT_DEFINITIONS
- src/config/definitions/agent-catalog.ts :: AGENT_KEYS
- src/config/definitions/agent-catalog.ts :: AGENT_HANDOFF_SPECS
- src/config/definitions/agent-launch-specs.ts :: DEFAULT_AGENTS
- src/config/definitions/agent-launch-specs.ts :: DEFAULT_AGENTS_TEXT
- src/config/definitions/agent-launch-specs.ts :: SPECS
- src/config/definitions/agent-launch-specs.ts :: OptionSpec
- src/config/definitions/agent-launch-specs.ts :: AgentSpec
- src/config/definitions/
- src/config/system-settings/
- src/services/agent-launch/
- src/services/agent-launch/agent-launch.ts :: sectionsOf
- src/services/agent-launch/agent-launch.ts :: defaultValues
- src/services/agent-launch/agent-launch.ts :: optionArgs
- src/services/agent-launch/agent-launch.ts :: buildArgv
- src/components/agent-launch/
- src/components/agent-launch/agent-config-view.ts :: AgentConfigCore
- src/vite-plus/
- src/test/config/
- src/test/services/agent-launch/
- src/test/components/agent-launch/

### Logic

- Maintainer validation policy (2026-12-01): run only this task's listed test cases and necessary compile checks. Do not run live Herdr or native UI/E2E, screenshots, manual visual or interactive verification; mark those NOT RUN and non-blocking. Do not add whole-repository suites, benchmarks or duplicate clean builds beyond the task acceptance.
- Generate program launch metadata from canonical agent definitions and explicit host defaults; preserve executables, arguments, permission flags, names/icons and current settings. Host defaults are distinct from Orca policies.
- Preserve user overrides, credentials, personal paths, host-owned files and runtime state through the approved installation/upgrade contract. No unrequested live deployment.
- Make agent-catalog.ts the single semantic owner for static agent IDs, labels, default commands and shared metadata; derive types, lookup tables and program/handoff defaults, preserving intentional differences in handoff commands and stable external/persisted identities.
- Normalize immutable agent-launch-specs.ts option references, sections/rows, default tables, fixed argv fragments and template validity at build time; reduce runtime interpretation only where equivalent. Keep dynamic selections, model/provider catalogs, user settings, environments, expansions and final argv binding at runtime. Use the existing typed pipeline, not a new DSL.

## Expected output (Points)

- [x] Default equivalence
  - Given existing programs and host settings
  - When the canonical definitions are serialized
  - Then the result preserves current default launch and settings semantics

- [x] User configuration preservation
  - Given a fixture containing customized commands, permissions and preferences
  - When the approved upgrade behavior is exercised in an isolated test
  - Then user overrides and unrelated host/runtime data survive unchanged

- [x] Static agent specification normalization
  - Given agent definitions, launch specs and default/custom fixtures
  - When static tables are derived and relevant tests run
  - Then redundant editable lists are removed, invalid static references fail, UI/argv and program/handoff behavior remain equivalent, and dynamic inputs remain runtime-bound
