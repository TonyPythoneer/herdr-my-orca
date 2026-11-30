# T0004 Right Sidebar Agents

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
- Write: src/components/right-sidebar
- Write: src/services
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/tooling
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Target src/components/right-sidebar/native-right-sidebar-agents.ts. Existing services/agent-sessions/omp-session-history.ts, right-sidebar-agents-layout.ts, session-history.ts. Live/history separation, I/O, polling/errors/dimensions need review. Evidence 757849e.

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Right Sidebar Agents exposes separate live agents and historical sessions with distinct stable identities; service owns discovery/parsing/I/O, coordination owns refresh/errors and cleanup, UI owns display. Correct names, config, tests and discovery resolve actual owners.

- [ ] Rename the file according to its actual Right Sidebar Agents responsibility.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the required semantic naming is reflected in the file according to its actual Right Sidebar Agents responsibility, with affected consumers updated.

- [ ] Separate live agent discovery from session-history discovery.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then live agent discovery and session-history discovery have distinct responsibilities and no inappropriate coupling.

- [ ] Move process inspection, filesystem access, CLI calls, and session retrieval into relevant services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the canonical owner for process inspection, filesystem access, CLI calls, and session retrieval is relevant services, not the previous inappropriate owner.

- [ ] Move session parsing and transformation into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the canonical owner for session parsing and transformation is services, not the previous inappropriate owner.

- [ ] Separate polling, refresh coordination, loading state, and error state from rendering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then polling, refresh coordination, loading state, and error state and rendering have distinct responsibilities and no inappropriate coupling.

- [ ] Preserve watcher and subscription cleanup.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the candidate preserves watcher and subscription cleanup, as shown by applicable comparison or regression evidence.

- [ ] Move static list dimensions, spacing, icon sizes, and interaction settings into UI configuration.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the canonical owner for static list dimensions, spacing, icon sizes, and interaction settings is UI configuration, not the previous inappropriate owner.

- [ ] Move session discovery limits, refresh intervals, and cache policy into system configuration.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the canonical owner for session discovery limits, refresh intervals, and cache policy is system configuration, not the previous inappropriate owner.

- [ ] Distinguish live agent identity from historical session identity.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the implementation represents the required distinct responsibilities or identities: live agent identity from historical session identity.

- [ ] Update component names, function names, identifiers, tests, and discovery mappings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the affected component names, function names, identifiers, tests, and discovery mappings reflect the current canonical implementation.
