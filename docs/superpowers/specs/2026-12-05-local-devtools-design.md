# Local DevTools Design

## Intent

Give maintainers a picker-free way to find UI source, inspect local recordings, and debug the Herdr desktop app. Keep runtime observation local and opt-in. Reuse the existing semantic UI index and pinned Vite+ build rather than adding a second toolchain.

## Goals

- Add a profiling/debug build profile with isolated output and build identity.
- Provide a bounded, versioned observation recording and a deterministic local query/report command.
- Keep production free of runtime recording code and keep debug builds out of normal distribution.
- Replace the fake-host SVG preview workflow with source/ID inspection and recordings.
- Source standard Lucide SVGs from the already-pinned `lucide-static` package instead of tracking duplicate glyph files.
- Keep UI implementation in TS/TSX using the existing native JSX runtime and Herdr host APIs.
- Make `build` the production artifact command and `apply` the local install command.
- Separate production, profiling and debug build outputs so local debugging cannot change release artifacts.
- Audit Vite+ wrappers and remove only workflows that duplicate CI or have no current consumer.

## Non-goals

- No DOM, React, VDOM, reactive engine, remote telemetry, or external database.
- No compiler-generated UI IDs until source migration and dynamic identity rules can preserve Herdr contracts.
- No native GPU/layout/paint metrics without a verified host API.
- No interactive component picker. Source navigation uses semantic IDs and source locations.
- No inaccurate substitutions for custom provider branding or application-specific artwork.

## Constraints

- `develop` is the source branch; `dist/` and generated runtime files remain untracked.
- `vp run build` produces production output by default; profile outputs stay outside `dist/`.
- `vp run apply` copies the selected built output into the live app home; it does not compile source.
- Build profile defaults to production and rejects unknown values.
- Production output must contain no recorder imports or injected calls, independent of minification.
- QuickJS compatibility is verified against built mod artifacts with the Herdr host check where the local host is available.
- Runtime event payloads are allowlisted, bounded, and contain no prompts, tokens, terminal output, raw CLI arguments, or arbitrary state.
- The installed Herdr declaration snapshot is not proof of runtime behavior. Any unsupported host lifecycle, clock, transport, or persistence detail remains explicitly unverified.

## Approaches

1. Keep `ui-preview` and add profiling beside it. This preserves a simulated renderer but leaves two overlapping developer workflows and does not replace the picker-based handoff.
2. Reuse `discovery` as the source index, replace simulated preview with a recording query/report command, and keep the renderer out of the runtime. This is the selected approach because it uses the existing semantic IDs and avoids presenting a fake host tree as live state.
3. Build a native interactive inspector immediately. This would require verified host transport and runtime ownership contracts that are not established by the local type declarations, so it is deferred.

## Architecture

