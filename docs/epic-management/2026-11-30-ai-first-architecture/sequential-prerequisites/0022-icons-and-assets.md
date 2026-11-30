# T0022 Icons and assets

## Status
- [ ] Doing
- [ ] Done

## Metadata
- Worktree:
- Branch:
- Base:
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

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Current inventory maps generic icon/asset consumers and canonical resources. Equivalent native/owned assets reused only with geometry, theme and license parity; remove redundant files only after all consumers and packaging are updated. Brand, agent and provider logos retain color/tint and notices; delivery checks pass.

- [ ] Inventory existing generic close icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory existing generic close icons.

- [ ] Inventory chevron icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory chevron icons.

- [ ] Inventory add icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory add icons.

- [ ] Inventory search icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory search icons.

- [ ] Inventory check icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory check icons.

- [ ] Inventory menu icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory menu icons.

- [ ] Inventory refresh icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory refresh icons.

- [ ] Inventory collapse and expand icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Inventory collapse and expand icons.

- [ ] Identify equivalent native icons.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Identify equivalent native icons.

- [ ] Identify duplicate visual assets.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then path-specific evidence records the result of the required inspection: Identify duplicate visual assets.

- [ ] Reuse existing assets where geometry, appearance, theming, and licensing are equivalent.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the applicable consumers reuse existing assets where geometry, appearance, theming, and licensing are equivalent and preserve equivalent behavior.

- [ ] Remove safely redundant assets.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the specified obsolete or redundant items are absent: safely redundant assets.

- [ ] Centralize reusable static asset definitions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then there is one semantic configuration owner for reusable static asset definitions, with consumers using it and existing values preserved unless approved.

- [ ] Preserve brand logos.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the candidate preserves brand logos, as shown by applicable comparison or regression evidence.

- [ ] Preserve agent logos.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the candidate preserves agent logos, as shown by applicable comparison or regression evidence.

- [ ] Preserve provider logos.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the candidate preserves provider logos, as shown by applicable comparison or regression evidence.

- [ ] Preserve original logo color policy.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the candidate preserves original logo color policy, as shown by applicable comparison or regression evidence.

- [ ] Preserve theme-tinting policy.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the candidate preserves theme-tinting policy, as shown by applicable comparison or regression evidence.

- [ ] Preserve licensing and notices.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect asset inventory, references, packaging, provenance and license/theme compatibility
  - Then the candidate preserves licensing and notices, as shown by applicable comparison or regression evidence.
