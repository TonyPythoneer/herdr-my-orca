# Herdr JSX Tags Implementation Plan

> **Execution:** Primary agent, inline in `.worktrees/feat-issue-85`; the requested Vite+ subagent already inspected the toolchain. Use TDD for each behavior.

**Goal:** Compile web-style lowercase JSX tags into native Herdr/GPUI elements and express the Herdr app layout in `app.tsx` JSX.

**Spec:** `docs/superpowers/specs/2026-12-06-herdr-jsx-tags-design.md`

**Constraints:** No DOM or browser dependency. Preserve Herdr layout IDs, UI IDs, accessible labels, interaction handlers, and independent View lifecycles. `vpx` does not run Vite/Rolldown plugins. No code comments.

## Review Focus

- Unsupported native tag names must fail clearly instead of becoming strings passed to the host.
- Native event handlers, element IDs, accessibility labels, and child ordering must survive tag mapping.
- Layout JSX must stay serializable and must not load GPUI/Herdr host modules in Node.
- The layout and native JSX runtimes must be selected by the correct build/test path.
- The app layout's dynamic bottom-bar slots and floating region must retain their current structure and stable IDs.

### Task 1: Add a host-free layout JSX runtime and migrate `app.tsx`

**Files:** `src/config/layouts/jsx-runtime.ts`, `src/config/layouts/jsx-dev-runtime.ts`, `tsconfig.layout.json`, `vite.config.ts`, `src/app.tsx`, `src/config/layouts/layout-schema.ts`, `src/config/layouts/main.ts`, `src/test/vite-plus/layout-jsx-runtime.test.ts`, `src/test/vite-plus/layout.test.ts`.

- [x] Test that `column`, `row`, `block`, and `stack` tags return plain nodes with ordered children.
- [x] Test that scalar children normalize and `floating` stays on its parent layout node.
- [x] Test that unknown layout tags fail at the runtime boundary.
- [x] Add `tsconfig.layout.json` and run layout-consuming tasks with `vpx --tsconfig tsconfig.layout.json`.
- [x] Rewrite the layout object in `app.tsx` as structural JSX and serialize the same Herdr layout.
- [x] Run the layout JSX tests and existing layout/config tests.

### Task 2: Add native lowercase intrinsic tags

**Files:** `src/ui/runtime/jsx-runtime.ts`, `src/ui/runtime/html-tags.ts`, `src/ui/runtime/jsx.ts`, `src/ui/primitives/column.tsx`, `src/ui/primitives/row.tsx`, `src/ui/primitives/text.tsx`, `src/ui/pages/workspace-settings/project-folder-review-view.tsx`, `src/test/ui/runtime/jsx-runtime.test.ts`, `vite.config.ts`.

- [x] Test `div`, `span`, and `p` child rendering through the native builder stubs.
- [x] Test `button` ID, accessible label, role, click handler, and child behavior through the native builder stubs.
- [x] Add typed intrinsic props and tag adapters. Reject unsupported tags; require the stable identity and accessible label on buttons.
- [x] Express the shared `Column`, `Row`, and `Text` primitives with native JSX tags.
- [x] Convert an existing TSX view to lowercase native tags with explicit host-compatible props.
- [x] Build its delivered bundle and run the Herdr QuickJS syntax check.

### Task 3: Verify the full compile and layout contract

**Files:** `README.md`, `docs/superpowers/specs/2026-12-05-local-devtools-design.md`, `docs/superpowers/specs/2026-12-06-herdr-jsx-tags-design.md`.

- [x] Document the native tag map and the separate app layout runtime.
- [x] Run `vp check`, focused and full tests, lint/type checks, architecture/config/UI-ID checks, and production/debug/profiling builds.
- [x] Confirm the production bundle contains no debug recorder and all profile builds pass the Herdr QuickJS check.
- [x] Record native acceptance, screenshots, and native benchmarks as `NOT RUN`.
