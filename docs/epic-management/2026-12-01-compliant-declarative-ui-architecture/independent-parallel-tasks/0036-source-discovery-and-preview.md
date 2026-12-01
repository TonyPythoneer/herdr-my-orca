# T0036 Expose declaration relationships in discovery and recorded preview

## Status

- [x] Doing
  - `Claude Code | Haiku 5.5 | Default | 2026-12-01T22:23+0800`
- [x] Done
  - `Claude Code | Haiku 5.5 | Default | 2026-12-01T22:41+0800`
  - Integrated locally into `refactor/compliant-declarative-ui-architecture` at `5a2b9b714042a5429763c9b82dd90ca2ce600075`. Owner instruction: merge locally and delete the worktree and branch. The branch push step was not performed.

## Metadata

- Worktree: .worktrees/2026-12-01-compliant-declarative-ui-architecture/0036-source-discovery-and-preview
- Branch: epic/2026-12-01-compliant-declarative-ui-architecture/0036-source-discovery-and-preview
- Base: e9a823f99db7bb73ebfd4a78f7368f6fa679cbfc
- Target: refactor/compliant-declarative-ui-architecture

## Scope

- Read: src/tooling/ui-index.ts :: parseComponents
- Read: src/tooling/ui-index.ts :: buildIndex
- Read: src/tooling/ui-index.ts :: sourceTreeComponents
- Read: src/tooling/ui.ts
- Read: scripts/gpui-stub-loader.mjs
- Read: test/stubs/gpui-recording.ts :: recordedElement
- Read: src/test/stubs/gpui-recording.ts :: recordedElement
- Read: test/tooling/ui-index.test.ts
- Read: src/test/vite-plus/ui-index.test.ts
- Read: docs/compliant-declarative-ui-migration-baseline.md
- Read: docs/compliant-declarative-ui-pilot-evidence.md
- Write: src/vite-plus/tasks/discovery/
- Write: src/vite-plus/tasks/ui-preview/
- Write: src/test/vite-plus/ui-index.test.ts
- Write: src/test/vite-plus/ui-preview/
- Logic: After T0035, use the existing recorded-render preview task paths and recorders. Use canonical static references for source discovery and explain dynamic IDs by prefix and stable identity. Link shared controls to each actual consuming entry and distinguish provable references from unresolved state.
- Logic: Generate launch and settings variants by executing the same native render function under fixture state with side effects captured or disabled. Preserve an argument-free catalog command, separate development output, coverage metadata and explicit native-only limits. Show registered event names and source paths with the recorded tree, with no separately authored visual or runtime dependency.

## Expected output

- [x] Declaration discovery
  - Given A native element, typed extension, two static surface IDs, and a model prefix
  - When The discovery commands are run on the integrated pilot
  - Then Find, where and outline link the correct source relation, consuming entry, IDs and relevant tests

- [x] Recorded preview parity
  - Given The same fixture selector inputs used by the independent recorder tests
  - When The existing preview task runs
  - Then Its supported state, control IDs and registered events agree with the real render recordings, and unsupported live semantics carry a coverage limit

- [x] Development output isolation
  - Given A preview run followed by deploy
  - When The output manifests are inspected
  - Then Only development artifacts contain preview and discovery output and live configuration is untouched

## Completion notes

- Discovery: `src/tooling/ui-index.ts`, `src/tooling/ui.ts`, `test/tooling/ui-index.test.ts`. Static IDs, dynamic prefixes, consumers, tests and unresolved state are shown.
- Preview: `test/support/ui-preview.ts` and `test/tooling/ui-preview.test.ts`. 13 states (11 launch, 2 settings). Each state records coverage limits. Settings parity is not tested in-process.
- Isolation: `test/tooling/dev-output-isolation.test.ts`. It checks selection, not the live configuration of a real repo.
- Deviations: the `src/vite-plus/tasks/*` and `src/test/vite-plus/*` paths were not created. AGENTS.md mirrors tests under `test/`, and `vite.config.ts` is not editable in scope. The preview runs as a `vpx` catalog command, not a registered `vp run` task.
- Gate: `vp check`, lint, `vp pack`, build-check, full suite (262 files, 1828 tests), `pack:delivery` and `verify-output --delivery`, all exit 0. Native and live checks are waived by owner decision.
