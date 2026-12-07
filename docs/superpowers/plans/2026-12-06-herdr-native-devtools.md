# Herdr Native DevTools Implementation Plan

> Use the existing execution workflow task by task. The primary agent continues through Task 4 and reports Task 2's measured coverage with the finished result.

**Goal.** Deliver a debug-only, source-linked snapshot of an observed Orca render and a non-modal inspector that navigates between JSX occurrences, native builders and recorder events.

**Architecture.** Capture the return identity of successful JSX calls and the proven attachments between app-owned Herdr builders during one render. Keep JSX and native records separate and share immutable snapshots within the existing Orca core module.

**Stack.** TypeScript, Vite+, Oxc/Rolldown, Herdr 0.1.20, gpui-kit/gpui-base, and Vitest via `node_modules/.bin/vp`. [Design and host constraints](../specs/2026-12-06-herdr-native-devtools-design.md)

## Global constraints

- Production uses the normal entry. Profiling keeps its existing recorder. Only debug includes the new snapshot, pointer instrumentation and eventual inspector.
- Bound all observations. Publish only root-reachable records from successful synchronous renders. Retain no builder, context or callback in a published snapshot.
- Allow only known repo-relative source locations, allowlisted kinds, local numeric IDs, approved static IDs or exported ID prefixes, finite bounds and existing recorder metadata. Exclude props, state, text, labels, dynamic ID suffixes, absolute paths, pointer history and terminal content.
- Preserve return identity, exceptions, evaluation order, event propagation and application actions. Use pinned native APIs and same-bundle memory. Keep the production delivery contract, `@/` source imports and repository's no-code-comments rule.

## Review focus

Task 1 covers failed, superseded and closed renders. Task 2 covers repeated instances, wrappers sharing a result, reachability, missing links and private values. Task 3 covers ambiguous selection and stale geometry. Tasks 2 and 4 prove profile isolation against built artifacts.

## Existing tooling and asset audit

- The prior local-tooling plan already split artifact creation (`build`) from live installation (`apply`), removed the fake-host preview, and resolved standard Lucide glyphs from pinned `lucide-static`. There is no `vp run deploy` task to retain.
- Keep `discovery`: it maps source ownership, tests, IDs, config and recorded traces. The app inspector observes only live JSX/builder evidence and does not replace those source-impact queries.
- Keep `check:architecture`, `check:config` and `check:ui-ids`: CI invokes the first three, and this implementation does not synthesize stable Herdr IDs for every control or fluent `.ts` builder. Keep `check:herdr-types` for the pinned host surface.
- Keep profile-specific build/apply commands because their artifacts and manifests differ. Keep `remove-live` as the explicit uninstall command. `benchmark:git-status` is a separate opt-in measurement task, outside routine CI.
- Remaining source SVGs are custom/provider artwork and application/window-specific shapes without a verified equivalent in `lucide-static`; the DevTools UI adds no image asset. Preserve the existing product asset paths.

## Task 1. Bounded builder-tree collector

**Files**

- `src/observability/component-tree.ts`
- `src/test/observability/component-tree.test.ts`

**Contract.** Capture recognized builders by weak object identity, assign render-local node IDs, and record proven child edges. Publish immutable snapshots rooted at the actual returned view. Keep prior snapshots on failure, drop closed views and expose capacity losses.

- [x] Test reachable publication, repeated callsites, disconnected builders, render failure/replacement/close, capacity, invalid bounds and adversarial values.
- [x] Run the focused tests before implementation and verify the missing collector fails.
- [x] Implement synchronous render capture, sanitization and immutable publication.
- [x] Run focused collector tests and the repository check.

## Task 2. Debug-only instrumentation and coverage review

**Files**

- `src/vite-plus/config/instrumentation.ts` and `vite.config.ts` select and transform debug builds.
- `src/ui/runtime/native-orca-observed.ts`, `src/ui/runtime/native-orca-debug.ts` and `src/ui/runtime/jsx-dev-runtime.ts` own the view lifecycle, native callbacks and JSX returns.
- `src/observability/component-tree.ts` owns the separate JSX records, local identity, bounds and limits.
- `src/test/vite-plus/invalidation-instrumentation.test.ts`, `src/test/ui/runtime/component-tree.test.ts` and `src/test/observability/component-tree.test.ts` exercise these boundaries.

