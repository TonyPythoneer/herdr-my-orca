# T0022 Icons and assets

## Status

- [x] Doing
  - `<Codex | GPT-6 | Default | 2026-12-01T13:11+08:00>`
  - Owner authorization from t1rp (2026-12-01): disjoint write scopes may execute out of order in parallel; T0021 remains owned by t1rp and does not block T0022. Wait only on directly shared files.
- [x] Done
  - Integrated into refactor/ai-first-ui-architecture, 2026-12-01 (local fast-forward; not pushed). Verified by t1rp after rebase: full suite 1761 passed, build-orca-ui --check, pack:delivery, verify-output, check:ts/ui-ids/architecture. Native validation NOT RUN.

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0022-icons-and-assets
- Branch: epic/2026-11-30-ai-first-architecture/0022-icons-and-assets
- Base: ee0367c1f558209c27dc19580340432871b92deb
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src
- Write: test
- Write: mods
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: [Latest upstream asset/primitive audit](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/audit-primitives-assets.md).
- Logic: Upstream bd6e635 (historical): Lucide provenance: 103/178 SVGs matched (88 pinned, 15 historical), 75 unresolved; license and manifest preserved. Historical-license review and remaining groups still open. [Tracker](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md#task-22-complete-icon-and-asset-audit).
- Logic: 7dca276 audit: 178 SVGs, 0 byte-identical groups, 13 structural-equivalence groups (28 files). Changes-named chevron-right removed; active consumers share agent-settings-named canonical asset. Keep files-named alias for generated cards.js until source recovered. SCM golden path-only change reverse-verified in audit. No native glyph catalog; re-inventory and verify refs/packaging before further removal. [Current audit](https://github.com/TonyPythoneer/herdr-my-orca/blob/7dca276e1cdd188e68afbd67fa003a145489719b/docs/migration/audit-primitives-assets.md).
- Logic: Progress reconciliation on merged base 6c4b210: 15 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.
- Logic: 2026-12-01 candidate: `folder-plus--orca-files.svg` and `folder-plus--orca-landing.svg` have identical SVG dimensions, viewBox, paint attributes and path data (their bytes differ only by a trailing newline). Welcome Page now uses the files asset; the consumer map assigns it to both `orca-files` and `orca-landing`; the redundant landing file and its attribution row were removed. `test/delivered/orca-assets/config-assets.test.ts` verifies the canonical mapping, consumer list, absent old file, and retained Lucide license/attribution. Brand, agent and provider logo paths/colors/tint policies were not changed.
- Logic: 2026-12-01 candidate: the nine `WORKSPACE_CARD__SHARED_ASSET_PATHS` entries duplicated `SIDEBAR_PROJECTS__SHARED_ASSET_PATHS`; workspace cards now consume the latter from its single config owner. Generated `workspace-card.js` imports the delivered `sidebar-projects-assets.js`. No other reusable static asset definitions were duplicated by this change.
- Logic: Pinned `types/herdr/host.d.ts` exposes `svg(path: string)` and no native icon catalog/component; SVG path rendering remains the supported equivalent. Native visual/lifecycle validation is NOT RUN. Non-native delivery checks passed except `vp check`, which reports only pre-existing `vite.config.ts` formatting.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Current inventory maps generic icon/asset consumers and canonical resources. Equivalent native/owned assets reused only with geometry, theme and license parity; remove redundant files only after all consumers and packaging are updated. Brand, agent and provider logos retain color/tint and notices; delivery checks pass.

- [x] Inventory existing generic close icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory existing generic close icons.

- [x] Inventory chevron icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory chevron icons.

- [x] Inventory add icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory add icons.

- [x] Inventory search icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory search icons.

- [x] Inventory check icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory check icons.

- [x] Inventory menu icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory menu icons.

- [x] Inventory refresh icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory refresh icons.

- [x] Inventory collapse and expand icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory collapse and expand icons.

- [x] Identify equivalent native icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Identify equivalent native icons.

- [x] Identify duplicate visual assets.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Identify duplicate visual assets.

- [x] Reuse existing assets where geometry, appearance, theming, and licensing are equivalent.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the applicable consumers reuse existing assets where geometry, appearance, theming, and licensing are equivalent and preserve equivalent behavior.

- [x] Remove safely redundant assets.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the specified obsolete or redundant items are absent: safely redundant assets.

- [x] Centralize reusable static asset definitions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then there is one semantic configuration owner for reusable static asset definitions, with consumers using it and existing values preserved unless approved.

- [x] Preserve brand logos.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the candidate preserves brand logos, as shown by applicable comparison or regression evidence.

- [x] Preserve agent logos.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the candidate preserves agent logos, as shown by applicable comparison or regression evidence.

- [x] Preserve provider logos.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the candidate preserves provider logos, as shown by applicable comparison or regression evidence.

- [x] Preserve original logo color policy.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the candidate preserves original logo color policy, as shown by applicable comparison or regression evidence.

- [x] Preserve theme-tinting policy.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the candidate preserves theme-tinting policy, as shown by applicable comparison or regression evidence.

- [x] Preserve licensing and notices.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the candidate preserves licensing and notices, as shown by applicable comparison or regression evidence.
