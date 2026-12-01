# T0019 Layout IDs

## Status

- [ ] Doing
  - <Codex | GPT-6 | Unknown | 2026-12-01T13:13+08:00>
- [x] Done <2026-12-01T14:10+08:00 | 556c880e>

## Metadata

- Worktree: /Users/tonyyang/git/herdr-my-orca/.worktrees/2026-11-30-ai-first-architecture/0019-layout-ids
- Branch: epic/2026-11-30-ai-first-architecture/0019-layout-ids
- Base: 7f22d8c07bf4789064ead141b0f44cdb8d764bdf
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
- Write: layouts
- Write: mods
- Write: docs/persisted-state-compatibility.md
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Definitions src/config/definitions/layout-ids.ts. Existing center/terminal/tasks/settings/provider/right-sidebar-body values consumed by typed surfaces; header main entry mapped (T0024); verify remaining shared consumers. [Compatibility](../../../persisted-state-compatibility.md); map live layouts/.state before renames. Evidence 06b9735, aab56f0.
- Logic: Canonical definitions go in `src/config/definitions/layout-ids.ts`. Target layout IDs: `header-tab-bar`, `left-sidebar-navigation`, `left-sidebar-projects`, `main-content`, `terminal-page`, `welcome-page`, `agent-settings-page`, `model-providers-page`, `tasks-page`, `right-sidebar`, `right-sidebar-header`, `right-sidebar-content`, `right-sidebar-explorer`, `right-sidebar-agent-sessions`, `right-sidebar-attached-worktrees`, `right-sidebar-pr-checks`, `right-sidebar-source-control`, `right-sidebar-checks`, `right-sidebar-ports`, `bottom-navigation`, `bottom-status-bar`, `bottom-ports`, `floating-workspace`.
- Logic: Scope extension authorized by t1rp on 2026-12-01: write `scripts/benchmark-pages.py` and `scripts/benchmark-pages-test.py` to migrate native benchmark interactions/assertions to canonical Layout IDs; preserve assertion meaning and run `python3 -I scripts/benchmark-pages-test.py`.
- Logic: Scope extension rationale/evidence: native benchmark test `scripts/benchmark-pages-test.py` directly exercised old `center-stack`, `right-sidebar-body`, and old child IDs when preparing/dispatching interactions; leaving those identities stale would break native benchmark coverage after the layout migration. Updated only the two authorized scripts and retained the existing origin-page, fixture, route, and assertion semantics. Layout ID inventory and exact old→new/unchanged mappings, structural IDs, external host identities, and read-only `.state` inventory are recorded in `docs/persisted-state-compatibility.md`; `layouts/orca.json`, `src/config/definitions/layout-ids.ts`, runtime consumers, tests, and these two benchmark scripts are the inspected affected paths.
- Logic: Delivery mapping evidence: the first pack gate showed `right-sidebar-motion.ts` imports the canonical definition from `layout-ids.ts` in four independently delivered mods, so `orca-ui/shared/manifest.json` now maps that static definition into each consumer mod. The saved-state migration is likewise mapped into the header mod so its import stays bundle-local; outputs are generated only by `build-orca-ui.ts`.
- Logic: Scope finding: read-only consistency test inspection found `orca-ui/app.mjs:49` still declared settings/provider `layoutSlots` as `orca#agent-settings` and `orca#model-providers`, while `layouts/orca.json` uses `agent-settings-page` and `model-providers-page`; this mismatch was corrected under the separately authorized scope extension below.
- Logic: Scope extension authorized by t1rp on 2026-12-01: update only the `orca-agent-settings` `layoutSlots` in `orca-ui/app.mjs` from `orca#agent-settings`/`orca#model-providers` to `orca#agent-settings-page`/`orca#model-providers-page`, matching `layouts/orca.json`; do not change other app discovery logic. This resolves the layout ID consistency failure in `test/tooling/orca-ui-manifests.test.ts`.
- Logic: Additional scope extension authorized by t1rp on 2026-12-01: migrate every stale `orca-ui/app.mjs` layoutSlot that corresponds to a renamed node in `layouts/orca.json`, and only those Layout ID values. Complete `orca#` mapping: `header` → `header-tab-bar`; `sidebar-top` → `left-sidebar-navigation`; `sidebar-projects` → `left-sidebar-projects`; `terminals` → `terminal-page`; `landing` → `welcome-page`; `agent-settings` → `agent-settings-page`; `model-providers` → `model-providers-page`; `tasks` → `tasks-page`; `files` → `right-sidebar-explorer`; `agents` → `right-sidebar-agent-sessions`; `workspaces` → `right-sidebar-attached-worktrees`; `pr-checks-tab` → `right-sidebar-pr-checks`; `changes` → `right-sidebar-source-control`; `checks` → `right-sidebar-checks`; `ports` → `right-sidebar-ports`; `status-indicators` → `bottom-status-bar`; `ports-button` → `bottom-ports`. No Mod IDs or host panel values were changed.
- Logic: Additional scope extension authorized by t1rp on 2026-12-01: change only `scripts/titlebar-height.py`'s Orca `ROWS` key from `header` to `header-tab-bar`, because `test/tooling/titlebar-height.test.ts` runs this repair against the layout's header ID. For any other direct layout-ID script consumer, update only the exact old→new ID and record its path and mapping; do not change script logic.
- Logic: Discovery evidence: `vpx src/tooling/ui.ts` `pages`, `find button`, `where center`, `where terminals`, `outline orca-header`, `outline orca-tasks`, and `tree --map` were inspected; project-owned current IDs were cross-checked against `layouts/orca.json`, `src/config/definitions/layout-ids.ts`, `orca-ui/app.mjs`, all typed runtime consumers in `src/components`, `src/composables`, and `src/services`, build/shared mappings, and UI index tests. Live tree output was OCR/geometry, not used as a source of layout definitions.
- Logic: Compatibility verification: `test/services/desktop/layout-click-state-migration.test.ts` verifies exact legacy state IDs and active child values become canonical `layout.resize/show/hide/select` commands, canonical values win, and input `nodes` plus unrelated `file` user data remain unchanged. Delivery verification: `npm run pack:delivery` and `vpx src/tooling/verify-output.ts --delivery` passed. Native application restart/upgrade validation = NOT RUN (no native infrastructure); no live state was edited or synchronized.
- Logic: Final verification on 2026-12-01: `npm ci --no-audit --no-fund` exit 0; `npm run pack:ts` 0; `vpx src/tooling/build-orca-ui.ts --check --out .` 0 (521 managed files match); `npm run pack:delivery` 0; `vpx src/tooling/verify-output.ts --delivery` 0; `npm run check:ts` 0; `npm run check:ui-ids` 0 (398 definitions); `npm run check:architecture` 0; `node scripts/check-config.mjs` 0; `python3 -I scripts/benchmark-pages-test.py` 0 (24 tests); isolated full suite 0 (254 files, 1766 tests). `./node_modules/.bin/vp check` reports only the known Target `vite.config.ts` formatting issue. Native = NOT RUN.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Layout JSON, definitions, runtime consumers, discovery, native interaction mappings and tests agree on the specified target layout IDs. Provide a complete old→new map with persisted-state migration and external host identities explicitly preserved; installation/upgrade tests show user state survives.