**Interfaces and proof**

- Capture factory provenance in `nodes`. Its `kind`, `sourceId` and `childIds` describe the native builder. The AST transform resolves known host factory imports in their lexical scope. For supported fluent calls, record an edge after a successful `child` or supported `children` attachment involving known objects and the same returned receiver. Unsupported adapters, spreads, replaced receivers and deferred internals remain gaps.
- Capture each successful JSX occurrence separately in `jsxCallsites`, with an explicit unique render-local `instanceId`, allowlisted intrinsic or generic component `kind`, approved callsite `sourceId`, and its returned `nodeId`. Within the active render, the exact returned object establishes the mapping. A reachable result with unknown factory provenance may link to an unobserved node. Preserve every retained wrapper occurrence. Keep a bounded occurrence count and a separate dropped-occurrence count.
- Use `(runtimeInstanceId, renderId, instanceId)` to select an occurrence and `(runtimeInstanceId, renderId, nodeId)` to select a builder. Render-local numbers convey no ancestry. Preserve unresolved component parentage unless the instrumentation can separately prove a component-parent relationship. Native `childIds` describe only builder attachment.
- The debug entry wraps successful view renders, aborts failed captures and removes closed views. A compatible element's mouse-move callback records only its last finite bounds against the view/render/node reference. It preserves product handler order and clicks. Task 2 exposes the snapshot and recorder to tests.

**Steps**

- [x] Test aliased imports, shadowed names, source-map spans, duplicate transforms, nested fluent calls and unsupported chains. Assert receiver/argument order, return identity and throws before and after instrumentation.
- [x] Instrument recognized factories and proven attachments in debug. Preserve existing production and profiling entries. Wire begin/commit/abort/close to the collector.
- [x] Record JSX returns independently from native metadata. Test a component returning an intrinsic, nested wrappers sharing one builder, repeated calls from identical source returning the same object, and repeated calls returning different objects. Assert distinct occurrence IDs, preserved factory identity and source, root reachability, bounded records and absence of invented ownership.
- [x] Exercise the real `jsxDEV` → `renderNativeTag` path through a host test double. Test a raw builder, unknown native provenance and an unsupported child adapter. Verify optional finite bounds, stale callback rejection, unchanged application handlers and private field exclusion.
- [x] Run `node_modules/.bin/vp test run src/test/observability/component-tree.test.ts src/test/ui/runtime/component-tree.test.ts src/test/vite-plus/invalidation-instrumentation.test.ts`, the full non-native gates in Task 4, and all three profile builds. Inspect the delivered core bundles. Only debug may contain the new capture helpers. The command and inspector are absent in every profile at this milestone.
- [x] Show one actual sanitized test capture from the JSX/native adapter, naming its origin. Report the known callsites, occurrence and builder IDs, proven child edges, unknown or opaque boundaries, bounds source, capacity losses and profile checks. Mark anything established only by transform tests or bundle inspection as such. Record live native acceptance, screenshots and native benchmarks as `NOT RUN`. Continue to Task 3 under the user's latest instruction and include the coverage in the final report.

## Task 3. Debug command, window and picker

**Files**

- `src/config/definitions/mod-ids.ts`, `src/config/definitions/ui-ids/devtools-ids.ts`, `src/vite-plus/config/mod-manifests.ts`, `src/vite-plus/tasks/deploy/build.ts` and `src/vite-plus/tasks/deploy/apply.ts` own command, role and manifest identity.
- `src/ui/regions/header/header-commands.ts`, `src/ui/runtime/native-orca-debug.ts`, `src/ui/overlays/devtools/native-devtools.ts` and `src/ui/overlays/devtools/devtools-view.tsx` own routing, event handling and display.
- Test in `src/test/vite-plus/mod-manifests.test.ts`, `src/test/ui/regions/header/header-commands.test.ts`, `src/test/ui/overlays/devtools/native-devtools.test.ts` and `src/test/ui/overlays/devtools/devtools-view.test.ts`.

