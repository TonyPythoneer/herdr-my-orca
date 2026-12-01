# T0020 Mod IDs

## Status

- [ ] Doing
  - <Codex | GPT-6 | Unknown | 2026-12-01T14:17+08:00>
- [x] Done <2026-12-01T14:35+08:00 | >

## Metadata

- Worktree: /Users/tonyyang/git/herdr-my-orca/.worktrees/2026-11-30-ai-first-architecture/0020-mod-ids
- Branch: epic/2026-11-30-ai-first-architecture/0020-mod-ids
- Base: 9d96a43d2ba7762bf4978c3e4ce4fe1eff3fdaa9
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
- Write: scripts
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Upstream bd6e635 (historical): Six main.js rows mapped; checked-in layout/keymap/shared-key/install-path consumers audited; live compatibility still unverified. No actual mod rename. [Tracker](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md#task-20-complete-mod-id-migration).
- Logic: Definitions src/config/definitions/mod-ids.ts. Retain runtime values until compatible migration verified; six renames below remain required. [Compatibility](../../../persisted-state-compatibility.md); verify layout/state/keymaps/commands/paths/assets/manifests/install/upgrade. #37 only blocks affected delivery.
- Logic: - `orca-agent-flyout` → `orca-agent-launch-options`
- Logic: - `orca-tab-dropdown` → `orca-new-tab-menu`
- Logic: - `orca-status-footer` → `orca-bottom-navigation`
- Logic: - `orca-status-bar` → `orca-bottom-status-bar`
- Logic: - `orca-float-workspace` → `orca-floating-workspace`
- Logic: - `orca-landing` → `orca-welcome-page`
- Logic: Progress reconciliation on merged base 6c4b210: 1 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.
- Logic: T0020 execution discovery on base 9d96a43: `vpx src/tooling/ui.ts find button`, `where orca-agent-flyout`, `outline orca-agent-flyout`, `pages`, and `config find mod-ids` were inspected. `tree --map` returned `Expected exactly one visible Herdr window, found 0`; live tree and live input are NOT RUN. Source inventory confirmed six mapped main entries, 24 build outputs and 72 shared outputs, six directory-derived manifests, four layout Mod references, the `keys.json` floating-workspace shortcut, `orca-ui` Mod discovery/edges, cross-Mod popup/shared keys, resource paths, and status-line installation paths.
- Logic: Direct-consumer scope extension from user instruction on 2026-12-01: changed only exact old→new Mod ID/key/path literals in `keys.json`, `.github/workflows/ci.yml`, and `orca-ui/app.mjs`; no control flow changed. These files are outside the listed Write paths but are direct consumers. `mods/orca-assets` physical asset names are not Mod IDs and remain unchanged.
- Logic: Implementation: canonical IDs and constant names in `src/config/definitions/mod-ids.ts`; all six `mods/<id>/mod.json` paths and mapped delivery outputs moved to canonical directories; `src/build-entries.json`, `orca-ui/shared/manifest.json`, `layouts/orca.json`, `orca-ui` discovery, source consumers, shared runtime keys, commands, resource paths, fixtures and tests migrated. Generated JS was regenerated only by `vpx src/tooling/build-orca-ui.ts --out .` after `npm run pack:ts`.
- Logic: Compatibility implementation: retained the exact old→new mapping in `scripts/migrate-mod-id-config.py`, which transforms keymap actions, layout Mod references and the documented Claude status-line path from stdin to stdout without modifying installed files. Existing Python regression fixtures verify preservation of unrelated/custom data, idempotence, legacy status-line command fallback, and sync refusal for partial rename. Live install directories and unmanaged files were not inspected or edited; native restart/upgrade remains NOT RUN.
- Logic: Final verification on 2026-12-01: `npm ci --no-audit --no-fund` exit 0; `npm run pack:ts` exit 0; `vpx src/tooling/build-orca-ui.ts --check --out .` exit 0 (521 managed files match); `npm run pack:delivery` exit 0 (756 installation files, 521 manifest outputs); `vpx src/tooling/verify-output.ts --delivery` exit 0; `./node_modules/.bin/vp check` exit 1 only for pre-existing Target `vite.config.ts` formatting (all changed files formatted); `npm run check:ts` exit 0; `npm run check:ui-ids` exit 0 (398 definitions); `npm run check:architecture` exit 0; `node scripts/check-config.mjs` exit 0 (66 JSON, 24 mod manifests, 1 layout); `python3 -I scripts/migrate-mod-id-config-test.py` exit 0 (8 tests); isolated full Vitest command exit 0 (257 files, 1777 tests). Native tree/install/restart upgrade = NOT RUN because no visible Herdr window or native infrastructure. User instructed this branch to be marked Done before integration; integrated SHA is intentionally blank for t1rp to fill after serialized integration.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then All six specified mod renames reach manifests, layout, command/keymap, delivery, resource and installation/upgrade consumers consistently. One canonical spelling per identity; compatibility migration preserves live user data. Verify authorized build and upgrade behavior, document real #37 dependencies rather than inventing delivery.

- [x] Audit all remaining Mod IDs.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then path-specific evidence records the result of the required inspection: Audit all remaining Mod IDs.

- [x] Update applicable mod manifests.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected applicable mod manifests reflect the current canonical implementation.

- [x] Update applicable layout references.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected applicable layout references reflect the current canonical implementation.

- [x] Update applicable build manifests.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected applicable build manifests reflect the current canonical implementation.

- [x] Update command references.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected command references reflect the current canonical implementation.

- [x] Update keymaps.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected keymaps reflect the current canonical implementation.

- [x] Update resource paths.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected resource paths reflect the current canonical implementation.

- [x] Update asset references.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected asset references reflect the current canonical implementation.

- [x] Update installation references.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected installation references reflect the current canonical implementation.

- [x] Update upgrade references.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected upgrade references reflect the current canonical implementation.

- [x] Update discovery mappings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected discovery mappings reflect the current canonical implementation.

- [x] Update tests.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the affected tests reflect the current canonical implementation.

- [x] Preserve compatibility and user data.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect mod consumers and migration mappings and exercise authorized build, installation and upgrade checks
  - Then the candidate preserves compatibility and user data, as shown by applicable comparison or regression evidence.
