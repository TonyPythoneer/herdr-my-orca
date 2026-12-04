# T0006 Simplify discovery, tests, and CI

## Status

- [ ] Doing
- [ ] Done — [Check T0006 at L29](../epic-entry.md#L29)

## Metadata

- Worktree:
- Branch:
- Base:
- Target: `feature/bottom-line-ai-first`

## Scope

### Batch Read

- `src/vite-plus/tasks/discovery/ui.ts`
- `src/vite-plus/tasks/discovery/ui-index.ts`
- `src/vite-plus/tasks/check/architecture-contract.ts`
- `src/vite-plus/tasks/check/ui-id-contract.ts`
- `src/config/definitions/ui-ids/files-ids.ts`
- `src/test/vite-plus/`
- `src/features/file-explorer/search/`
- `.github/workflows/`
- `vite.config.ts`

### Write

- `src/vite-plus/tasks/discovery/ui.ts`
- `src/vite-plus/tasks/discovery/ui-index.ts`
- `src/vite-plus/tasks/check/architecture-contract.ts`
- `src/vite-plus/tasks/check/ui-id-contract.ts`
- `src/config/definitions/ui-ids/files-ids.ts`
- `src/test/vite-plus/`
- `src/features/file-explorer/search/`
- `.github/workflows/`
- `vite.config.ts`

### Logic

- Keep discovery source-derived, concise, and prioritized; distinguish owner lookup from impact analysis.
- Ensure architecture and UI ID checks include the complete working source set and do not silently omit untracked files.
- Resolve canonical ownership for Search inputs and toggles while preserving every existing stable ID.
- Adjust test collection and CI path handling only when measurements show a real problem; preserve contract coverage and native test policy.

## Expected output (Points)

- [ ] Discovery answers owner and impact questions at the right depth
  - Given a component, operation, stable ID, or source path
  - When owner discovery or impact analysis runs
  - Then direct owners and tests are concise while transitive effects remain explicitly available
- [ ] Architecture checks cover the candidate source set
  - Given tracked, modified, and new source files
  - When architecture validation runs
  - Then every candidate source import is resolved and no untracked file is silently excluded
- [ ] UI ID validation covers the candidate source set
  - Given feature-owned UI source with stable IDs
  - When the UI ID contract check runs
  - Then canonical definitions, dynamic prefixes, and every candidate ID use are checked without renaming existing IDs
- [ ] Test and CI changes preserve real coverage
  - Given changed test ownership or CI filters
  - When the configured suite and affected-path checks run
  - Then intended tests are collected and no behavioral assertion is removed or weakened