- [x] Test manifest gating, command routing and opening a non-modal core window via `orca.header--devtools` in debug. Bypass collection while rendering the inspector. Read the same module's collector/recorder and release subscriptions on close.
- [x] Compose the inspector in `devtools-view.tsx` using JSX function components for tree rows, details, pick candidates and events. Use the existing `orca-native/jsx-runtime` and its debug counterpart to invoke components and map intrinsic tags through `renderNativeTag` to Herdr elements. Keep builder chains in the existing native adapters. This requires no React, browser DOM or new SVG assets.
- [x] Build keyboard-searchable Components and Builders views. Group occurrences by their observed view where component ancestry is unknown. Follow explicit links in both directions, expose all wrapper rows on a shared builder, and show optional bounds, coverage limits and copyable repo-relative locations.
- [x] Implement an explicit Pick toggle. Supported app-owned elements publish hover previews and linked occurrences; Shift-click pins a target in its app window before DevTools can confirm it. Clear unpinned previews on exit and all candidates on cancel, close or render replacement. No cross-window highlight surface exists in Herdr 0.1.20, so no outline is drawn over the app window.
- [x] Show bounded recorder events and timings. Filter by view and JSX callsite. Use instance-level attribution only when the event and snapshot share an explicit instance key.
- [x] Test search/selection without mouse bounds, opaque or unmapped results, empty state, stale references, privacy, accessible IDs and cleanup. Run the focused inspector, header and manifest tests and `node_modules/.bin/vp run check:config`.

## Task 4. Delivery isolation and final gates

**Files**

- `src/vite-plus/tasks/deploy/build.ts`, `src/vite-plus/tasks/deploy/verify-output.ts`, `src/test/vite-plus/build.test.ts` and `src/test/vite-plus/verify-output.test.ts`.
- Extend `src/test/vite-plus/recording-report.test.ts` if recorder event linking changes.

- [x] Verify build and apply use matching profile inventories and preserve the released host import and installation contracts. Exercise profile mismatch fixtures through the shared profile verifier.
- [x] Run `node_modules/.bin/vp check --fix --continue-on-error`, `node_modules/.bin/vp lint src .github/scripts --type-aware --type-check --max-warnings 0`, and `node_modules/.bin/vp test run`. Run `check:architecture`, `check:config`, `check:ui-ids` and `check:herdr-types` through `node_modules/.bin/vp run`.
- [x] Run `build`, `build:profiling` and `build:debug` through `node_modules/.bin/vp run`. Inspect the verified output inventory and markers for each. Only the debug artifact contains the DevTools command, snapshot and inspector. Profiling retains its recorder.
- [x] Report commands, results and remaining coverage gaps. Record live native acceptance, screenshots and native benchmarks as `NOT RUN`.

## Handoff checkpoint — 2026-12-06

**Workspace:** `/Users/tonyyang/git/herdr-my-orca/.worktrees/feat-issue-85` on `feat/issue-85`. Base is `413f0fe0341a4be74310b053999b311bf5044e18`; latest commit is `ef334763 feat: add native debug DevTools inspector`. The implementation/review fixes below are uncommitted working-tree changes. Continue in this worktree; do not restart the feature from the base commit.

**Completed in the current working tree:** recorder suppression prevents DevTools render/notify recursion; apply and remove-live CLI commands load `tsconfig.layout.json`; build/apply share profile verification and reject mismatched profile markers; Pick requires Shift-click pinning and candidate state is bounded and cleared on view eviction; the AST tracks the project-folder root through `track_focus`, `size_full`, `on_key_down`, `when` and child calls; semantic IDs cannot replace existing builder provenance; linked navigation can clear a blocking search; closing releases the focus handle; DevTools has a grouped source entry for discovery; the CI base fallback supports the old `deploy` task; Lucide output can preserve per-icon stroke widths.

**Astra 6.2 high final read-only review — four findings remain:**

