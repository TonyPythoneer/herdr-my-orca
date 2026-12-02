# Compliant Declarative UI Architecture walkthrough

> Historical evidence recorded 2026-12-01. Legacy paths named below (`mods/`, `layouts/`, `themes/`, `orca-ui/`, `src/tooling/`, `tools/vite-plus-pilot/`) were removed or relocated later; current delivery is described in [source-driven delivery contract](source-driven-delivery-contract.md).

The Agent Launch Options pilot supports typed TypeScript composition with the existing native renderers. It does not justify converting this row or introducing a generator. The direct candidate added 17 implementation lines and 287 bytes per delivered copy of the shared view. AOT reproduced the baseline payload exactly and required two additional maintained source files. Use the pilot as the verification model for a more repetitive candidate. [Architecture decision](compliant-declarative-ui-architecture.md) · [Implementation Epic](epic-management/2026-12-01-compliant-declarative-ui-architecture/epic-entry.md)

## Baseline and source inventory

The research used `develop` at `3072397825b1a978ca17818595dbb82f5bcd07a6` on macOS arm64. Vite+ 1.8.0 reported Vite 8.3.8, Rolldown 1.2.19, tsdown 0.23.4, and Vitest 5.1.1. The frozen install used pnpm 12.25.1. Initial trials used local Node 26.13.1. Both candidates also passed type-aware lint, native pack, managed-output checks and the full Vitest suite on Node 24.23.0, the runtime pinned in CI. `herdr-app --version` returned the repository pin, 0.1.18. `vp run check:herdr-types` regenerated the host types in a temporary home and matched the committed snapshot. The release's notices identify gpui-base and gpui-shell 0.7.1 and the QuickJS JIT runtime 0.12.11. The repository does not vendor the Rust implementation. The exported types, native loader and native behavior were the binding evidence. [Baseline commit](https://github.com/TonyPythoneer/herdr-my-orca/commit/3072397825b1a978ca17818595dbb82f5bcd07a6) · [gpui-kit upstream](https://github.com/longbridge/gpui-kit) · [Embedded QuickJS source listed in release notices](https://github.com/longbridge/quickjs-jit/tree/96593cd7a54440ac060a391b8baea7e9a3cf1393/sys/quickjs)

