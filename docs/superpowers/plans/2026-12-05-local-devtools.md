# Local DevTools Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace picker-dependent and simulated UI debugging with an opt-in local observability workflow for the Herdr desktop app.

**Architecture:** Reuse the static UI index, isolate profiling/debug builds, and add a bounded recorder plus offline report/query command. Resolve standard Lucide assets from the pinned icon package and remove the fake-host preview workflow.

**Tech Stack:** TypeScript/TSX, pinned Vite+ 1.9.0, Herdr host APIs, `lucide-static` 1.74.0.

**Spec:** `docs/superpowers/specs/2026-12-05-local-devtools-design.md`

## Global Constraints

- Source edits stay on `develop`; generated runtime and distribution files stay out of source commits.
- Production remains the default build profile and must omit recorder imports/calls.
- `vp run build` is production by default; profiling/debug outputs stay under `.vite/<profile>/dist`.
- `vp run apply` installs production output; profile apply commands use the matching profile output.
- Preserve host contracts, semantic UI IDs, event order, cancellation and cleanup.
- Runtime collection is local, opt-in, bounded and allowlisted.
- Native runtime and performance claims require real Herdr evidence; otherwise mark `NOT RUN`.

## Review Focus

- Unknown or absent build profile: default to production or fail clearly; never select debug implicitly.
- Stale and concurrent profile outputs: cannot enter normal `dist/` delivery.
- Full recorder buffer or export failure: app behavior remains unchanged and dropped events are countable.
- Multiple views or runtimes: identities cannot be merged or overwritten accidentally.
- Custom/brand SVGs: remain visually correct when standard Lucide files are removed.

---

### Task 1: Audit and simplify Vite+ developer workflows

**Files:** `vite.config.ts`, `README.md`, `.github/workflows/ci.yml`, `src/vite-plus/tasks/deploy/**`, `src/vite-plus/tasks/preview/**`, `src/test/vite-plus/**`.

- [x] Inventory task callers, task cache inputs/outputs, and CI dependencies.
- [x] Remove the fake-host preview task and its gallery/renderer only after static discovery/reporting covers its source-navigation use.
- [x] Rename the local artifact operation to `build`; keep installation in `apply`.
- [x] Keep source gates in CI instead of repeating them inside each local build.
- [x] Remove task-cache and dry-run plan artifacts when no cacheable Vite task consumes them.

### Task 2: Add profile-isolated build and observation contracts

**Files:** `vite.config.ts`, `src/vite-plus/tasks/**`, `src/observability/contracts.ts`, `src/observability/recorder.ts`.

- [x] Define the event/recording schema, explicit units, build identity, runtime identity, sequence, outcome and bounded capacity.
- [x] Resolve `ORCA_BUILD_PROFILE=production|profiling|debug`; default production and reject invalid values.
- [x] Separate profile output paths from production delivery paths.
- [x] Add View lifecycle, JSX component-call, direct Context invalidation-request, `Context.spawn` task, imported `herdr.exec`/`herdr.run`, named store/user action, and agent-settings storage instrumentation; keep it compile-time profile gated.
- [x] Link the Agent Settings enabled action to its task, persistence and invalidation with a generated trace ID; include its owner View renders as noncausal context.
- [x] Verify production bundles contain no recorder symbol or call with minification enabled.

### Task 3: Add picker-free recording query/report

**Files:** `src/vite-plus/tasks/discovery/**`, `README.md`.

- [x] Accept a recording file and support JSON output plus human-readable summary.
- [x] Filter by trace ID and show same-instance owner View renders without claiming causal attribution.
- [x] Validate schema/build identity at the CLI boundary and report unsupported event coverage honestly.
- [x] Resolve event symbol and semantic UI IDs to source locations using the existing index.
- [x] Report per-kind counts, duration median/p95/max, chronological event samples and slowest calls without inferring causal links.
- [x] Document how to record, export, query and disable local recordings.

### Task 4: Resolve standard SVG assets from the icon package

**Files:** `src/vite-plus/tasks/deploy/static-assets.ts`, `src/config/definitions/product-assets.ts`, `src/assets/*.svg`, `src/test/vite-plus/static-assets.test.ts`.

- [x] Resolve exact and `--surface`-suffixed standard icon names from `lucide-static`.
- [x] Remove only tracked SVGs whose visual identity matches a library icon; preserve custom/provider artwork.
- [x] Verify every declared product asset still resolves to one delivered file.
- [x] Build and inspect the exact candidate asset paths before accepting deletion.

### Task 5: Verify delivery boundaries and report gaps

**Files:** `vite.config.ts`, `src/vite-plus/tasks/deploy/**`, `docs/distribution.md` if necessary.

- [x] Run applicable source lint/type, config, UI ID, architecture, asset, bundle and delivery checks.
- [x] Confirm profile artifacts are absent from normal distribution output.
- [x] Inspect the built bundles and generated manifests directly.
- [x] Validate built mods with `herdr-app check` when the host CLI is available; CI must not require a local desktop app installation.
- [x] Record native runtime acceptance and native performance checks as `NOT RUN` unless executed in Herdr.

### Task 6: Add compiler source symbols to the native JSX runtime

**Files:** `tsconfig.devtools.json`, `vite.config.ts`, `src/ui/runtime/jsx-dev-runtime.ts`, `src/ui/**/*.tsx`, `src/observability/**`, `src/vite-plus/tasks/discovery/**`.

- [x] Keep TSX lowering on the native JSX runtime; do not introduce DOM or React dependencies.
- [x] Use extensionless imports for TypeScript source modules and `@/` for new cross-directory paths under `src/`.
- [x] Emit build-local file/line/column symbols for JSX calls in debug/profiling bundles.
- [x] Preserve View role IDs and runtime View instance IDs as distinct recording fields.
- [x] Link each component call event to its owning View role and runtime instance for report grouping.
- [x] Require explicit stable domain IDs for repeated controls; do not derive native IDs from array position or source location.
- [ ] Add an `app.tsx` root. Herdr currently mounts each role as an independent View, so no single complete app tree exists to express.
- [ ] Generate discovery metadata from the compiler only after fluent `.ts` UI IDs and dynamic identity sites are covered.
- [ ] Remove UI-ID/discovery checks only when generated metadata preserves their current external contracts.
