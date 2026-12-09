# JSX element tags implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert UI construction across `src/ui/**/*.tsx` from native builder calls and custom component function calls to JSX element tags while preserving observable behavior.

**Architecture:** Use the existing native JSX compiler as the only JSX-to-GPUI path. Intrinsic tags compile to native builders; uppercase component tags compile to component calls with props and children. Convert in domain batches, preserve builder and child ordering, and use the existing UI and compiler tests as behavior gates.

**Tech Stack:** TypeScript, TSX, the native JSX compiler, Vitest through the local `node_modules/.bin/vp`.

**Spec:** This plan contains the requirements converted from `JSX_ELEMENT_TAGS_HANDOFF.md` and `AGENTS.md`. The handoff file was removed after its requirements were copied here.

## Global Constraints

- Convert both native builder calls and reusable UI component calls to JSX tags, including builder chains.
- Convert these reusable component calls and their call sites to tags: `IconButton`, `DialogButton`, `SelectionListItem`, `SelectionScrollArea`, `SelectTrigger`, `SelectList`, `ToggleSwitch`, `SettingsToggleSwitch`, `PortsDropdownMenu`, `WorkspaceCleanupDropdownMenu`, and `ResourceManagerActionConfirmDialog`.
- Preserve props, IDs, accessible labels, event order, propagation, keyboard access, cancellation, cleanup, host commands, layout and mod identities, persisted keys, and user data.
- Give each interactive control an accessible label and stable surface-specific ID. Keep complete ID literals and dynamic prefixes in `src/config/definitions/ui-ids`; carry renames through native interaction definitions and discovery.
- Use JSX conditionals for conditional layout. Keep factory calls without registered tags as JSX expression children. Do not spread props on native tags.
- Preserve setting owners, units, and defaults.
- Non-class functions must receive fixed layout values through destructured `Px`-suffixed parameter defaults for `w`, `h`, `size`, `min_*`, `max_*`, `left`, `top`, `right`, and `bottom` props.
- Keep surface host reads in `<surface>Model` functions, keep host reads out of views and components, and keep `render` limited to elements.
- Keep `setShared`, `run`, `openOverlay`, and `closeOverlay` in event handlers or named effects.
- Keep class views' state limited to interaction state and delegate layout to exported view functions.
- Use `@/` for imports that resolve inside `src/`. Add no code comments or test frameworks.
- Run checks with `node_modules/.bin/vp` from this worktree. Do not weaken tests or checks.
- Keep the work on branch `refactor/jsx-element-tags`. Do not move it to `develop`.

## Review Focus

- Array, fragment, conditional, `null`, and boolean children must retain their order and visible content. Cover with the select component and native JSX compiler tests.
- Conditional props and `.when(...)` conversions must keep the original order and event behavior. Cover with component and interaction flow tests.
- Dynamic IDs and accessible labels must remain stable. Cover with component tests and `check:ui-ids`.
- Click, keyboard, stop-propagation, and cancellation behavior must remain intact. Cover with overlay, header, sidebar, and dialog flow tests.
- Fixed layout values must use parameter defaults and pass compiler diagnostics. Cover with `check --deny-warnings` and `check:native-jsx`.

---

### Task 1: Finish reusable UI components

**Files:**
- Modify: `src/ui/components/icon-button.tsx`
- Modify: `src/ui/components/dialog-button.tsx`
- Modify: `src/ui/components/select.tsx`
- Modify: `src/ui/components/switch/toggle-switch.tsx`
- Modify: `src/ui/components/switch/settings-toggle-switch.tsx`
- Modify: `src/ui/components/hover-tooltip.tsx`
- Test: `src/test/ui/components/icon-button.test.ts`
- Test: `src/test/ui/components/dialog-button.test.ts`
- Test: `src/test/ui/components/select.test.ts`
- Test: `src/test/ui/components/toggle-switch.test.ts`
- Test: `src/test/ui/components/settings-toggle-switch.test.ts`
- Test: `src/test/ui/components/hover-tooltip.test.ts`