| Owner              | Tracked files | Relevant logic                                                                                                                                                                                            |
| ------------------ | ------------: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/components/`  |            75 | Product renderers, native entry classes and per-view state. Start with `agent-launch/agent-config-view.ts`, `agent-launch/native-agent-launch-options.ts`, and `agent-settings/native-agent-settings.ts`. |
| `src/primitives/`  |             8 | `IconButton`, `DialogButton`, native select builders, viewport sizing, switches and theme colors.                                                                                                         |
| `src/composables/` |            28 | Runtime settings load, model and effort coordination, tab drag, visibility and refresh, outside of rendering.                                                                                             |
| `src/services/`    |            92 | Launch argv, writes and catalogs. File watchers and Git, other program calls, and device or application I/O.                                                                                              |
| `src/config/`      |           124 | Static settings, domain definitions, ID literals and native command references.                                                                                                                           |
| `src/tooling/`     |            18 | Manifest reading, type snapshots, build and delivery, architecture and IDs, source discovery.                                                                                                             |
| `test/`            |           289 | 258 Vitest test files, plus support and delivery fixtures. Existing GPUI test adapters record actual render calls.                                                                                        |
| `types/`           |             3 | Herdr release pin, derived host signatures and discovery types.                                                                                                                                           |
| `scripts/`         |            19 | Packaging, fixtures, loader and local helpers. Native observer scripts additionally live under `ui-snapshot/`.                                                                                            |

Counts use `git ls-files` by owner and include all tracked file types within each listed directory. `src/build-entries.json` defines the entry map. The current configuration also loads `orca-ui/` feature and shared manifests. The baseline pack compiled 314 source outputs and checked 521 managed copies. The delivered inventory had 756 files, including native mod assets, layout and configuration files, and 520 compiled runtime copies.

PR #60 was open during research. Its reference contract describes a verified candidate-to-`dist/` flow, registered Vite+ task dependencies, source relocation, and a separate offline recorded-render gallery. Current `develop` uses the legacy `tools/vite-plus-pilot/dist/{typed,delivery}` paths and a `renderChunk` import-rewrite compatibility plugin. The pilot used the existing pipeline as delivered on `develop`. The independent native bundle experiment tested a prospective replacement without altering that pipeline. [#60 delivery contract](https://github.com/TonyPythoneer/herdr-my-orca/blob/1ca355e71ba6fad8bf4920cd32e74873d7d9c0d5/docs/source-driven-delivery-contract.md) · [#37 build readiness](https://github.com/TonyPythoneer/herdr-my-orca/issues/37) · [#58 native acceptance](https://github.com/TonyPythoneer/herdr-my-orca/issues/58)

## What the native path does

1. The flyout default export calls `createAgentConfigClass(View)`. The Settings surface also uses that factory. `installCoreDescriptors` preserves the GPUI base class and delegates named methods and accessors to the shared core. `init` uses the native context to schedule configuration loads and prepares controlled editor state. The checking path skips asynchronous loading.
2. `SPECS` supplies canonical option metadata, defaults and argv. `sectionsOf` supplies a fallback for specs lacking sections. `sectionBody` has a dedicated first-row method for harness CLI arguments. Other sections interpret existing option metadata, group rows and delegate to select, checklist and editor renderers. `AgentSpec.ui.rows` accepts `string[][]`, so the repository does not currently get a per-agent static option-key check for its row references.
3. The dedicated row calls native `h_flex` and nests provider, model, effort and optional Fast columns. `gridColumn` operates on an actual `NativeElement`. Providers, list contents, theme and selected model come from current state. `SelectionScrollArea` is already a reusable extension. It pairs the native scrollbar with an element ID and handles wheel propagation in the overflowing branch.
4. The model rows use the canonical model ID prefix plus `model.id`. The nested visibility button stops propagation before toggling visibility. Selecting a model delegates to `selectModelAndEffort`, then saves model, effort and visibility. When the model lacks Fast support, selection resets the in-memory Fast toggle. The separately persisted launch preset follows its existing write path. The Fast button itself calls `persistLaunchPreset` and `cx.notify()`.
5. The Fast control is absent for a spec without Fast, has no click binding when unavailable, and displays its current role, label and style when present. The flyout and settings surfaces supply distinct canonical IDs. The root handles outside click and lower-case `escape` and preserves propagation behavior. The existing launch flow verifies exact argv and the order of host command, close operations and settings write.

The pinned host types expose `h_flex` and `v_flex` from `gpui-base` and `div`, `svg`, `View`, `NativeElement` and `Context` from `gpui-kit`. `Element` is a native element. `.child(...)` accepts native elements, entities, or supported text and primitive values. `.on_click` takes `(event: ClickEvent, cx: Context) => void`. Mouse, key and wheel callbacks have their own event types. A native `Context` owns operations such as notification and propagation. The public builder API also offers `Button`, `Switch`, `InputState`, and `Scrollbar` with component-specific contracts. Rust GPUI methods are usable in mod code only when the JavaScript host exposes them. Native focus, tooltip placement, keyboard dispatch, async work and view cleanup need runtime evidence.

The strongest repetition candidates are parameter-only instances of existing controls. `header-controls.ts::windowControlButton` and `native-welcome-page.ts::actionButton` already share rendering by function. A typed list could remove repeated call-site structure when it preserves order and native behavior. The fast and boolean toggle implementations share color and disabled rules. They use different slot, role and label contracts. A shared test contract is easier to justify here than normalizing both controls to one renderer. Header drag, nested actions, timers, scroll state and File Explorer watchers remain separate behavior owners. `SPECS`, config ID declarations, layout IDs, mod IDs and command definitions are all existing typed sources worth reusing.

## Experiments

### Direct typed composition

In a detached checkout, replace the positional metadata of the shared four columns with the typed object below. Keep the `launchArgumentsForm` native calls explicit and preserve evaluation order. The native composition accepts actual native child elements. Existing `fastModeButton`, `modelList`, and `SelectionScrollArea` stay shared.

```ts
type LaunchArgumentColumn = { span: number; minWidthPx?: number };

