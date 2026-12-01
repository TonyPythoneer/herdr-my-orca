# Source-driven delivery contract

**Status:** T0001 execution contract, approved for implementation by the user's request to execute this Epic. This approval does not authorize a branch cutover, live install, or publication to the production `main` branch.

**Inventory base:** `01e4d6f96dacfec52c018897324b5288387b6c3f` (`refactor/source-driven-delivery`). The source branch is the target for this Epic. Recheck every count and path against the integrated candidate before claiming final acceptance.

This contract resolves the design work in [#34](https://github.com/TonyPythoneer/herdr-my-orca/issues/34), [#37](https://github.com/TonyPythoneer/herdr-my-orca/issues/37), and [#35](https://github.com/TonyPythoneer/herdr-my-orca/issues/35), with the source-driven architecture described by [PR #60](https://github.com/TonyPythoneer/herdr-my-orca/pull/60). The PR remains an architecture draft; this contract is the execution baseline for the nine tasks in this Epic. It does not perform the later `develop`/`main` cutover in #34.

## Decisions

- `src/` is the only maintained application, test, type, and project-tooling source tree. Root `mods/` and `dist/` are generated delivery locations; `artifacts/` is disposable developer output.
- Keep the pinned Vite+ 1.8.0 pipeline. TypeScript and static JSON/SVG/source assets are canonical inputs. Vite+ packs independent host entries; small typed generators prepare validated static output where the native packer does not own that format.
- Use explicit canonical registration and typed schemas. Do not derive layout composition from filenames, rewrite emitted JavaScript, add another compiler, or persist a generated discovery index.
- A deploy validates a clean source build candidate and promotes only the bytes it verified. It does not install, publish, run a native GUI, or benchmark.
- Default product identity is display name `Orca`, prefix `orca`. Product-derived names are generated at build time. Host-fixed names, external APIs, stable UI IDs, and persisted user data are compatibility contracts and are not mechanically renamed.
- The HERDR App UI Preview is development-only output under ignored `artifacts/herdr-app-ui-preview/`. It records supported source render functions with deterministic fixtures; it does not claim native pixel layout or unobserved event behavior.
- User-owned settings and data are never build outputs. Delivery and upgrade validation must prove that existing user files are preserved and that a failed build leaves the last verified `dist/` intact.

## Current host and source inventory

### Host-facing distribution

The current delivery task selects files from `layouts/`, `mods/`, `themes/`, `keys.json`, `programs.json`, and `settings.json`, then overlays mapped TypeScript output. This is the migration baseline, not the final allowlist: using all tracked files from those directories is too broad. The final inventory is derived from explicit host registrations, source asset references, required metadata, and the host's actual loading contract.

| Current input         | Base inventory and owner today                                                                                                                                     | Canonical owner and generated result                                                                                                                                                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime mod entries   | 24 `mods/<mod>/main.js` entries, all mapped at this base by `src/build-entries.json`                                                                               | The existing semantic owner below; keep each `native-<role>.ts` entry colocated and emit one independent host bundle per registered entry. Remaining unmapped helpers are #37 debt and need individual disposition; they are not promoted to entries by directory presence                                                |
| Mod metadata          | 24 `mods/<mod>/mod.json`; parsed by `src/vite-plus/tasks/deploy/orca-ui-manifests.ts` and validated by `src/vite-plus/tasks/check/check-config.ts`                 | Typed product/mod definitions in `src/config/definitions/`; generated `dist/mods/<product-mod>/mod.json`                                                                                                                                                                                                                  |
| Shared runtime copies | `orca-ui/shared/manifest.json`: 188 rows / 394 output claims, alongside `src/build-entries.json`: 126 rows                                                         | Source modules in semantic owners; build graph derives bundle contents and outputs without a second editable copy                                                                                                                                                                                                         |
| Feature mapping       | `orca-ui/features/right-sidebar/header/manifest.json`, currently mapping one source file and layout slots                                                          | Native entry and component ownership colocated under `src/components/right-sidebar/`; generated registration from canonical definitions                                                                                                                                                                                   |
| Assets                | 190 files in `mods/orca-assets/`, including SVG/PNG, `resources.json`, Lucide license and attribution files; product sources also declare mod-local asset paths    | Component-only assets live with their semantic `src/components/<owner>/` owner. Assets genuinely shared by multiple components live under `src/config/definitions/assets/`; immutable path maps live in `src/config/definitions/`. Build derives consumers and destination paths, preserving upstream license/attribution |
| Layout                | `layouts/orca.json` and host preview `layouts/orca.svg`; nested explicit nodes with main and right-sidebar stacks                                                  | Typed layout definitions under `src/config/definitions/`; deterministic generated layout JSON and host-required SVGs                                                                                                                                                                                                      |
| Themes                | `themes/atom-one-dark.json`, `themes/orca-dark.json`, `themes/orca-light.json`                                                                                     | Canonical typed theme definitions under `src/config/definitions/`; generated host theme JSON                                                                                                                                                                                                                              |
| Keys and commands     | Root `keys.json`; keys include host commands such as `orca-header.*` and layout-specific bindings                                                                  | Canonical key and command definitions under `src/config/definitions/`; generated host JSON; retain external command IDs unless a versioned compatibility migration is explicitly defined                                                                                                                                  |
| Programs and settings | Root `programs.json`, `settings.json`; runtime code also reads/writes user `appHome()/programs.json`, agent settings, provider settings and persisted layout state | Generated default program/settings files from typed definitions; runtime user files remain host/user-owned and are never overwritten by build or identity changes                                                                                                                                                         |

`layouts/orca.json` currently contains five main-content children (`terminal-page`, `welcome-page`, `agent-settings-page`, `model-providers-page`, `tasks-page`) and seven right-sidebar children. Stack active selection is an input value, not a reason to omit inactive children from discovery or preview. The current 24 mod-entry count and these page counts are baseline observations; discovery and output must follow current canonical definitions.

The current 24 host entry-to-source mappings are:

| Host entry                        | Current canonical source owner                                      |
| --------------------------------- | ------------------------------------------------------------------- |
| `orca-agent-launch-options`       | `src/components/agent-launch/native-agent-launch-options.ts`        |
| `orca-agent-settings`             | `src/components/agent-settings/native-agent-settings.ts`            |
| `orca-bottom-navigation`          | `src/components/bottom-navigation/native-bottom-navigation.ts`      |
| `orca-bottom-status-bar`          | `src/components/bottom-status-bar/native-bottom-status-bar.ts`      |
| `orca-changes`                    | `src/components/source-control/native-source-control.ts`            |
| `orca-confirm`                    | `src/components/dialogs/native-confirm.ts`                          |
| `orca-context-menu`               | `src/components/context-menu/native-context-menu.ts`                |
| `orca-diff`                       | `src/components/diff/native-diff.ts`                                |
| `orca-files`                      | `src/components/file-explorer/native-file-explorer.ts`              |
| `orca-floating-workspace`         | `src/components/floating-workspace/native-floating-workspace.ts`    |
| `orca-handoff`                    | `src/components/agent-handoff/native-agent-handoff.ts`              |
| `orca-header`                     | `src/components/header/native-tab-bar.ts`                           |
| `orca-new-tab-menu`               | `src/components/new-tab-menu/native-new-tab-menu.ts`                |
| `orca-pane-header`                | `src/components/pane-header/native-pane-header.ts`                  |
| `orca-right-sidebar-agents`       | `src/components/right-sidebar/native-right-sidebar-agents.ts`       |
| `orca-right-sidebar-header`       | `src/components/right-sidebar/native-right-sidebar-header.ts`       |
| `orca-right-sidebar-placeholders` | `src/components/right-sidebar/native-right-sidebar-placeholders.ts` |
| `orca-sidebar-projects`           | `src/components/left-sidebar/native-sidebar-projects.ts`            |
| `orca-split-menu`                 | `src/components/split-menu/native-split-menu.ts`                    |
| `orca-status-ports`               | `src/components/bottom-ports/native-bottom-ports.ts`                |
| `orca-tasks`                      | `src/components/tasks/native-tasks.ts`                              |
| `orca-welcome-page`               | `src/components/welcome-page/native-welcome-page.ts`                |
| `orca-workspace-settings`         | `src/components/workspace-settings/native-workspace-settings.ts`    |
| `orca-worktree`                   | `src/components/worktree-dialog/native-worktree-dialog.ts`          |

All 24 entries are present in `src/build-entries.json` on the inventory base; unmapped helpers remain individual #37 candidates and are not promoted to new entries by directory presence.

The final `dist/` allowlist is an exact generated inventory, not a directory glob:

1. One verified JavaScript bundle for each explicitly registered host entry, in its product-derived mod directory, with only host-supported external imports.
2. The corresponding required `mod.json` for every delivered mod, plus other metadata only when the pinned Herdr loader is shown to consume it.
3. Every explicitly defined host layout and theme JSON, root host key/program/settings defaults when required by the host, and host-required layout preview SVGs.
4. Every asset referenced by a delivered module, layout, theme, or metadata file, copied with its original bytes and required license/attribution notices.
5. The executable `claude-statusline.sh` helper is emitted with its source file mode because current user configuration and delivered tests consume it; it is not a JavaScript entry. Its source moves to `src/services/usage/claude-statusline.sh`, and its default installed path remains `mods/orca-bottom-status-bar/claude-statusline.sh`.
6. No TypeScript, tests, source maps or compiler intermediates, temporary indexes, cache, benchmark/report output, preview gallery, or unreferenced legacy file.

For each promoted file, the deploy inventory records its canonical source/definition, generated path, owning generator or Vite+ entry, and any host consumer. Missing or ambiguous host-consumption evidence fails the inventory review; it is not resolved by broad-copying a directory. `mods/orca-assets/resources.json` is consumed by the delivered asset contract test and UI snapshot notes, but no runtime host consumer is present in the current source search; exclude it from production output unless a host contract demonstrates otherwise. Preserve the Lucide license and attribution files with the delivered third-party assets. Do not deliver unrelated helper scripts by directory copy; `claude-statusline.sh` is the identified exception above.

### Legacy path consumers to migrate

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

| Purpose                                                                    | Canonical location                                                     | Boundary                                                                                                                                                                          |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Intrinsic UI primitives                                                    | `src/primitives/`                                                      | Business-agnostic; no product services                                                                                                                                            |
| Product UI and native entry points                                         | `src/components/<semantic-owner>/`                                     | Product components and their colocated `native-<role>.ts` entry; preserve host registration and event contracts                                                                   |
| Reusable stateful coordination                                             | `src/composables/<semantic-owner>/`                                    | May coordinate state; does not render/import product components                                                                                                                   |
| Business and host I/O                                                      | `src/services/<semantic-owner>/`                                       | No view rendering or owned view state                                                                                                                                             |
| Static settings, IDs, registries, layouts, themes and metadata definitions | `src/config/{ui-settings,system-settings,definitions}/`                | No imports from implementation; generated schemas/data have one semantic owner                                                                                                    |
| Host declarations, release metadata, tooling types                         | `src/types/herdr/` and other semantic `src/types/` owners              | Compile-time only; never included in runtime bundles                                                                                                                              |
| Toolchain configuration fragments                                          | `src/vite-plus/config/`                                                | Only substantial, actual Vite+ config blocks; root `vite.config.ts` remains the sole registration entry                                                                           |
| Native compiler extensions                                                 | `src/vite-plus/plugins/`                                               | Only real Vite+ plugin behavior; no post-build rewriting or duplicate bundler                                                                                                     |
| Custom tasks                                                               | `src/vite-plus/tasks/{deploy,discovery,ui-preview,check,diagnostics}/` | Vite+ tasks by purpose; mandatory delivery validation belongs to `deploy/`                                                                                                        |
| Tests and support                                                          | `src/test/`, mirroring runtime/tooling semantic categories             | Stubs/support under `src/test/`; delivered-contract tests under `src/test/delivered/<mod>/`; benchmark under `src/test/benchmark/`; native UI E2E under `src/test/native-ui-e2e/` |
| Product asset source                                                       | A semantic source asset owner established by the relocation tasks      | Keep license notices; output names/paths come from generated asset registrations                                                                                                  |
| Root output                                                                | ignored `dist/`                                                        | Exact verified host payload only                                                                                                                                                  |
| Human-facing development output                                            | ignored `artifacts/`                                                   | Preview gallery and optional evidence only                                                                                                                                        |

Root `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, Git/GitHub metadata, build bootstrap, documentation and standalone `.agents/skills/` infrastructure remain at root where they serve repository-wide roles. T0002 retires root `scripts/`, `test/`, `types/`, `tools/vite-plus-pilot/` and `src/tooling/`; later tasks retire `ui-snapshot/`, `orca-ui/` and any `src/build/` after all callers and discovery references move. Do not create `src/mods/`, deployment-shaped source, generic `common/`, `helpers/`, `utils/`, `features/` or empty placeholder directories.

### Migration order and preservation

1. Establish this contract and inventory on the source branch.
2. Relocate maintained source, tests, types and tool scripts; update module aliases, Vite+ discovery, TypeScript includes, CI and test paths.
3. Define build-time Product Identity and derive mod registration, native entries and asset outputs.
4. Normalize layout, theme and key definitions and generate their host formats.
5. Normalize program/settings defaults and static launch specifications without moving live/user state into config.
6. Replace legacy delivery/index manifests with verified source-only deploy and on-demand discovery; retire old paths only after actual native bundle output and all call sites pass.
7. Only then run the independent preview, dependency and native UI E2E tasks.

All steps preserve public host APIs, existing default Orca identity, install paths and persisted IDs. A migration may add a versioned, idempotent read/upgrade path only when required by a demonstrated format change; it must preserve unknown user fields, write to a temporary file before atomic replacement, keep a recoverable prior value, and never run as a side effect of build/preview. Build and preview do not read secrets or mutate user data. A failed validation must not replace the last good `dist/`.

## Product Identity contract

The single build-time value is `{ displayName, prefix }`, defaulting to `{ displayName: "Orca", prefix: "orca" }`. `displayName` is a non-empty human-readable string. `prefix` is lower-case ASCII, begins with a letter, contains only letters, digits and single hyphen-separated words, and has no leading/trailing or repeated hyphen. Validate it before generation. The product identity definition owns an explicit reserved-name set derived from host-fixed command/module/import namespaces and fixed output paths; a candidate is rejected if it equals a reserved value or any derived identifier/path collides with a host-fixed value. Reject duplicate normalized IDs, duplicate output paths, and case-insensitive path collisions before writing any artifact. Do not invent a free-standing reserved list in build logic: the reserved values are named in the identity schema and tested with collision fixtures.

Definitions mark each emitted name as either **product-derived** or **host-fixed/persisted**. Product-derived values include mod IDs, command namespace where contract permits, layout/theme names, asset namespaces, output directory/build paths, human-facing labels and product-owned shortcut scopes. A derived asset filename/path is emitted once and referenced by generated source/metadata; runtime code contains no branding lookup. `Orca/orca` output retains current paths and bytes wherever the current contract is already canonical. A valid alternate identity such as `OAuth2 GUI/oauth2` changes only product-owned names and references coherently.

The following are not renamed by prefix substitution: Herdr-required filenames and import specifiers, host command/API names, `layouts/orca.svg` if the loader requires that fixed path, stable UI IDs, current persisted layout/command/settings keys, and any external/user-owned identifier. A host-fixed value remains literal in the schema. A persisted identity may change only through an explicitly versioned compatibility mapping that reads the old identity, writes without data loss, and is tested for both fresh and existing user state. Unknown persisted keys and custom programs/settings are preserved. No silent fallback, automatic key deletion, global `define`, runtime brand lookup, generated-JS replacement, or prefix-based rewrite of user files is allowed.

Two clean builds (default and one distinct valid prefix) must verify the same schema and source behavior. Invalid prefix, reserved-name, and output collision cases fail before any distribution promotion.

## HERDR App UI Preview contract

### Inputs and recording

The one public invocation is `vp run ui:preview`, with no selectors and no `--all`. It discovers all current application layouts, native entries, pages, stack children, panels, header/footer surfaces, dialogs/popups/overlays, product components and primitives from canonical definitions, explicit Vite+ registrations, the source hierarchy and existing on-demand discovery. It includes every inactive stack child and represents actual placeholder views as placeholders.

For each supported fixture, call the real component render function inside the existing GPUI/Herdr recording substitutes in an isolated deterministic world. The recorded tree is the sole authority for SVG appearance and nested structure. Static source discovery adds source path/symbol provenance and reliable handler-target mapping; it does not guess visual output. Use typed fixture inputs for dynamic data and record fixture identity and state.

The current recorder captures element constructors, builder arguments and chained calls, nested children, `hover` closures, IDs, labels/roles and registered `on_*` event kinds. It may store registered handlers and IDs in the isolated agent-config runtime. It reduces closures to `fn`; it does not prove callback outcomes. `.when(false, ...)` is omitted, and `.when(true, ...)` records only the executed branch. Outside the recorder runtime the test stubs keep flat calls in WeakMaps, not a general tree. These are coverage constraints, not features to infer around.

At the initial inventory base, `src/tooling/ui-index.ts::buildIndex` and `parseComponents` discovered source declarations and metadata, while `src/tooling/ui.ts::main` also drove live Herdr inspection. Those files now live under `src/vite-plus/tasks/discovery/`. The index does not retain active stack state or resolved layout geometry, and the live CLI is not an offline renderer. The preview task consumes their source/module discovery where useful, then adds the explicit layout tree and isolated render recordings; it must not claim these missing results already exist.

### Resolution, output and limits

Resolve only values derivable deterministically from the captured tree, explicit layout JSON and declared theme tokens. Distinguish declared styles from preview-computed coordinates and from unknown/native-resolved values. Use a documented fixed viewport and deterministic fixture variants. SVG serialization is stable in ordering, escaping, IDs, numeric precision and asset references. Each discovered catalog item has an observed render, or a visible coverage status and precise limitation. A newly added source entry appears automatically; removed entries do not survive as stale output.

The recorded layout is structural/representative; do not claim GPUI pixel fidelity. Flex distribution, host/window sizing, native scroll, platform fonts, clipping not captured by the fixture, unobserved conditional states, callback side effects and native-only rendering are unavailable unless measured by a supported isolated recorder. Mark those fields unresolved. Do not invoke a live app, perform I/O, contact network/LLM services, or trigger native side effects.

The gallery under ignored `artifacts/herdr-app-ui-preview/` contains every current entry, clean SVGs, metadata and a static offline inspector. Geometry, Events and UI Boundaries overlays are independently switchable; all-off shows the same clean SVG. Geometry exposes supported dimensions and declared/resolved spacing/style with unknowns marked. Events exposes actual registrations, role, label, tooltip and observed availability; handler targets/transitions are shown only when reliable source mapping proves them. UI Boundaries exposes nested parent/child boxes and stable element identity. Each inspectable element exposes type, UI ID if present, source path/symbol if known, parent/children, fixture state, typography, colors/assets, layout and interaction data with declared, computed, observed and unavailable values distinguished.

The gallery inventory and metadata are not tracked source, build inputs, or production output. Host-required layout preview SVGs are generated separately. Non-native tests assert valid XML, structural/layout and supported-style changes, added/removed nodes, stack activity, themes, identity prefix, escaping, unsupported coverage, referenced assets, determinism and removal of stale outputs. These tests establish deterministic preview output only, not native appearance or interactions.

## Compile-time ownership and dependency audit

| Definition or behavior                                                    | Build time                                                                                                | Runtime                                                                                  |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `src/build-entries.json` and `orca-ui` manifest registrations             | Replace with explicit canonical host-entry/mod definitions and derive the inventory                       | No manifest lookup or cross-mod registry                                                 |
| Agent catalog, static launch options/argv fragments and immutable lookups | Generate from the canonical typed definitions after comparing current mappings and exact golden semantics | Keep user edits, dynamic model selection, environment reads and launch operations live   |
| Layout/theme/key/program/settings defaults and asset references           | Validate schemas/references and generate exact host files                                                 | Host loads built definitions; user settings/state stays live and user-owned              |
| Static UI IDs                                                             | Keep each complete literal in its surface-specific definition; generate validation/index only when needed | Import literal into its owning source bundle; no runtime registry or cross-mod import    |
| Native component trees/events                                             | Do not pre-render or compile event state                                                                  | Keep real GPUI render, host event registration, I/O, lifecycle, cancellation and cleanup |
| Discovery and preview                                                     | On-demand source scan and fixture recorder; no required persistent index                                  | Never imported by runtime entries                                                        |
| Delivery verification                                                     | Inventory candidate and validate actual native output before promotion                                    | No installer, publisher or live configuration mutation in `deploy`                       |

Keep Vite+ 1.8.0's native compiler, parser, bundler and tree shaking where their documented behavior matches the required semantics. Use the smallest typed generator for JSON/layout/theme/key/product data not directly emitted by Vite+. No second compiler, new DSL, Rust port, custom emitted-JS rewrite, plugin that rewrites chunks, global defines, or hand-edited generated JS. A generated value may be inlined only by native packer behavior; a bundle-local immutable constant is acceptable when necessary. Verify each host bundle has no source/config import, cross-mod relative import, symlink, unresolved shared chunk or Node-only dependency and preserves supported Herdr host imports and initialization order.

Current direct development dependencies and consumers are:

| Dependency                  | Verified consumer at inventory base                                                                 | Decision                                                                                                                                                                                           |
| --------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vite-plus@1.8.0`           | Root `vite.config.ts`, Vite+ check/lint/pack/test/run tasks                                         | Retain as the unified toolchain                                                                                                                                                                    |
| `@types/node@24.19.4`       | `tsconfig.json` and Node-backed tooling/tests                                                       | Retain while Node APIs are used in source tooling/tests                                                                                                                                            |
| `@vitest/coverage-v8@5.1.1` | Vite+ test coverage and CI coverage artifact/reporting                                              | Retain while coverage is a required gate                                                                                                                                                           |
| `@babel/parser@7.29.15`     | `architecture-contract.ts`, `herdr-types.ts`, `pack-mod-local-imports.ts`, and `packed-contract.ts` | Retain unless each read-only AST/type use is replaced by a pinned, documented API with equivalent import/export/type-only diagnostics and tests; removal of the pack rewrite alone is insufficient |

`package.json` has no project `scripts`; Vite+ config owns lint, formatting, pack, tests, checks, deployment, diagnostics, synchronization and benchmark tasks. No separate ESLint/Prettier/Vitest/Jest config file was found at the base. Never use an undeclared transitive dependency or regex downgrade to reduce the dependency list.

## Vite+ task and verified deploy contract

Keep `vite.config.ts` at root as the only configuration and task-registration entry. Place only substantive native config fragments in `src/vite-plus/config/{pack,test,lint,fmt,run,staged}.ts` when the matching actual key warrants extraction. Place real compiler extensions in `plugins/`. Custom operations use `vp run <task>` and explicit task dependencies supported by pinned Vite+ 1.8.0.

Canonical commands after migration:

| Command                                                                                     | Responsibility                                                                                                                                                       |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vp check`, `vp lint`, `vp test run`                                                        | Native Vite+ formatting/lint/type/test behavior over canonical `src/` files                                                                                          |
| `vp run check:config`                                                                       | Static config schemas, path references, IDs and host registration validation                                                                                         |
| `vp run check:architecture`                                                                 | Existing AST-based architecture boundaries                                                                                                                           |
| `vp run check:ui-ids`                                                                       | Static and dynamic UI ID contract validation                                                                                                                         |
| `vp run check:herdr-types`                                                                  | Verify generated host declarations against pinned Herdr host type inputs                                                                                             |
| `vp pack`                                                                                   | Native Vite+ compile/bundle of explicitly registered runtime entries into a disposable candidate outside `dist/`                                                     |
| `vp run deploy`                                                                             | Run required source checks/tests, pack, validate candidate file inventory/bytes/modes/JS syntax/host contracts, then promote exact verified bytes to ignored `dist/` |
| `vp run ui:find`, `ui:where`, `ui:outline`, `ui:pages`, `ui:tree`                           | On-demand compact source discovery; each reports owner, symbol/path, config, events, tests and delivery impact when known, and explicit unresolved relations         |
| `vp run ui:preview`                                                                         | Complete deterministic HERDR App UI Preview generation, separate from deploy                                                                                         |
| `vp run test:native-ui-e2e`, `vp run test:native-ui-observer`, `vp run benchmark:native-ui` | Explicit native capture, non-native observer logic, and native measurement entry points; preserve current gated workflow split                                       |

The precise task dependencies and command syntax must be verified against pinned Vite+ and current workflows before registration. Keep ordinary deploy independent of native GUI and benchmarks. Native CI consumes the exact verified delivery artifact; it is separate acceptance. The CI source workflow retains type, lint, architecture/config/ID checks, tests, coverage, build and output-contract validation. The native workflow retains macOS/Herdr interaction and evidence; a missing native runner is `NOT RUN`, never `PASSED`.

Deploy stages into ignored scratch outside `dist/`, validates the complete exact host allowlist and output bytes, then promotes only that verified candidate. If source checks, pack, or candidate validation fails, the existing verified `dist/` remains unchanged. The command does not install, edit a user's app home, publish a branch/release, or regenerate a different artifact after validation. Discovery and preview are on-demand tasks and never mandatory deploy steps.

## Component decomposition and evidence

Review large native components by cohesive behavior and current import/event boundaries, not file length. Initial candidates are:

| Existing owner                                                            | Candidate responsibility seams to verify before moving code                                                                                                     |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/components/file-explorer/native-file-explorer.ts` (`Files`)          | file-tree view composition; file mutations/open actions; native watcher/scroll lifecycle. Keep filesystem operations in services and render in component owners |
| `src/components/agent-settings/native-agent-settings.ts` (`AgentManager`) | agent-list/controller state; provider operations; settings page composition. Preserve write queues, refresh/cancel behavior, selection IDs and native lifecycle |
| `src/components/agent-launch/agent-config-view.ts` (`AgentConfigCore`)    | configuration editor state/validation, launch-option view composition and provider-specific controls. Preserve argv, errors, persistence and handler order      |
| `src/components/left-sidebar/native-sidebar-projects.ts` (`Spaces`)       | project/workspace rows, agent rail, repository operations and native watchers. Keep I/O in services and shared coordination in composables                      |

Every proposed extraction names its semantic owner and actual callers, moves source and mirrored tests/fixtures together, preserves error handling and existing native behavior, and is validated by existing behavior tests/goldens plus the available type/architecture/build checks. Do not split files merely to reduce line count.

When feasible, record one reproducible before/after sample for maintained source size, relevant files/tokens read, tool calls and correctness on representative tasks. Record exact method, sample and limitations outside routine CI. No arbitrary reduction target or recurring benchmark gate is added.

## Acceptance evidence

- Reconcile this baseline with `#34`/`#37`, live host-loading behavior and the exact implementation base. Every output has one canonical source, one generation path, and known consumers; unknown host consumption remains explicit.
- Validate generated JSON and path references before delivery. Preserve default `Orca/orca`, external host contracts, stable UI IDs, persisted identities and user-owned files.
- Compare source and generated behavior through existing exact golden mappings/reverse equivalence. Do not regenerate or rewrite goldens blindly.
- Verify native Vite+ bundle output before retiring compatibility paths. Verify `dist/` inventory, hashes/bytes, file modes, host module imports, independent mod boundaries and absence of development output.
- Test preview structural XML, deterministic regeneration, changed-source updates, identity variation, complete catalog accounting, ignored output and no inclusion in delivery. Record native visual/interaction behavior separately.
- Run non-native type, lint, test, architecture/config/ID, pack and deploy checks on the final integrated candidate. Run designated native UI acceptance when available; otherwise record it as `NOT RUN`.
- Preserve #34's one-repository source/distribution branch contract: source work remains on its source target; no generated tree is merged into `main` as source work, and no production branch cutover or live install occurs in this Epic.
