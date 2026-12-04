# T0002 Decide architecture from evidence

## Status

- [ ] Doing
  - `<Codex | GPT-6 | Unknown | 2026-12-04T16:52+08:00>`
- [x] Done `<2026-12-04T17:06+08:00 | d140f72>` — [Check T0002 in Epic entry](../epic-entry.md#tasks)

## Metadata

- Worktree: `.worktrees/2026-12-04-ai-first-architecture-transformation/0002-decide-architecture-from-evidence`
- Branch: `epic/2026-12-04-ai-first-architecture-transformation/0002-decide-architecture-from-evidence`
- Base: `b90e9cab825de93f439895a93404b4ec715f96b3`
- Target: `feature/bottom-line-ai-first`

## Scope

### Batch Read

- `architecture-questions.md`
- `src/build-entries.json`
- `src/vite-plus/tasks/check/architecture-contract.ts`
- `src/vite-plus/tasks/discovery/ui.ts`
- `src/declarative-ui/definitions/file-explorer/`
- `src/services/`
- `src/composables/`
- `src/test/`

### Write

- `architecture-questions.md`

### Logic

- Decide source ownership naming and boundaries using the current import, build, test, and runtime graphs.
- Separate source ownership from Mod delivery ownership and preserve one source-to-runtime mapping.
- Decide test placement, discovery behavior, shared-service criteria, state ownership, and enforcement changes without adding a parallel registry.
- Record unresolved owner-level decisions as precise questions with evidence and consequences.

## Expected output (Points)

- [x] Source ownership has one evidenced name and boundary
  - Given feature-, surface-, and Mod-oriented candidates
  - When the current source ownership, UI-only concepts, and runtime mapping are compared
  - Then one source ownership term is selected with evidence and Mod remains the delivery boundary
- [x] Layer responsibilities are justified by actual dependencies
  - Given current services, composables, primitives, extensions, configuration, and host boundaries
  - When direct consumers and side effects are traced
  - Then each retained boundary has a concrete responsibility and one-caller abstractions are identified for removal
- [x] Discovery and tests follow source ownership
  - Given current build entries, IDs, imports, and test collection
  - When the proposed ownership path is applied to a small behavior
  - Then discovery can find its owner and focused tests without a second manually maintained registry
- [x] Unresolved decisions are visible to the owner
  - Given a decision cannot be established from source or host contracts
  - When the architecture decision record is finalized
  - Then `architecture-questions.md` states the evidence, options, impact, and exact owner decision still needed
