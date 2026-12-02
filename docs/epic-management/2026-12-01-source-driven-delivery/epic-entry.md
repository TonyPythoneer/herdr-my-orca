# Epic: Source-driven delivery architecture

Source branch: refactor/source-driven-delivery

## Decision record 2026-12-02

- Date: 2026-12-02.
- Decision (maintainer): the product-identity and multi-identity architecture is discarded. The only naming requirement is one static configuration: `APP_NAME` `Orca` and `APP_PREFIX` `orca` in `src/config/definitions/app.ts`. The identity registry, identity discovery, runtime identity switching, environment-driven identity, identity-specific build pipelines, aliases, compatibility layers, forward and reverse prefix mappings, generated identity modules and future product support are removed. They are not current behavior.
- Rationale: one static naming source with the same build pipeline keeps the default `Orca`/`orca` delivery and gives a single, testable naming rule without parallel identity machinery.
- Retired Points: removed from the valid acceptance checklists. Their text is moved verbatim into a "Retired by maintainer decision 2026-12-02" section at the end of each file.
  - T0001 "Product Identity contract".
  - T0003 "Configurable mod namespace".
  - T0004 "Configurable layout, theme and key identity".
  - T0006 "Identity-driven complete delivery" and "Multi-identity acceptance".
  - Exit gate "Two clean builds using distinct product prefixes ..." and "Final documentation/CI and multi-identity verification ...".
- Replacement acceptance: Changing the canonical static application name and prefix produces consistently named delivery outputs through the same build pipeline.
- Status: T0001, T0003, T0004 and T0006 are Done. T0006 was completed by maintainer approval on 2026-12-02 after retiring the external `herdr.*` command clause; see its Status block.

The Expected outcome and Exit gate text above the Tasks list is the original requirement record. Where it names Product Identity or multi-identity, this decision record supersedes it.

## Expected outcome

A clean checkout builds the complete Herdr distribution from canonical source: independent native mods, layouts, themes, keys, programs, settings, metadata and assets. A single build-time Product Identity (display name and validated prefix, default Orca/orca) controls all product-owned names and references across the delivery. All maintained product and development source (runtime, tests, types, tooling and native verification source) lives under semantic owners in `src/`; Vite+ is the unified project entry point, only the final host-consumed Herdr payload is isolated in ignored `dist/`, and dependencies are justified by actual consumers. No duplicate editable delivery files or legacy `orca-ui/` dependency. Use the existing Vite+ pipeline; preserve behavior, native contracts and user configuration.

Superseded by maintainer decision 2026-12-02: static naming configuration; see the decision record in epic-entry.md.

### Compile-time-first and AI-first design

- TypeScript remains canonical. Prefer pinned Vite+ native Rust-backed compiler, bundler and parser capabilities, then small typed build-time generators. No second compiler, custom emitted-JS rewrite pipeline, new DSL or Rust port merely to reduce runtime lines. Verify native mod-local imports with actual output before retiring compatibility code.
- Generate rather than duplicate: explicit host registrations, derived output/dependency/asset inventory, canonical agent catalog and static launch spec portions, UI IDs and immutable lookups, layouts/themes/keys and host settings. Validate static references before delivery. Keep live host I/O, user settings, dynamic model/input binding, actual native render/events and cleanup at runtime.
- Use src/vite-plus/config/ for substantial typed native configuration blocks, src/vite-plus/plugins/ for genuine native compiler extensions, and src/vite-plus/tasks/{deploy,discovery,check,diagnostics}/ for custom tasks. Root vite.config.ts remains the sole configuration and registration entry; extract only warranted blocks named for actual keys (pack.ts, test.ts, lint.ts, fmt.ts, run.ts, staged.ts), no duplicate loaders or placeholder files. Classify by purpose, not AI vs human. Put benchmark-specific runners, collectors and comparison/reporting in src/test/benchmark/ and native E2E in src/test/native-ui-e2e/. Keep mandatory delivery validation in tasks/deploy/, not test/; independent tests of these contracts may remain in test. Retire src/build/, src/tooling/ and any generic developer/tools buckets. Preserve existing semantic runtime layers. Decompose large native components by actual responsibility, not arbitrary length or new generic wrappers; preserve native behavior.
- `dist/` contains only the actual Herdr-consumed files: modules and required native metadata, layouts, themes, keys, programs, settings, assets and host-required layout SVGs as confirmed by the host inventory. Intermediate compiler files, indexes, dependency/symbol maps, caches, test/type source, reports and galleries never enter dist. Keep scratch outside dist; discovery works on demand directly from source, with no mandatory persistent generated index.
- Define vp run deploy as generation of a verified Herdr distribution, without installation or publication. Run source checks and logic tests before native vp pack; stage candidates outside dist, validate actual output with deploy-owned contracts, then promote only exact verified bytes to dist. Fail closed and preserve existing good output on validation failure; no mandatory GUI test or benchmark in ordinary deploy. Discovery is an explicit on-demand Vite+ task, not mandatory deployment steps.
- Prefer native config, explicit native task dependencies, lifecycle hooks, plugins, then minimal custom logic. Verify pinned Vite+ 1.8.0 capabilities; custom commands use `vp run <task>`, not invented top-level commands.
- Improve existing UI discovery with compact owner/symbol/path/config/event/test/dependency and delivery impact results, using supported AST/module information and recorded fixtures where appropriate. Mark unresolved relations; avoid full repository dumps, duplicate inventories and a new discovery platform. No runtime or delivery dependency on development tooling.
- Measure maintained source size including generators, relevant files/tokens read, tool calls and correctness on representative tasks before/after when feasible. Record actual evidence and limitations; no arbitrary reduction targets or recurring benchmark gate.

