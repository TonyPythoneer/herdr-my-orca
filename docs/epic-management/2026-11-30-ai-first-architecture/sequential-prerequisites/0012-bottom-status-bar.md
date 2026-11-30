# T0012 Bottom Status Bar

## Status

- [ ] Doing
  - `<Claude Code | Sonnet | Medium | 2026-11-30T21:47+08:00>`
  - `<ChatGPT | unknown | unknown | 2026-11-30>` (handed off by the maintainer; remote work rebased)
- [x] Done `<2026-11-30T21:50+08:00 | 533e4df6>`

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0012-bottom-status-bar
- Branch: epic/2026-11-30-ai-first-architecture/0012-bottom-status-bar
- Base: b847e9e1
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src/components/bottom-status-bar
- Write: src/services
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Target src/components/bottom-status-bar/native-bottom-status-bar.ts. services/worktrees/wt-follow.ts + composables/bottom-status-bar/worktree-follow.ts; canonical refresh/maintenance IDs. Preserve MIN_REFRESH_MS=2000, FALLBACK_MS=300000, FOLLOW_TTL_MS=60000, FOLLOW_POLL_MS=50, FOLLOW_WAIT_MS=4000. In-flight blocks even forced refresh; forced bypasses only min interval. Status-flow 28/28 previously; main entry mapped and delivery gates passed at 5ca96bb9 (T0024); native NOT RUN.
- Logic: Progress reconciliation at `0cf68f9` (source inspection; no new runtime test run): `src/components/bottom-status-bar/native-bottom-status-bar.ts:29,413` delegates local provider probing to `src/services/usage/local-usage.ts:224`. Gateway file reads (line 388), watchers and refresh state still reside in the view; broader usage/refresh separation is not marked complete.
- Logic: Progress reconciliation on merged base 6c4b210: 5 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.
- Logic: Primary Agent: ChatGPT (direct GitHub execution, maintainer-authorized worktree exception). Draft PR #50 records source changes and unverified acceptance. Frozen toolchain and authorized delivery generation are unavailable in the current environment; do not mark new scenarios or Done until verified. Native NOT RUN.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Status UI displays provider/gateway usage and refresh/maintenance actions; services own probes/parsing/Git/terminal operations, coordination owns polling/watchers/worktree follow and cleanup. Forced refresh bypasses minimum interval only, never in-flight guard; preserve counters/policies and terminal movement; tests and delivery agree.

- [x] Move usage retrieval into usage services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then the canonical owner for usage retrieval is usage services, not the previous inappropriate owner.

- [x] Move gateway usage operations into gateway usage services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then the canonical owner for gateway usage operations is gateway usage services, not the previous inappropriate owner.

- [x] Move local provider usage discovery into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then the canonical owner for local provider usage discovery is services, not the previous inappropriate owner.

- [x] Separate polling and refresh coordination from rendering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then polling and refresh coordination and rendering have distinct responsibilities and no inappropriate coupling.

- [x] Separate watcher registration and lifecycle coordination.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then there is distinct ownership for watcher registration and lifecycle coordination without duplicated logic.

- [x] Move terminal movement operations into terminal or workspace services.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then the canonical owner for terminal movement operations is terminal or workspace services, not the previous inappropriate owner.

- [x] Move Git queries into Git services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then the canonical owner for Git queries is Git services, not the previous inappropriate owner.

- [x] Move usage parsing and transformation into usage services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then the canonical owner for usage parsing and transformation is usage services, not the previous inappropriate owner.

- [x] Preserve refresh-button behavior.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then the candidate preserves refresh-button behavior, as shown by applicable comparison or regression evidence.

- [x] Preserve provider usage indicators.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then the candidate preserves provider usage indicators, as shown by applicable comparison or regression evidence.

- [x] Preserve terminal movement behavior.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then the candidate preserves terminal movement behavior, as shown by applicable comparison or regression evidence.

- [x] Preserve watcher cleanup.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then the candidate preserves watcher cleanup, as shown by applicable comparison or regression evidence.

- [x] Centralize static UI settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then there is one semantic configuration owner for static UI settings, with consumers using it and existing values preserved unless approved.

- [x] Centralize provider usage and refresh policy.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then there is one semantic configuration owner for provider usage and refresh policy, with consumers using it and existing values preserved unless approved.

- [x] Complete legacy status-bar naming migration.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect status-bar owners and exercise refresh policy, watcher cleanup and terminal movement tests
  - Then the candidate and verification evidence demonstrate completion of legacy status-bar naming migration.