const launchArgumentColumns = {
  provider: { span: 2, minWidthPx: 48 },
  model: { span: 6 },
  effort: { span: 3, minWidthPx: 78 },
  fast: { span: 1, minWidthPx: 30 },
} satisfies Record<
  Extract<keyof typeof SPECS.claude.options, "provider" | "model" | "effort" | "fast">,
  LaunchArgumentColumn
>;

function gridColumn(
  element: NativeElement,
  { span, minWidthPx = 0 }: LaunchArgumentColumn,
): NativeElement {
  return element.flex_basis(0).flex_grow(span).flex_shrink(1).min_w(minWidthPx);
}
```

```ts
launchArgumentsForm(t: ThemeTokens): Element {
	return h_flex()
		.w_full()
		.min_w(0)
		.mx(6)
		.gap(10)
		.items_start()
		.child(gridColumn(this.providerRow(t, true), launchArgumentColumns.provider))
		.child(gridColumn(this.modelSelectionField(t), launchArgumentColumns.model))
		.child(gridColumn(this.effortRadioGroup(t), launchArgumentColumns.effort))
		.when(this.spec.options.fast, (el) =>
			el.child(gridColumn(this.fastModeToggle(t), launchArgumentColumns.fast)),
		);
}
```

The compiler validates the fixed object and imported native function types. The delivered module still contains the four-entry object and one property lookup per column. Static native component selection and actions remain direct calls. There is no runtime walk of a UI tree. This candidate illustrates the authoring contract. The current four calls are cheaper to maintain.

### Bounded source generation

The AOT trial authored four records containing the option key, view method, span and optional minimum width. The option keys and member names were constrained by types derived from `SPECS.claude.options` and the actual class returned by `createAgentConfigClass`. A scratch emitter validated unique options, ownership and positive integral spans and lowered the records to these calls. The provider slot keeps its responsive argument. The emitter represents the Fast condition with the actual existing native `.when` operation.

```ts
const columns = [
  { option: "provider", field: "providerRow", span: 2, minWidthPx: 48 },
  { option: "model", field: "modelSelectionField", span: 6 },
  { option: "effort", field: "effortRadioGroup", span: 3, minWidthPx: 78 },
  { option: "fast", field: "fastModeToggle", span: 1, minWidthPx: 30 },
] as const satisfies readonly Column[];
```

```ts
launchArgumentsForm(t: ThemeTokens): Element {
	return h_flex()
		.w_full()
		.min_w(0)
		.mx(6)
		.gap(10)
		.items_start()
		.child(gridColumn(this.providerRow(t, true), 2, 48))
		.child(gridColumn(this.modelSelectionField(t), 6))
		.child(gridColumn(this.effortRadioGroup(t), 3, 78))
		.when(this.spec.options.fast, (el) => el.child(gridColumn(this.fastModeToggle(t), 1, 30)));
}
```

The emitter took a pristine `agent-config-view.ts` and a different scratch output path. It found exactly one method span and replaced it in the TypeScript copy. The generated view source matched the pristine file byte for byte. Put the generated view at the registered path in the detached checkout and pack both original entry points. The complete flyout module starts with the same ordinary Herdr exports and imports after pack.

```js
import { createAgentConfigClass } from "./agent-config-view.js";
import { View } from "gpui-kit";
var native_agent_launch_options_default = createAgentConfigClass(View);
export { native_agent_launch_options_default as default };
```

No generator or declaration module is imported by either delivered mod. The experiment deliberately bounded the transformation to one method. It did not implement a general extension grammar or a secure emitter for arbitrary input. An extensible registry and inherited templates would require cycle tracking, bounded expansion, diagnostics and additional parity cases. Normal typed extension composition needs existing native functions, the TypeScript compiler and the existing import cycle check.

### Types, static validation and discovery

A standalone copy of the pinned type-check configuration rejected a nonexistent derived option key and a nonnumeric span with TS2322. It rejected an object passed as a native child and a string parameter in a native click handler with TS2345. The same probe accepted `{ ui: { rows: [["missing"]] } }` against the current broad `Pick<AgentSpec, "ui">`. This is a concrete reason to strengthen the canonical per-agent contract. It is not evidence that TypeScript detects ID collisions or all invalid runtime states.

Use `vpx src/tooling/ui.ts find button` to find current controls, `where agent-launch-options--fast-mode-toggle` to trace the canonical ID, `config find fast` to list static definitions and settings, and `pages` for entry context. The `outline orca-agent-launch-options` probe found the native entry but missed `launchArgumentsForm`. The `where` command attributed the Fast toggle to its shared owner. `find launchArgumentColumns` discovered typed objects in the current component directory. `sourceTreeComponents` searches hard-coded owner directories. Moving the same exported object from `src/components/agent-launch/` to `src/declarative-ui/definitions/` made it disappear from `find` while the architecture check still passed. A new owner would need explicit additions to both policy and discovery before a move. `tree --map` returned OCR and geometry from the live app. OCR documents visible text, not identity or event dispatch.

The preview trial used `test/stubs/gpui-recording.ts` and the existing agent view fixture. The recorder stores node kind, arguments and ordered native calls. Under a test runtime, it captures handler registrations before serializing functions as `"fn"`. A new controlled test captured seven states using the real render path, including live catalogs with reordered models, enabled and disabled Fast, Settings IDs and a spec without Fast. It invoked recorded click and key handlers independently. The test verified a settings write, stable row IDs, the nested visibility action's propagation stop without model selection, model selection and Escape's exact close and stop order. It compared the structured render trees, ordered event registrations and action traces. The comparator zeroed only `catalog.claude.checkedAt` in the serialized test writes, since the underlying fixture computes that time on import. Baseline, direct and AOT recordings then matched.

Use the same recorder output as the input to #60's preview. Keep native appearance and interaction checks independent. The current baseline does not have the proposed complete `vp run ui:preview` catalog.

### Vite+ tasks and mod-local delivery

A separate Vite+ sandbox used `run.tasks` with explicit `dependsOn` links. A separate source check wrote a trace before pack. In `pack.hooks["build:prepare"]`, tsdown wrote a static declaration to scratch. A pack plugin used `resolveId` and `load` to read it as a virtual TypeScript module. The verification task asserted a host-only ESM import and no virtual or scratch import. The order was observed as follows.

```text
source-check
build:prepare
build:before
plugin:load
build:done
onSuccess
verify-candidate
```

`UI62_FAIL=1 vp run probe:verify` failed the source-check command and recorded only `source-check`. Pack and verification did not run. `onSuccess` ran after pack but before the independent verifier. Consequently, promotion belongs downstream of verification. Leave task caching disabled unless the task declares and verifies all inputs and output restoration. There was no alternative project pipeline. [Vite+ Pack](https://viteplus.dev/guide/pack) · [Vite+ Run](https://viteplus.dev/guide/run)

The current `unbundle: true` pack retains mod-local helpers. `packModLocalImportsPlugin` uses the manifest and source paths to map imports to mod-local copies. Both changed copies in the direct trial used existing manifest paths. The checked-in delivery initially failed the byte-consistency check for those two copies. Running the existing `build-orca-ui.ts` generation on the detached checkout brought them into sync. It reported two of 521 managed files written. The candidate then passed the original gates.

The current pack delivery writes before verification. A failure probe called `writeAndVerifyDelivery` with a previous-output marker and a copied mod containing `export {`. Its syntax check failed after it had removed the prior output and installed the invalid file in the temporary delivery folder. This was a disposable directory. The legacy command is suitable for rebuilding scratch, and the #60 verified promotion contract is a prerequisite for safe rollout and rollback.

A second scratch Vite+ pack used two independent config entries, one compiler build per mod, `platform: "neutral"`, and `deps.neverBundle` for the actual host specifiers. Each produced one `main.js`. The flyout output was 109,350 bytes and the Settings output was 285,540 bytes. Only `gpui-kit`, `gpui-base` and `herdr` remained as imports, and `herdr-app check` passed on both independent entries. This verified independent native bundling as an implementation option. The #60 all-mod inventory, host asset allowlist, distribution promotion and previous-release behavior still need the production delivery work.

### json-render reuse

In a separate temporary package, install `@json-render/codegen@0.23.2` with `npm install --ignore-scripts --save-exact`. Its graph contained `@json-render/core@0.23.2` and `zod@4.6.7`. A two-node `Spec` with a root `NativeRow`, child `FastToggle`, state reference and action returned both component names, `values.fast`, and `toggleFast` from the collector functions. `serializeProps` emitted JSX-oriented attributes. A missing child was ignored by traversal and a self-cycle eventually raised a `RangeError`. The library supplies traversal and collection. A GPUI backend would still own TypeScript bindings, slots, validation, cycle detection, code emission and all native behavior constraints. That additional representation did not simplify the trial. The Vercel UI SDK is a behavior and component design reference. Neither package is in the application or build dependency graph. [json-render codegen package](https://github.com/vercel-labs/json-render/blob/main/packages/codegen/README.md) · [Vercel UI SDK](https://github.com/vercel-labs/ui)

## Verification and comparison

Use the following commands from the repository at the baseline. Build candidates in detached worktrees. Save the verified delivery before replacing any source. The local Vite+ binary resolves the installed coverage provider. The global `vp test --coverage` attempt failed to resolve it from the Homebrew installation.

| Command                                                                                                                                           | Result                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vp install --frozen-lockfile`                                                                                                                    | Passed. No dependency or lockfile change.                                                                                                                                                                                                |
| `vp check` and `vp lint src test --type-aware --type-check --max-warnings 0`                                                                      | Passed on the baseline, direct and AOT sources.                                                                                                                                                                                          |
| `vpx src/tooling/check-config.ts`, `vp run check:ui-ids`, `vp run check:architecture`, `vp run check:herdr-types`                                 | Baseline and AOT passed all four. Direct passed config, strict UI IDs and architecture. The candidate uses the same pinned host type snapshot.                                                                                           |
| `node_modules/.bin/vp test run test --coverage`                                                                                                   | Baseline 258 files and 1,785 tests. Direct and AOT 258 files and 1,786 tests each, including the recording and action parity case. Use fresh `HOME`, `HERDR_APP_HOME` and the CI stand-in for the one status bar CLI call.               |
| `node_modules/.bin/vp test run test/components/agent-launch test/services/agent-launch test/primitives/select.test.ts`                            | Both candidates passed 184 tests across 19 files.                                                                                                                                                                                        |
| `python3 -m unittest discover -s ui-snapshot -p 'test_*.py'`                                                                                      | Passed all 34 observer tests.                                                                                                                                                                                                            |
| `python3 -I scripts/litellm-remote-health-test.py`, `python3 -I scripts/litellm-quickstart-test.py`, `python3 -I scripts/benchmark-pages-test.py` | Passed the local CI checks. The benchmark-pages test checks tooling behavior. No performance benchmark ran.                                                                                                                              |
| `vp pack`, `vpx src/tooling/build-orca-ui.ts --check --out .`, `vp run pack:delivery`, `vpx src/tooling/verify-output.ts --delivery`              | Passed using the original gates, after scratch regeneration of the direct candidate. Both candidates passed export and runtime contract verification over actual delivery files. The packer reported baseline host imports as externals. |
| `diff -qr` on consecutive direct delivery builds                                                                                                  | Passed for paths and bytes. Each pack run also checked delivery file modes against the source. The baseline-versus-candidate digest comparison covered relative paths, mode bits, bytes and totals.                                      |
| `herdr-app check <isolated mod folder>`                                                                                                           | Pinned QuickJS host loaded all 24 baseline mods and both affected mods from each candidate. See the scope and native observer results below.                                                                                             |

Compare the same eleven-file source and test slice in each candidate. The slice contains the shared view, native flyout entry, model list and model selection item, option toggles, AgentSpec, select primitive, model-selection composable, launch service, original behavior test and render-golden test. It includes 1,329 unchanged lines across nine files. Counts are newline counts from `wc -l`. The experimental parity test adds 86 lines to the existing behavior file. AOT counts the pristine view template plus the new declaration and emitter. Pack inputs and outputs generated from the template count once as maintained source. The separate tsdown and json-render probes do not belong to the application candidate.

| Metric                                                         |  Baseline |    Direct |                                   AOT |
| -------------------------------------------------------------- | --------: | --------: | ------------------------------------: |
| Maintained implementation and test files in slice              |        11 |        11 |                                    13 |
| Maintained source and test lines                               |     3,703 |     3,806 |                                 3,857 |
| New architectural layer for the pilot                          |         0 |         0 |            1 build-time emitter stage |
| Files involved in authoring and verifying four-column metadata |         1 |         1 | 3, including the template and emitter |
| Delivered flyout entry bytes                                   |       293 |       293 |                                   293 |
| Delivered `agent-config-view.js` per mod                       |    45,391 |    45,678 |                                45,391 |
| Delivered flyout mod bytes                                     |   186,655 |   186,942 |                               186,655 |
| Delivered Settings mod bytes                                   |   342,959 |   343,246 |                               342,959 |
| Entire delivery files                                          |       756 |       756 |                                   756 |
| Entire delivery bytes                                          | 1,834,315 | 1,834,889 |                             1,834,315 |
| New production dependencies                                    |         0 |         0 |                                     0 |

The file-read row counts the authoring and lowering files by inspection. It is a structural proxy for a representative agent task. No model-token, tool-call, latency, render-throughput, or comprehension-time results were measured. The candidates did not remove rendering code or behavior coverage from this slice. Direct adds a small bundle-local object. AOT has byte-identical runtime output. The two direct changes are `mods/orca-agent-launch-options/agent-config-view.js` and `mods/orca-agent-settings/agent-config-view.js`, each SHA-256 `6abce344b4105fcb9de6020b803db3a9cb1dc9c499d8ba66e0c815d9777f3802`. The corresponding baseline and AOT digest is `d8801bb6a6ee52f0f913e625ebcfd527318ba5f961aeb8c92b9c801b7132269c`. To compare inventories, compute a sorted map of relative path, byte count, permission mode and SHA-256 per file from each clean delivery. The baseline native check had already created `gpui-kit.d.ts` and `jsconfig.json` files in its scratch copy. The comparison excluded those two host-generated names and matched the independently verified 756-file inventory.

A separate extension trial extracted the two identical click and disabled-opacity chains in `option-toggles.ts` into a shared typed `applyToggleInteraction` function. Both controls retained their own role, label, child and ID. `vp lint` passed and the two targeted files passed 33 tests. The baseline recording and action trace matched. The file grew from 85 to 90 lines. Keep the existing renderer until an additional consumer or a concrete maintenance problem justifies the shared function.

A separate test consolidation trial evaluated `test.each` for the enabled and disabled Fast button. It preserved the boolean variant and distinct-ID nested actions tests and added exact per-variant label and opacity assertions. It reduced the test file from 154 to 143 lines. All four tests passed. Changing the Fast label inside the existing renderer failed both Fast cases and left the other two passing. Preserve independently authored expectations in any migration and keep separate behavior tests for propagation and lifecycle.

## Native observation and remaining acceptance

The repository observer command was attempted on the exact baseline payload in an isolated home.

```sh
python3 ui-snapshot/capture.py --local --target "$baseline_snapshot" --out "$observer_output" \
  --case "Agent config: dismiss local configuration preview"
```

It stopped before interaction. `layout.show --id panel` returned 1. The app reported no node named `panel`. Recovery also used obsolete `layout.select --stack main --child terminals`. Keep that failure open in the native acceptance route. The official observer result does not establish whether the candidate changed native interaction.

A focused comparison used copies of each verified payload. It reused `snapshot_env`, the safe task fixture, startup seeding and cleanup from `capture.py`. It compiled the repository's Swift OCR and guarded input tools. It started Herdr 0.1.18 with a distinct temporary `HERDR_APP_HOME`, seeded a fresh Claude model cache, and used `space.new` and `mod.open` to reach the same flyout. Each copy rendered the harness heading, Pilot Opus, Pilot Haiku, Low, High and Launch terminal in a real Herdr screenshot with no status error. The native check used a 1,280 × 821 point window. It measured the window bounds against screenshot size before sending input. The focused clicks wrote the Fast preset in the isolated app home. Escape and outside-click outcomes depended on the selected fixture and input targeting, as recorded below.

- The first focused baseline attempt rendered the flyout. It also ran a default background reset task in the isolated home before the fixture disabled it. The task exited without an authenticated agent. Subsequent attempts seed the repository's disabled task fixture before launch.
- The input helper rejected multiple clicks when the system accessibility hit test did not resolve to the isolated window. It also rejected an Escape attempt when the user's existing Herdr instance regained foreground focus. A retry refocused the isolated PID and retained all input guards.
- The `Fast: off` AX press found no actionable matching element in the baseline or candidates. Mouse click and persisted state are the applicable observed evidence in this setup. Accessibility activation remains pending.
- After a retry, the baseline and AOT flyouts each accepted a coordinate-calibrated Fast click, saved `preset.fast = true`, and dismissed via Escape. The direct candidate accepted Fast and dismissed by outside click in both focused runs. Escape left the direct overlay open in those runs. The before screenshots of the AOT and direct retry matched byte for byte. The baseline retry differed with tooltip visibility. All three after screenshots had SHA-256 `678902c4ffed510719963383fa86f8f96848eaa0a3b6364348665cb8adeb3529`.
- A final attempt to run the same dismissal assertions on all three reached the screenshots and then stopped at the input guard. macOS reported `loginwindow` as the foreground process. The direct Escape and baseline outside-click comparison stays incomplete.

These are focused observations of the flyout only. The embedded Settings native interaction, multiple native themes and sizes, keyboard focus handoff and the designated macOS E2E scenario remain pending. The model reorder, nested model visibility, disabled action and exact argv effects have recorder or existing logic test evidence. The native import check confirms the host loads and initializes modules. It cannot replace real acceptance for interactions.

## Issue coverage

| Proposal requirement                                                             | Research result                                                                                                                                                                                                | Implementation contract      |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Canonical TypeScript, native/extension composition, no per-view compiler changes | Direct composition type-checked and packed real native calls. The directory move lost discovery without a policy change.                                                                                       | T0032, T0033, T0036, T0037   |
| Props, slots, actions, invalid references, stable IDs and cycles                 | The negative type probe separated native signatures and per-agent reference gaps. Cross-file IDs and cycles belong to repository checks. The json-render trial showed the cost of adding an expansion grammar. | T0032, T0033                 |
| Dynamic state and native lifecycle                                               | Recorded parity covered native calls, model IDs, nested action order and persisted effects. The real host exercised Fast and dismissal with the limitations above.                                             | T0033, T0034, T0038          |
| Reproducible Vite+ output, verified host payload and no development dependencies | Legacy output gates passed after generation. Independent pack worked for both mods. The legacy failure probe established the need for #60 candidate promotion.                                                 | T0031, T0034                 |
| Source discovery and recorded preview                                            | Existing discovery located the ID and authoring object. The recorded render path supplied structural, action and state evidence for the future gallery.                                                        | T0036                        |
| Retire repetitive implementation and tests only after equivalent coverage        | The pilot source costs increased. The parameterized test saved 11 lines and caught a controlled fault. Retain other cases and native acceptance.                                                               | T0033, T0035, T0037, T0038   |
| Maintainability, compatibility and reversible rollout                            | Measured source and output delta, stable runtime bindings, and both retained and rejected alternatives. Production rollback and settings survival require a rehearsal.                                         | T0031, T0034, Epic exit gate |

## Execute the Epic

1. Open the Epic entry and confirm its Source branch exists from current `develop`. Verify the #60 relocation and tooling names before selecting an overlapping Task. Run the existing Epic report against this Epic. The repository-wide report on this baseline rejects the historical `2026-11-30-ai-first-architecture/audits/` directory. The scoped report validated this Epic's eight Todo Tasks, 25 unchecked BDD Points and disjoint independent write scopes. Begin with T0031 and record the exact production source, prior verified payload and native eligibility.
2. Read each Task's Batch Read group together. Validate canonical keys and bindings with signed-off negative cases. Use the existing native entry and test fixture owners. Keep generated comparison files in an isolated workspace.
3. Establish the pilot's reference trace before changing the rendering. Choose a cohesive repeated group. Preserve distinct IDs and actions. Drop geometry-only changes when they increase maintenance and leave no reusable behavior improvement.
4. Verify a production candidate twice through the canonical delivery pipeline. Compare mod-local paths, exact bytes and modes, then load the verified payload in the pinned host. Exercise applicable native cases and rehearse rollback with representative user-owned settings. Keep a new payload out of rollout while required evidence is missing.
5. Retire equivalent repeated tests and wrappers only after their replacement assertions catch a controlled fault. Then release the independent work on discovery and preview, repeated header and Welcome controls, and File Explorer. Keep each worktree within its Task's write scope. Integrate in order on the latest Source and rerun the final integrated acceptance.