1. **Important — Pick confirmation and search.** `confirmPick()` still needs to call `keepSelectionVisible()` after setting its builder selection. A nonmatching search otherwise causes the next render to clear the selection. Add a test that confirms a pinned target while search text does not match it.
2. **Important — artifact tree edges.** `verifyProfileArtifact()` currently verifies the project-folder root factory and fluent methods but not its observed child attachments. Require the compiled product view to include observed `repositoryList(...)` and `reviewActions(...)` attachments, and add a negative fixture that retains the factory but removes those edges.
3. **Minor — CI fallback PATH.** The baseline fallback selects `vp run build` for the renamed task, but the workflow's test `herdr-app` stand-in is still on `PATH` and makes build's `herdr-app check` fail. Exclude that stand-in only while running the baseline build/deploy command.
4. **Minor — Lucide stroke widths.** A historical-source versus production-dist comparison found 22 more overrides to add, all on icons currently sourced from `lucide-static`:

   | Asset                                         | Width | Asset                                   | Width |
   | --------------------------------------------- | ----: | --------------------------------------- | ----: |
   | `chevron-right--header.svg`                   |   1.5 | `files--right-sidebar-header.svg`       |   1.5 |
   | `folder-plus--sidebar-projects.svg`           |  1.75 | `folder-plus--sidebar-top.svg`          |  2.25 |
   | `git-branch--right-sidebar-header.svg`        |   1.5 | `list-checks--right-sidebar-header.svg` |   1.5 |
   | `minimize-2--header.svg`                      |   1.5 | `monitor.svg`                           |   1.5 |
   | `panel-left-close.svg`                        |   1.5 | `panel-left-open.svg`                   |   1.5 |
   | `panel-right-close--right-sidebar-header.svg` |   1.5 | `panel-right-open.svg`                  |   1.5 |
   | `plug--right-sidebar-header.svg`              |   1.5 | `plus--float-workspace.svg`             |  1.75 |
   | `plus--header.svg`                            |   1.5 | `rotate-ccw--agent-flyout.svg`          |   1.7 |
   | `search--tab-dropdown.svg`                    |   1.5 | `server.svg`                            |   1.5 |
   | `sidebar.svg`                                 |   1.5 | `sliders-horizontal.svg`                |  2.25 |
   | `square-pen--sidebar-projects.svg`            |  1.75 | `zap--agent-flyout.svg`                 |   1.7 |

   Three overrides are already implemented and tested: `chevron-left--header.svg` 1.5, `workflow--right-sidebar-header.svg` 1.5 and `plus--sidebar-top.svg` 2.25.

**Verification already completed on this working tree:** `vp check --fix --continue-on-error`; type-aware lint with `--max-warnings 0`; architecture/config/ui-id/Herdr type checks; full suite **310 files / 3,975 tests passed**; production, profiling and debug builds passed (227 installation files and QuickJS check per profile); all three apply CLI dry-runs passed against an isolated temporary Herdr home. The debug artifact includes the project-folder root chain. Live native interaction, screenshots, cross-window behavior and native benchmarks are `NOT RUN`.

**Next:** address the four review findings above, rerun focused tests and the applicable gates/builds, then ask Astra for a read-only final re-review. The current follow-up changes have not been committed.

**Review findings addressed — 2026-12-06 (uncommitted):**

1. `confirmPick()` calls `keepSelectionVisible()` after it stops picking. A test confirms a pinned builder while the search text does not match it, and fails without the call.
2. `verifyProfileArtifact()` requires observed `, "child").child(repositoryList({` and `, "child").child(reviewActions({` attachments inside the project-folder root function. Negative fixtures cover a root without child attachments and each unobserved attachment.
3. The CI baseline fallback runs `vp run deploy` or `vp run build` with `$RUNNER_TEMP/bin` removed from `PATH`; the baseline test run keeps the stand-in.
4. All 22 listed Lucide icons now carry their historical stroke widths (each value matches the deleted `src/assets` SVG in Git history). A 25-row `test.for` table covers every override, and the production `dist` assets match all 25.

