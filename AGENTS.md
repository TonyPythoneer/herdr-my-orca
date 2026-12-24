# AGENTS.md

This file holds rules only. Do not record migration progress or status here; the code must show it.

## Branches

- `develop` owns the editable TypeScript application, tooling and tests. Base development branches and PRs on `develop`.
- `main` holds released source. Merging `develop` into `main` with a merge commit publishes a release.
- `distribution` is the installable Herdr tree. Only the CI publisher updates it, with a verified artifact, by fast-forward, keeping Git history.
- Keep source and distribution commits on their own branches. Keep build output (`dist/`, `.vite/`) out of Git.

## Where code lives

- Product UI lives in `src/app`, by surface (`pages`, `overlays`, `layouts`). Business-independent controls live in `src/app/components`; reuse them.
- Authoritative product state lives in domain-specific stores, persistence mechanics in storage, native and external integrations in APIs, and substantive internal workflows in services.
- Config stays static. Runtime stays independent of tooling.
- Debug and profiling runtime lives in `src/devtools`, layered like `src/app` (`components`, `models`, `runtime`, `services`, `stores`). Product source must not import it, and `src/app/main.herdr` must not register its entry; build tooling registers the devtools entry.
- Build profile is the single compile-time switch. Parse it and derive devtools and instrumentation inclusion only in `src/vite-plus/config/build-profile.ts`; product code must not branch on profile.
- CI-only scripts live in `.github/scripts` as standalone TypeScript using Node’s standard library. Workflows call them with `bun`.

## Imports and naming

- Module specifiers in `src/` that resolve to files inside `src/` MUST use the `@/` alias rooted at `src` (for example, `@/app/runtime/elements`). Do not use relative `./` or `../` specifiers for those internal modules. This applies to ESM imports and re-exports, dynamic `import()`, `require()`, type-only imports, and JSON modules; leave package, Node built-in, virtual, external URL, and relative specifiers that resolve outside `src/` unchanged.
- Use `APP_NAME` and `APP_PREFIX` for product naming.
- Give each interactive control an accessible label and a stable surface-specific ID. Export complete ID literals and dynamic prefixes from `src/settings/definitions/ui-ids`. Append stable domain identity for dynamic targets. Renames must reach native interaction definitions and discovery.

## Contracts

- Preserve persisted data and keys, host commands, layout and mod identities. Make any required migration explicit.
- Use the pinned Herdr/GPUI APIs (`src/types/herdr/release.json`) and existing controls.
- Preserve event order, propagation, keyboard access, independent actions, cancellation and cleanup.
- Give each reusable setting one owner and explicit units. Preserve defaults unless the change calls for new ones.
- Preserve user data, permissions and asset licenses.

## Code

- Logic code MUST be straightforward, self-explanatory, and have a clearly traceable flow.
- Code comments MUST NOT be added.

## UI code

- UI components MUST have a clear visual hierarchy and flow; reusable components MUST be self-contained and easy to compose.

New and changed UI code also follows these rules:

- Each UI surface gathers its host reads (`shared`, `theme`, `spaces`, `settings`, `props`, `keys`) in one `<surface>Model` function and hands plain data to exported view functions. View functions and components import no host read API.
- `render` returns elements only. `setShared`, `run`, `openOverlay` and `closeOverlay` belong in event handlers or named effect functions.
- Class views keep interaction state only (drag, hover, focus, selection) and delegate layout to an exported view function.
- Express conditional layout with JSX conditionals, not builder `.when` chains.
- Function components take layout sizes and offsets (`w`, `h`, `size`, `min_*`, `max_*`, `left`, `top`, `right`, `bottom`) as destructured `Px`-suffixed parameter defaults. Non-class functions MUST NOT put a non-zero numeric literal or a module-level constant on those props; the parameter default carries the number or the `ui-settings` constant (compiler rule R4).

## Tests

- Prefer table-driven tests for repetitive input/output scenarios, using Vitest's native `test.each` or `test.for`.
- Colocate test datasets with their tests, and give every row explicit expected results.
- Use `test.concurrent.each` or `test.concurrent.for` for independent asynchronous cases. Concurrent cases must own their mutable state, mocks, fixtures, temporary resources and cleanup.
- Synchronous CPU-bound tests rely on file-level parallelism, not case-level concurrency.
- Shared-state tests stay sequential until their state is isolated.
- Avoid aggregate result collection without meaningful per-case assertions.
- Do not introduce additional testing frameworks, custom test runners, external datasets, golden files or snapshot files.
- Verify performance improvements with repeatable benchmarks, without weakening behavioral assertions.

## Verify

Run every check from the repository root with Bun (`bun install` first). Tests run under the Bun runtime:

- Format, lint and types: `bun run check` (runs `bun fmt --no-script --check` and `bun lint --no-script --type-aware --max-warnings=0`)
- Contracts: in `bun run test`, `src/test/vite-plus/checkout-contracts.test.ts` (architecture, strict UI IDs; Herdr host types only when `herdr-app` is installed)
- Builds: `bun run build` (debug profile; fails on sfc diagnostics), and `bun run build:prod`
- Tests and coverage: `bun run test` (`src` and `.github/scripts`), and `bun run test:coverage` (`src` with coverage)

Never weaken a check or test to make CI pass.

## Report

- Report the commands you ran, their results, remaining gaps and blockers.
