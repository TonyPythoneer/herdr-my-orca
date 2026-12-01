# T0003 Product Identity, mod registration, assets and native component ownership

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
- Read: src/build-entries.json
- Read: src/components/
- Read: src/config/
- Read: src/config/definitions/
- Read: orca-ui/
- Read: mods/
- Read: layouts/
- Read: themes/
- Read: vite.config.ts
- Write: src/build-entries.json
- Write: src/components/
- Write: src/primitives/
- Write: src/composables/
- Write: src/services/
- Write: src/test/components/
- Write: src/test/composables/
- Write: src/test/services/
- Write: src/config/definitions/
- Write: src/assets/
- Write: src/build/orca-ui-manifests.ts
- Write: src/build/pack-mod-local-imports.ts
- Write: src/build/packed-contract.ts
- Write: vite.config.ts
- Write: src/test/build/orca-ui-manifests.test.ts
- Write: src/test/build/orca-ui-manifests-shape.test.ts
- Write: src/test/build/packed-contract.test.ts
- Write: src/test/build/pack-mod-local-imports.test.ts
- Read: src/composables/
- Read: src/services/
- Read: src/primitives/
- Read: src/test/
- Write: src/test/primitives/
- Write: src/config/ui-settings/
- Write: src/config/system-settings/
- Write: src/build/
- Logic: Coordinate #37; use native Vite+ compilation, bundling and tree shaking only. Keep genuine host-loaded entries explicit, consolidate redundant mappings and preserve mod-local import boundaries and host module contracts. No custom transforms or generated JS rewrites.
- Logic: Define canonical typed mod metadata and static asset ownership, preserving paths, licenses and bytes when appropriate. Do not remove legacy consumers before replacement.
- Logic: Derive product-owned mod IDs, custom commands, entry names, output folders and asset references from the canonical Product Identity, including callers and metadata. Narrow source/test edits to affected identity references. Preserve host API commands, mod.json/main.js, stable UI and persisted identities unless an explicit compatibility migration is approved. Use native Vite+ compilation; no post-build replacement of branded strings.

- Logic: Establish the single canonical typed Product Identity in src/config/definitions/ before downstream layout/theme/key/program generation; migrate all product-owned IDs and references under this task, retaining stable host/user contracts. Verify alternate-prefix mod outputs here; complete alternate-prefix delivery verification belongs to T0006 and the Epic exit gate.

- Logic: Replace redundant hand-maintained build-entries.json rows with minimal explicit typed registrations of genuine host-loaded entries and non-inferable metadata; derive transitive module/output paths, dependency and asset inventory using canonical identity and supported native compiler information. Preserve explicit host contracts rather than inferring them from filenames.
- Logic: Investigate native Vite+ pack/output resolution and tree-shaking/inlining to retire pack-mod-local-imports.ts and its emitted-JS parsing. Remove only after actual clean build demonstrates equivalent native mod-local imports and paths; otherwise retain required compatibility with evidence and document blocker. No second compiler or new custom rewrite.
- Logic: Decompose native-file-explorer.ts, native-agent-settings.ts, agent-config-view.ts and native-sidebar-projects.ts by cohesive responsibility established in T0001; inspect other large components for justified seams. Move pure data, I/O, coordination and render-only code to existing semantic owners; preserve native entry points, lifecycle, event semantics, cancellation and state. Generate static file-icon and UI-ID/reference tables when beneficial; dynamic IDs remain runtime-bound. No arbitrary file length quotas, generic wrappers or duplicate UI implementations.

## Expected output

- [ ] Complete mod outputs
  - Given the verified inventory and pinned toolchain
  - When runtime entries are built through Vite+
  - Then all required mod JS entries and metadata are available with compatible host imports and no cross-mod dependencies

- [ ] Static resource coverage
  - Given canonical assets and host metadata
  - When delivery resource paths are resolved
  - Then each required asset exists, retains applicable licenses and has a single source owner

- [ ] Configurable mod namespace
  - Given two distinct supported product identities
  - When native entries, metadata and assets are built for each
  - Then every product-owned mod, custom command and asset reference resolves within its selected namespace, default identities remain compatible and no conflicting or dangling references exist

- [ ] Derived native mod registration
  - Given canonical host entries and pinned Vite+
  - When the clean build and output graph are verified
  - Then redundant editable mappings are eliminated, compatible mod-local imports resolve, and any required compatibility mechanism is justified

- [ ] Cohesive native components
  - Given the audited large files and semantic layer contracts
  - When responsibility-based decomposition and relevant tests run
  - Then native entry points and behavior remain compatible, ownership is clear, and architecture/type/test checks pass
