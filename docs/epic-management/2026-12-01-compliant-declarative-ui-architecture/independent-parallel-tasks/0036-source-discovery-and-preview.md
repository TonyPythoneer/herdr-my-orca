# T0036 Expose declaration relationships in discovery and recorded preview

## Status

- [ ] Doing
- [ ] Done

## Metadata

- Worktree:
- Branch:
- Base:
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
- Logic: After T0035 and the #60 recorded-render preview contract, use its actual task paths and recorders. Use canonical static references for source discovery and explain dynamic IDs by prefix and stable identity. Link shared controls to each actual consuming entry and distinguish provable references from unresolved state.
- Logic: Generate launch and settings variants by executing the same native render function under fixture state with side effects captured or disabled. Preserve the #60 argument-free catalog command, separate development output, coverage metadata and explicit native-only limits. Show registered event names and source paths with the recorded tree, with no separately authored visual or runtime dependency.

## Expected output

- [ ] Declaration discovery
  - Given A native element, typed extension, two static surface IDs, and a model prefix
  - When The discovery commands are run on the integrated pilot
  - Then Find, where and outline link the correct source relation, consuming entry, IDs and relevant tests

- [ ] Recorded preview parity
  - Given The same fixture selector inputs used by the independent recorder tests
  - When The existing preview task runs
  - Then Its supported state, control IDs and registered events agree with the real render recordings, and unsupported live semantics carry a coverage limit

- [ ] Development output isolation
  - Given A preview run followed by deploy
  - When The output manifests are inspected
  - Then Only development artifacts contain preview and discovery output and live configuration is untouched
