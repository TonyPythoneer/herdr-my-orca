# T0008 Dependency and parser audit

## Status

- [ ] Doing
  - `<Codex | GPT-6 | Default | 2026-12-01 15:52 UTC>`
- [x] Done <2026-12-01T23:56:09+08:00 | 31601efc4b8623be4abf9124f18710999d294779> — [Check T0008 in Epic entry](../epic-entry.md#tasks)

## Metadata

- Worktree: .worktrees/2026-12-01-source-driven-delivery/0008-dependency-audit
- Branch: epic/2026-12-01-source-driven-delivery/0008-dependency-audit
- Base: 1b9726e6cf759694f84a75161c7fb328e02a40e6
- Target: refactor/source-driven-delivery
- Integrated SHA: 31601efc4b8623be4abf9124f18710999d294779
- Finished: 2026-12-01T23:56:09+08:00
- Verification: `pnpm install --frozen-lockfile` passed; focused architecture/type tests passed (2 files / 30 tests); `pnpm exec vp run check:architecture` passed (1289 files, 787 runtime edges, 0 errors); `git diff --check` passed.
- Audit: all four direct dependencies remain required. `@babel/parser` serves five AST consumers; `@types/node` is required by tsconfig and Node APIs; `@vitest/coverage-v8` provides CI coverage output; `vite-plus` owns project config, task runner and test imports. No tracked eslint/prettier config files remain; lint/fmt rules are in `vite.config.ts`.
- Native/live UI: NOT RUN by maintainer instruction.

## Scope

### Batch Read

- docs/source-driven-delivery-contract.md
- package.json
- pnpm-lock.yaml
- vite.config.ts
- src/vite-plus/
- src/vite-plus/tasks/discovery/
- src/vite-plus/tasks/discovery/ui-index.ts :: parseComponents
- src/vite-plus/tasks/check/architecture-contract.ts :: modulesOf
- src/vite-plus/tasks/check/architecture-contract.ts :: collectModules
- src/vite-plus/tasks/check/architecture-contract.ts :: moduleOf
- src/vite-plus/tasks/check/architecture-contract.ts :: isTypeOnly
- src/vite-plus/tasks/check/herdr-types.ts :: stripComments
- src/vite-plus/tasks/check/herdr-types.ts :: buildHostTypes
- src/types/herdr/host.d.ts
- src/types/herdr/release.json
- src/test/vite-plus/architecture-contract.test.ts
- src/test/vite-plus/herdr-types.test.ts
- src/

### Write

- package.json
- pnpm-lock.yaml
- src/vite-plus/tasks/check/architecture-contract.ts :: modulesOf
- src/vite-plus/tasks/check/architecture-contract.ts :: collectModules
- src/vite-plus/tasks/check/architecture-contract.ts :: moduleOf
- src/vite-plus/tasks/check/architecture-contract.ts :: isTypeOnly
- src/vite-plus/tasks/check/herdr-types.ts :: stripComments
- src/vite-plus/tasks/check/herdr-types.ts :: buildHostTypes
- src/test/vite-plus/architecture-contract.test.ts
- src/test/vite-plus/herdr-types.test.ts
- src/types/herdr/host.d.ts

### Logic

- Maintainer validation policy (2026-12-01): run only this task's listed test cases and necessary compile checks. Do not run live Herdr or native UI/E2E, screenshots, manual visual or interactive verification; mark those NOT RUN and non-blocking. Do not add whole-repository suites, benchmarks or duplicate clean builds beyond the task acceptance.
- Apply the dependency audit after migration and #37 legacy import rewrite removal. Remove only direct dependencies proven unused or safely replaced by documented supported APIs with equivalent test coverage; update package.json and regenerate the lockfile with Vite+ install. Review the remaining Babel parser consumers independently (architecture AST validation and generated host-type processing); keep Babel if required for correctness and record why. Audit legacy eslint.config.mjs and related formatting configuration against the actual Vite+ consumers; remove only proven obsolete configuration. Do not weaken lint, AST-based architecture checks, type validation, coverage reporting or test gates.
- Audit remaining direct consumers on post-T0006 base. Retain Babel if architecture or type parsing still needs it; replace only with equivalent documented supported API. Do not change shared Vite+ configuration, CI, preview code or native observer. If a replacement requires a shared path or a new consumer introduced concurrently, retain dependency and record reason instead of weakening checks or importing undeclared transitive dependencies.
- Prefer supported native Vite+/Rust-backed AST APIs where pinned versions expose equivalent import/export, type-only, dynamic import and diagnostic semantics. No independent compiler or regex downgrade. Include all new on-demand discovery consumers in dependency inventory; retain a required parser if a replacement would touch paths outside exclusive write ownership.

## Expected output (Points)

- [x] Dependency and toolchain configuration cleanup
  - Given the direct dependency audit and migrated source with legacy import rewriting retired where verified
  - When obsolete dependency/config consumers are removed or equivalently replaced and the lockfile is regenerated
  - Then each retained dependency is justified by current consumers, unused dependencies/configuration are absent, frozen install succeeds, and AST/type/coverage checks retain their semantics

- [x] Verified retained dependency inventory
  - Given migrated source, final manifest and lockfile
  - When actual import consumers and frozen installation plus applicable AST/type/coverage checks are examined
  - Then each direct dependency is justified or safely removed, relevant checks pass and parser semantics are preserved
