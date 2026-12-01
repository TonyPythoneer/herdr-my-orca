# T0002 Source relocation and Vite+ foundations

## Status

- [ ] Doing
- [ ] Done — [Check T0002 in Epic entry](../epic-entry.md#tasks)

## Metadata

- Worktree:
- Branch:
- Base:
- Target: refactor/source-driven-delivery

## Scope

### Batch Read
- docs/source-driven-delivery-contract.md
- AGENTS.md
- README.md
- docs/naming.md
- package.json
- vite.config.ts
- tsconfig.json
- .gitignore
- src/build-entries.json
- src/tooling/
- src/tooling/architecture-contract.ts :: sourceLayers
- src/tooling/architecture-contract.ts :: layerOf
- src/tooling/architecture-contract.ts :: checkArchitecture
- src/tooling/herdr-types.ts :: OUTPUT
- src/tooling/herdr-types.ts :: RELEASE
- src/tooling/ui.ts :: CANONICAL_SOURCE_DIRS
- src/tooling/ui-index.ts :: readTestFiles
- src/tooling/ui-index.ts :: buildIndex
- src/tooling/pack-delivery.ts :: dist
- src/tooling/verify-output.ts :: dist
- test/
- types/herdr/
- tools/vite-plus-pilot/
- scripts/
- ui-snapshot/
- .github/workflows/
- .agents/skills/

### Write
- src/build/
- src/test/
- src/types/
- src/tooling/
- src/tooling/architecture-contract.ts :: sourceLayers
- src/tooling/architecture-contract.ts :: layerOf
- src/tooling/architecture-contract.ts :: checkArchitecture
- src/tooling/herdr-types.ts :: OUTPUT
- src/tooling/herdr-types.ts :: RELEASE
- src/tooling/ui.ts :: CANONICAL_SOURCE_DIRS
- src/tooling/ui-index.ts :: readTestFiles
- src/build-entries.json
- src/components/
- src/primitives/
- src/composables/
- src/services/
- src/config/
- test/
- types/
- tools/vite-plus-pilot/
- scripts/
- ui-snapshot/
- vite.config.ts
- tsconfig.json
- .gitignore
- .github/workflows/
- AGENTS.md
- README.md
- docs/naming.md
- .agents/skills/

### Logic
- Implement the approved source ownership relocation before product migration: migrate root test/ to src/test/ preserving mirrored categories, stubs/support and delivered-contract fixtures; root types/ to src/types/; root scripts/ to semantic src/tooling/ or src/test/ owners; leave root ui-snapshot/ in place until T0009, updating its delivery-path consumers as necessary. Retire tools/vite-plus-pilot/ and move only the final host-consumed payload into ignored root dist/ and keep compiler intermediates in ignored scratch outside dist. Keep human-facing artifacts/ ignored and never a build input. Update every import, relative-root calculation, subprocess/loader, fixture, discovery/architecture rule, generated type destination, manifest, Vite+ test aliases/include/coverage exclusions, tsconfig include, lint/format ignore, docs/skill reference and CI path consumer in the same migration. Exclude tests, type-only declarations, test stubs, development tools and native test code from runtime entry/output inventory and enforce runtime-not-depending-on-development boundaries. Preserve existing test count/semantics, native evidence and release artifact provenance; do not remove legacy directories before all consumers are migrated. No generic source buckets beyond agreed semantic owners.
- Consolidate project-owned runnable tooling behind the existing Vite+ commands (`vp check`, `vp test`, `vp pack`, `vp run`, `vpx` where appropriate) and named tasks in vite.config.ts; expose non-TypeScript scripts through Vite+ tasks instead of adding parallel build systems or porting mature Python/Swift/shell code unnecessarily. Native UI E2E task/observer relocation is deferred to T0009; benchmarks remain explicit separate tasks and must not become routine development blockers; preserve designated native CI workflow, test fixtures, capture/recovery/isolated HOME safety and actual interaction behavior. Root package/toolchain config and bootstrap files stay where tools require them; no generated dist or artifact content is tracked.
- Preserve existing Vite+ build and consumers during the move; retain legacy runtime files until T0006. Own broad import/path changes and move existing test/type code before downstream tasks start. Update architecture rules so runtime code cannot depend on src/test, src/types value imports, or src/build and src/tooling. Root bootstrap config stays where required; .agents/skills remain separate infrastructure.
- Separate src/build/ (production generation, packing, delivery verification) from src/tooling/ (development discovery, preview, diagnostics, benchmarks and CI orchestration). Move existing build files and mirrored tests to src/build/ and src/test/build/; keep the public vpx src/tooling/ui.ts entry and update all path consumers. Developer tooling may consume pure build helpers, never the reverse; runtime depends on neither. Group by purpose only where justified.
- Only final verified host payload belongs in dist; keep intermediate compiler candidates in ignored scratch outside dist and safely clean them. No persistent discovery/index output is required.

## Expected output (Points)

- [ ] Unified source ownership and generated output isolation
  - Given original root tests, types, scripts, pilot outputs and path consumers
  - When relocation and non-native Vite+ checks run
  - Then test/type source is under src/test and src/types, tooling has semantic owners, dist and artifacts are ignored and isolated, historical root paths are retired except explicitly deferred ui-snapshot and runtime delivery, and runtime dependency boundaries remain intact

- [ ] Vite+ unified entry points
  - Given relocated tooling and existing language-specific implementations
  - When canonical Vite+ check/test/pack and named tooling tasks run
  - Then all applicable non-native operations preserve behavior without additional build systems or development code entering runtime; native observer remains isolated pending T0009

- [ ] Build ownership and distribution isolation
  - Given the relocated source and existing Vite+ pipeline
  - When architecture, compilation and delivery checks run
  - Then build and developer tools have distinct owners and correct dependency direction, and dist contains only final Herdr files
