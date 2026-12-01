# T0007 HERDR App UI Preview

## Status

- [x] Doing
  - `<Codex | GPT-6 | Default | 2026-12-01 15:52 UTC>`
- [ ] Done — [Check T0007 in Epic entry](../epic-entry.md#tasks)

## Metadata

- Worktree: .worktrees/2026-12-01-source-driven-delivery/0007-herdr-app-ui-preview
- Branch: epic/2026-12-01-source-driven-delivery/0007-herdr-app-ui-preview
- Base: 1b9726e6cf759694f84a75161c7fb328e02a40e6
- Target: refactor/source-driven-delivery

## Scope

### Batch Read
- docs/source-driven-delivery-contract.md
- .gitignore
- src/config/layouts/
- src/config/themes/
- src/config/ui-settings/
- src/config/definitions/ui-ids/
- src/config/definitions/product.ts
- src/components/
- src/components/agent-settings/page-view.ts :: settingsPageView
- src/components/agent-settings/page-view.ts :: refreshButton
- src/components/agent-settings/page-view.ts :: gatewayToggle
- src/components/agent-settings/provider-view.ts :: providersPageView
- src/components/header/native-tab-bar.ts :: Tabs.render
- src/primitives/
- src/vite-plus/
- src/vite-plus/tasks/deploy/layout-svg.ts
- src/vite-plus/tasks/discovery/ui-index.ts :: buildIndex
- src/vite-plus/tasks/discovery/ui-index.ts :: parseComponents
- src/vite-plus/tasks/discovery/ui.ts :: main
- src/vite-plus/tasks/discovery/ui.ts :: USAGE
- src/test/stubs/gpui-recording.ts :: recordedElement
- src/test/stubs/gpui-kit.ts :: element
- src/test/stubs/gpui-base.ts :: builder
- src/test/stubs/herdr.ts
- src/test/support/agent-config-runtime.ts
- src/test/support/header-test-host.ts
- src/test/support/
- src/test/components/

### Write
- src/vite-plus/tasks/ui-preview/herdr-app-ui-preview.ts
- src/vite-plus/tasks/ui-preview/
- src/test/stubs/gpui-recording.ts :: recordedElement
- src/test/stubs/gpui-kit.ts :: element
- src/test/stubs/gpui-base.ts :: builder
- src/test/stubs/herdr.ts
- src/test/support/
- src/test/components/
- src/test/vite-plus/herdr-app-ui-preview.test.ts
- src/test/vite-plus/herdr-app-ui-preview/

### Logic
- Maintainer validation policy (2026-12-01): run only this task's listed test cases and necessary compile checks. Do not run live Herdr or native UI/E2E, screenshots, manual visual or interactive verification; mark those NOT RUN and non-blocking. Do not add whole-repository suites, benchmarks or duplicate clean builds beyond the task acceptance.
- Reuse the host layout SVG generation integrated by T0006 and expose a development-time preview entry through existing UI discovery tooling. Generate each layout's product-specific SVG from canonical layout, theme, geometry and Product Identity; support current discoverable component hierarchy using existing source discovery or supported mock-render trees and deterministic fixture data. Render supported rows, columns, blocks, stacks, labels, sizing and relevant visual settings; use canonical deterministic viewport, theme and state fixtures internally without public component or variant selection arguments. A clean build or on-demand preview must reflect the latest relevant source, including additions/removals and nesting, without hand-editing SVG or launching Herdr. Escape XML text/attributes, validate geometry and references, make unsupported nodes and runtime-only states visible rather than silently inventing native appearance. Avoid a second GUI implementation or compiler. Keep development component previews outside production runtime; deliver only host-required layout previews.
- Implement HERDR App UI Preview by reusing and, where needed, narrowly extending the existing GPUI recording mechanism (src/test/stubs/gpui-recording.ts, gpui-kit.ts, gpui-base.ts, existing Herdr stubs and deterministic fixtures). Capture real supported NativeElement trees, not independent hand-drawn replicas; do not alter runtime rendering for preview convenience. Record child/order, row/column/flex, dimensions, constraints, padding, gap, position, clipping, overflow/scroll, border width/color, radius, background, typography, text, icons/images, conditional and hover styles, UI IDs, labels, tooltips and registered event kinds. Preserve source symbol/path provenance and resolve event handler targets only where demonstrable. Use a documented supported geometry solver and visual primitives; mark unsupported GPUI operations, dynamic states, unknown geometry or missing fixtures visibly. No claim of native pixel fidelity.
- Offer an on-demand HERDR App UI Preview catalog through existing UI tooling for every discoverable app/layout/page/mod/component/primitive in one run. Generate normal and optional annotated SVGs showing nested boundaries, IDs, source and event badges/legend; expose companion machine-readable inventory/provenance, coverage and limitations. Support deterministic viewport/theme/state fixtures (selected, expanded, disabled, hover, loading/error, empty/populated where applicable), including Agent Settings sidebar/cards/controls and Header tabs/buttons/menus. Record actual event bindings and, only in isolated mock tests, exercise supported handlers to derive evidenced transitions; no live event execution, shell/network/host mutation or exposure of private runtime data. All discoverable elements must be listed even if not currently renderable; missing coverage is explicit and actionable rather than silently skipped. New or modified components must be discoverable without maintaining a second hand-drawn UI tree. Keep component previews as developer artifacts and only host-required layout previews in delivery.
- Expose only `vp run ui:preview` as the public on-demand generation command. It must automatically discover and render all entries and all defined fixture variants; no component-specific, filtered or `--all` invocation. Produce per-entry clean/annotated SVGs and an offline static HTML gallery (one index, all entries visible/grouped, local relative SVG references), alongside machine-readable coverage/provenance. No web server, separate application, LLM, or manually maintained preview list. Generate fresh deterministic artifacts, remove stale preview outputs safely within the designated artifact directory, and report any failures/unsupported entries in the gallery rather than omitting them. Do not label unsupported or unrendered entries as successfully rendered; every supported entry requires actual SVG output. Source-text discovery may support entry enumeration and provenance but must not invent visual geometry or styles; use recorded render results. Reuse existing fixtures and supported layout calculation facilities rather than creating a parallel production UI framework.
- Generate the full human-facing HERDR App UI Preview gallery only under `artifacts/herdr-app-ui-preview/`, including `index.html`, SVGs and metadata. Reuse the existing Git ignore rule for `artifacts`; do not track generated preview files or include them in runtime delivery. Keep stale-output cleanup confined to this dedicated directory. Keep host-required layout preview SVGs generated separately in the delivery tree.
- Generate the composed application overview and individual previews of every discovered main-content and right-sidebar stack child, including inactive children, plus headers, bottom bars, overlays, dialogs, popups, nested components and primitives. The current baseline includes terminal, welcome, Agent Settings, Model Providers and Tasks pages; File Explorer, Agent Sessions, Attached Worktrees, PR Checks, Source Control, Checks and Ports panels. Discover these from canonical layout and source, not a duplicate fixed list. Preserve placeholder views and identify host-rendered terminal/native-only regions and unresolved content honestly. Compose representative deterministic whole-app states without requiring a Cartesian product of every possible runtime state.
- Provide a single static offline gallery with independently switchable Geometry, Events and UI Boundaries overlays (including all-off clean visual mode). Derive overlays from the same recorded and resolved tree as the clean SVG, with shared element identity and coordinate system. Geometry labels/dimension lines show computed preview x/y/width/height and supported declared padding, gap, margins, alignment, border width/radius, min/max constraints and units; distinguish declared versus resolved values, clipping and unknowns. UI Boundaries expose nested parent-child boxes and element identity, including noninteractive containers, using a consistent legend. Events annotate actual registered event kinds, role, accessibility label, tooltip and conditional/disabled availability; handler targets/transition outcomes only when supported by reliable source mapping or isolated recorded execution. No real app side effects. Each supported element exposes an inspectable property record (type, UI ID when present, source path/symbol when known, parent/children, typography, colors, assets, layout and interaction details), with representative fixture variants for applicable default/hover/selected/disabled/loading/error/expanded/empty states. Make unavailable fields and partial coverage explicit; do not invent IDs, positions or event targets. Generate these views and metadata in the ignored human-facing artifact directory using the existing single command, with no extra required interaction or server.
- Test SVG preview generation in non-native CI using deterministic fixtures and structural XML assertions for geometry, nested layouts, component additions/removals, active stacks, theme changes, product prefixes, escaping, unsupported nodes and preview references. Verify identical outputs for identical inputs and regeneration after relevant source changes. Do not treat SVG preview success as native visual or interaction acceptance; preserve designated native validation separately.
- Cover the complete discovery catalog and real nested recorded trees in non-native tests, including Agent Settings and Header, reusable primitives, style/layout changes, state fixtures, UI IDs, event registrations, provenance and explicit unsupported operations. Ensure no undisclosed missing entry, no actual side effects, deterministic SVG/metadata, and no LLM/native environment dependency for preview. Keep native-only validation separate.
- Verify the single argument-free `vp run ui:preview` command produces the complete gallery and SVG inventory, automatically includes new discoverable entries, excludes stale generated outputs, covers all defined fixture variants, reports unsupported cases visibly, and performs no network/LLM/native-app/server operations. Assert all supported entries produce SVGs and the gallery references exactly the current inventory. No selector or `--all` required.
- Verify the feature's exact display name HERDR App UI Preview and dedicated ignored output path `artifacts/herdr-app-ui-preview/`; assert Git ignores generated files, none are tracked, and delivery contains no human-facing preview gallery or metadata. Retain host-required generated layout previews separately.
- Verify the complete application overview, every active and inactive stack child and discoverable popup/dialog/overlay, including current five main pages and seven right-sidebar panels as baseline fixtures rather than fixed production inventory. Verify actual placeholder/native-only status, independent Geometry/Events/UI Boundaries overlay visibility and all-off clean view, consistent SVG coordinates/identity and property metadata. Use recorded source-backed fixture assertions (including Refresh button height 30px, horizontal padding 10px, gap 6px, border 1px, radius 6px, actual conditional on_click; LiteLLM toggle 36x20px; Agent Settings and Header state/interaction variants) when present on the implementation base; update expectations only with legitimate source changes. Verify declared versus resolved values and unknown/unsupported event targets are not mislabeled. No native pixel-fidelity claim or real side effects.
- Use the shared layout SVG and discovery contracts established by T0006 without modifying their owners; the public command is vp run ui:preview. Add non-native tests under owned preview test paths so existing Vite+ test discovery runs them. Do not change package/lockfile, shared Vite+ config, architecture/parser/type tooling or native observer files.
- Consume on-demand discovery and the shared host layout SVG generator without generating indexes under dist. Gallery metadata remains only in ignored artifacts/herdr-app-ui-preview/. Do not edit runtime components or canonical source definitions in this parallel task; resolve any required cross-task change before editing.

- Implement the dedicated task entry under src/vite-plus/tasks/ui-preview/ consumed by vp run ui:preview registration established in T0006; read shared discovery and layout SVG helpers without modifying shared config or owners.

## Expected output (Points)

- [ ] On-demand component structure previews
  - Given an existing discoverable component and deterministic fixtures
  - When the complete preview command runs after a supported component composition or UI-setting change
  - Then it produces a valid updated SVG from actual source-derived structure or supported mock-render data without maintaining a duplicate UI implementation or requiring a native app; unsupported and runtime-only aspects are identified explicitly

- [x] Preview source-change consistency
  - Given changes to layout dimensions, nesting, component presence, theme or product identity
  - When the affected preview is regenerated
  - Then the corresponding supported visual or structural change is reflected, unchanged inputs produce identical bytes, and no stale preview path or hand-maintained illustration is required

- [ ] Nested HERDR App UI Preview and provenance
  - Given actual Agent Settings, Header and reusable primitive render functions and deterministic fixtures
  - When the complete preview command records and renders all supported page/mod/component previews
  - Then nested component geometry, text, borders, spacing, colors and assets reflect the supported recorded calls, with source and UI-ID provenance and no manually duplicated drawing

- [ ] State and event inspection
  - Given supported alternate state fixtures and registered native handlers
  - When annotated previews and their metadata are generated
  - Then visible state differences, control IDs, labels and actual event bindings are distinguishable, handler targets and transitions are marked only when evidenced, and unsupported or unobserved behavior is explicit

- [x] Complete discoverable UI catalog
  - Given the current source and an added or modified discoverable UI component
  - When the single complete preview command is run
  - Then every discovered layout, mod, component and primitive is listed with generated output or a specific coverage limitation, actual supported source changes are reflected without duplicate drawing, and the process needs neither an LLM nor a native app

- [x] One-command complete gallery
  - Given the current source with multiple layouts, pages, mods, components, primitives and defined state fixtures
  - When `vp run ui:preview` runs without arguments
  - Then all supported entries and fixture variants produce current SVGs, every discovered entry appears in a single static offline gallery including explicit failures/limitations, no selector or `--all` is needed, and obsolete outputs are not presented as current

- [ ] Ignored human-facing preview output
  - Given a clean source checkout with the existing artifacts ignore rule
  - When `vp run ui:preview` generates the complete gallery
  - Then all human-facing output is under `artifacts/herdr-app-ui-preview/`, is Git-ignored and untracked, and is excluded from production delivery while host-required generated layout SVGs remain available in delivery

- [ ] Every page and panel preview
  - Given the canonical application layout with active and inactive stack children and discoverable popup/dialog/overlay surfaces
  - When the single full preview command runs
  - Then the gallery contains a composed app overview and individual previews of every discovered page/panel/surface, including actual placeholder views, with explicit native-only limitations and no hardcoded page-count assumption

- [ ] Independently switchable inspection overlays
  - Given the same supported recorded UI tree and resolved preview geometry
  - When Geometry, Events and UI Boundaries are independently enabled or disabled in the offline gallery
  - Then each overlay accurately exposes its own dimension/style, registered-event or hierarchy/boundary information without changing the underlying visual, all-off shows the clean SVG, and the legend and metadata distinguish computed values from declared and unavailable values

- [ ] Inspectable element properties and state examples
  - Given actual Agent Settings cards/Refresh button, Header controls and reusable primitive recordings with deterministic state fixtures
  - When the full catalog is generated and element details are inspected
  - Then the property records and SVG annotations agree with captured sizes, padding, gaps, borders, radii, typography, roles, UI IDs, source provenance and applicable state variants; actual event bindings are shown with only evidenced handler targets or transitions and no fabricated details

- [ ] HERDR App UI Preview acceptance
  - Given the complete source-driven delivery and preview implementation
  - When non-native preview tests and clean builds run across both supported product identities with changed and unchanged source fixtures
  - Then valid SVGs and consistent layout references are produced, relevant supported changes are reflected, unchanged inputs are deterministic, unsupported cases are explicit, and applicable tests and compilation pass

- [ ] UI catalog and interaction metadata acceptance
  - Given the current discoverable UI inventory, representative recorded render trees and state/event fixtures
  - When the preview tests and full catalog generation run in non-native CI
  - Then supported nested UI and interaction metadata are accurate to recorded source behavior, every entry is accounted for with explicit coverage status, relevant changes regenerate output, and applicable compilation and tests pass

- [ ] Complete single-command preview verification
  - Given a clean checkout and changed, added or removed discoverable UI entries
  - When the argument-free preview command runs in non-native CI
  - Then the current complete catalog and offline gallery include all supported SVGs and explicit limitations without stale entries or selection arguments, deterministic repeat generation passes, and applicable compilation and tests pass

- [ ] Human-facing artifact isolation
  - Given a complete generated HERDR App UI Preview gallery and production delivery
  - When Git ignore status, tracked inventory and delivery inventory are verified
  - Then all human-facing preview files are ignored and absent from tracked source and product delivery, with host-required layout preview SVGs preserved

- [ ] Complete surface and inspector verification
  - Given the source-derived surface inventory and recorded representative element fixtures
  - When the single command and non-native preview tests run
  - Then all discovered pages, panels and surfaces are accounted for, the three overlays work independently, element metadata and visual annotations agree with the recorded and resolved data, placeholder/native-only limitations remain explicit, and applicable tests and compilation pass

## Current verification

- `git diff --check` — PASS
- `pnpm exec vp lint --type-aware --type-check --max-warnings 0 src/test/stubs/gpui-recording.ts src/vite-plus/tasks/ui-preview/preview.ts src/vite-plus/tasks/ui-preview/herdr-app-ui-preview.ts src/test/vite-plus/herdr-app-ui-preview.test.ts` — PASS
- `pnpm exec vp run ui:preview` — PASS (1 file, 5 tests; verifies deterministic output, layout dimension/nesting/theme/identity changes, catalog add/remove, page SVG inventory and labels, overlay isolation, gallery references, ignored output and stale cleanup)
- Live/native UI, screenshots and interactive validation — NOT RUN as requested by the task policy.
- T0007 remains Doing. The current implementation covers deterministic recorded fixtures for selected Agent Settings, Model Providers, Header and toggle elements; source-backed Refresh button and Header action metadata; independent overlays; dynamic catalog coverage; deterministic layout/fixture/product changes; an SVG gallery entry for each discovery page/panel; gallery references; and stale-output cleanup confined to the ignored gallery. Entries outside a stack use the canonical overview SVG and explicitly say their native/runtime content is not shown. Components without fixtures and host-only assembly remain listed with actionable fixture limitations. Broad state coverage, handler transition inspection, popup/dialog inventory and full composed component content are not complete. Native/live validation is NOT RUN and is not a blocker under the task policy.
