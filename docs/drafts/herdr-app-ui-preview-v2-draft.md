# T0007 HERDR App UI Preview — proposed replacement

## Status

- [ ] Doing
- [ ] Done — [Check T0007 in Epic entry](../../epic-management/2026-12-01-source-driven-delivery/epic-entry.md#tasks)

## Metadata

- Worktree:
- Branch:
- Base:
- Target: refactor/source-driven-delivery

## Scope

### Batch Read

- docs/source-driven-delivery-contract.md
- docs/epic-management/2026-12-01-source-driven-delivery/epic-entry.md
- docs/epic-management/2026-12-01-source-driven-delivery/sequential-prerequisites/0006-source-only-delivery.md
- docs/epic-management/2026-12-01-source-driven-delivery/independent-parallel-tasks/0007-herdr-app-ui-preview.md
- AGENTS.md
- README.md
- vite.config.ts
- .gitignore
- src/build-entries.json
- src/vite-plus/config/mod-manifests.ts
- src/vite-plus/tasks/discovery/ui-index.ts :: buildIndex
- src/vite-plus/tasks/discovery/ui-index.ts :: parseComponents
- src/vite-plus/tasks/deploy/layout-svg.ts :: generateLayoutSvg
- src/config/definitions/app.ts
- src/config/definitions/ui-ids/
- src/config/layouts/
- src/config/themes/
- src/components/
- src/primitives/
- src/types/herdr/host.d.ts
- src/test/stubs/
- src/test/support/

### Write

- src/tooling/ui.ts
- src/tooling/ui-preview/
- src/test/tooling/ui-preview.test.ts
- vite.config.ts
- AGENTS.md
- README.md
- docs/source-driven-delivery-contract.md
- .gitignore
- src/test/stubs/gpui-recording.ts :: recordedElement
- src/test/stubs/gpui-kit.ts :: element
- src/test/stubs/gpui-base.ts :: builder
- src/test/stubs/herdr.ts

### Logic

- Draft for maintainer review. The existing T0007 contract and its WIP retain their status until the maintainer adopts a replacement. This file is a proposal, with all acceptance points unchecked.
- **Public interface.** Run `vpx src/tooling/ui.ts preview` from the repository root. It always discovers every entry and generates all defined variants. It accepts no selectors or flags, including `--all`. Output is `artifacts/ui-preview/index.html`, `artifacts/ui-preview/catalog.json` and SVGs under the corresponding `layouts/`, `pages/`, `mods/`, `components/` and `primitives/` directories within that root.
- **Migration on adoption.** Establish the requested entry in `src/tooling/ui.ts`. Retire the T0006 Vite+ registration for `vp run ui:preview` and all active references to `artifacts/herdr-app-ui-preview/`. Document the superseding contract in the Epic, README, delivery contract and AGENTS.md while preserving historical task records. Migrate path guards and CLI, ignore and delivery assertions. Verify the existing `artifacts` ignore rule covers the new root. Preserve unrelated discovery subcommands and the host's separately delivered layout SVG. No compatibility alias or dual writes.
- **Reviewed baseline.** In the T0007 worktree at `3838420e` plus local edits, `runPreviewTask` launches Vitest and its `beforeAll` selects the captures and writes the gallery. The on-disk manifest inspected during review contains 8 recorded variants across 6 symbols, 1 layout-only overview, 20 layout-only page rows, 25 unsupported mods and 1,808 unsupported component rows. These are observations about that artifact, not inventory targets. Primitives share the component kind and the index includes non-rendering declarations. Adding a renderable source can therefore add only an unsupported card.
- **Why the output needs replacement.** WIP `layoutEntries` renders the host layout diagram with empty element records for every page. `modEntries` rejects every mod, including mounts with recordable product content. `resolveNode` divides unspecified space equally and estimates text width by character count. `flattenResolved` passes the root symbol to every descendant. The interrupted edits add surface keyword matching and coverage reporting, but neither establishes a mounted render, a computed bound or a nested symbol owner.
- **Capture → Resolve → Export.** Discover from canonical source owners, registrations, mount/stack relationships and render entry points. Capture by calling the real renderers through the pinned GPUI/Herdr interfaces with isolated substitute host data. Reuse the existing recording boundary and typed fixture hosts. Fit adapters to common renderer signatures and host dependencies. Fixtures may supply inputs and state, never a copied element tree, visual recipe or inventory of entries. Generate directly from the CLI. Tests call the same pipeline as the CLI.
- Resolve each capture once per fixture with a fixed viewport and canonical theme. Inspect available pinned geometry, text and asset facilities before extending tooling. Where headless resolution is unavailable, compute only the supported subset with documented semantics and units. Mark the affected node/property and reason wherever geometry, painting or behavior remains unknown. Export every view of a fixture from this same resolved tree. Stable inspection keys are distinct from product UI IDs. Preserve source asset references and licenses.
- **Non-goals.** Native rendering or pixel parity, screenshots, a new GUI/layout framework, production runtime or host-delivery changes, live event execution, a server, external API/AI calls, per-entry CLI options and exhaustive state combinations. T0006 retains its separate host layout preview.

## Expected output (Points)

- [ ] One command inventories the current source.
  - Given a checkout with dependencies installed and no prior preview, including registered layouts/mods, active and inactive stack children and nested product/primitive renderers,
  - When the user runs `vpx src/tooling/ui.ts preview` with no further arguments,
  - Then `artifacts/ui-preview/index.html` and `catalog.json` group entries under Layout, Page, Mod, Component and Primitive. The five corresponding directories exist, and each supported SVG lives under its own kind. Assert that each extra selector or `--all` produces a usage error and the retired public task has no registration. Each source identity appears once with its variants and mount relationships. Non-rendering helpers are excluded. A temporary source addition using an already supported renderer signature is discovered **and rendered** with no preview registration, and deleting it removes its entry and files.

- [ ] The overview and mounted surfaces show actual product content.
  - Given the current five main-content stack children and seven right-sidebar children, including inactive pages, product placeholders and the host terminal,
  - When captures are taken for each mount and representative whole-layout selections,
  - Then the composed overview and individual supported Page/Mod views contain the mounted renderer's recorded descendants. Exercise Welcome, Agent Settings, Model Providers, Tasks, Header and a populated sidebar, plus a discoverable dialog, popup and overlay through their actual source entry points. A source placeholder retains its actual content. A native-only region is explicitly bounded by the known layout and labelled with its missing capture capability. Unknown bounds remain unknown. A blank layout diagram cannot satisfy a content check.

- [ ] Fixtures exercise state, themes and privacy.
  - Given fixed synthetic names, paths, IDs, timestamps and data, deterministic host responses, a fixed viewport and canonical product light/dark themes,
  - When rendering representative applicable default, hover, selected, expanded, disabled, loading/error and empty/populated states,
  - Then each observed variant identifies its inputs and theme. Agent Settings shows the recorded Refresh button's conditional click binding, Header shows settings and tab states, and a nested switch exposes its checked state. A seeded theme-token change reaches the SVG. An execution with host-data, program execution and network access trapped succeeds without consulting them, and planted private values appear in no artifact.

- [ ] Captures and inspection share verifiable provenance.
  - Given a nested real control rendered from another source owner and an unsupported GPUI operation,
  - When the resolver and exporter consume its recorded tree,
  - Then catalog nodes retain ordered parents/children, unique inspection keys, original UI IDs where present, owner path/symbol where established, styles/units, roles, labels, assets and actual event registrations. Separate the capturing entry's provenance from each node's owner. Unknown owners, geometry, handler targets and unobserved transitions have explicit reasons. On the current base verify the Refresh control's 30 px height, 10 px horizontal padding, 6 px gap/radius and 1 px border, plus the 36 × 20 px LiteLLM toggle, against actual calls. Changing nested text, ordering or supported geometry in an isolated source copy changes the corresponding capture, SVG and inspection data.

- [ ] All gallery entries account for their coverage.
  - Given discovered entries with complete, partial, host-only and unsupported fixture coverage,
  - When opening the generated index offline or parsing its catalog,
  - Then each entry and fixture has the same stable identity, status, source and precise limitation in both outputs. Each supported variant has an actual clean SVG. Partial variants identify the affected subtree or field. An unexpected renderer failure names its entry and fails generation. Geometry, Events and UI Boundaries can be enabled independently and together or all disabled, using the same element keys and coordinates. Structural tests parse the SVGs, verify XML escaping and check local references.

- [ ] Regeneration is deterministic and confined to preview output.
  - Given two runs with identical inputs, a removed fixture and a sentinel outside the designated output root,
  - When invoking the same public command repeatedly and after the removal,
  - Then identical inputs produce byte-identical files, removed artifacts disappear, and unrelated files survive. A failed run preserves the last complete gallery. All published files resolve under the ignored preview root, with traversal and symlink escapes rejected. Verify with Git ignore/tracking queries and the delivery file map that the gallery remains ignored, untracked and outside the host payload. Record the exact command results for the public invocation, the narrow preview suite (`vp test run src/test/tooling/ui-preview.test.ts`) and necessary compile checks. Native/UI acceptance is NOT RUN and outside this task.
