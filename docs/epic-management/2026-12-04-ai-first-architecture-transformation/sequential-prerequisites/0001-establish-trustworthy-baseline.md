# T0001 Establish a trustworthy baseline

## Status

- [ ] Doing
  - `<Codex | GPT-6 | Unknown | 2026-12-04T16:04:20+08:00>`
- [x] Done `<2026-12-04T16:40+08:00 | 9a74ab6>` — [Check T0001 in Epic entry](../epic-entry.md#tasks)

## Metadata

- Worktree: `.worktrees/2026-12-04-ai-first-architecture-transformation/0001-establish-trustworthy-baseline`
- Branch: `epic/2026-12-04-ai-first-architecture-transformation/0001-establish-trustworthy-baseline`
- Base: `91b6ff152eff6ee879a695129284da675ad1a304`
- Target: `feature/bottom-line-ai-first`

## Scope

### Batch Read

- `AGENTS.md`
- `.agents/skills/epic-management/SKILL.md`
- `architecture-questions.md`
- `src/build-entries.json`
- `src/vite-plus/config/mod-manifests.ts`
- `src/vite-plus/tasks/check/architecture-contract.ts` :: `checkArchitecture`, `loadFiles`, `main`
- `src/vite-plus/tasks/discovery/ui.ts` :: `getIndex`, `sourceImpact`, `cmdFind`, `cmdWhere`, `cmdImpact`, `cmdMod`
- `src/test/vite-plus/ui-index.test.ts`
- `src/test/declarative-ui/definitions/bottom-resource-manager/resource-manager.test.ts`
- `src/declarative-ui/definitions/bottom-resource-manager/resource-manager-popover.ts` :: `resourceManagerPopover`
- `src/declarative-ui/definitions/bottom-resource-manager/resource-manager-copy.ts` :: `RESOURCE_MANAGER_COPY`
- `docs/epic-management/2026-12-04-ai-first-architecture-transformation/epic-entry.md`
- `docs/epic-management/2026-12-04-ai-first-architecture-transformation/sequential-prerequisites/0001-establish-trustworthy-baseline.md`

### Write

- `architecture-questions.md`
- `src/test/vite-plus/ui-index.test.ts`
- `src/test/declarative-ui/definitions/bottom-resource-manager/resource-manager.test.ts`
- `src/declarative-ui/definitions/bottom-resource-manager/resource-manager-popover.ts`

### Logic

- Measure the exact clean candidate SHA, merge base, tracked diff, worktrees, local and remote commits, delivery inputs, and applicable checks.
- Reproduce the two previously reported failures, identify the current product contract, and fix the root cause without weakening assertions.
- Record that `feature/bottom-line` advanced to `76b3376` and restored Picker after this Epic branched from `d5b3b726`. Preserve that branch and commit untouched; document the conflict between this CTO Directive's no-Picker rule and the later Codex session's request to go live. Keep this Epic's candidate at the clean, no-Picker `feature/bottom-line-ai-first` source.
- Run source-derived discovery for the Explorer owner, its search operation, UI IDs, affected tests, Mods, and delivered bundles; record direct versus transitive results.

## Expected output (Points)

- [x] Baseline is tied to one clean candidate SHA
  - Given the task worktree is based on the latest commit of `feature/bottom-line-ai-first`
  - When Git status, merge base, worktrees, local and remote refs, build inputs, and applicable checks are recorded
  - Then every result identifies the exact candidate SHA and the task worktree is clean
- [x] Previously reported test failures are resolved from their actual contracts
  - Given the migration-index and Resource Manager cases were previously reported failing
  - When both cases and the full applicable suite run on the candidate
  - Then the correct source or assertion is fixed, no assertion is weakened, and results are recorded
- [x] Discovery output reflects the current source graph
  - Given the File Explorer owner, search operation, and a stable UI ID
  - When `vp run discovery` is queried for owner and impact
  - Then direct owners, tests, IDs, Mods, and delivery are recorded separately from transitive dependencies
- [x] The Picker owner decision conflict remains explicit and fenced
  - Given `feature/bottom-line` contains commit `76b3376` and the latest CTO Directive says Picker stays removed
  - When the commit and the later Codex session instruction are compared
  - Then the conflict is recorded, the shared branch remains untouched, and no Picker source or registration enters this candidate
