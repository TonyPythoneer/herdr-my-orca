# AGENTS.md

## Change the source

- `develop` owns the editable TypeScript application, tooling and tests. Base development branches and PRs on `develop`. Keep tracked JavaScript and generated runtime files out of source branches.
- `main` holds released source. Merging `develop` into `main` with a merge commit publishes a release.
- `distribution` is the installable Herdr tree. Only the CI publisher may update it with a verified artifact. Keep Git history and publish by fast-forward. Keep source and distribution commits on their respective branches.
- Keep product UI in `src/ui` by surface and reuse business-independent controls from `src/ui/primitives` and `src/ui/components`. Put authoritative product state in domain-specific stores, persistence mechanics in storage, native and external integrations in APIs, and substantive internal workflows in services. Keep config static and runtime independent of tooling. Give each reusable setting one owner and explicit units. Preserve defaults unless the change calls for new ones.
- Keep CI-only scripts in `.github/scripts` as standalone TypeScript using Node’s standard library. Workflows call them with `vpx`.
- Debug and profiling runtime lives in `src/vite-plus/inject`; product source must not import it.
- Module specifiers in `src/` that resolve to files inside `src/` MUST use the `@/` alias rooted at `src` (for example, `@/ui/runtime/jsx`). Do not use relative `./` or `../` specifiers for those internal modules. This applies to ESM imports and re-exports, dynamic `import()`, `require()`, type-only imports, and JSON modules; leave package, Node built-in, virtual, external URL, and relative specifiers that resolve outside `src/` unchanged.

## Preserve contracts

- Preserve persisted data and keys, host commands, layout and mod identities. Make any required migration explicit. Use pinned Herdr/GPUI APIs and existing controls. Preserve event order, propagation, keyboard access, independent actions, cancellation and cleanup.
- Give each interactive control an accessible label and stable surface-specific ID. Export complete ID literals and dynamic prefixes from `src/config/definitions/ui-ids`. Append stable domain identity for dynamic targets. Renames must reach native interaction definitions and discovery.
- Register colocated `native-<role>.ts` entries in `src/build-entries.json`. Use `APP_NAME` and `APP_PREFIX` for product naming. Vite+ builds one self-contained bundle per mod into ignored `dist/`. Change the source and verify the delivered bundle before removing a legacy runtime path.

## Readability and UI composition

- Logic code MUST be straightforward, self-explanatory, and have a clearly traceable flow. Code comments MUST NOT be added.
- UI components MUST have a clear visual hierarchy and flow; reusable components MUST be self-contained and easy to compose.
- The next five rules apply to new and migrated surfaces. Migrated so far: welcome page, workspace settings (route and projects header), tasks, diff, and the bottom-ports, keep-awake, attention, navigation, workspace-cleanup and status-bar classes.
- Each UI surface gathers its host reads (`shared`, `theme`, `spaces`, `settings`, `props`, `keys`) in one `<surface>Model` function and hands plain data to exported view functions. View functions and components import no host read API.
- `render` returns elements only. `setShared`, `run`, `openOverlay` and `closeOverlay` belong in event handlers or named effect functions.
- Class views keep interaction state only (drag, hover, focus, selection) and delegate layout to an exported view function.
- Express conditional layout with JSX conditionals, not builder `.when` chains.
- Function components take layout sizes and offsets (`w`, `h`, `size`, `min_*`, `max_*`, `left`, `top`, `right`, `bottom`) as destructured `Px`-suffixed parameter defaults. Non-class functions MUST NOT put a non-zero numeric literal or a module-level constant on those props; the parameter default carries the number or the `ui-settings` constant (compiler rule R4).

## Test architecture and performance

- Prefer table-driven tests for repetitive input/output scenarios, using Vitest's native `test.each` or `test.for`.
- Colocate test datasets with their tests, and give every row explicit expected results.
- Use `test.concurrent.each` or `test.concurrent.for` for independent asynchronous cases.
- Concurrent cases must own their mutable state, mocks, fixtures, temporary resources and cleanup.
- Replace synchronous subprocess and filesystem calls with asynchronous ones where that gives a measurable speedup.
- Synchronous CPU-bound tests rely on file-level parallelism, not case-level concurrency.
- Shared-state tests stay sequential until their state is isolated.
- Avoid aggregate result collection without meaningful per-case assertions.
- Do not introduce additional testing frameworks, custom test runners, external datasets, golden files or snapshot files.
- Verify performance improvements with repeatable benchmarks, without weakening behavioral assertions.

## Verify the change

- Run the applicable non-native contract, type, lint, unit and build checks. Inspect exact golden changes under the active configuration before accepting them.
- Run tests and coverage with `node_modules/.bin/vp`. A global npm or Homebrew `vp` runs its bundled Vitest and cannot load `@vitest/coverage-v8`.
- Never weaken a check or test to make CI pass.
- Report commands, results and remaining gaps. Live native acceptance, screenshots and native benchmarks are retired. Record them as `NOT RUN`. Keep the approved readability benchmark outside routine CI.
- Report blockers. Document maintainer-approved exceptions. Preserve user data, permissions and asset licenses.
