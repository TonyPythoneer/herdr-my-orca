# T0004 Right Sidebar Agents

## Status

- [ ] Doing
  - `<Codex | GPT-6 | N/A | 2026-11-30T19:28+08:00>`
- [x] Done `<2026-11-30T19:59+08:00 | 80ccf9ed>`

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0004-right-sidebar-agents
- Branch: epic/2026-11-30-ai-first-architecture/0004-right-sidebar-agents
- Base: 1cf768750ee5e6d58279a62056e6050d2201672d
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
- Logic: Progress reconciliation at `0cf68f9` (source inspection; no new runtime test run): `src/components/right-sidebar/native-right-sidebar-agents.ts:334,396,422` declares `RightSidebarAgents` and uses distinct live-agent address and history-path prefixes. The build entry and UI classification use this renamed owner. `scanSessionHistory` is a separate service call at line 375; direct host discovery and polling remain in the view, so wider separation is not certified.
- Logic: Progress reconciliation on merged base 6c4b210: 2 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.
- Logic: The maintainer instruction to complete all epic tasks authorizes the two required shared outputs for this task's new helper modules: `src/services/agent-sessions/live-agent-discovery.ts` → `mods/orca-right-sidebar-agents/live-agent-discovery.js` and `src/composables/right-sidebar/agent-session-coordination.ts` → `mods/orca-right-sidebar-agents/agent-session-coordination.js`.
- Logic: Final candidate `80ccf9ed` verified with `npm run test:ts` (218 files, 1644 tests), `npm run check:ts`, `npm run check:architecture` (667 files, 450 runtime edges), `npm run check:ui-ids -- --strict`, `npm run check:herdr-types`, `node scripts/check-config.mjs`, `npm run pack:delivery`, `vpx src/tooling/build-orca-ui.ts --check --out .`, and `vpx src/tooling/verify-output.ts --delivery`.
- Logic: `git diff --check` reports whitespace-only generated padding in the two new Vite+ shared outputs; generated files were kept untouched. Native validation NOT RUN.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Right Sidebar Agents exposes separate live agents and historical sessions with distinct stable identities; service owns discovery/parsing/I/O, coordination owns refresh/errors and cleanup, UI owns display. Correct names, config, tests and discovery resolve actual owners.

- [x] Rename the file according to its actual Right Sidebar Agents responsibility.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the required semantic naming is reflected in the file according to its actual Right Sidebar Agents responsibility, with affected consumers updated.

- [x] Separate live agent discovery from session-history discovery.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then live agent discovery and session-history discovery have distinct responsibilities and no inappropriate coupling.

- [x] Move process inspection, filesystem access, CLI calls, and session retrieval into relevant services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the canonical owner for process inspection, filesystem access, CLI calls, and session retrieval is relevant services, not the previous inappropriate owner.

- [x] Move session parsing and transformation into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the canonical owner for session parsing and transformation is services, not the previous inappropriate owner.

- [x] Separate polling, refresh coordination, loading state, and error state from rendering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then polling, refresh coordination, loading state, and error state and rendering have distinct responsibilities and no inappropriate coupling.

- [x] Preserve watcher and subscription cleanup.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the candidate preserves watcher and subscription cleanup, as shown by applicable comparison or regression evidence.

- [x] Move static list dimensions, spacing, icon sizes, and interaction settings into UI configuration.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the canonical owner for static list dimensions, spacing, icon sizes, and interaction settings is UI configuration, not the previous inappropriate owner.

- [x] Move session discovery limits, refresh intervals, and cache policy into system configuration.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the canonical owner for session discovery limits, refresh intervals, and cache policy is system configuration, not the previous inappropriate owner.

- [x] Distinguish live agent identity from historical session identity.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the implementation represents the required distinct responsibilities or identities: live agent identity from historical session identity.

- [x] Update component names, function names, identifiers, tests, and discovery mappings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect live and historical agent owners and exercise discovery, refresh and lifecycle regression tests
  - Then the affected component names, function names, identifiers, tests, and discovery mappings reflect the current canonical implementation.