- [x] Inventory all current Layout IDs.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then path-specific evidence records the result of the required inspection: Inventory all current Layout IDs.

- [x] Identify every consumer.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then path-specific evidence records the result of the required inspection: Identify every consumer.

- [x] Classify project-owned versus external host identities.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the candidate and recorded evidence satisfy this requirement: Classify project-owned versus external host identities.

- [x] Identify persisted state dependencies.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then path-specific evidence records the result of the required inspection: Identify persisted state dependencies.

- [x] Implement compatible migrations for project-owned identities.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the candidate contains a working, verified implementation of compatible migrations for project-owned identities.

- [x] Update layout JSON.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the affected layout JSON reflect the current canonical implementation.

- [x] Update runtime consumers.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the affected runtime consumers reflect the current canonical implementation.

- [x] Update configuration definitions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the affected configuration definitions reflect the current canonical implementation.

- [x] Update tests.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the affected tests reflect the current canonical implementation.

- [x] Update discovery.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the affected discovery reflect the current canonical implementation.

- [x] Update native interaction definitions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the affected native interaction definitions reflect the current canonical implementation.

- [x] Preserve installation and upgrade behavior.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the candidate preserves installation and upgrade behavior, as shown by applicable comparison or regression evidence.

- [x] Preserve existing user data.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect layout consumers and migration mappings and exercise compatibility and upgrade checks
  - Then the candidate preserves existing user data, as shown by applicable comparison or regression evidence.
