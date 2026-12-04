# T0003 Pilot File Explorer Search

## Status

- [ ] Doing
  - `<Codex | GPT-6 | Unknown | 2026-12-04T17:19+08:00>`
- [x] Done — [Check T0003 at L26](../epic-entry.md#L26)
  - Candidate: `5df9fbb256f1102e6198527eb3f2db4c78cba85c`
  - Source, behavior, UI, benchmark, and delivery evidence: `architecture-questions.md` § T0003 File Explorer Search result

## Metadata

- Worktree: `.worktrees/2026-12-04-ai-first-architecture-transformation/0003-pilot-file-explorer-search`
- Branch: `epic/2026-12-04-ai-first-architecture-transformation/0003-pilot-file-explorer-search`
- Base: `60c789145be9a3090994f4c28b3e66f7c3832a50`
- Target: `feature/bottom-line-ai-first`

## Scope

### Batch Read

- `AGENTS.md`
- `src/declarative-ui/definitions/file-explorer/`
- `src/services/files/`
- `src/config/definitions/ui-ids/files-ids.ts`
- `src/build-entries.json`
- `src/test/declarative-ui/definitions/file-explorer/`
- `src/vite-plus/tasks/discovery/ui.ts :: canonicalSourceFiles`, `knownSources`, `sourceImpact`, `mirroredTests`, `cmdWhere`
- `src/vite-plus/tasks/discovery/ui-index.ts :: parseComponents`, `readTestFiles`, `sourceFiles`, `testsBySource`, `relatedTests`, `sourceRelations`, `buildIndex`
- `src/vite-plus/tasks/check/architecture-contract.ts :: runtimeLayers`, `sourceLayers`, `layerOf`, `genericDirectories`, `valueImportRules`, `checkArchitecture`, `loadFiles`
- `src/vite-plus/tasks/check/ui-id-contract.ts :: scannedDirs`, `checkContract`, `loadFiles`
- `src/test/vite-plus/ui-index.test.ts`
- `src/test/vite-plus/ui.test.ts`
- `src/test/vite-plus/architecture-contract.test.ts`
- `src/test/vite-plus/ui-id-contract.test.ts`
- `vite.config.ts`
- `.github/workflows/ci.yml`

### Write

- `AGENTS.md`
- `src/declarative-ui/definitions/file-explorer/native-file-explorer.ts :: Files.init`, `Files.initSearchInputs`, `Files.close`, `Files.switchWorkspace`, `Files.command`, `Files.rerun`, `Files.search`, `Files.queryInputRow`, `Files.queryModeButton`, `Files.queryRow`, `Files.searchClearButton`, `Files.searchToggles`, `Files.filtersRow`, `Files.filterToggleRow`, `Files.filterField`, `Files.filterFields`, `Files.renderBody`, `Files.treePane`, `Files.treeStatus`, `Files.searchStatus`
- `src/declarative-ui/definitions/file-explorer/content-search-results.ts :: contentSearchSummary`, `contentSearchResultRows`
- `src/features/file-explorer/search/`
- `src/test/declarative-ui/definitions/file-explorer/content-search-results.test.ts`
- `src/test/declarative-ui/definitions/file-explorer/search-flow.test.ts`
- `src/vite-plus/tasks/discovery/ui.ts :: canonicalSourceFiles`, `knownSources`, `sourceImpact`, `cmdWhere`
- `src/vite-plus/tasks/discovery/ui.ts :: mirroredTests`
- `src/vite-plus/tasks/discovery/ui-index.ts :: parseComponents`, `readTestFiles`, `sourceFiles`, `testsBySource`, `relatedTests`, `sourceRelations`, `buildIndex`
- `src/vite-plus/tasks/check/architecture-contract.ts :: runtimeLayers`, `sourceLayers`, `layerOf`, `genericDirectories`, `valueImportRules`, `checkArchitecture`, `loadFiles`
- `src/vite-plus/tasks/check/ui-id-contract.ts :: scannedDirs`
- `src/test/vite-plus/ui-index.test.ts`
- `src/test/vite-plus/ui.test.ts`
- `src/test/vite-plus/architecture-contract.test.ts`
- `src/test/vite-plus/ui-id-contract.test.ts`
- `vite.config.ts`
- `.github/workflows/ci.yml`
- `architecture-questions.md`

### Logic

- Benchmark cold-start owner discovery and Search comprehension before changing the pilot.
- Make Search state, execution, cancellation, stale-result rejection, rendering, and behavior tests locally traceable under the `src/features/file-explorer/search/` owner selected in T0002.
- Update source discovery, test collection, CI invocation, and architecture validation so the feature owner and colocated tests are visible and enforced without a duplicate registry.
- Preserve stable IDs, debounce, focus, command ordering, error handling, close cleanup, and delivered Mod behavior.
- Benchmark the same tasks after the pilot; report unavailable token metrics as `NOT MEASURED`.

## Expected output (Points)

- [x] Search has one locally understandable owner
  - Given a cold agent with only the task description and repository tools
  - When it locates Search state, execution, view, cancellation, and behavior tests
  - Then the owner path and required context are recorded without reading unrelated File Explorer code
- [x] Search behavior remains correct across asynchronous boundaries
  - Given pending, cancelled, failed, and out-of-order Search operations
  - When Search state changes or the view closes
  - Then only current results render, cancellation and cleanup run, and existing keyboard and host behavior is preserved
- [x] Search view remains composable and accessible
  - Given the Search UI is rendered in its owning surface
  - When its input, result rows, empty state, and errors are exercised
  - Then visual hierarchy, accessible labels, stable IDs, and event behavior remain explicit
  - Existing stable IDs and values are preserved. The input's missing stable ID and canonical ownership for the existing toggles are tracked for T0006; this pilot does not claim full repository-wide ID compliance.
- [x] Before and after measurements use the same protocol
  - Given the benchmark tasks and agent configuration recorded before edits
  - When the same cold-start tasks run after the pilot
  - Then file reads, lines, calls, time, correctness, and available token counts are compared without fabricated metrics
  - Cold-agent timing and tool/source-read counts are recorded with the measurement caveats in `architecture-questions.md`; provider token counts are `NOT MEASURED`.
