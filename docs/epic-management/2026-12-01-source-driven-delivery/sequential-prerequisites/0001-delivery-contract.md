# T0001 Canonical delivery contract

## Status

- [x] Doing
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
- Specify a HERDR App UI Preview contract for delivered layouts and development-time discoverable component trees. Derive geometry, hierarchy, active stack children, theme tokens, labels and product identity from canonical definitions and actual supported render-tree/discovery data. Define viewport, fixtures, supported nodes and explicit unsupported/dynamic cases. Keep previews structural/representative rather than claiming pixel-perfect native GPUI rendering. No duplicate editable illustration or reliance on native UI execution for generation.
- Define a repeatable, deterministic source-to-preview algorithm, not an LLM-generated drawing or source-text guessing. Discover layout nodes, actual native entries and source symbols through existing UI discovery and build mappings; execute supported real render functions in isolated fixtures using the existing GPUI/Herdr test substitutes; record builder calls, child hierarchy, style arguments, IDs, labels, asset references, conditions and handler registration. Use static source discovery for provenance and handler targets where reliably resolvable. Define geometry/style resolution, SVG serialization and coverage reporting. Inventory every discoverable component and primitive, with explicit rendered/unsupported status and reason; distinguish actual recorded fixture states from merely discovered branches, and never infer unobserved interaction behavior as proven. Provide clean visual SVG and optional annotated inspection views. Keep this dev-only tooling separate from production UI.
- Define exactly one public on-demand preview invocation: `vp run ui:preview`. It accepts no required or optional component, page, mod, layout, state or theme selectors and needs no `--all` flag. Always generate the complete discovered inventory with all defined deterministic fixture variants and a static offline gallery that displays every entry together; every supported entry must produce actual SVG output, and any unsupported entry must remain visibly represented with its precise reason. Static source discovery may identify entry points and provenance, but SVG rendering must use recorded actual render results, never inferred appearance from source text or an LLM. No second GUI implementation, preview server or extra CLI workflow.
- Name the feature and human-facing gallery HERDR App UI Preview. Place the complete human-facing preview catalog, SVGs, HTML and metadata under `artifacts/herdr-app-ui-preview/`, covered by the existing `artifacts` Git ignore rule. Treat these files as disposable developer output, not tracked source, build inputs or production delivery. Host-required layout preview SVGs remain separate generated delivery files; no human-facing gallery output is bundled with the product.
- Define the human-facing gallery and component inspector contract. The complete catalog includes every stack child (active or inactive), main page, side panel, header/footer, overlay, dialog, popup, discoverable nested component and primitive; discover the current inventory instead of hardcoding the present five main pages and seven right-sidebar panels. Preserve actual placeholder views as placeholders. Specify clean visual previews plus independently switchable Geometry, Events and UI Boundaries annotations, consistent legends and per-element details; separate declared styles, computed preview geometry, fixture state, observed registrations and unresolved runtime/native-only values. No visual guesswork or unsupported claims of native layout/behavior.
- Inventory all maintained project code and path consumers before relocation. Define `src/test/` (mirror existing semantic test categories, including test stubs/support, delivered-contract tests and `native-ui-e2e/`), `src/types/` (Herdr host declarations, release metadata and tooling types), and `src/vite-plus/` (purpose-based project-specific toolchain integrations) as canonical owners. Classify every root `scripts/`, `test/`, `types/`, `tools/` and `ui-snapshot/` entry; keep root project/bootstrap configuration, lockfile, Git/GitHub metadata, docs and standalone `.agents/skills/` infrastructure where required. Retire `tools/vite-plus-pilot/` and put only final host-consumed output in ignored root `dist/`, with compiler scratch outside dist and developer output in ignored `artifacts/`. Define the Vite+ task entry points for maintained development/test/build/verification/benchmark operations, including wrappers for existing Python/Swift/shell implementations where appropriate; keep native validation gated and opt-in/separate from routine tests, with no language rewrite solely for relocation. Preserve tool isolation and runtime boundaries.
- Inventory all direct dependencies and their actual source, configuration, test, CI and toolchain consumers. `@babel/parser` is directly used by `architecture-contract.ts`, `pack-mod-local-imports.ts` and `herdr-types.ts` on the current base; removing the historical import rewrite alone does not prove it is unused. Evaluate supported Vite+ or existing toolchain AST APIs only if they preserve required semantics, diagnostics and type-only/import/export checks; no speculative parser replacement, regex downgrade or reliance on undeclared transitive imports. Review `@types/node`, `@vitest/coverage-v8`, `vite-plus`, lockfile and legacy ESLint/formatter config for actual necessity; retain required dependencies and document concrete consumers. Do not delete required dependencies or weaken verification for dependency count.
- Fix migration boundaries and public interfaces before downstream work. Source relocation precedes product and delivery changes; the isolated native observer relocation is deferred to T0009. Specify a shared host-layout SVG generator interface and source/discovery inventory consumed by offline preview. Independent tasks own disjoint paths: preview tooling/stubs/fixtures, dependency audit/parser/type tooling, and native observer/Vite+ task/CI paths. All integrated cross-task checks are required at the Epic exit gate; native-only execution is tracked separately.
- Audit compile/build/runtime responsibilities with concrete candidates: build-entries.json, agent catalog, launch option defaults/sections/argv fragments, static UI IDs, icon/extension tables and host JSON. Prefer pinned Vite+ native Rust-backed compiler/bundler/parser capabilities, then small typed generators only where needed. No second compiler, DSL, custom emitted-JS rewrites or Rust port for its own sake. Preserve dynamic binding, live I/O, user settings, native render/events and cleanup. Verify actual native module/import constraints before retiring compatibility code.
- Specify exact host-consumed dist allowlist; no intermediate compilation files, symbol/UI/config/dependency/test indexes, caches, reports, preview galleries or benchmark output. Use ignored scratch outside dist and on-demand source discovery without mandatory persistent indexes.
- Plan responsibility-based decomposition of native-file-explorer.ts, native-agent-settings.ts, agent-config-view.ts and native-sidebar-projects.ts; review other oversized files for cohesive seams. Preserve native lifecycle and existing semantic layers. Specify compact discovery/impact contracts and reproducible before/after AI context measures, not a recurring CI benchmark.