**Verification:** `vp check`; `vp lint src .github/scripts --type-aware --type-check --max-warnings 0`; `check:config`, `check:ui-ids`, `check:architecture`, `check:herdr-types`; full suite **310 files / 4,004 tests passed**; `build`, `build:profiling` and `build:debug` passed (227 installation files, QuickJS check per profile); `apply`, `apply:profiling` and `apply:debug` with `--dry-run` passed against isolated temporary Herdr homes. Live native interaction, screenshots, cross-window behavior and native benchmarks are `NOT RUN`.

The `verify-profile` async tables now use `test.concurrent.for`, and each case owns its temporary artifact directory. A read-only re-review of all four fixes against the real debug bundle found no defects. Astra was not reachable from this session, so its re-review was not run.

**Next:** owner decides on commit/push and whether Astra should still re-review.

## Edge coverage follow-up — 2026-12-06

**Problem.** The debug artifact tagged every builder factory, but only about 36% of builder-valued `.child(...)`/`.children(...)` calls recorded an edge. A hand-written allowlist of 46 fluent methods broke the chain at the first unlisted style method such as `.mt(4)`. Variable receivers, `when` callbacks, non-literal `children` arguments and the native JSX tag adapter's `element.children(...)` were never observed. Unreachable subtrees then dropped out of the published tree.

**Design change.** The debug transform no longer tracks receivers statically. In `src/ui` files that import host factories, it wraps every single-argument `.child`, `.children` and `.id` call, so no Herdr element method list is needed. It excludes optional members and calls, `super` receivers, unparenthesized sequence receivers, spread arguments and multi-argument calls. At runtime the observers pass non-object receivers through unchanged, call the native method exactly once and record an edge only when the receiver is a captured builder and the call returns that receiver. This reverses the earlier rule that unknown receivers stay unwrapped. A table-driven transform test and runtime tests against the real collector replace it.

**Measured (offline).** In the debug bundle, wrapped builder-valued `.child(...)`/`.children(...)` calls rose from 478 of 1,304 (36%) to 1,374 of 1,374. These are instrumented calls, not runtime-confirmed edges: an edge is recorded only when the native call returns its receiver, which tests prove with fake builders only. `verifyProfileArtifact()` now also requires the `hover-card-popup.ts` styling-chain edge and the native JSX tag `children` edge. The JSX tag API is unchanged: the owner confirmed that observation-side coverage is the requirement.

**Known limit.** Files without host factory imports (helpers that only receive an element) remain unwrapped. Published-tree reachability needs a live render and is `NOT RUN`.

## React Native–style DevTools follow-up — 2026-12-06

The owner decided DevTools is for their own dev builds only, so values may be shown but stay in memory and are never written to saved recordings. Four specs cover the work: [inspector overlay](../specs/2026-12-06-devtools-g1-inspector-overlay.md), [props, state and render cause](../specs/2026-12-06-devtools-g2-props-state-render-cause.md), [console, errors and logpoints](../specs/2026-12-06-devtools-g3-console-errors-logpoints.md) and [live edit](../specs/2026-12-06-devtools-g4-live-edit.md).

**Implemented:** in-app pick highlight and selection highlight; Shift-click selects immediately; style chain from the debug transform; JSX props and role state previews with changed keys; store action recorded as invalidation cause; console capture, render-error capture and `.vite/logpoints.json` logpoints with a Console tab; key=value overrides for JSX props and builder style. `verifyProfileArtifact()` requires the Console tab and edit field IDs in debug output and rejects them elsewhere.

**Limits:** other views refresh when the pointer next moves over them (Herdr `notify` only targets Entities); bounds exist only after the pointer reported them; no pausing debugger. Live native interaction is `NOT RUN`.

**Components from `.ts` helpers (2026-12-06):** the debug transform wraps each return value of named, non-async, non-generator functions and class methods in `src/ui` (except `src/ui/runtime/` and the DevTools overlay) with a marker call. At runtime the marker only labels a builder already observed in the current render, so no element is added and layout is unchanged. The Components tab nests components by builder containment; components that share one builder stay at the same level.