- [x] Run the listed component tests and record every current failure before changing this batch.
- [x] Convert remaining native builder chains and nested custom calls in these components to intrinsic or component tags.
- [x] Keep public props and defaults stable. Use `Px` parameter defaults for fixed layout values in non-class functions.
- [x] Update only tests that assert builder construction details; retain assertions for rendered props, children, IDs, labels, and handlers.
- [x] Run the listed component tests and confirm they pass.
- [x] Commit the component batch with its passing focused tests.

### Task 2: Finish overlays and settings pages

**Files:**
- Modify: `src/ui/overlays/agent-launch-options/**/*.tsx`
- Modify: `src/ui/overlays/dialogs/native-confirm.tsx`
- Modify: `src/ui/overlays/floating-workspace/native-floating-workspace.tsx`
- Modify: `src/ui/overlays/worktree-dialog/native-worktree-dialog.tsx`
- Modify: `src/ui/pages/agent-settings/**/*.tsx`
- Modify: `src/ui/pages/workspace-settings/**/*.tsx`
- Test: `src/test/ui/overlays/agent-launch-options/agent-config-view.test.ts`
- Test: `src/test/ui/overlays/agent-launch-options/agent-launch-options.behavior.test.ts`
- Test: `src/test/ui/overlays/dialogs/confirm.flow.test.ts`
- Test: `src/test/ui/overlays/floating-workspace/main.test.ts`
- Test: `src/test/ui/overlays/worktree-dialog/behavior.test.ts`
- Test: `src/test/ui/overlays/worktree-dialog/dialog.flow.test.ts`
- Test: `src/test/ui/pages/agent-settings/page-view.test.ts`
- Test: `src/test/ui/pages/workspace-settings/native-workspace-settings.test.ts`

- [x] Run the listed overlay and page tests and record current failures.
- [x] Convert remaining native builders, component function calls, children, and `.when(...)` chains to JSX.
- [x] Preserve dialog action order, list selection behavior, scroll handling, and stable element IDs.
- [x] Move fixed layout values to `Px` parameter defaults where R4 applies.
- [x] Run the listed tests and confirm they pass.
- [x] Commit the overlay and page batch with its passing focused tests.

### Task 3: Finish bottom regions and menus

**Files:**
- Modify: `src/ui/regions/bottom-attention/**/*.tsx`
- Modify: `src/ui/regions/bottom-keep-awake/**/*.tsx`
- Modify: `src/ui/regions/bottom-navigation/**/*.tsx`
- Modify: `src/ui/regions/bottom-ports/**/*.tsx`
- Modify: `src/ui/regions/bottom-resource-manager/**/*.tsx`
- Modify: `src/ui/regions/bottom-status-bar/**/*.tsx`
- Modify: `src/ui/regions/bottom-workspace-cleanup/**/*.tsx`
- Test: `src/test/ui/regions/bottom-attention/attention-pill.test.ts`
- Test: `src/test/ui/regions/bottom-keep-awake/keep-awake.test.ts`
- Test: `src/test/ui/regions/bottom-navigation/main.test.ts`
- Test: `src/test/ui/regions/bottom-navigation/stats.test.ts`
- Test: `src/test/ui/regions/bottom-ports/main.test.ts`
- Test: `src/test/ui/regions/bottom-resource-manager/resource-manager.test.ts`
- Test: `src/test/ui/regions/bottom-status-bar/status-flow.test.ts`
- Test: `src/test/ui/regions/bottom-status-bar/provider-usage-detail.test.ts`
- Test: `src/test/ui/regions/bottom-workspace-cleanup/workspace-cleanup-chip.test.ts`

- [x] Run the listed region tests and record current failures.
- [x] Convert native builder chains and direct component calls to JSX tags.
- [x] Preserve independent actions, menu order, event propagation, and dynamic domain IDs.
- [x] Keep unregistered factories such as `Scrollbar.vertical(id)` as expression children.
- [x] Run the listed tests and confirm they pass.
- [x] Commit the bottom-region batch with its passing focused tests.