Draft for discussion. [PR #60](https://github.com/TonyPythoneer/herdr-my-orca/pull/60) coordinates with [#34](https://github.com/TonyPythoneer/herdr-my-orca/issues/34) (develop/source and main/distribution), [#37](https://github.com/TonyPythoneer/herdr-my-orca/issues/37) (build readiness) and [#58](https://github.com/TonyPythoneer/herdr-my-orca/issues/58) (separate native acceptance). No task execution is authorized yet. Component Playground is a separate optional follow-up.

## Exit gate

- [ ] All nine tasks Done after their BDD outputs pass.
- [ ] Vite+ is the unified toolchain entry: purpose-based config/plugins/tasks ownership, no obsolete build/tooling buckets or redundant tool-specific config, native and benchmark code test-owned and independently invoked.
- [ ] `vp run deploy` validates source before native pack, verifies actual candidate before dist promotion, and produces only verified host files without live install, publishing or mandatory native GUI execution.
- [ ] Compile-time responsibility audit is implemented or explicitly justified; redundant static definitions and avoidable runtime interpretation are removed without changing behavior or native contracts.
- [ ] dist matches the exact host allowlist and contains no compiler scratch, developer indexes/caches, report/benchmark output or test/type source; compact semantic discovery works directly from source before builds, without a required persistent index.
- [ ] Semantic ownership and responsibility-based native component decomposition pass type, test, architecture and build checks; representative maintainability/context evidence or explicit measurement limitations are recorded outside routine CI.
- [ ] Type checking, relevant tests, compilation and delivery build pass in CI on the final candidate.
- [ ] Root `test/`, `types/`, `scripts/`, `tools/vite-plus-pilot/` and `ui-snapshot/` are retired after source, path consumers, test discovery, Vite+ tasks and CI migrate; no development/test code enters runtime bundles. All retained direct dependencies have verified consumers and unused or redundant dependencies are removed with lockfile and CI verification.
- [ ] Clean source-only delivery preserves host contracts and user settings; native validation is tracked separately, without weakening release gates.

- [ ] Source relocation and dependency acceptance: on the integrated candidate, frozen install and Vite+ check/test/pack/delivery/discovery/architecture verification pass, test discovery and coverage are correct, root legacy paths and forbidden runtime dependencies are absent, retained dependencies are justified, and native UI E2E configuration is intact and separately gated.
- [ ] Final unified source and Vite+ entry-point acceptance: every maintained source file has one semantic owner, all historical root directories are retired, dist and artifacts are ignored/isolated, all supported operations have canonical Vite+ entry points, and native acceptance stays separate.

## Tasks

### Sequential prerequisites

- [x] [T0001 Canonical delivery contract](sequential-prerequisites/0001-delivery-contract.md)
- [x] [T0002 Source relocation and Vite+ foundations](sequential-prerequisites/0002-source-relocation.md)
- [x] [T0003 Product Identity, mod registration, assets and native component ownership](sequential-prerequisites/0003-product-identity-and-mods.md)
- [x] [T0004 Layout, theme and key definitions](sequential-prerequisites/0004-layout-theme-key-generation.md)
- [x] [T0005 Program/settings and static specification normalization](sequential-prerequisites/0005-program-settings-generation.md)
- [x] [T0006 Source-only delivery and on-demand semantic discovery](sequential-prerequisites/0006-source-only-delivery.md)

### Independent parallel tasks

- [x] [T0008 Dependency and parser audit](independent-parallel-tasks/0008-dependency-audit.md)
- [x] [T0009 Native UI E2E source ownership and Vite+ entry](independent-parallel-tasks/0009-native-ui-e2e.md)

## Execution order

Each Task checkbox mirrors verified Done on the Source branch. Follow the link on the Task's Done line and check only its matching item after integration.

- T0001 → T0002 → T0003 → T0004 → T0005 → T0006. Existing Epic Management sequential barrier remains in force.
- Once all six prerequisites are Done, T0008 and T0009 can execute concurrently on separate task branches/worktrees. Their write scopes are disjoint; shared interfaces are established by prerequisites. Read access does not grant write ownership. If a conflict or dependency is discovered, resolve scheduling before conflicting edits.
- After all nine tasks are integrated and cleaned up, verify Epic exit gate on combined candidate; integration is serialized. Native-only acceptance remains separate.
- Task IDs start at T0001 for this new Epic. Full Epic path plus task ID is the identity; no historical Epic is renumbered. All tasks remain Todo; no execution is authorized by this planning update.

## Retired by maintainer decision 2026-12-02

Exit gate items superseded by the static naming configuration (see the decision record above). The text is moved verbatim; checkbox markers are removed so the retired text is not read as acceptance.

- Two clean builds using distinct product prefixes pass compilation, tests and delivery verification; default identity stays compatible, alternate identity is coherent, and host-fixed names and persisted data remain protected.
  - Maintainer decision 2026-12-02: superseded by static naming configuration. Replacement acceptance: Changing the canonical static application name and prefix produces consistently named delivery outputs through the same build pipeline.
- Final documentation/CI and multi-identity verification: run existing non-native gates on the integrated candidate, verify both identities and deterministic delivery, complete page/overlay/event/property coverage, ignored artifact isolation and build-once provenance; no native pixel/interaction success without native evidence.
  - Maintainer decision 2026-12-02: superseded by static naming configuration. Replacement acceptance: Changing the canonical static application name and prefix produces consistently named delivery outputs through the same build pipeline.
