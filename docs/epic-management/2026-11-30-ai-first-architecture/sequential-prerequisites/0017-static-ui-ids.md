# T0017 Static UI IDs

## Status

- [x] Doing
  - <Claude Code | Sonnet 5.5 | Unknown | 2026-12-01T12:30+08:00>
- [x] Done
  - Integrated into refactor/ai-first-ui-architecture, 2026-12-01 (local fast-forward; not pushed). Native validation NOT RUN. `mods/orca-sidebar-projects/cards.js` is unmanaged legacy (#37), not edited.

## Metadata

- Worktree: /Users/tonyyang/git/herdr-my-orca/.worktrees/2026-11-30-ai-first-architecture/0017-static-ui-ids
- Branch: epic/2026-11-30-ai-first-architecture/0017-static-ui-ids
- Base: 7e0e5d0e0e387962cad72b77820665984893c756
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
- Write: docs/ui-id-classification.md
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Upstream bd6e635 (historical): Welcome Page static IDs, header active-tab-bottom-curve prefix and four Bottom Navigation button IDs have definitions and reverse mappings; current UI-ID validation reported green. [Tracker](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md#task-17-complete-static-ui-id-migration).
- Logic: Definitions src/config/definitions/ui-ids; keep [classification](../../../ui-id-classification.md) synced (test input). New-tab/split/context reverse-golden proofs; pane-header actions/roles, workspace option/install link migrated in earlier slice. Recheck deferred header/SCM/status/launch/agent sidebar against current mappings (T0024). Evidence e1924da, adc8d9d, 4f44958.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): Source Control dialog IDs (2026-11-30): the Create PR and Force Push Cancel/Confirm controls now use their four existing canonical constants. The golden normalizes only these exact four ID values back to their pre-migration strings, and the classification rows point to the actual `native-source-control.ts` consumers. Focused golden passed (3 tests); strict UI-ID validation reports 340 definitions with 0 errors and 0 hardcoded sites; architecture check passed (657 files, 436 runtime edges); delivery pack and output verification passed. Native validation: `NOT RUN`.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): Agent Settings Page IDs (2026-11-30): replaced 15 inline LiteLLM, permission, refresh, conflict, and detection IDs in `page-view.ts` with individually exported constants in `agent-settings-page-ids.ts`. Exact old-to-new mappings are recorded and the migration-map test passes. The typed Agent Settings output was regenerated through `pack:ts` and `build-orca-ui.ts`; strict-checker and full-suite results are pending for the combined changes. No Agent Settings page golden exists to update.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): Source Control discard IDs now use their existing canonical constants in the UI source. Old-to-new mappings are recorded in `docs/ui-id-classification.md`; the golden test maps those exact three new values back to the prior values before hashing, so unrelated output drift still fails.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Each project-owned static ID is a complete individually exported string constant in its semantic surface definition; all consumers use it, no hardcoded or duplicate canonical IDs. Classification records and accessible labels match. Strict ID check and exact reverse-golden proof pass.

- [x] Ensure every project-owned static UI ID is an individually exported complete string literal.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect static UI ID definitions and consumers and run strict ID and reverse-golden checks
  - Then every project-owned static UI ID is an individually exported complete string literal.

- [x] Place every definition under `src/config/definitions/ui-ids/`.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect static UI ID definitions and consumers and run strict ID and reverse-golden checks
  - Then the candidate satisfies the specified placement: every definition under `src/config/definitions/ui-ids/`.

- [x] Group definitions according to their actual UI surfaces.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect static UI ID definitions and consumers and run strict ID and reverse-golden checks
  - Then the definitions reflect the required grouping: definitions according to their actual UI surfaces.

- [x] Ensure constant names describe the actual control or action.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect static UI ID definitions and consumers and run strict ID and reverse-golden checks
  - Then constant names describe the actual control or action.

- [x] Ensure ID values describe the actual control or action.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect static UI ID definitions and consumers and run strict ID and reverse-golden checks
  - Then ID values describe the actual control or action.

- [x] Eliminate duplicate canonical definitions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect static UI ID definitions and consumers and run strict ID and reverse-golden checks
  - Then no applicable instances remain of duplicate canonical definitions.

- [x] Eliminate hardcoded project-owned IDs from implementation files.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect static UI ID definitions and consumers and run strict ID and reverse-golden checks
  - Then no applicable instances remain of hardcoded project-owned IDs from implementation files.

- [x] Ensure independent surfaces have independent identities.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect static UI ID definitions and consumers and run strict ID and reverse-golden checks
  - Then independent surfaces have independent identities.

- [x] Preserve accessible labels.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect static UI ID definitions and consumers and run strict ID and reverse-golden checks
  - Then the candidate preserves accessible labels, as shown by applicable comparison or regression evidence.
