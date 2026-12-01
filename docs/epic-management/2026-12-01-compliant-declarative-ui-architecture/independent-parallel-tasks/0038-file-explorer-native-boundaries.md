# T0038 Use declarations where file-explorer behavior stays independently testable

## Status

- [x] Doing
  - `Claude Code | Haiku 5.5 | Default | 2026-12-01T22:23+0800`
- [x] Done
  - `Claude Code | Haiku 5.5 | Default | 2026-12-01T22:39+0800`
  - Integrated locally into `refactor/compliant-declarative-ui-architecture` at `a3690deddc2bb4511aabe143e6b0e00b47cdd00c`. Owner instruction: merge locally and delete the worktree and branch. The branch push step was not performed.

## Metadata

- Worktree: .worktrees/2026-12-01-compliant-declarative-ui-architecture/0038-file-explorer-native-boundaries
- Branch: epic/2026-12-01-compliant-declarative-ui-architecture/0038-file-explorer-native-boundaries
- Base: e9a823f99db7bb73ebfd4a78f7368f6fa679cbfc
- Target: refactor/compliant-declarative-ui-architecture

## Scope

- Read: src/components/file-explorer/native-file-explorer.ts :: Files
- Read: src/components/file-explorer/
- Read: src/services/files/directory-listing.ts
- Read: src/services/files/workspace-files.ts
- Read: src/config/definitions/ui-ids/files-ids.ts
- Read: test/components/file-explorer/native-controls.test.ts
- Read: src/test/components/file-explorer/native-controls.test.ts
- Read: test/components/file-explorer/watcher-cleanup.test.ts
- Read: src/test/components/file-explorer/watcher-cleanup.test.ts
- Read: docs/compliant-declarative-ui-migration-baseline.md
- Read: docs/compliant-declarative-ui-test-coverage.md
- Write: src/components/file-explorer/
- Write: test/components/file-explorer/
- Write: src/test/components/file-explorer/
- Write: docs/compliant-declarative-ui-file-explorer-evidence.md
- Logic: After T0035, use the inventory to identify one repeated parameter-only file-explorer composition. Use exact native owners for file rows, previews, context actions and watcher cleanup. Retain current host and service contracts. Keep complex render functions when a typed declaration adds a second representation or changes event or entity ownership.
- Logic: Exercise late file results, cancellation, reopen, dynamic identities under reordering, nested action order and unmount cleanup. Report every retained native implementation with the reason and available evidence. Do not move generic tooling or other surfaces within this task.

## Expected output

- [x] Dynamic identity and native behavior
  - Given A file list changes order while a view is open
  - When The converted composition is recorded and the independent action cases run
  - Then Stable IDs, selection, nested context actions, and paths are equivalent

- [x] Lifecycle and rollback
  - Given A watcher, pending read, and an open file preview
  - When The view is closed or reopened, then the candidate is rolled back in isolation
  - Then Stale results are ignored as before, watchers stop, user files survive, and the prior version renders

- [x] Maintained complexity
  - Given The candidate and baseline source, tests and payload
  - When Cost and evidence are reviewed
  - Then Only proven parameter-only duplicates retire, with a named reason for each retained runtime owner
