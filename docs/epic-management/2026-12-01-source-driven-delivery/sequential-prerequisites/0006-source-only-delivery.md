# T0006 Source-only delivery and on-demand semantic discovery

## Status

- [ ] Doing
  - `<Codex | GPT-6 | Default | 2026-12-01 15:02 UTC>`
- [x] Done — [Check T0006 in Epic entry](../epic-entry.md#tasks)
  - Done 2026-12-02 by maintainer approval. Prior Done record `2026-12-01T23:49:18+08:00 | 490737e7f6889489247be864418d353e6c9000c3` is kept as history.
  - Maintainer approval 2026-12-02: the external `herdr.*` command clause of "Canonical discovery and validation" is retired; layout, mod and asset reference validation is complete.
  - Verified on the final candidate: compile (`vp check`, lint with type-check) and the current unit suite (259 files, 1679 tests) pass under the default Orca/orca configuration. Brain/brain full-suite verification was stopped by maintainer instruction; six golden test files still fail under Brain and are recorded as a known gap.
  - Native, live UI, `check:herdr-types`, SVG visual and benchmark verification: NOT RUN, not blocking.

## Metadata

- Worktree: .worktrees/2026-12-01-source-driven-delivery/0006-source-only-delivery
- Branch: epic/2026-12-01-source-driven-delivery/0006-source-only-delivery
- Base: 3563dd49e90ec262f1835637b98039ea07ea5054
- Target: refactor/source-driven-delivery
- Integrated SHA: 490737e7f6889489247be864418d353e6c9000c3
- Finished: 2026-12-01T23:49:18+08:00
- Verification: targeted lint/type-check passed; 9 focused test files / 42 tests passed; `vp run check:config` passed (31 generated JSON files, 24 mod manifests, 1 layout); one Vite+ pack and delivery candidate verification passed (730 host files, including 509 typed outputs); `git diff --check` passed.
- Native/live UI: NOT RUN by maintainer instruction.
- Re-verified 2026-12-02 on the T0006 branch: `vp check` 0 errors; `vp lint src test --type-aware --type-check --max-warnings 0` passed; `vp run check:config`, `check:ui-ids` (398 definitions), `check:architecture` (1655 files, 787 edges), `check:herdr-types` passed; `vp pack` and `git diff --exit-code` passed; `vp test run src/test --coverage` 266 files / 1730 tests passed; `vp run test:native-ui-observer`, `test:litellm-quickstart`, `test:benchmark-pages`, `test:litellm-remote-health` passed; epic-management unittest 41 tests passed on Python 3.14; `vp run deploy` twice with identical bytes (730 files, 509 compiled outputs); deploy from a clean checkout without root `mods/`, `layouts/`, `themes/`, `orca-ui/` or host JSON files produced identical bytes.
- Identity check 2026-12-02 (throwaway worktree, `HERDR_APP_NAME=Brain HERDR_APP_PREFIX=brain`): `vp run check:config` and `vp pack` passed; `vp run deploy` fails in the source test step because static-config, mod-manifests and delivery-inventory assert default-identity output; `pack-delivery --packed` fails at verify-output because the typed `product-assets` module is not emitted under `.vite/typed/config/definitions/`. Fixed in this pass: product-module alias regexes now replace whole specifiers (the `../` prefix was previously kept, breaking alias resolution), and the delivery inventory allows declared static assets instead of a hardcoded LICENSE path. Identity and multi-identity Points remain unticked. Epic progress rendering does not match this branch because the Epic declares `Source branch: refactor/source-driven-delivery`.
- Host-only dist 2026-12-02: all 730 files match the host allowlist patterns; the deploy's own inventory assertion passed. Fail-closed 2026-12-02 (throwaway worktree): a failing gated deploy test exits 1 and leaves dist byte-identical; a failing candidate-verification gate was not exercised, so the validated-deploy Point stays unticked. Discovery re-check 2026-12-02 with `dist` and `.vite` removed: `where` on a real UI ID and `impact` on a moved path returned results.
- Validated deploy 2026-12-02 (throwaway worktrees at the branch commit): a failing gated deploy test exits 1 with dist byte-identical; a failure injected in candidate inventory verification (`pack-delivery.ts`) exits 1 with dist byte-identical, so failed candidates are not promoted.
- Documentation and CI consistency 2026-12-02: every `vp run` target named in README, AGENTS.md, the delivery contract, naming/ID docs and workflows exists in `vite.config.ts`; stale `ui:*` and `benchmark:native-ui` names in the delivery contract were corrected to `discovery` subcommands and the registered native tasks.
- Maintainability and AI context evidence 2026-12-02 (limitation recorded): no before/after context or token metrics were collected for representative tasks; no routine benchmark was added.
- Canonical discovery and validation (2026-12-02, maintainer approval retired the external `herdr.*` command clause): invalid layout theme, id and mod references and unknown keys mod prefixes fail `check:config`; invalid asset constants fail `product-assets.test.ts`, which is now in the deploy gate. External command registry validation is tracked in "Follow-up issue (not a T0006 dependency)".
- Legacy removal checked 2026-12-02 by static inspection (docs task; gates not re-run): the legacy trees were deleted in `75a4c6bb`, so no tracked `mods/`, `layouts/`, `themes/`, `orca-ui/`, root JSON, `test/`, `types/`, `scripts/`, `tools/` or `ui-snapshot/` remains; no `orca-ui` reference exists in `src/` non-test code, `vite.config.ts` or `.github/`. Remaining legacy path strings are not build inputs: `src/test/benchmark/perf-spaces.py` and `.github/workflows/native-ui-benchmark.yml` read `mods/orca-sidebar-projects` from a git revision for baselines, and `src/test/native-ui-e2e/interactions.json` holds stale `mods/orca-agent-flyout/...` source-line fixture references.
- Identity-driven and Multi-identity acceptance: retired by maintainer decision 2026-12-02 (see "Retired by maintainer decision 2026-12-02"). The earlier `Brain` identity-check notes above are history.
- Evidence scope (2026-12-02): the checked Points carry the runs recorded above. The static-naming and product-word commits (`b45e7fac` through `82d8b3b7`) postdate most of those runs; the integrated Epic gate must re-run the non-native checks on the final candidate.

### Maintainer-approved exception (2026-12-01)

The maintainer approved completing T0006 without retiring the pre-existing root `mods/`, `layouts/`, `themes/`, host JSON files, or `orca-ui/` tree. Existing delivered tests, benchmarks, diagnostics, and native snapshot fixtures still consume some of these paths; moving those consumers is deferred. This task delivers the source-driven Vite+ build, validation, and discovery pipeline while retaining those tracked files. Live/native UI verification is not required and was not run.

Superseded 2026-12-02: the legacy trees were deleted in `75a4c6bb`, so this exception no longer applies.

## Scope

### Batch Read

- docs/source-driven-delivery-contract.md
- src/config/
- src/assets/
- src/vite-plus/
- src/vite-plus/tasks/deploy/pack-delivery.ts :: selectInstallFiles
- src/vite-plus/tasks/deploy/pack-delivery.ts :: writeAndVerifyDelivery
- src/vite-plus/tasks/deploy/verify-output.ts :: verifyBuildEntries
- src/vite-plus/tasks/deploy/verify-output.ts :: buildArtifact
- src/vite-plus/tasks/discovery/ui-index.ts :: buildIndex
- src/vite-plus/tasks/discovery/ui-index.ts :: parseComponents
- src/vite-plus/tasks/discovery/ui-index.ts :: readPages
- src/vite-plus/tasks/discovery/ui-index.ts :: readReadingMap
- src/vite-plus/tasks/discovery/ui-index.ts :: buildEntrySources
- src/vite-plus/tasks/discovery/ui.ts :: getIndex
- src/vite-plus/tasks/discovery/ui.ts :: knownSources
- src/vite-plus/tasks/discovery/ui.ts :: references
- src/vite-plus/tasks/discovery/ui.ts :: main
- src/vite-plus/tasks/discovery/config-index.ts :: readConfigIndex
- src/vite-plus/tasks/check/check-config-core.ts :: validateConfig
- src/vite-plus/tasks/diagnostics/where-error.ts :: locate
- src/test/vite-plus/
- src/types/
- src/components/
- src/services/
- src/composables/
- src/primitives/
- orca-ui/
- mods/
- layouts/
- themes/
- keys.json
- programs.json
- settings.json
- vite.config.ts
- .github/workflows/ci.yml
- .github/workflows/native-ui-e2e.yml

### Write

- src/vite-plus/config/
- src/vite-plus/tasks/deploy/
- src/vite-plus/
- src/vite-plus/tasks/deploy/pack-delivery.ts :: selectInstallFiles
- src/vite-plus/tasks/deploy/pack-delivery.ts :: writeAndVerifyDelivery
- src/vite-plus/tasks/deploy/verify-output.ts :: verifyBuildEntries
- src/vite-plus/tasks/deploy/verify-output.ts :: buildArtifact
- src/vite-plus/tasks/deploy/packed-contract.ts
- src/vite-plus/tasks/deploy/build-orca-ui.ts
- src/vite-plus/tasks/deploy/orca-ui-manifests.ts
- src/vite-plus/tasks/deploy/layout-svg.ts
- src/vite-plus/tasks/discovery/ui-index.ts :: buildIndex
- src/vite-plus/tasks/discovery/ui-index.ts :: parseComponents
- src/vite-plus/tasks/discovery/ui-index.ts :: readPages
- src/vite-plus/tasks/discovery/ui-index.ts :: readReadingMap
- src/vite-plus/tasks/discovery/ui-index.ts :: buildEntrySources
- src/vite-plus/tasks/discovery/ui.ts :: USAGE
- src/vite-plus/tasks/discovery/ui.ts :: getIndex
- src/vite-plus/tasks/discovery/ui.ts :: canonicalSourceFiles
- src/vite-plus/tasks/discovery/ui.ts :: knownSources
- src/vite-plus/tasks/discovery/ui.ts :: references
- src/vite-plus/tasks/discovery/ui.ts :: main
- src/vite-plus/tasks/discovery/config-index.ts :: readConfigIndex
- src/vite-plus/tasks/check/check-config.ts :: result
- src/vite-plus/tasks/check/check-config-core.ts :: validateConfig
- src/vite-plus/tasks/diagnostics/where-error.ts :: locate
- src/vite-plus/tasks/discovery/
- src/test/vite-plus/
- vite.config.ts
- orca-ui/
- mods/
- layouts/
- themes/
- keys.json
- programs.json
- settings.json
- .github/workflows/ci.yml
- AGENTS.md
- README.md
- docs/naming.md

### Logic

- Maintainer validation policy (2026-12-01): run only this task's listed test cases and necessary compile checks. Do not run live Herdr or native UI/E2E, screenshots, manual visual or interactive verification; mark those NOT RUN and non-blocking. Do not add whole-repository suites, benchmarks or duplicate clean builds beyond the task acceptance.
- Integrate deterministic JSON generation and static asset copying into existing delivery pipeline, not a second compiler. Derive inventory from source rather than tracked generated files; support paths that do not exist before build. Build once and verify exact bytes.
- Update discovery, source error mapping, config validation, tests and output verification to canonical definitions. Remove old orca-ui mappings and generated root files only after equivalent consumers are migrated; no generated output hand edits. Preserve native contracts and existing test semantics.
- Generate the complete distribution from the selected build-time Product Identity and resolve discovery inventory on demand from canonical source, including filenames and reference consistency. Validate namespace syntax/collisions and reject mixed or stale product-owned paths. Preserve Herdr-fixed filenames, external references and protected persisted/user data; do not require runtime source access or rewrite generated JS.
- Generate host-required layout preview SVGs with a deterministic shared layout-svg.ts generator from canonical layout geometry, active stacks, themes and Product Identity. Validate SVG XML escaping, geometry and references; reflect source changes, keep native-only limits explicit. Expose stable canonical discovery and layout SVG contracts.
- Document only current product purpose and canonical development entry points; align CI with #34/#37, keep one build pipeline, preserve artifact provenance and verify/publish the same payload. Do not publish, merge main or live deploy without authorization.
- Run type checking, lint, all relevant unit/mock tests and clean compilation/delivery checks; record exact results. Preserve native workflows and compatibility, report native separately (NOT RUN if unavailable). Native is not a blocker for source/logic migration; release acceptance remains governed by existing contracts.
- Verify at least two build-time Product Identities using the same source and existing Vite+ pipeline (default Orca/orca and a distinct valid alternative). Test namespace validation, reference integrity, deterministic output, default compatibility, and preservation of host-fixed filenames and user/persisted state. No product-specific source edits beyond the identity definition for alternate generation.
  Superseded by maintainer decision 2026-12-02: static naming configuration; see the decision record in epic-entry.md.
- Update source-only CI and documentation for the integrated foundation. Preserve build-once provenance and verified release artifact bytes. Final combined acceptance after all independent tasks is the Epic exit gate.
- Extend existing ui.ts discovery with compact source-derived queries for exact owner/symbol/path, imports/dependents, UI IDs/config/events/tests and delivery impact. Prefer supported AST/module APIs over text heuristics where equivalence is verified; use recorded fixture evidence for actual rendering/events and mark unresolved dynamic relations. Discover on demand directly from canonical source before any build; no required persistent index, second database or embedding service. Any optional cache must be ignored, disposable, outside dist and never a prerequisite.
- Assert exact final dist host allowlist; reject compilation intermediates, symbol/dependency/index data, reports, preview metadata, test/type/build/tool source or caches. Keep only host-required layout SVGs. Verify exact delivery bytes without relying on developer inventory.
- Record targeted before/after maintainability/context evidence on representative tasks: maintained source including generators, relevant read files/tokens/tool calls where available and compile/test outcomes. Reuse existing benchmarks where appropriate; explicitly record missing metrics, no arbitrary LOC/token targets or routine heavy benchmark gate.

- Define vp run deploy as generation of a verified Herdr distribution, without installation or publication. Run source checks and logic tests before native vp pack; stage candidates outside dist, validate actual output with deploy-owned contracts, then promote only exact verified bytes to dist. Fail closed and preserve existing good output on validation failure; no mandatory GUI test or benchmark in ordinary deploy. Discovery is an explicit on-demand Vite+ task, not mandatory deployment steps.
- Register vp run discovery (preserve supported query arguments). T0006 owns shared registration and interfaces. Verify pinned CLI/task dependency and failure/cache behavior. Internal task implementations may use vpx.

## Expected output (Points)

- [x] Clean source-only delivery
  - Given a clean checkout without prior generated runtime files
  - When the existing Vite+ build and delivery sequence runs twice
  - Then both outputs contain the complete expected Herdr inventory and identical deterministic content

- [x] Canonical discovery and validation
  - Given source definitions without generated JSON or legacy mappings
  - When discovery and config checks run
  - Then layout/mod/asset references resolve to canonical source, no obsolete path is required and invalid references fail checks

- [x] Legacy removal
  - Given equivalent build and discovery consumers are verified
  - When obsolete mappings and tracked generated output are removed
  - Then no active dependency on orca-ui or manually maintained duplicate delivery files remains

- [x] Automated SVG layout previews
  - Given canonical layout/theme/product definitions without any previously generated SVG
  - When the existing build pipeline generates delivery
  - Then each layout has a valid deterministic SVG at its referenced product-specific path reflecting its supported geometry, active stack structure, colors and labels

- [x] Non-native acceptance
  - Given the integrated delivery foundation
  - When existing CI type/lint/test/build gates and delivery verification run
  - Then all applicable checks pass without weakening tests or contracts

- [x] Documentation and CI consistency
  - Given the integrated delivery foundation and generated distribution
  - When documentation and CI are checked against actual commands and output inventory
  - Then no obsolete source instructions or competing pipeline remain; build-once provenance and separate native validation are preserved

- [x] On-demand discovery and impact
  - Given canonical source without dist or generated indexes
  - When existing CLI queries a known UI ID, symbol and change impact
  - Then compact verified relationships and exact paths/symbols are returned with explicit unknowns and no persistent index required

- [x] Exact host-only dist
  - Given a clean build with discovery exercised separately
  - When final dist inventory is compared with the host allowlist
  - Then only actual Herdr-native files are present and no development artifacts or scratch files enter dist

- [x] Maintainability and AI context evidence
  - Given representative tasks and available before/after metrics
  - When the foundation is reviewed
  - Then source and context changes are evidenced or limitations recorded without compromising correctness or adding routine benchmark gates

- [x] Validated deploy task
  - Given source checks, logic tests, compiler and candidate verifier
  - When vp run deploy succeeds or each gate is deliberately failed
  - Then checks precede pack, actual candidate verification precedes promotion, failed candidates are not promoted, and only exact verified host files enter dist

- [x] Canonical Vite+ tasks
  - Given pinned Vite+ and source-only task implementations
  - When task registration and supported discovery entry are checked
  - Then operations use native or vp run entry points, and deployment has no optional discovery/native/benchmark prerequisite

## Retired by maintainer decision 2026-12-02

Superseded by the static naming configuration (see the decision record in the [Epic entry](../epic-entry.md)). The text is moved verbatim; checkbox markers are removed so the retired Points are not read as acceptance.

- Identity-driven complete delivery
  - Maintainer decision 2026-12-02: superseded by static naming configuration. Replacement acceptance: Changing the canonical static application name and prefix produces consistently named delivery outputs through the same build pipeline.
  - Given a clean source checkout and a distinct valid Product Identity
  - When the existing delivery pipeline runs
  - Then the generated mod folders, layouts, themes, commands, assets and discovery references use that identity consistently and all required fixed host files remain present; invalid or colliding identity inputs fail validation

- Multi-identity acceptance
  - Maintainer decision 2026-12-02: superseded by static naming configuration. Replacement acceptance: Changing the canonical static application name and prefix produces consistently named delivery outputs through the same build pipeline.
  - Given the same canonical source with two distinct supported Product Identities
  - When applicable type checks, tests, compilation and delivery verification run for both identities
  - Then both complete builds pass, every product-owned reference resolves, default compatibility is preserved and host-fixed names and user data remain protected

- Canonical discovery and validation (original, external command clause retired by maintainer approval 2026-12-02)
  - Given source definitions without generated JSON or legacy mappings
  - When discovery and config checks run
  - Then layout/command/mod/asset references resolve to canonical source, no obsolete path is required and invalid references fail checks

## Follow-up issue (not a T0006 dependency)

- External Herdr host command registry validation for the `herdr.*` command ids in `src/config/keys.ts` is out of scope for T0006 and is tracked as a separate follow-up. It does not block T0006, and no registry, mapping, stub or validation framework is added for it in this Epic. Today `assertKeyReferences` validates only mod commands with the `${APP_PREFIX}-` prefix, so an unknown `herdr.*` id passes `check:config`. Issue: not yet opened; file it as a separate issue when the maintainer assigns it.
