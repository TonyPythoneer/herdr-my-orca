# T0003 Product Identity, mod registration, assets and native component ownership

## Status

- [ ] Doing
  - `<Codex | GPT-6 | Default | 2026-12-01 11:22:55 UTC>`
- [x] Done <2026-12-01T14:12:27Z | bd5b24b729e6e2e86bcc7b72d0ae301b5367e402> — [Check T0003 in Epic entry](../epic-entry.md#tasks)

## Metadata

- Worktree: .worktrees/2026-12-01-source-driven-delivery/0003-product-identity-and-mods
- Branch: epic/2026-12-01-source-driven-delivery/0003-product-identity-and-mods
- Base: 1ca355e71ba6fad8bf4920cd32e74873d7d9c0d5
- Target: refactor/source-driven-delivery
- Integrated SHA: bd5b24b729e6e2e86bcc7b72d0ae301b5367e402
- Finished: 2026-12-01T14:12:27Z
- Native pack evidence: the pinned Vite+ pack succeeds with current `unbundle: true` plus `packModLocalImportsPlugin`. A candidate with `unbundle: false` and no plugin emits shared chunks at the pack output root; host entries such as `orca-files-main.js` import those sibling chunks, which do not resolve from independent `mods/<mod>/` output folders. The plugin remains required unless a later clean build proves equivalent mod-local output.

## Scope

### Batch Read

- docs/source-driven-delivery-contract.md
- src/build-entries.json
- src/vite-plus/
- src/vite-plus/tasks/deploy/orca-ui-manifests.ts :: loadManifests
- src/vite-plus/plugins/pack-mod-local-imports.ts :: packModLocalImportsPlugin
- src/vite-plus/tasks/deploy/packed-contract.ts :: compiledSourceBytes
- vite.config.ts
- orca-ui/
- mods/
- layouts/
- themes/
- src/config/definitions/
- src/config/definitions/herdr-commands.ts :: HERDR__COMMAND_ID
- src/config/definitions/mod-ids.ts
- src/config/ui-settings/
- src/config/system-settings/
- src/components/
- src/components/file-explorer/native-file-explorer.ts :: Files
- src/components/agent-settings/native-agent-settings.ts :: AgentManager
- src/components/agent-launch/agent-config-view.ts :: AgentConfigCore
- src/components/left-sidebar/native-sidebar-projects.ts :: Spaces
- src/primitives/
- src/composables/
- src/services/
- src/test/components/
- src/test/composables/
- src/test/services/
- src/test/primitives/
- src/test/vite-plus/

### Write

- src/config/definitions/product.ts
- src/config/definitions/mod-ids.ts
- src/config/definitions/herdr-commands.ts :: HERDR__COMMAND_ID
- src/config/definitions/
- src/config/ui-settings/
- src/config/system-settings/
- src/build-entries.json
- src/vite-plus/
- src/vite-plus/tasks/deploy/orca-ui-manifests.ts
- src/vite-plus/plugins/pack-mod-local-imports.ts :: packModLocalImportsPlugin
- src/vite-plus/tasks/deploy/packed-contract.ts :: compiledSourceBytes
- vite.config.ts
- src/assets/
- src/components/
- src/components/file-explorer/native-file-explorer.ts :: Files
- src/components/agent-settings/native-agent-settings.ts :: AgentManager
- src/components/agent-launch/agent-config-view.ts :: AgentConfigCore
- src/components/left-sidebar/native-sidebar-projects.ts :: Spaces
- src/primitives/
- src/composables/
- src/services/
- src/test/components/
- src/test/composables/
- src/test/services/
- src/test/primitives/
- src/test/vite-plus/

### Logic

- Maintainer validation policy (2026-12-01): run only this task's listed test cases and necessary compile checks. Do not run live Herdr or native UI/E2E, screenshots, manual visual or interactive verification; mark those NOT RUN and non-blocking. Do not add whole-repository suites, benchmarks or duplicate clean builds beyond the task acceptance.
- Coordinate #37; use native Vite+ compilation, bundling and tree shaking only. Keep genuine host-loaded entries explicit, consolidate redundant mappings and preserve mod-local import boundaries and host module contracts. No custom transforms or generated JS rewrites.
- Define canonical typed mod metadata and static asset ownership, preserving paths, licenses and bytes when appropriate. Do not remove legacy consumers before replacement.
- Derive product-owned mod IDs, custom commands, entry names, output folders and asset references from the canonical Product Identity, including callers and metadata. Narrow source/test edits to affected identity references. Preserve host API commands, mod.json/main.js, stable UI and persisted identities unless an explicit compatibility migration is approved. Use native Vite+ compilation; no post-build replacement of branded strings.
- Establish the single canonical typed Product Identity in src/config/definitions/ before downstream layout/theme/key/program generation; migrate all product-owned IDs and references under this task, retaining stable host/user contracts. Verify alternate-prefix mod outputs here; complete alternate-prefix delivery verification belongs to T0006 and the Epic exit gate.
  Superseded by maintainer decision 2026-12-02: static naming configuration; see the decision record in epic-entry.md.
- Replace redundant hand-maintained build-entries.json rows with minimal explicit typed registrations of genuine host-loaded entries and non-inferable metadata; derive transitive module/output paths, dependency and asset inventory using canonical identity and supported native compiler information. Preserve explicit host contracts rather than inferring them from filenames.
- Investigate native Vite+ pack/output resolution and tree-shaking/inlining to retire pack-mod-local-imports.ts and its emitted-JS parsing. Remove only after actual clean build demonstrates equivalent native mod-local imports and paths; otherwise retain required compatibility with evidence and document blocker. No second compiler or new custom rewrite.
- Decompose native-file-explorer.ts, native-agent-settings.ts, agent-config-view.ts and native-sidebar-projects.ts by cohesive responsibility established in T0001; inspect other large components for justified seams. Move pure data, I/O, coordination and render-only code to existing semantic owners; preserve native entry points, lifecycle, event semantics, cancellation and state. Generate static file-icon and UI-ID/reference tables when beneficial; dynamic IDs remain runtime-bound. No arbitrary file length quotas, generic wrappers or duplicate UI implementations.

- Native pack settings remain in root config or a justified config/pack.ts fragment; genuine pack plugin belongs in plugins/, and Herdr-specific generation and mandatory validation in tasks/deploy/. Prefer documented native options and hooks; retain compatibility where required by evidence.

## Expected output (Points)

- [x] Complete mod outputs
  - Given the verified inventory and pinned toolchain
  - When runtime entries are built through Vite+
  - Then all required mod JS entries and metadata are available with compatible host imports and no cross-mod dependencies

- [x] Static resource coverage
  - Given canonical assets and host metadata
  - When delivery resource paths are resolved
  - Then each required asset exists, retains applicable licenses and has a single source owner

- [x] Derived native mod registration
  - Given canonical host entries and pinned Vite+
  - When the clean build and output graph are verified
  - Then redundant editable mappings are eliminated, compatible mod-local imports resolve, and any required compatibility mechanism is justified

- [x] Cohesive native components
  - Given the audited large files and semantic layer contracts
  - When responsibility-based decomposition and relevant tests run
  - Then native entry points and behavior remain compatible, ownership is clear, and architecture/type/test checks pass

## Retired by maintainer decision 2026-12-02

Superseded by the static naming configuration (see the decision record in the [Epic entry](../epic-entry.md)). The text is moved verbatim; checkbox markers are removed so the retired Point is not read as acceptance.

- Configurable mod namespace
  - Maintainer decision 2026-12-02: superseded by static naming configuration. Replacement acceptance: Changing the canonical static application name and prefix produces consistently named delivery outputs through the same build pipeline.
  - Given two distinct supported product identities
  - When native entries, metadata and assets are built for each
  - Then every product-owned mod, custom command and asset reference resolves within its selected namespace, default identities remain compatible and no conflicting or dangling references exist
