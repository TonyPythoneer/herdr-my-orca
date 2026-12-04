# T0007 Simplify and verify build delivery

## Status

- [ ] Doing
- [ ] Done — [Check T0007 at L30](../epic-entry.md#L30)

## Metadata

- Worktree:
- Branch:
- Base:
- Target: `feature/bottom-line-ai-first`

## Scope

### Batch Read

- `src/build-entries.json`
- `src/vite-plus/tasks/deploy/`
- `src/vite-plus/config/`
- `src/test/vite-plus/`
- `.github/workflows/`

### Write

- `src/build-entries.json`
- `src/vite-plus/tasks/deploy/`
- `src/vite-plus/config/`
- `src/test/vite-plus/`
- `.github/workflows/`
- `architecture-questions.md`

### Logic

- Preserve one authoritative source-to-Mod mapping and produce minimal runtime artifacts.
- Verify deterministic output and typed bundle equality against the exact final source SHA.
- Keep local deploy generation separate from live application, publication, and protected-branch integration.

## Expected output (Points)

- [ ] Source-to-runtime mapping is complete and unique
  - Given each configured Mod entry and native runtime source
  - When build entries and generated manifests are validated
  - Then every source maps to the intended output exactly once and no Picker path is present
- [ ] Delivery contains only required runtime artifacts
  - Given a clean candidate and pinned build inputs
  - When deployment artifacts are generated and inspected
  - Then required Mods, layout, keys, assets, and metadata exist without development-only files
- [ ] Delivered bundles match compiled sources
  - Given a candidate SHA and generated typed bundles
  - When the delivery bundles are compared byte-for-byte
  - Then each delivered Mod bundle matches its typed bundle and checksums are recorded
