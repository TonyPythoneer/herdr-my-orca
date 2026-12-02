# Source-driven delivery contract

**Status:** Current contract for the source-only delivery on `epic/2026-12-01-source-driven-delivery/0006-source-only-delivery` (updated 2026-12-02). It began as the T0001 execution contract, approved for implementation by the user's request to execute this Epic. The product-identity framework it first described was replaced by the maintainer decision of 2026-12-02: naming is one static configuration (see [Static naming contract](#static-naming-contract)). This approval does not authorize a branch cutover, live install, or publication to the production `main` branch.

**Inventory base:** `01e4d6f96dacfec52c018897324b5288387b6c3f` (`refactor/source-driven-delivery`). The tables under [Historical inventory base](#historical-inventory-base-01e4d6f9) describe that base only. Recheck every count and path against the integrated candidate before claiming final acceptance.

This contract resolves the design work in [#34](https://github.com/TonyPythoneer/herdr-my-orca/issues/34), [#37](https://github.com/TonyPythoneer/herdr-my-orca/issues/37), and [#35](https://github.com/TonyPythoneer/herdr-my-orca/issues/35), with the source-driven architecture described by [PR #60](https://github.com/TonyPythoneer/herdr-my-orca/pull/60). The PR remains an architecture draft; this contract is the execution baseline for the nine tasks in this Epic. It does not perform the later `develop`/`main` cutover in #34.

## Decisions

- `src/` is the only maintained application, test, type, and project-tooling source tree. Root `dist/` is the only generated delivery location; `artifacts/` is disposable developer output.
- Each registered entry is one self-contained native Vite+ pack output under its mod directory, with only host-supported external imports (`herdr`, `gpui-kit`, `gpui-base`). No import-rewrite plugin is used.
- Keep the pinned Vite+ 1.8.0 pipeline. TypeScript and static JSON/SVG/source assets are canonical inputs. Vite+ packs independent host entries; small typed generators prepare validated static output where the native packer does not own that format.
- Use explicit canonical registration and typed schemas. Do not derive layout composition from filenames, rewrite emitted JavaScript, add another compiler, or persist a generated discovery index.
- A deploy gates the source, builds a candidate outside `dist/`, verifies the candidate, and promotes only the bytes it verified. It does not install, publish, run a native GUI, or benchmark.
- Naming is one static configuration in `src/config/definitions/app.ts`: `APP_NAME` (`Orca`) and `APP_PREFIX` (`orca`). Changing both values produces consistently named delivery outputs through the same build pipeline. Host-fixed names, external APIs, stable UI IDs, and persisted user data are compatibility contracts and are not mechanically renamed.
- The product-identity framework, multi-identity support, environment identity override, identity registry, reverse mapping, alias system and generated product TypeScript were discarded on 2026-12-02. They are not part of the current design and must not be reintroduced without a new maintainer decision.
- User-owned settings and data are never build outputs. Delivery and upgrade validation must prove that existing user files are preserved and that a failed build leaves the last verified `dist/` intact.

## Current delivery output

Derived from `src/` on each `vp run deploy`; the complete set is the candidate inventory checked by the deploy verifier, and `dist/` contains nothing else.

- `dist/mods/<APP_PREFIX>-<name>/main.js`: one self-contained bundle per entry in `src/build-entries.json`, with only host-supported external imports. A mod may own more than one entry (for example `pi-provider.js` beside `main.js`).
- `dist/mods/<APP_PREFIX>-<name>/mod.json` for each mod, and `dist/mods/<APP_PREFIX>-assets/` for static assets. Asset source files are named `<icon>--<surface>.<ext>` in `src/assets/`; there is no `resources.json` (the delivered asset set is derived from the directory). Upstream Lucide license and attribution files are delivered with the assets.
- `dist/mods/<APP_PREFIX>-bottom-status-bar/claude-statusline.sh`: the executable helper, emitted with its source mode from `src/services/usage/claude-statusline.sh`.
- `dist/layouts/<APP_PREFIX>.json` and its host preview `dist/layouts/<APP_PREFIX>.svg`, generated from `src/config/layouts/main.ts` (`MAIN_LAYOUT`) by `src/vite-plus/tasks/deploy/layout-svg.ts`.
- `dist/themes/` from `src/config/themes/index.ts`, with theme names built from `APP_PREFIX`.
- `dist/keys.json`, `dist/programs.json`, `dist/settings.json` from `src/config/keys.ts`, `src/config/programs.ts` and `src/config/settings.ts`.

Mod, asset and constant names in source no longer contain the product word: for example `MOD__AGENT_LAUNCH_OPTIONS_ID` is `` `${APP_PREFIX}-agent-launch-options` ``, `PRODUCT_ASSET__<ICON>_<SURFACE>_<EXT>` holds `mods/${APP_PREFIX}-assets/...` paths, and the changes asset constants (`PRODUCT_ASSET_SOURCE__CHANGES__*`) follow the same rule. Persisted and host-fixed names are unchanged.

### Deploy pipeline (`vp run deploy`)

1. Source gate: type-aware `vp lint` of the deploy sources, the deploy test files listed in `deployTests` in `src/vite-plus/tasks/deploy/deploy.ts`, and `vp run check:config`. Any failure stops the run before pack.
2. `vp pack`: compiles every registered entry into `.vite/typed` (disposable).
3. Candidate build: the install inventory is computed first, with a case-insensitive collision check, then staged in `.vite/delivery-candidate.staging` and renamed to `.vite/delivery-candidate`. Both are outside `dist/`.
4. Candidate verification: `verifyCandidate` requires the candidate file tree to equal the expected inventory, requires each entry to contain only mod-local imports, loads each entry through the test host stub, and runs the Pi provider contract. Then `audit-shared-assets.py` and `titlebar-height.py --check` run against the candidate.
5. Promotion: only after steps 3 and 4 pass, the verified bytes replace `dist/`. A failure at any step leaves the previous `dist/` unchanged.

`vp run check:ui-ids`, `check:architecture`, `check:herdr-types` and the `discovery` task are separate checks. They are not deploy prerequisites.

## Historical inventory base (01e4d6f9)

The tables in this section describe the inventory base (`01e4d6f9`). The legacy trees they name (`mods/`, `layouts/`, `themes/`, `orca-ui/`, root `keys.json`, `programs.json`, `settings.json`, `resources.json`) were deleted after that base (`75a4c6bb`) and are historical evidence only. Current ownership is in [Current delivery output](#current-delivery-output) and [Canonical ownership and relocation](#canonical-ownership-and-relocation).

### Host-facing distribution

At the base, the delivery task selected files from `layouts/`, `mods/`, `themes/`, `keys.json`, `programs.json`, and `settings.json`, then overlaid mapped TypeScript output. That was the migration baseline, not the final allowlist: using all tracked files from those directories was too broad. The final inventory is derived from explicit host registrations, source asset references, required metadata, and the host's actual loading contract (see [Current delivery output](#current-delivery-output)).

| Current input         | Base inventory and owner today                                                                                                                                     | Canonical owner and generated result                                                                                                                                                                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime mod entries   | 24 `mods/<mod>/main.js` entries, all mapped at this base by `src/build-entries.json`                                                                               | The existing semantic owner below; keep each `native-<role>.ts` entry colocated and emit one independent host bundle per registered entry. Remaining unmapped helpers are #37 debt and need individual disposition; they are not promoted to entries by directory presence                                                                |
| Mod metadata          | 24 `mods/<mod>/mod.json`; parsed by `src/vite-plus/tasks/deploy/orca-ui-manifests.ts` and validated by `src/vite-plus/tasks/check/check-config.ts`                 | Typed product/mod definitions in `src/config/definitions/`; generated `dist/mods/<product-mod>/mod.json`                                                                                                                                                                                                                                  |
| Shared runtime copies | `orca-ui/shared/manifest.json`: 188 rows / 394 output claims, alongside `src/build-entries.json`: 126 rows                                                         | Source modules in semantic owners; build graph derives bundle contents and outputs without a second editable copy                                                                                                                                                                                                                         |
| Feature mapping       | `orca-ui/features/right-sidebar/header/manifest.json`, currently mapping one source file and layout slots                                                          | Native entry and component ownership colocated under `src/declarative-ui/definitions/right-sidebar/`; generated registration from canonical definitions                                                                                                                                                                                   |
| Assets                | 190 files in `mods/orca-assets/`, including SVG/PNG, `resources.json`, Lucide license and attribution files; product sources also declare mod-local asset paths    | Component-only assets live with their semantic `src/declarative-ui/definitions/<owner>/` owner. Assets genuinely shared by multiple components live under `src/config/definitions/assets/`; immutable path maps live in `src/config/definitions/`. Build derives consumers and destination paths, preserving upstream license/attribution |
| Layout                | `layouts/orca.json` and host preview `layouts/orca.svg`; nested explicit nodes with main and right-sidebar stacks                                                  | Typed layout definitions under `src/config/definitions/`; deterministic generated layout JSON and host-required SVGs                                                                                                                                                                                                                      |
| Themes                | `themes/atom-one-dark.json`, `themes/orca-dark.json`, `themes/orca-light.json`                                                                                     | Canonical typed theme definitions under `src/config/definitions/`; generated host theme JSON                                                                                                                                                                                                                                              |
| Keys and commands     | Root `keys.json`; keys include host commands such as `orca-header.*` and layout-specific bindings                                                                  | Canonical key and command definitions under `src/config/definitions/`; generated host JSON; retain external command IDs unless a versioned compatibility migration is explicitly defined                                                                                                                                                  |
| Programs and settings | Root `programs.json`, `settings.json`; runtime code also reads/writes user `appHome()/programs.json`, agent settings, provider settings and persisted layout state | Generated default program/settings files from typed definitions; runtime user files remain host/user-owned and are never overwritten by build or identity changes                                                                                                                                                                         |

`layouts/orca.json` currently contains five main-content children (`terminal-page`, `welcome-page`, `agent-settings-page`, `model-providers-page`, `tasks-page`) and seven right-sidebar children. Stack active selection is an input value, not a reason to omit inactive children from discovery. The current 24 mod-entry count and these page counts are baseline observations; discovery and output must follow current canonical definitions.

The current 24 host entry-to-source mappings are:

| Host entry                        | Current canonical source owner                                                      |
| --------------------------------- | ----------------------------------------------------------------------------------- |
| `orca-agent-launch-options`       | `src/declarative-ui/definitions/agent-launch/native-agent-launch-options.ts`        |
| `orca-agent-settings`             | `src/declarative-ui/definitions/agent-settings/native-agent-settings.ts`            |
| `orca-bottom-navigation`          | `src/declarative-ui/definitions/bottom-navigation/native-bottom-navigation.ts`      |
| `orca-bottom-status-bar`          | `src/declarative-ui/definitions/bottom-status-bar/native-bottom-status-bar.ts`      |
| `orca-changes`                    | `src/declarative-ui/definitions/source-control/native-source-control.ts`            |
| `orca-confirm`                    | `src/declarative-ui/definitions/dialogs/native-confirm.ts`                          |
| `orca-context-menu`               | `src/declarative-ui/definitions/context-menu/native-context-menu.ts`                |
| `orca-diff`                       | `src/declarative-ui/definitions/diff/native-diff.ts`                                |
| `orca-files`                      | `src/declarative-ui/definitions/file-explorer/native-file-explorer.ts`              |
| `orca-floating-workspace`         | `src/declarative-ui/definitions/floating-workspace/native-floating-workspace.ts`    |
| `orca-handoff`                    | `src/declarative-ui/definitions/agent-handoff/native-agent-handoff.ts`              |
| `orca-header`                     | `src/declarative-ui/definitions/header/native-tab-bar.ts`                           |
| `orca-new-tab-menu`               | `src/declarative-ui/definitions/new-tab-menu/native-new-tab-menu.ts`                |
| `orca-pane-header`                | `src/declarative-ui/definitions/pane-header/native-pane-header.ts`                  |
| `orca-right-sidebar-agents`       | `src/declarative-ui/definitions/right-sidebar/native-right-sidebar-agents.ts`       |
| `orca-right-sidebar-header`       | `src/declarative-ui/definitions/right-sidebar/native-right-sidebar-header.ts`       |
| `orca-right-sidebar-placeholders` | `src/declarative-ui/definitions/right-sidebar/native-right-sidebar-placeholders.ts` |
| `orca-sidebar-projects`           | `src/declarative-ui/definitions/left-sidebar/native-sidebar-projects.ts`            |
| `orca-split-menu`                 | `src/declarative-ui/definitions/split-menu/native-split-menu.ts`                    |
| `orca-status-ports`               | `src/declarative-ui/definitions/bottom-ports/native-bottom-ports.ts`                |
| `orca-tasks`                      | `src/declarative-ui/definitions/tasks/native-tasks.ts`                              |
| `orca-welcome-page`               | `src/declarative-ui/definitions/welcome-page/native-welcome-page.ts`                |
| `orca-workspace-settings`         | `src/declarative-ui/definitions/workspace-settings/native-workspace-settings.ts`    |
| `orca-worktree`                   | `src/declarative-ui/definitions/worktree-dialog/native-worktree-dialog.ts`          |

All 24 entries are present in `src/build-entries.json` on the inventory base; unmapped helpers remain individual #37 candidates and are not promoted to new entries by directory presence.

The final `dist/` allowlist is an exact generated inventory, not a directory glob:

1. One verified JavaScript bundle for each explicitly registered host entry, in its product-derived mod directory, with only host-supported external imports.
2. The corresponding required `mod.json` for every delivered mod, plus other metadata only when the pinned Herdr loader is shown to consume it.
3. Every explicitly defined host layout and theme JSON, root host key/program/settings defaults when required by the host, and host-required layout preview SVGs.
4. Every asset referenced by a delivered module, layout, theme, or metadata file, copied with its original bytes and required license/attribution notices.
5. The executable `claude-statusline.sh` helper is emitted with its source file mode because current user configuration and delivered tests consume it; it is not a JavaScript entry. Its source moves to `src/services/usage/claude-statusline.sh`, and its default installed path remains `mods/orca-bottom-status-bar/claude-statusline.sh`.
6. No TypeScript, tests, source maps or compiler intermediates, temporary indexes, cache, benchmark/report output, or unreferenced legacy file.

For each promoted file, the deploy inventory records its canonical source/definition, generated path, owning generator or Vite+ entry, and any host consumer. Missing or ambiguous host-consumption evidence fails the inventory review; it is not resolved by broad-copying a directory. `mods/orca-assets/resources.json` is consumed by the delivered asset contract test and UI snapshot notes, but no runtime host consumer is present in the current source search; exclude it from production output unless a host contract demonstrates otherwise. Preserve the Lucide license and attribution files with the delivered third-party assets. Do not deliver unrelated helper scripts by directory copy; `claude-statusline.sh` is the identified exception above.

### Legacy path consumers (historical)

Migration record for the paths retired after the base. The paths in this table no longer exist; the current consumers are the Vite+ tasks, `src/build-entries.json` and the `src/test/` suites.

| Current path/contract                                                     | Known consumers                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/build-entries.json` and `orca-ui/{shared,features}/**/manifest.json` | `vite.config.ts`, `AGENTS.md`, `docs/persisted-state-compatibility.md`, `docs/ui-id-classification.md`, `orca-ui/app.mjs`; tooling now lives under `src/vite-plus/{plugins,tasks/deploy,tasks/discovery,tasks/check,tasks/diagnostics}/`; tooling tests and benchmarks live under `src/test/vite-plus/` and `src/test/benchmark/` |
| `.vite/typed` and root `dist/`                                            | Vite+ `pack.outDir`; deploy/build/verifier tasks; CI delivery zip and native workflow artifact consumers                                                                                                                                                                                                                          |
| `src/vite-plus/`                                                          | Root Vite+ task commands and config imports; CI; tests; on-demand UI discovery; benchmark and diagnostic tasks                                                                                                                                                                                                                    |
| `src/test/`, `src/types/`, `src/vite-plus/`, `ui-snapshot/`               | `vite.config.ts`, `tsconfig.json`, CI, native UI E2E and benchmark workflows, helpers, direct test imports, docs and skill instructions; `ui-snapshot/` remains at root until T0009                                                                                                                                               |
| Root `mods/`                                                              | Current checked-in delivery and native workflows; after migration it is generated-only and never edited as source                                                                                                                                                                                                                 |
| Asset path literals and asset maps                                        | Native component sources, `src/config/definitions/*-assets.ts`, `mods/orca-assets/resources.json`, `src/test/delivered/orca-assets/config-assets.test.ts`, generated output verifiers and UI discovery                                                                                                                            |

These names are historical source paths, not authority for future edits. Migrations update direct imports, test discovery, workflow commands, fixtures, documentation, skill paths and discovery output together.

## Canonical ownership and relocation

| Purpose                                                                    | Canonical location                                                                                                  | Boundary                                                                                                                                                                          |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Intrinsic UI primitives                                                    | `src/declarative-ui/native/`, `src/declarative-ui/extensions/`                                                      | Business-agnostic; no product services                                                                                                                                            |
| Product UI and native entry points                                         | `src/declarative-ui/definitions/<semantic-owner>/`                                                                  | Product components and their colocated `native-<role>.ts` entry; preserve host registration and event contracts                                                                   |
| Reusable stateful coordination                                             | `src/composables/<semantic-owner>/`                                                                                 | May coordinate state; does not render/import product components                                                                                                                   |
| Business and host I/O                                                      | `src/services/<semantic-owner>/`                                                                                    | No view rendering or owned view state                                                                                                                                             |
| Static settings, IDs, registries, layouts, themes and metadata definitions | `src/config/{ui-settings,system-settings,definitions,layouts,themes}/` plus `keys.ts`, `programs.ts`, `settings.ts` | No imports from implementation; generated schemas/data have one semantic owner                                                                                                    |
| Host declarations, release metadata, tooling types                         | `src/types/herdr/` and other semantic `src/types/` owners                                                           | Compile-time only; never included in runtime bundles                                                                                                                              |
| Toolchain configuration fragments                                          | `src/vite-plus/config/`                                                                                             | Only substantial, actual Vite+ config blocks; root `vite.config.ts` remains the sole registration entry                                                                           |
| Native compiler extensions                                                 | `src/vite-plus/plugins/`                                                                                            | Only real Vite+ plugin behavior; no post-build rewriting or duplicate bundler                                                                                                     |
| Custom tasks                                                               | `src/vite-plus/tasks/{deploy,discovery,check,diagnostics}/`                                                         | Vite+ tasks by purpose; mandatory delivery validation belongs to `deploy/`                                                                                                        |
| Tests and support                                                          | `src/test/`, mirroring runtime/tooling semantic categories                                                          | Stubs/support under `src/test/`; delivered-contract tests under `src/test/delivered/<mod>/`; benchmark under `src/test/benchmark/`; native UI E2E under `src/test/native-ui-e2e/` |
| Asset source                                                               | `src/assets/` (`<icon>--<surface>.<ext>`), with component-local assets under their owner                            | Keep license notices; delivered asset paths are derived from `APP_PREFIX` and the directory contents                                                                              |
| Root output                                                                | ignored `dist/`                                                                                                     | Exact verified host payload only                                                                                                                                                  |
| Human-facing development output                                            | ignored `artifacts/`                                                                                                | Optional evidence only                                                                                                                                                            |

Root `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, Git/GitHub metadata, build bootstrap, documentation and standalone `.agents/skills/` infrastructure remain at root where they serve repository-wide roles. The root `scripts/`, `test/`, `types/`, `tools/`, `ui-snapshot/`, `mods/`, `layouts/`, `themes/` and `orca-ui/` trees, and `src/tooling/` and `src/build/`, are retired; none is tracked on this branch. Do not create `src/mods/`, deployment-shaped source, generic `common/`, `helpers/`, `utils/`, `features/` or empty placeholder directories.

### Migration order and preservation

1. Establish this contract and inventory on the source branch.
2. Relocate maintained source, tests, types and tool scripts; update path references, Vite+ discovery, TypeScript includes, CI and test paths.
3. Define the static naming configuration (`APP_NAME`, `APP_PREFIX`) and derive mod registration, native entries and asset outputs.
4. Normalize layout, theme and key definitions and generate their host formats.
5. Normalize program/settings defaults and static launch specifications without moving live/user state into config.
6. Replace legacy delivery/index manifests with verified source-only deploy and on-demand discovery; retire old paths only after actual native bundle output and all call sites pass.
7. Only then run the independent dependency and native UI E2E tasks.

All steps preserve public host APIs, the default `Orca`/`orca` names, install paths and persisted IDs. A migration may add a versioned, idempotent read/upgrade path only when required by a demonstrated format change; it must preserve unknown user fields, write to a temporary file before atomic replacement, keep a recoverable prior value, and never run as a side effect of build. Build does not read secrets or mutate user data. A failed validation must not replace the last good `dist/`.

## Static naming contract

The single naming configuration is `src/config/definitions/app.ts`:

- `APP_NAME` (non-empty display name; `Orca`) is used for display text, such as the layout preview label.
- `APP_PREFIX` (`orca`) is the identifier prefix for mod IDs, asset paths, layout and theme names. It must be lower-case ASCII, begin with a letter, and contain letters and digits separated by single hyphens.
- `APP_RESERVED_PREFIXES` (`herdr`, `gpui`, `app`, `mod`) lists host namespaces. `assertAppNaming` in `src/vite-plus/tasks/check/check-config-core.ts` checks `APP_NAME` and `APP_PREFIX` from `src/config/definitions/app.ts` and rejects an invalid prefix, an empty name, or a reserved prefix. The command namespaces of `HERDR__COMMAND_ID` and `PANE__COMMAND_ID` (`layout`, `space`, `terminal`, `window`, `agent`, `tab`, `pane`) are also reserved.

Changing `APP_NAME` and `APP_PREFIX` produces consistently named delivery outputs through the same build pipeline (the maintainer acceptance statement of 2026-12-02). Output path collisions are rejected before `dist/` is promoted.

Each emitted name is either **product-derived** or **host-fixed/persisted**. Product-derived names include mod directories and IDs, layout and theme names, asset namespaces, labels and product-owned shortcut scopes. Generated source and metadata reference the constants; runtime code contains no brand lookup.

Host-fixed and persisted values stay literal: Herdr-required filenames and import specifiers, host command/API names, stable UI IDs, persisted layout/command/settings keys, and external or user-owned identifiers. Changing the prefix does not rewrite persisted user state; no forward or reverse prefix mapping exists. Build does not use global `define`, post-build substitution, generated-JS replacement, or prefix-based rewrites of user files.

## Compile-time ownership and dependency audit

| Definition or behavior                                                                   | Build time                                                                                                | Runtime                                                                                  |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `src/build-entries.json` (explicit host entries) and `src/config/definitions/mod-ids.ts` | Validated by `build-manifests.ts`; output paths and pack names are derived from the mod ID and file       | No manifest lookup or cross-mod registry                                                 |
| Agent catalog, static launch options/argv fragments and immutable lookups                | Generate from the canonical typed definitions after comparing current mappings and exact golden semantics | Keep user edits, dynamic model selection, environment reads and launch operations live   |
| Layout/theme/key/program/settings defaults and asset references                          | Validate schemas/references and generate exact host files                                                 | Host loads built definitions; user settings/state stays live and user-owned              |
| Static UI IDs                                                                            | Keep each complete literal in its surface-specific definition; generate validation/index only when needed | Import literal into its owning source bundle; no runtime registry or cross-mod import    |
| Native component trees/events                                                            | Do not pre-render or compile event state                                                                  | Keep real GPUI render, host event registration, I/O, lifecycle, cancellation and cleanup |
| Discovery                                                                                | On-demand source scan; no required persistent index                                                       | Never imported by runtime entries                                                        |
| Delivery verification                                                                    | Inventory candidate and validate actual native output before promotion                                    | No installer, publisher or live configuration mutation in `deploy`                       |

Keep Vite+ 1.8.0's native compiler, parser, bundler and tree shaking where their documented behavior matches the required semantics. Use the smallest typed generator for JSON/layout/theme/key/product data not directly emitted by Vite+. No second compiler, new DSL, Rust port, custom emitted-JS rewrite, plugin that rewrites chunks, global defines, or hand-edited generated JS. A generated value may be inlined only by native packer behavior; a bundle-local immutable constant is acceptable when necessary. Verify each host bundle has no source/config import, cross-mod relative import, symlink, unresolved shared chunk or Node-only dependency and preserves supported Herdr host imports and initialization order.

Current direct development dependencies and consumers are:

| Dependency                  | Verified consumer at inventory base                                                                                                                                                                                 | Decision                                                                                                                                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vite-plus@1.8.0`           | Root `vite.config.ts`, Vite+ check/lint/pack/test/run tasks                                                                                                                                                         | Retain as the unified toolchain                                                                                                                                                                    |
| `@types/node@24.19.4`       | `tsconfig.json` and Node-backed tooling/tests                                                                                                                                                                       | Retain while Node APIs are used in source tooling/tests                                                                                                                                            |
| `@vitest/coverage-v8@5.1.1` | Vite+ test coverage and CI coverage artifact/reporting                                                                                                                                                              | Retain while coverage is a required gate                                                                                                                                                           |
| `@babel/parser@7.29.15`     | `src/vite-plus/tasks/check/architecture-contract.ts`, `src/vite-plus/tasks/check/herdr-types.ts`, `src/vite-plus/tasks/deploy/verify-output.ts` and `src/vite-plus/tasks/discovery/ui-index.ts` (read-only AST use) | Retain unless each read-only AST/type use is replaced by a pinned, documented API with equivalent import/export/type-only diagnostics and tests; removal of the pack rewrite alone is insufficient |

`package.json` has no project `scripts`; Vite+ config owns lint, formatting, pack, tests, checks, deployment, diagnostics, synchronization and benchmark tasks. No separate ESLint/Prettier/Vitest/Jest config file was found at the base. Never use an undeclared transitive dependency or regex downgrade to reduce the dependency list.

## Vite+ task and verified deploy contract

Keep `vite.config.ts` at root as the only configuration and task-registration entry. Place only substantive native config fragments in `src/vite-plus/config/{pack,test,lint,fmt,run,staged}.ts` when the matching actual key warrants extraction. Place real compiler extensions in `plugins/`. Custom operations use `vp run <task>` and explicit task dependencies supported by pinned Vite+ 1.8.0.

Canonical commands after migration:

| Command                                                        | Responsibility                                                                                                                                                                               |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vp check`, `vp lint`, `vp test run`                           | Native Vite+ formatting/lint/type/test behavior over canonical `src/` files                                                                                                                  |
| `vp run check:config`                                          | Static config schemas, path references, IDs and host registration validation                                                                                                                 |
| `vp run check:architecture`                                    | Existing AST-based architecture boundaries                                                                                                                                                   |
| `vp run check:ui-ids`                                          | Static and dynamic UI ID contract validation                                                                                                                                                 |
| `vp run check:herdr-types`                                     | Verify generated host declarations against pinned Herdr host type inputs                                                                                                                     |
| `vp pack`                                                      | Native Vite+ compile/bundle of explicitly registered runtime entries into a disposable candidate outside `dist/`                                                                             |
| `vp run deploy`                                                | Source gate, pack, candidate build and verification, candidate checks, then promotion of the exact verified bytes to ignored `dist/` (see [Deploy pipeline](#deploy-pipeline-vp-run-deploy)) |
| `vp run discovery find`, `where`, `impact`, `outline`, `pages` | On-demand compact source discovery; each reports owner, symbol/path, config, events, tests and delivery impact when known, and explicit unresolved relations                                 |
| `vp run test:native-ui-e2e`, `vp run test:native-ui-observer`  | Explicit native capture and non-native observer logic; preserve current gated workflow split. No native benchmark task is registered                                                         |

The registered tasks are in `vite.config.ts` (`run.tasks`); every `vp run` target named in the README, AGENTS.md, this contract and the workflows exists there. The `benchmark:*` tasks are non-native reporting tools outside routine CI. Keep ordinary deploy independent of native GUI and benchmarks. Native CI consumes the exact verified delivery artifact; it is separate acceptance. The CI source workflow retains type, lint, architecture/config/ID checks, tests, coverage, build and output-contract validation. The native workflow retains macOS/Herdr interaction and evidence; a missing native runner is `NOT RUN`, never `PASSED`.

Deploy stages into disposable `.vite/` scratch outside `dist/`, verifies the exact host file inventory of the candidate, then promotes only that verified candidate. If source checks, pack, or candidate validation fails, the existing verified `dist/` remains unchanged. The command does not install, edit a user's app home, publish a branch/release, or regenerate a different artifact after validation. Discovery is an on-demand task and never mandatory deploy steps.

## Component decomposition and evidence

Review large native components by cohesive behavior and current import/event boundaries, not file length. Initial candidates are:

| Existing owner                                                                            | Candidate responsibility seams to verify before moving code                                                                                                     |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/declarative-ui/definitions/file-explorer/native-file-explorer.ts` (`Files`)          | file-tree view composition; file mutations/open actions; native watcher/scroll lifecycle. Keep filesystem operations in services and render in component owners |
| `src/declarative-ui/definitions/agent-settings/native-agent-settings.ts` (`AgentManager`) | agent-list/controller state; provider operations; settings page composition. Preserve write queues, refresh/cancel behavior, selection IDs and native lifecycle |
| `src/declarative-ui/definitions/agent-launch/agent-config-view.ts` (`AgentConfigCore`)    | configuration editor state/validation, launch-option view composition and provider-specific controls. Preserve argv, errors, persistence and handler order      |
| `src/declarative-ui/definitions/left-sidebar/native-sidebar-projects.ts` (`Spaces`)       | project/workspace rows, agent rail, repository operations and native watchers. Keep I/O in services and shared coordination in composables                      |

Every proposed extraction names its semantic owner and actual callers, moves source and mirrored tests/fixtures together, preserves error handling and existing native behavior, and is validated by existing behavior tests/goldens plus the available type/architecture/build checks. Do not split files merely to reduce line count.

When feasible, record one reproducible before/after sample for maintained source size, relevant files/tokens read, tool calls and correctness on representative tasks. Record exact method, sample and limitations outside routine CI. No arbitrary reduction target or recurring benchmark gate is added.

## Acceptance evidence

- Reconcile this baseline with `#34`/`#37`, live host-loading behavior and the exact implementation base. Every output has one canonical source, one generation path, and known consumers; unknown host consumption remains explicit.
- Validate generated JSON and path references before delivery. Preserve the default `Orca`/`orca` names, external host contracts, stable UI IDs, persisted identities and user-owned files.
- Compare source and generated behavior through existing exact golden expectations under the active static configuration. Do not regenerate or rewrite goldens blindly.
- Verify native Vite+ bundle output before retiring compatibility paths. Verify `dist/` inventory, hashes/bytes, file modes, host module imports, independent mod boundaries and absence of development output.
- Run non-native type, lint, test, architecture/config/ID, pack and deploy checks on the final integrated candidate. Run designated native UI acceptance when available; otherwise record it as `NOT RUN`.
- Preserve #34's one-repository source/distribution branch contract: source work remains on its source target; no generated tree is merged into `main` as source work, and no production branch cutover or live install occurs in this Epic.
