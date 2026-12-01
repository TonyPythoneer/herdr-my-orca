# T0002 Source relocation and Vite+ foundations

## Status

- [ ] Doing
- [x] Done — [Check T0002 in Epic entry](../epic-entry.md#tasks)

## Metadata

- Worktree: .worktrees/2026-12-01-source-driven-delivery/0002-source-relocation
- Branch: epic/2026-12-01-source-driven-delivery/0002-source-relocation
- Base: 1500f9726d35f21b0c176a0bf9938f675be1ca12
- Target: refactor/source-driven-delivery
- Scope exception (maintainer approved 2026-12-01): update `docs/migration/src-mods-to-owner.json`, `docs/persisted-state-compatibility.md`, `docs/source-driven-delivery-contract.md`, and path comments in `orca-ui/app.mjs`; these direct consumers retained paths invalidated by the approved source relocation and the owner map is checked by the required test suite.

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

- src/test/benchmark/
- src/test/vite-plus/
- src/vite-plus/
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
- Maintainer validation policy (2026-12-01): run only this task's listed test cases and necessary compile checks. Do not run live Herdr or native UI/E2E, screenshots, manual visual or interactive verification; mark those NOT RUN and non-blocking. Do not add whole-repository suites, benchmarks or duplicate clean builds beyond the task acceptance.

- Implement the approved source ownership relocation before product migration: migrate root test/ to src/test/ preserving mirrored categories, stubs/support and delivered-contract fixtures; root types/ to src/types/; root scripts/ to semantic src/vite-plus/ or src/test/ owners; leave root ui-snapshot/ in place until T0009, updating its delivery-path consumers as necessary. Retire tools/vite-plus-pilot/ and move only the final host-consumed payload into ignored root dist/ and keep compiler intermediates in ignored scratch outside dist. Keep human-facing artifacts/ ignored and never a build input. Update every import, relative-root calculation, subprocess/loader, fixture, discovery/architecture rule, generated type destination, manifest, Vite+ test aliases/include/coverage exclusions, tsconfig include, lint/format ignore, docs/skill reference and CI path consumer in the same migration. Exclude tests, type-only declarations, test stubs, development tools and native test code from runtime entry/output inventory and enforce runtime-not-depending-on-development boundaries. Preserve existing test count/semantics, native evidence and release artifact provenance; do not remove legacy directories before all consumers are migrated. No generic source buckets beyond agreed semantic owners.
- Consolidate project-owned runnable tooling behind the existing Vite+ commands (`vp check`, `vp test`, `vp pack`, `vp run`, `vpx` where appropriate) and named tasks in vite.config.ts; expose non-TypeScript scripts through Vite+ tasks instead of adding parallel build systems or porting mature Python/Swift/shell code unnecessarily. Native UI E2E task/observer relocation is deferred to T0009; benchmarks remain explicit separate tasks and must not become routine development blockers; preserve designated native CI workflow, test fixtures, capture/recovery/isolated HOME safety and actual interaction behavior. Root package/toolchain config and bootstrap files stay where tools require them; no generated dist or artifact content is tracked.
- Preserve existing Vite+ build and consumers during the move; retain legacy runtime files until T0006. Own broad import/path changes and move existing test/type code before downstream tasks start. Update architecture rules so runtime code cannot depend on src/test, src/types value imports, or src/vite-plus. Root bootstrap config stays where required; .agents/skills remain separate infrastructure.
- Use src/vite-plus/config/ for substantial typed native configuration blocks, src/vite-plus/plugins/ for genuine native compiler extensions, and src/vite-plus/tasks/{deploy,discovery,ui-preview,check,diagnostics}/ for custom tasks. Root vite.config.ts remains the sole configuration and registration entry; extract only warranted blocks named for actual keys (pack.ts, test.ts, lint.ts, fmt.ts, run.ts, staged.ts), no duplicate loaders or placeholder files. Classify by purpose, not AI vs human. Put benchmark-specific runners, collectors and comparison/reporting in src/test/benchmark/ and native E2E in src/test/native-ui-e2e/. Keep mandatory delivery validation in tasks/deploy/, not test/; independent tests of these contracts may remain in test. Retire src/build/, src/tooling/ and any generic developer/tools buckets. Move current production generation/verification files to tasks/deploy/, existing pack plugin to plugins/, UI/config discovery and live discovery to tasks/discovery/, architecture/UI ID/config/type checks to tasks/check/, error lookup to tasks/diagnostics/. Move mirrored tests to src/test/vite-plus/. Update imports, workflows, architecture and test discovery. Runtime must not depend on src/vite-plus or src/test; deploy must not depend on discovery or preview.
- Only final verified host payload belongs in dist; keep intermediate compiler candidates in ignored scratch outside dist and safely clean them. No persistent discovery/index output is required.

- Register existing custom operations as named Vite+ tasks, including explicit benchmark execution outside routine tests and deploy. Preserve native execution requirements and existing Python/Swift/shell implementations. Extract only substantial native config blocks; no additional config system.

## Expected output (Points)

- [x] Unified source ownership and generated output isolation
  - Given original root tests, types, scripts, pilot outputs and path consumers
  - When relocation and non-native Vite+ checks run
  - Then test/type source is under src/test and src/types, tooling has semantic owners, dist and artifacts are ignored and isolated, historical root paths are retired except explicitly deferred ui-snapshot and runtime delivery, and runtime dependency boundaries remain intact

- [x] Vite+ unified entry points
  - Given relocated tooling and existing language-specific implementations
  - When canonical Vite+ check/test/pack and named tooling tasks run
  - Then all applicable non-native operations preserve behavior without additional build systems or development code entering runtime; native observer remains isolated pending T0009

- [x] Build ownership and distribution isolation
  - Given the relocated source and existing Vite+ pipeline
  - When architecture, compilation and delivery checks run
  - Then Vite+ extensions have purpose-based owners and correct dependency direction, and dist contains only final Herdr files

- [x] Purpose-based Vite+ relocation
  - Given existing source, scripts, tests and config
  - When relocation and path/task checks run
  - Then config, plugins and tasks have distinct responsibilities, benchmark code is test-owned, consumers resolve through Vite+ and obsolete source buckets are retired