### Task 4: Finish header, sidebar, pane, file explorer, and source control regions

**Files:**
- Modify: `src/ui/regions/header/**/*.tsx`
- Modify: `src/ui/regions/left-sidebar/**/*.tsx`
- Modify: `src/ui/regions/pane-header/**/*.tsx`
- Modify: `src/ui/regions/right-sidebar/**/*.tsx`
- Modify: `src/ui/regions/source-control/**/*.tsx`
- Test: `src/test/ui/regions/header/interactions.flow.test.ts`
- Test: `src/test/ui/regions/header/render.test.ts`
- Test: `src/test/ui/regions/left-sidebar/agent-list-view.test.ts`
- Test: `src/test/ui/regions/left-sidebar/workspace-card.test.ts`
- Test: `src/test/ui/regions/pane-header/interactions.flow.test.ts`
- Test: `src/test/ui/regions/pane-header/render.test.ts`
- Test: `src/test/ui/regions/right-sidebar/main.test.ts`
- Test: `src/test/ui/regions/right-sidebar/file-explorer/native-controls.test.ts`
- Test: `src/test/ui/regions/source-control/behavior.test.ts`

- [x] Run the listed region tests and record current failures.
- [x] Convert remaining native builder chains and direct reusable component calls to JSX tags.
- [x] Preserve drag, hover, focus, selection, keyboard, and stop-propagation behavior.
- [x] Move fixed layout values in non-class functions to `Px` parameter defaults.
- [x] Run the listed tests and confirm they pass.
- [x] Commit the header and region batch with its passing focused tests.

### Task 5: Complete the source-wide sweep and handoff conversion

**Files:**
- Check: all `src/ui/**/*.tsx`
- Check: `JSX_ELEMENT_TAGS_HANDOFF.md` is absent after conversion into this plan
- Review: `src/vite-plus/compiler/native-jsx/compile.ts`
- Review: `src/vite-plus/config/native-tags.ts`
- Review: `src/types/herdr/native-jsx.d.ts`
- Review: `src/vite-plus/compiler/native-jsx/generate-types.ts`

- [x] Search all UI TSX for native builder calls, `.child(...)`, `.children(...)`, `.when(...)`, and direct calls to named UI components.
- [x] Convert remaining representable calls. Keep non-component helpers and unregistered factories as expressions where the compiler has no tag mapping.
- [x] Remove imports made unused by the conversion. Confirm every internal `src` import uses `@/`.
- [x] Update the generated native JSX types through the repository generator when their source changes.
- [x] Confirm every handoff requirement now lives in this plan and `JSX_ELEMENT_TAGS_HANDOFF.md` is absent.
- [x] Run `node_modules/.bin/vp test run src/test/vite-plus/native-jsx/compile.test.ts src/test/vite-plus/native-jsx/migrated-views.test.ts src/test/vite-plus/native-jsx/pipeline.test.tsx src/test/vite-plus/check/native-jsx.test.ts` and confirm all migration diagnostics are clear.
- [x] Commit the source-wide sweep and generated type changes.

### Task 6: Run the full verification matrix

**Files:**
- Verify: the full branch

- [x] Run `node_modules/.bin/vp check --fix`.
- [x] Run `node_modules/.bin/vp check --deny-warnings`.
- [x] Run `node_modules/.bin/vp run check:config`.
- [x] Run `node_modules/.bin/vp run check:ui-ids`.
- [x] Run `node_modules/.bin/vp run check:architecture`.
- [x] Run `node_modules/.bin/vp run check:herdr-types` with the Herdr version pinned by this branch.
- [x] Run `node_modules/.bin/vp run build`.
- [x] Run `node_modules/.bin/vp run build:debug`.
- [x] Run `node_modules/.bin/vp run check:native-jsx`.
- [x] Run `node_modules/.bin/vp test run src --coverage`.
- [x] Report command results, remaining gaps, and blockers.
- [x] Commit any remaining conversion changes and the completed plan record to this branch.