- Use src/vite-plus/config/ for substantial typed native configuration blocks, src/vite-plus/plugins/ for genuine native compiler extensions, and src/vite-plus/tasks/{deploy,discovery,ui-preview,check,diagnostics}/ for custom tasks. Root vite.config.ts remains the sole configuration and registration entry; extract only warranted blocks named for actual keys (pack.ts, test.ts, lint.ts, fmt.ts, run.ts, staged.ts), no duplicate loaders or placeholder files. Classify by purpose, not AI vs human. Put benchmark-specific runners, collectors and comparison/reporting in src/test/benchmark/ and native E2E in src/test/native-ui-e2e/. Keep mandatory delivery validation in tasks/deploy/, not test/; independent tests of these contracts may remain in test. Retire src/build/, src/tooling/ and any generic developer/tools buckets.
- Define vp run deploy as generation of a verified Herdr distribution, without installation or publication. Run source checks and logic tests before native vp pack; stage candidates outside dist, validate actual output with deploy-owned contracts, then promote only exact verified bytes to dist. Fail closed and preserve existing good output on validation failure; no mandatory GUI test or benchmark in ordinary deploy. Discovery and UI preview are explicit on-demand Vite+ tasks, not mandatory deployment steps.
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

- [x] Product Identity contract
  - Given default Orca/orca and a distinct valid identity such as OAuth2 GUI/oauth2
  - When the source-driven naming and compatibility contract is specified
  - Then one canonical definition controls all product-owned names and references while host-fixed names and persisted identities are explicitly protected and invalid or colliding prefixes are rejected

- [x] Source-driven preview contract
  - Given canonical layout, theme, component and product definitions
  - When preview generation inputs and supported rendering semantics are specified
  - Then the contract identifies how every layout and supported discoverable component can be previewed, how source changes invalidate previews, and how unsupported or runtime-only behavior is explicitly represented

- [x] Complete HERDR App UI Preview design
  - Given the actual GPUI recording stubs, discovery index, source hierarchy and native entries
  - When the preview algorithm and supported fixture inventory are specified
  - Then it defines a reproducible path from source to nested geometry, appearance, state and event annotations, source provenance and explicit coverage gaps without an AI call, manual duplicate illustration or native app dependency

- [x] Single-command complete gallery contract
  - Given the discoverable UI inventory and supported fixture variants
  - When the public preview contract is specified
  - Then one argument-free command generates and exposes all entries together with visual and annotated previews, coverage gaps and no component selection workflow

- [x] Full-page and inspector contract
  - Given the current layout stacks, discoverable surfaces and recorded NativeElement data
  - When the gallery and inspector output contract is specified
  - Then all active and inactive views are discoverable, the three independent inspection overlays and per-element property/state/event/source details are defined, and declared, computed, observed and unavailable information is distinguishable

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