Nuxt separates `dev`, `build` and `preview`: `nuxt dev` runs the HMR development server; `nuxt build` creates production output and sets `NODE_ENV=production`; `nuxt preview` runs that built output locally. Its build `--profile` option produces build CPU/performance reports, distinct from enabling application runtime instrumentation. This repo follows the same command intent: `vp run build` always creates production output; `build:debug` and `build:profiling` create explicit, isolated instrumented variants. It has no Vite dev server or HMR bridge into Herdr, so there is no `dev` command pretending to offer that workflow. The build profile is a compile-time choice, separate from `NODE_ENV` and app runtime settings. See the [Nuxt dev command](https://nuxt.com/docs/4.x/api/commands/dev), [Nuxt build command](https://nuxt.com/docs/4.x/api/commands/build), [Nuxt preview command](https://nuxt.com/docs/4.x/api/commands/preview), and [Nuxt configuration](https://nuxt.com/docs/4.x/api/nuxt-config#devtools).

`build` packs, assembles and verifies the install inventory. It does not install the output. `apply` uses the production `dist/`; profile-specific apply tasks use their matching `.vite/<profile>/dist`. Applying synchronizes generated files, removes retired Orca-owned mod paths from the former multi-mod layout, and preserves user-edited settings, keys and programs. `remove-live` stays a separate explicit uninstall operation. Source lint, type, config, architecture and test gates remain in CI instead of being repeated by every local build.

The build profile is resolved once in `vite.config.ts`. Production output is `dist/`; profiling and debug outputs use isolated roots and include a build identity. The runtime recorder owns a bounded event ring and a versioned event schema. Debug profiles observe the consolidated View lifecycle, direct `Context.notify()` request callsites, `Context.spawn` task creation/start/completion/error, direct Task cancellation requests, imported `herdr.exec` and `herdr.run` calls, named workspace option actions, the Agent Settings enabled-toggle user action, agent-settings storage reads/writes, and TSX component render calls. Compiler-emitted TSX metadata supplies component file/line/column symbols. Event targets distinguish host role IDs, View runtime instance IDs, component symbols/call IDs, task IDs and source callsites, action/API/storage boundaries, plus trace IDs where explicit propagation is available. Component calls and user actions carry their owning View role and runtime instance. The local Vite+ report links those identities back to the current build sources and summarizes observed duration distributions. A trace query can show renders from the action's same View instance, but it labels them as context rather than causal results.

TypeScript imports that resolve to source modules omit the file extension. New cross-directory imports under `src/` use the `@/` root alias. `tsconfig.json` supplies the mapping to `vpx` and type-aware tooling; Vite's `resolve.alias` supplies the same mapping to `vp pack`. The delivered mod bundles resolve local TypeScript modules before they reach the QuickJS host. Explicit extensions remain only for actual JavaScript modules and virtual test fixtures.

The current Vite+ CLI has `vp dev`, `vp build`, `vp pack`, and task execution through `vp run`; it has no `vp compile` command. This repo's Herdr mods use `vp pack` through `vp run build`. OXC lowers UI TSX through the automatic JSX runtime. The native JSX runtime maps a small typed set of lowercase tags such as `div`, `span`, and `button` directly to GPUI builders/components; it does not create DOM elements or a virtual tree. `app.tsx` uses a separate host-free JSX runtime to produce Herdr layout nodes for JSON serialization. This supports web-style component composition in a desktop app without adding browser semantics or React reconciliation.

`src/ui` currently has 160 TypeScript UI files and 4 TSX files. Supported lowercase UI tags are native adapters with explicit prop mappings; unsupported HTML attributes and browser behavior are not implied. The host still owns lifecycle boundaries through independent `View` classes selected by role. JSX composes native function components inside a View; `app.tsx` describes Herdr's declarative layout/role registry, not one mounted GPUI View. Keep the existing role registry until Herdr exposes a single root tree contract.

The pinned `vp pack` exposes `tsdown`/Rolldown's transform hook with Oxc AST and MagicString support (verified against local Vite+ 1.9.0); `vpx` itself only lowers JSX into runtime calls and does not run bundler plugins. Profiling/debug builds use AST transforms for direct `Context.notify()` and `Context.spawn()` calls through local context identifiers, imported Herdr command functions, and direct `.cancel()` calls whose runtime values are tracked spawned Tasks. The transforms preserve the original receiver, optional chaining, return value, thrown errors and Promise identity. They do not inspect command arguments or results. Production prunes recorder branches and does not inject compiler wrappers. The `react-jsxdev` tsconfig independently asks the existing TSX transform to embed static source locations, and the dev JSX runtime records those component callsites. These source symbols are build-local and do not become native element IDs. A callsite can run many times for repeated rows; without reconciliation and stable data keys the compiler cannot infer a persistent runtime identity. Keep explicit UI IDs, dynamic domain identity prefixes, discovery, and the UI-ID check for current host controls and fluent `.ts` builders.

Coverage is intentionally limited to `herdr.exec`/`herdr.run` and `Context.spawn`; other host APIs and periodic timer callbacks are not instrumented. Task cancellation is a request observed only when the spawned Task value is tracked; there is no confirmed canceled/done result when the callback never starts. No runtime state projection is recorded. The report can show renders from a user action's owning View instance, but does not infer that a notify request caused a later View update/render. Those gaps stay visible rather than being filled from timestamp proximity.

| Desired change                                | Feasible in the current toolchain                                                                                    | Required boundary                                                                                                                            |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Write UI composition with HTML-style tags     | Yes. OXC lowers TSX to the automatic runtime; `div`, `span`, and `button` map to immediate `NativeElement` builders. | Keep a typed tag/prop map; there is no DOM, CSS engine, browser event system, or reconciliation layer.                                       |
| Express the Herdr layout in `app.tsx` as tags | Yes. `vpx` uses a host-free layout JSX runtime and serializes its `LayoutNode` result to Herdr's JSON schema.        | This remains a layout/role registry; Herdr independently mounts each role's `View`.                                                          |
| Record a JSX source symbol                    | Yes. The existing `react-jsxdev` transform emits file/line/column metadata used by debug/profiling builds.           | It identifies a TSX callsite, not a persistent component instance or native element.                                                         |
| Generate stable native IDs for JSX controls   | Not safely for every callsite.                                                                                       | Preserve explicit IDs used by host interactions, accessibility, discovery and dynamic control prefixes.                                      |
| Generate IDs for repeated model/provider rows | Not without a stable key from app data.                                                                              | Array positions, render order and object stringification are not durable identities. Keep domain-keyed UI IDs.                               |
| Remove `ui-ids`, discovery and UI-ID checks   | No, not with the current mixed TS/TSX UI.                                                                            | Convert the fluent `.ts` UI and prove generated metadata preserves existing host contracts before removing any check.                        |
| Remove all diagnostics and checks             | Partly. AST, asset, manifest and import checks can run during the build.                                             | QuickJS compatibility needs an actual host check; Vite syntax lowering alone cannot prove host APIs, app data contracts or runtime behavior. |

The existing `src/config/definitions/product-assets.ts` names remain the stable Herdr asset contract. `static-assets.ts` resolves exact and region-suffixed Lucide glyph names to `lucide-static`; custom artwork remains source-owned until a compatible library is identified.

## Verification limits

Run repository type/lint/config/build and delivery checks. Do not claim native runtime compatibility or performance without running the app in Herdr; native acceptance is retired by `AGENTS.md` and will be recorded as `NOT RUN`. No performance budget is asserted until measured on the real host.
