# T0005 Program/settings and static specification normalization

## Status

- [ ] Doing
- [ ] Done

## Metadata

- Worktree:
- Branch:
- Base:
- Target: refactor/source-driven-delivery

## Scope

- Read: docs/epic-management/2026-12-01-source-driven-delivery/delivery-contract.md
- Read: programs.json
- Read: settings.json
- Read: src/config/definitions/agent-catalog.ts
- Read: src/config/definitions/agent-launch-specs.ts
- Read: src/services/agent-settings/
- Read: src/config/system-settings/
- Write: src/config/programs.ts
- Write: src/config/settings.ts
- Write: src/config/definitions/
- Write: src/config/system-settings/
- Write: src/test/config/
- Read: src/services/agent-launch/
- Read: src/components/agent-launch/
- Write: src/services/agent-launch/
- Write: src/components/agent-launch/
- Write: src/test/services/agent-launch/
- Write: src/test/components/agent-launch/
- Write: src/build/
- Logic: Generate program launch metadata from canonical agent definitions and explicit host defaults; preserve executables, arguments, permission flags, names/icons and current settings. Host defaults are distinct from Orca policies.
- Logic: Preserve user overrides, credentials, personal paths, host-owned files and runtime state through the approved installation/upgrade contract. No unrequested live deployment.

- Logic: Make agent-catalog.ts the single semantic owner for static agent IDs, labels, default commands and shared metadata; derive types, lookup tables and program/handoff defaults, preserving intentional differences in handoff commands and stable external/persisted identities.
- Logic: Normalize immutable agent-launch-specs.ts option references, sections/rows, default tables, fixed argv fragments and template validity at build time; reduce runtime interpretation only where equivalent. Keep dynamic selections, model/provider catalogs, user settings, environments, expansions and final argv binding at runtime. Use the existing typed pipeline, not a new DSL.

## Expected output

- [ ] Default equivalence
  - Given existing programs and host settings
  - When the canonical definitions are serialized
  - Then the result preserves current default launch and settings semantics

- [ ] User configuration preservation
  - Given a fixture containing customized commands, permissions and preferences
  - When the approved upgrade behavior is exercised in an isolated test
  - Then user overrides and unrelated host/runtime data survive unchanged

- [ ] Static agent specification normalization
  - Given agent definitions, launch specs and default/custom fixtures
  - When static tables are derived and relevant tests run
  - Then redundant editable lists are removed, invalid static references fail, UI/argv and program/handoff behavior remain equivalent, and dynamic inputs remain runtime-bound
