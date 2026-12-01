# T0026 UI ID validation

## Status

- [ ] Doing
  - `<Claude Code | Sonnet 5.5 | Medium | 2026-11-30T23:30+08:00>`
- [x] Done `<2026-11-30T23:55+08:00 | 57f576c0>`

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0026-ui-id-validation
- Branch: epic/2026-11-30-ai-first-architecture/0026-ui-id-validation
- Base: 63993c62
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src/tooling/ui-id-contract.ts
- Write: test/tooling
- Write: docs/ui-id-classification.md
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): VERIFIED.
- Logic: Upstream bd6e635 (historical): Later upstream UI ID checks passed with 340 definitions; historical proof, rerun on final candidate. [Tracker](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md#task-26-strengthen-ui-id-validation).
- Logic: src/tooling/ui-id-contract.ts + fixtures: duplicates, format, imports, hardcoded IDs, scope helpers, index identities, canonical/injected prefixes, malformed exports, aliases, generic item prefix. Preserve positive/negative fixtures; manual semantic review. 5ca96bb9 includes malformed-export and alias-resolution coverage; strict UI ID check 334 definitions/0 errors, 0 nonconforming values/hardcoded sites.
- Logic: 1b3323d: computed array positions (arithmetic, findIndex/indexOf) rejected; stable numeric domain IDs accepted. New Tab Menu action-specific IDs replace generic prefix. Focused UI ID tests 14 passed; type, strict UI ID (334/0), vp check and diff check passed; existing fixture length warning remains.
- Logic: Progress reconciliation on merged base 6c4b210: 10 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Executable strict UI-ID validator rejects every listed malformed, duplicate, missing, hardcoded, unresolved, generic-scope, index-based and invalid-prefix case; positive/negative fixtures demonstrate detection without false positives for valid IDs. Current tree passes strict validation; semantic exceptions explicitly reviewed.

- [x] Duplicate canonical definitions.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the strict UI ID checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Duplicate canonical definitions) and a corresponding valid fixture passes.

- [x] Invalid constant names.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the strict UI ID checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Invalid constant names) and a corresponding valid fixture passes.

- [x] Invalid ID formats.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the strict UI ID checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Invalid ID formats) and a corresponding valid fixture passes.

- [x] Hardcoded project-owned IDs.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the strict UI ID checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Hardcoded project-owned IDs) and a corresponding valid fixture passes.

- [x] Missing canonical definitions.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the strict UI ID checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Missing canonical definitions) and a corresponding valid fixture passes.

- [x] Invalid identifier imports.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the strict UI ID checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Invalid identifier imports) and a corresponding valid fixture passes.

- [x] Prohibited generic scope concatenation.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the strict UI ID checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Prohibited generic scope concatenation) and a corresponding valid fixture passes.

- [x] Clearly identifiable index-based runtime identities.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the strict UI ID checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Clearly identifiable index-based runtime identities) and a corresponding valid fixture passes.

- [x] Duplicate static identities.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the strict UI ID checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Duplicate static identities) and a corresponding valid fixture passes.

- [x] Invalid dynamic prefixes.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier run the strict UI ID checker and matching positive and negative fixtures
  - Then the validator rejects the invalid case (Invalid dynamic prefixes) and a corresponding valid fixture passes.
