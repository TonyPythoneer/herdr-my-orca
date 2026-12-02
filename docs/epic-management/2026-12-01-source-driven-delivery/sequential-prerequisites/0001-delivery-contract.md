# T0001 Canonical delivery contract

## Status

- [ ] Doing
  - `<Codex | GPT-6 | Default | 2026-12-01 10:35:44 UTC>`
- [x] Done — [Check T0001 in Epic entry](../epic-entry.md#tasks)
  - Integrated: `4c9a7a93fa2293b9f9dc15234a9263716e00560c` at `2026-12-01 10:48:22 UTC`

## Metadata

- Worktree: .worktrees/2026-12-01-source-driven-delivery/0001-delivery-contract
- Branch: epic/2026-12-01-source-driven-delivery/0001-delivery-contract
- Base: 01e4d6f96dacfec52c018897324b5288387b6c3f
- Target: refactor/source-driven-delivery

## Scope

### Batch Read

- AGENTS.md
- package.json
- pnpm-lock.yaml
- vite.config.ts
- tsconfig.json
- .gitignore
- .github/workflows/ci.yml
- .github/workflows/native-ui-e2e.yml
- .github/workflows/native-ui-benchmark.yml
- src/build-entries.json
- orca-ui/
- mods/
- layouts/
- themes/
- keys.json
- programs.json
- settings.json
- src/config/definitions/
- src/config/definitions/agent-catalog.ts :: AGENT_DEFINITIONS
- src/config/definitions/agent-launch-specs.ts :: SPECS
- src/config/ui-settings/
- src/config/system-settings/
- src/components/
- src/components/file-explorer/native-file-explorer.ts :: Files
- src/components/agent-settings/native-agent-settings.ts :: AgentManager
- src/components/agent-launch/agent-config-view.ts :: AgentConfigCore
- src/components/left-sidebar/native-sidebar-projects.ts :: Spaces
- src/services/agent-launch/
- src/tooling/orca-ui-manifests.ts :: loadManifests
- src/tooling/pack-delivery.ts :: writeAndVerifyDelivery
- src/tooling/pack-delivery.ts :: selectInstallFiles
- src/tooling/pack-mod-local-imports.ts :: packModLocalImportsPlugin
- src/tooling/verify-output.ts :: verifyBuildEntries
- src/tooling/ui-index.ts :: buildIndex
- src/tooling/ui-index.ts :: parseComponents
- src/tooling/ui.ts :: main
- src/tooling/architecture-contract.ts :: checkArchitecture
- src/tooling/herdr-types.ts :: buildHostTypes
- test/
- test/stubs/gpui-recording.ts :: recordedElement
- test/stubs/gpui-kit.ts :: element
- test/stubs/gpui-base.ts :: builder
- test/stubs/herdr.ts
- test/support/agent-config-runtime.ts
- types/herdr/
- tools/vite-plus-pilot/
- scripts/
- ui-snapshot/

### Write

- docs/source-driven-delivery-contract.md

### Logic

- Maintainer validation policy (2026-12-01): run only this task's listed test cases and necessary compile checks. Do not run live Herdr or native UI/E2E, screenshots, manual visual or interactive verification; mark those NOT RUN and non-blocking. Do not add whole-repository suites, benchmarks or duplicate clean builds beyond the task acceptance.
- Resolve #34/#37 scope and inventory every host-consumed entry, metadata, asset and configuration on the implementation base. Define exact canonical ownership, typed schemas, generated paths and compatibility contracts; identify all legacy mapping consumers.
- Choose output location, generation orchestration, migration sequence and user-owned configuration preservation policy. No separate Scene contract unless demonstrated. Explicit composition rather than inferring layout from filenames. Do not change product behavior or start runtime implementation in this task.
- Define one build-time Product Identity contract (display name and validated namespace/prefix, default Orca/orca). Specify ownership of product-derived mod IDs, command IDs, layout names, theme names, asset paths, build entry/output paths, labels and shortcut scopes; distinguish host-fixed filenames/commands, stable UI IDs, persisted identities and external contracts. Decide explicit compatibility and upgrade policy; reject invalid prefixes and collisions. No runtime branding lookup, custom compiler or post-build string replacement.
  Superseded by maintainer decision 2026-12-02: static naming configuration; see the decision record in epic-entry.md.
- Inventory all maintained project code and path consumers before relocation. Define `src/test/` (mirror existing semantic test categories, including test stubs/support, delivered-contract tests and `native-ui-e2e/`), `src/types/` (Herdr host declarations, release metadata and tooling types), and `src/vite-plus/` (purpose-based project-specific toolchain integrations) as canonical owners. Classify every root `scripts/`, `test/`, `types/`, `tools/` and `ui-snapshot/` entry; keep root project/bootstrap configuration, lockfile, Git/GitHub metadata, docs and standalone `.agents/skills/` infrastructure where required. Retire `tools/vite-plus-pilot/` and put only final host-consumed output in ignored root `dist/`, with compiler scratch outside dist and developer output in ignored `artifacts/`. Define the Vite+ task entry points for maintained development/test/build/verification/benchmark operations, including wrappers for existing Python/Swift/shell implementations where appropriate; keep native validation gated and opt-in/separate from routine tests, with no language rewrite solely for relocation. Preserve tool isolation and runtime boundaries.
- Inventory all direct dependencies and their actual source, configuration, test, CI and toolchain consumers. `@babel/parser` is directly used by `architecture-contract.ts`, `pack-mod-local-imports.ts` and `herdr-types.ts` on the current base; removing the historical import rewrite alone does not prove it is unused. Evaluate supported Vite+ or existing toolchain AST APIs only if they preserve required semantics, diagnostics and type-only/import/export checks; no speculative parser replacement, regex downgrade or reliance on undeclared transitive imports. Review `@types/node`, `@vitest/coverage-v8`, `vite-plus`, lockfile and legacy ESLint/formatter config for actual necessity; retain required dependencies and document concrete consumers. Do not delete required dependencies or weaken verification for dependency count.
- Fix migration boundaries and public interfaces before downstream work. Source relocation precedes product and delivery changes; the isolated native observer relocation is deferred to T0009. Specify a shared host-layout SVG generator interface and source/discovery inventory. Independent tasks own disjoint paths: dependency audit/parser/type tooling, and native observer/Vite+ task/CI paths. All integrated cross-task checks are required at the Epic exit gate; native-only execution is tracked separately.
- Audit compile/build/runtime responsibilities with concrete candidates: build-entries.json, agent catalog, launch option defaults/sections/argv fragments, static UI IDs, icon/extension tables and host JSON. Prefer pinned Vite+ native Rust-backed compiler/bundler/parser capabilities, then small typed generators only where needed. No second compiler, DSL, custom emitted-JS rewrites or Rust port for its own sake. Preserve dynamic binding, live I/O, user settings, native render/events and cleanup. Verify actual native module/import constraints before retiring compatibility code.
- Specify exact host-consumed dist allowlist; no intermediate compilation files, symbol/UI/config/dependency/test indexes, caches, reports, preview galleries or benchmark output. Use ignored scratch outside dist and on-demand source discovery without mandatory persistent indexes.
- Plan responsibility-based decomposition of native-file-explorer.ts, native-agent-settings.ts, agent-config-view.ts and native-sidebar-projects.ts; review other oversized files for cohesive seams. Preserve native lifecycle and existing semantic layers. Specify compact discovery/impact contracts and reproducible before/after AI context measures, not a recurring CI benchmark.

- Use src/vite-plus/config/ for substantial typed native configuration blocks, src/vite-plus/plugins/ for genuine native compiler extensions, and src/vite-plus/tasks/{deploy,discovery,check,diagnostics}/ for custom tasks. Root vite.config.ts remains the sole configuration and registration entry; extract only warranted blocks named for actual keys (pack.ts, test.ts, lint.ts, fmt.ts, run.ts, staged.ts), no duplicate loaders or placeholder files. Classify by purpose, not AI vs human. Put benchmark-specific runners, collectors and comparison/reporting in src/test/benchmark/ and native E2E in src/test/native-ui-e2e/. Keep mandatory delivery validation in tasks/deploy/, not test/; independent tests of these contracts may remain in test. Retire src/build/, src/tooling/ and any generic developer/tools buckets.
- Define vp run deploy as generation of a verified Herdr distribution, without installation or publication. Run source checks and logic tests before native vp pack; stage candidates outside dist, validate actual output with deploy-owned contracts, then promote only exact verified bytes to dist. Fail closed and preserve existing good output on validation failure; no mandatory GUI test or benchmark in ordinary deploy. Discovery is an explicit on-demand Vite+ task, not mandatory deployment steps.
- Audit pinned Vite+ 1.8.0 native settings and commands, actual config blocks and package.json. Prefer native configuration, task dependencies, lifecycle hooks, plugins and minimal custom logic. Keep package.json, tsconfig.json and vite.config.ts at root; no redundant Jest/ESLint/Vitest config, invented CLI command or extra package.

## Expected output (Points)

- [x] Complete inventory
  - Given the current source and delivery contracts
  - When all host entries, manifests, layout/theme/key/program/settings files and asset references are traced
  - Then each required output has exactly one canonical owner and all legacy consumers are accounted for

- [x] Approve migration contract
  - Given the inventory and #34/#37
  - When the proposed source-only design is reviewed
  - Then the documented generation, output, install/upgrade and compatibility decisions are approved; unresolved dependencies are explicit

- [x] Source ownership and Vite+ entry-point contract
  - Given the root source/test/type/tooling/native observer inventory and current path consumers
  - When the migration contract is documented
  - Then every maintained source file has one semantic owner under src or an explicitly justified root/bootstrap/skill exception, generated output is isolated, and Vite+ task and native execution boundaries are defined

- [x] Dependency audit contract
  - Given package.json, the lockfile, current direct dependency consumers and the planned removal of legacy import rewriting
  - When the dependency inventory and replacement options are reviewed
  - Then each retained dependency has a verified purpose, removal candidates and safe equivalent alternatives are explicit, and no required parser or verification feature is removed without equivalent coverage

- [x] Compile-time responsibility and output contract
  - Given the static definitions, runtime behaviors and native host inventory
  - When the migration audit is documented
  - Then every candidate has a justified phase and verification plan, dist contains only required Herdr files and discovery has no persistent index prerequisite

- [x] AI-readable ownership contract
  - Given the largest native components and current layer rules
  - When the decomposition and discovery plan is reviewed
  - Then each proposed split has a semantic owner, behavioral evidence plan and compact discovery contract

- [x] Vite+ integration and deploy contract
  - Given existing pinned config, consumers and host requirements
  - When the ownership and task graph are specified
  - Then every operation has a purpose-based owner and native or vp run entry, source checks precede pack, candidate verification precedes dist, benchmark/native code is test-owned and delivery validation is deploy-owned

## Retired by maintainer decision 2026-12-02

Superseded by the static naming configuration (see the decision record in the [Epic entry](../epic-entry.md)). The text is moved verbatim; checkbox markers are removed so the retired Point is not read as acceptance. The Scope bullet that names a Product Identity contract is the original requirement record.

- Product Identity contract
  - Maintainer decision 2026-12-02: superseded by static naming configuration. Replacement acceptance: Changing the canonical static application name and prefix produces consistently named delivery outputs through the same build pipeline.
  - Given default Orca/orca and a distinct valid identity such as OAuth2 GUI/oauth2
  - When the source-driven naming and compatibility contract is specified
  - Then one canonical definition controls all product-owned names and references while host-fixed names and persisted identities are explicitly protected and invalid or colliding prefixes are rejected
