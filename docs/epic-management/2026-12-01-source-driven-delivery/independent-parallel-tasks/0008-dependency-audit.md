# T0008 Dependency and parser audit

## Status

- [ ] Doing
- [ ] Done

## Metadata

- Worktree:
- Branch:
- Base:
- Target: refactor/source-driven-delivery

## Scope

- Read: docs/epic-management/2026-12-01-source-driven-delivery/delivery-contract.md
- Read: package.json
- Read: pnpm-lock.yaml
- Read: vite.config.ts
- Read: eslint.config.mjs
- Read: src/
- Read: src/test/
- Read: src/types/
- Write: package.json
- Write: pnpm-lock.yaml
- Write: eslint.config.mjs
- Write: src/tooling/architecture-contract.ts
- Write: src/tooling/herdr-types.ts
- Write: src/test/tooling/architecture-contract.test.ts
- Write: src/test/tooling/herdr-types.test.ts
- Write: src/types/herdr/host.d.ts
- Logic: Apply the dependency audit after migration and #37 legacy import rewrite removal. Remove only direct dependencies proven unused or safely replaced by documented supported APIs with equivalent test coverage; update package.json and regenerate the lockfile with Vite+ install. Review the remaining Babel parser consumers independently (architecture AST validation and generated host-type processing); keep Babel if required for correctness and record why. Audit legacy eslint.config.mjs and related formatting configuration against the actual Vite+ consumers; remove only proven obsolete configuration. Do not weaken lint, AST-based architecture checks, type validation, coverage reporting or test gates.
- Logic: Audit remaining direct consumers on post-T0006 base. Retain Babel if architecture or type parsing still needs it; replace only with equivalent documented supported API. Do not change shared Vite+ configuration, CI, preview code or native observer. If a replacement requires a shared path or a new consumer introduced concurrently, retain dependency and record reason instead of weakening checks or importing undeclared transitive dependencies.

- Logic: Prefer supported native Vite+/Rust-backed AST APIs where pinned versions expose equivalent import/export, type-only, dynamic import and diagnostic semantics. No independent compiler or regex downgrade. Include all new on-demand discovery consumers in dependency inventory; retain a required parser if a replacement would touch paths outside exclusive write ownership.

## Expected output

- [ ] Dependency and toolchain configuration cleanup
  - Given the direct dependency audit and migrated source with legacy import rewriting retired where verified
  - When obsolete dependency/config consumers are removed or equivalently replaced and the lockfile is regenerated
  - Then each retained dependency is justified by current consumers, unused dependencies/configuration are absent, frozen install succeeds, and AST/type/coverage checks retain their semantics

- [ ] Verified retained dependency inventory
  - Given migrated source, final manifest and lockfile
  - When actual import consumers and frozen installation plus applicable AST/type/coverage checks are examined
  - Then each direct dependency is justified or safely removed, relevant checks pass and parser semantics are preserved
