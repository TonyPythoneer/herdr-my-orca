# T0006 Source-only delivery and on-demand semantic discovery

## Status

- [ ] Doing
- [ ] Done

## Metadata

- Worktree:
- Branch:
- Base:
- Target: refactor/source-driven-delivery

## Scope

- Read: docs/epic-management/2026-12-01-source-driven-delivery/delivery-contract.md
- Read: src/config/
- Read: src/assets/
- Read: src/tooling/
- Read: src/test/
- Read: src/types/
- Read: orca-ui/
- Read: mods/
- Read: layouts/
- Read: themes/
- Read: keys.json
- Read: programs.json
- Read: settings.json
- Read: vite.config.ts
- Read: .github/workflows/
- Write: src/build/pack-delivery.ts
- Write: src/build/verify-output.ts
- Write: src/build/packed-contract.ts
- Write: src/build/build-orca-ui.ts
- Write: src/build/orca-ui-manifests.ts
- Write: src/tooling/ui-index.ts
- Write: src/tooling/config-index.ts
- Write: src/tooling/check-config.ts
- Write: src/tooling/check-config-core.ts
- Write: src/tooling/where-error.ts
- Write: src/tooling/migration-inventory.ts
- Write: src/build/layout-svg.ts
- Write: vite.config.ts
- Write: orca-ui/
- Write: mods/
- Write: layouts/
- Write: themes/
- Write: keys.json
- Write: programs.json
- Write: settings.json
- Write: src/test/tooling/
- Write: .github/workflows/ci.yml
- Write: AGENTS.md
- Write: README.md
- Write: docs/naming.md
- Read: src/build/
- Read: src/components/
- Read: src/services/
- Read: src/composables/
- Read: src/primitives/
- Write: src/build/
- Write: src/tooling/ui.ts
- Write: src/tooling/discovery/
- Write: src/test/build/
- Logic: Integrate deterministic JSON generation and static asset copying into existing delivery pipeline, not a second compiler. Derive inventory from source rather than tracked generated files; support paths that do not exist before build. Build once and verify exact bytes.
- Logic: Update discovery, source error mapping, config validation, tests and output verification to canonical definitions. Remove old orca-ui mappings and generated root files only after equivalent consumers are migrated; no generated output hand edits. Preserve native contracts and existing test semantics.
- Logic: Generate the complete distribution from the selected build-time Product Identity and resolve discovery inventory on demand from canonical source, including filenames and reference consistency. Validate namespace syntax/collisions and reject mixed or stale product-owned paths. Preserve Herdr-fixed filenames, external references and protected persisted/user data; do not require runtime source access or rewrite generated JS.
- Logic: Generate host-required layout preview SVGs with a deterministic shared layout-svg.ts generator from canonical layout geometry, active stacks, themes and Product Identity. Validate SVG XML escaping, geometry and references; reflect source changes, keep native-only limits explicit. Expose stable canonical discovery and layout SVG contracts for T0007; no human-facing gallery in delivery.
- Logic: Document only current product purpose and canonical development entry points; align CI with #34/#37, keep one build pipeline, preserve artifact provenance and verify/publish the same payload. Do not publish, merge main or live deploy without authorization.
- Logic: Run type checking, lint, all relevant unit/mock tests and clean compilation/delivery checks; record exact results. Preserve native workflows and compatibility, report native separately (NOT RUN if unavailable). Native is not a blocker for source/logic migration; release acceptance remains governed by existing contracts.
- Logic: Verify at least two build-time Product Identities using the same source and existing Vite+ pipeline (default Orca/orca and a distinct valid alternative). Test namespace validation, reference integrity, deterministic output, default compatibility, and preservation of host-fixed filenames and user/persisted state. No product-specific source edits beyond the identity definition for alternate generation.
- Logic: Update source-only CI and documentation for the integrated foundation. Preserve build-once provenance and verified release artifact bytes. Final combined acceptance after all independent tasks is the Epic exit gate.

- Logic: Extend existing ui.ts discovery with compact source-derived queries for exact owner/symbol/path, imports/dependents, UI IDs/config/events/tests and delivery impact. Prefer supported AST/module APIs over text heuristics where equivalence is verified; use recorded fixture evidence for actual rendering/events and mark unresolved dynamic relations. Discover on demand directly from canonical source before any build; no required persistent index, second database or embedding service. Any optional cache must be ignored, disposable, outside dist and never a prerequisite.
- Logic: Assert exact final dist host allowlist; reject compilation intermediates, symbol/dependency/index data, reports, preview metadata, test/type/build/tool source or caches. Keep only host-required layout SVGs. Verify exact delivery bytes without relying on developer inventory.
- Logic: Record targeted before/after maintainability/context evidence on representative tasks: maintained source including generators, relevant read files/tokens/tool calls where available and compile/test outcomes. Reuse existing benchmarks where appropriate; explicitly record missing metrics, no arbitrary LOC/token targets or routine heavy benchmark gate.

## Expected output

- [ ] Clean source-only delivery
  - Given a clean checkout without prior generated runtime files
  - When the existing Vite+ build and delivery sequence runs twice
  - Then both outputs contain the complete expected Herdr inventory and identical deterministic content

- [ ] Canonical discovery and validation
  - Given source definitions without generated JSON or legacy mappings
  - When discovery and config checks run
  - Then layout/command/mod/asset references resolve to canonical source, no obsolete path is required and invalid references fail checks

- [ ] Legacy removal
  - Given equivalent build and discovery consumers are verified
  - When obsolete mappings and tracked generated output are removed
  - Then no active dependency on orca-ui or manually maintained duplicate delivery files remains

- [ ] Identity-driven complete delivery
  - Given a clean source checkout and a distinct valid Product Identity
  - When the existing delivery pipeline runs
  - Then the generated mod folders, layouts, themes, commands, assets and discovery references use that identity consistently and all required fixed host files remain present; invalid or colliding identity inputs fail validation

- [ ] Automated SVG layout previews
  - Given canonical layout/theme/product definitions without any previously generated SVG
  - When the existing build pipeline generates delivery
  - Then each layout has a valid deterministic SVG at its referenced product-specific path reflecting its supported geometry, active stack structure, colors and labels

- [ ] Non-native acceptance
  - Given the integrated delivery foundation
  - When existing CI type/lint/test/build gates and delivery verification run
  - Then all applicable checks pass without weakening tests or contracts

- [ ] Documentation and CI consistency
  - Given the integrated delivery foundation and generated distribution
  - When documentation and CI are checked against actual commands and output inventory
  - Then no obsolete source instructions or competing pipeline remain; build-once provenance and separate native validation are preserved

- [ ] Multi-identity acceptance
  - Given the same canonical source with two distinct supported Product Identities
  - When applicable type checks, tests, compilation and delivery verification run for both identities
  - Then both complete builds pass, every product-owned reference resolves, default compatibility is preserved and host-fixed names and user data remain protected

- [ ] On-demand discovery and impact
  - Given canonical source without dist or generated indexes
  - When existing CLI queries a known UI ID, symbol and change impact
  - Then compact verified relationships and exact paths/symbols are returned with explicit unknowns and no persistent index required

- [ ] Exact host-only dist
  - Given a clean build with preview and discovery exercised separately
  - When final dist inventory is compared with the host allowlist
  - Then only actual Herdr-native files are present and no development artifacts or scratch files enter dist

- [ ] Maintainability and AI context evidence
  - Given representative tasks and available before/after metrics
  - When the foundation is reviewed
  - Then source and context changes are evidenced or limitations recorded without compromising correctness or adding routine benchmark gates
