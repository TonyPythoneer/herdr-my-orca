# T0005 Program and host settings definitions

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
- Logic: Generate program launch metadata from canonical agent definitions and explicit host defaults; preserve executables, arguments, permission flags, names/icons and current settings. Host defaults are distinct from Orca policies.
- Logic: Preserve user overrides, credentials, personal paths, host-owned files and runtime state through the approved installation/upgrade contract. No unrequested live deployment.

## Expected output

- [ ] Default equivalence
  - Given existing programs and host settings
  - When the canonical definitions are serialized
  - Then the result preserves current default launch and settings semantics

- [ ] User configuration preservation
  - Given a fixture containing customized commands, permissions and preferences
  - When the approved upgrade behavior is exercised in an isolated test
  - Then user overrides and unrelated host/runtime data survive unchanged
