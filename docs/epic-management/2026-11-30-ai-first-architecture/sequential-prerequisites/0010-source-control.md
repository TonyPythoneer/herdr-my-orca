# T0010 Source Control

## Status

- [ ] Doing
  - `<Claude Code | Haiku 5.5 | High | 2026-11-30T21:20+08:00>`
- [x] Done `<2026-11-30T22:45+08:00 | e28010e1>`

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0010-source-control
- Branch: epic/2026-11-30-ai-first-architecture/0010-source-control
- Base: 89b72f4ca1ca91ce268fd263837559634bf67827
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src/components/source-control
- Write: src/components
- Write: src/services/source-control
- Write: src/services
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Upstream bd6e635 (historical): gitTone → gitStatusColor in mapped Source Control/File Explorer; source and delivery regenerated. [Tracker](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md#task-10-complete-source-control-responsibility-separation).
- Logic: Target src/components/source-control/native-source-control.ts. services/source-control/git-status.ts extracts retrieval/numstat/status; preserve parseStatus used by Explorer delivery. Main entry mapped (T0024). 5ca96bb9 renamed hoveredFilePath/isCommitMenuOpen/isCommitMessageFocused to the test contract; reverse mapping matched 25 render, 133 flow, 9 handler records; 35 UI IDs unchanged; golden test passed. No blind golden rewrite.
- Logic: Progress reconciliation at `0cf68f9` (source inspection; no new runtime test run): `src/services/source-control/git-status.ts` owns `loadStatus`, `readNumstat`, the status command and both staged/unstaged numstat queries; `native-source-control.ts:78` imports `loadStatus`. Prior git-status focused tests and build checks are recorded below. Other Git/GitHub actions and conflict resolution remain open.
- Logic: Progress reconciliation on merged base 6c4b210: 3 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.
- Logic: Batch 1 (execution ownership): native-source-control.ts no longer calls `exec`. Git runs through `runGit`/`gitIn` (git-commands.ts), GitHub CLI through `ghIn`, and sequences through git-operations.ts (`runGitSequence`, `rebaseOntoRemoteBase`, `resolveConflictFile`, `discardPathsInTree`, `stageCommands`/`unstageCommands`, `stageAllCommands`, `discardFileCommands`, `REMOTE_COMMANDS`). Commit argv is `commitArgs` (commit-push.ts); commit availability is `commitActionFor` (commit-action.ts). Status retrieval is owned by repository-status.ts (`loadRepositoryStatus`, previously dead duplicate code). git-status.ts is reduced to Explorer's `parseStatus` because it ships to mods/orca-files and must not import modules that are not mapped there. Numstat parsing is single-sourced as `parseNumstat` in change-status.ts. Evidence: `vp test run` on components/source-control, services/source-control, composables/source-control, components/diff, components/file-explorer = 24 files, 86 tests passed; main.golden.json unchanged; `vp lint ... --max-warnings 0` exit 0; architecture-contract 0 errors; ui-id-contract --strict 0 errors; `vp pack` ok; `build-orca-ui --out .` wrote 9 expected managed files, `--check` then reports 376 matching. Native (`native-*`, UI E2E) = NOT RUN.

- Logic: Batch 2 (UI ownership): native-source-control.ts delegates rendering to change-list-view.ts (sectionNodes, tooManyBanner, emptyState, change groups, file rows, action toolbars), commit-form-view.ts (commitForm), entry-menu-view.ts (entryMenuView), create-pr-dialog.ts (createPrDialog) and dialog-shell.ts/workspace-location.ts/change-presentation.ts helpers; the duplicated native copies were removed (AST-verified removal of 56 declarations). Module-level mainChangesView is replaced by setMainChangesView/getMainChangesView so the entry-menu resolution path keeps working. Stage/unstage literals in change-list-view.ts now use stagePaths/unstagePaths and stageAllCommands. isKeepDeletion moved from the component presentation module into change-status.ts (business rule). Still in the product component by design: discard and force-push dialog bodies, rootKeyDown, and the view-state enable flags (busy, root presence) in menus. Evidence: source-control suites 24 files/86 tests passed including main.golden.json (byte-identical); vp lint --type-aware --type-check --max-warnings 0 exit 0; architecture 0 errors; ui-id --strict 0 errors; build-orca-ui --check 376 match after regeneration. Native = NOT RUN.

- Logic: Batch 3 (coordination, config, assets): operation busy/note lifecycle now goes through composables/source-control/operation-state.ts (`beginOperation`/`endOperation`) at every site that clears both busy and busyReason; refresh/watch remain the single loader in the class (no duplicate loader). Runtime policy: refresh interval, status-entry cap and the discard git-output cap are read from config/system-settings/source-control.ts (duplicates removed from native and discard-snapshot). UI settings: dialog widths/button height/list max height from ui-settings; too-many-changes notice colors and entry-menu width added to ui-settings (values preserved). Assets: commit-menu chevron, pull-request, file and triangle-alert icon paths are constants in config/definitions/orca-changes-assets.ts; no static mods/orca-assets literals remain in source-control UI (dynamic fallback in sharedAsset kept). IDs: unchanged, ui-id contract 0 hardcoded sites. Evidence: `vp test run test` (full suite) = 218 files, 1644 tests passed, including test/tooling/build-orca-ui and sync-shared; main.golden.json unchanged; lint --type-aware --type-check --max-warnings 0 exit 0; architecture 0 errors; ui-id --strict 0 errors; `vp pack` ok; `build-orca-ui --out . --force` regenerated 8 managed files, `--check` 376 match. Native = NOT RUN.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Source Control UI renders groups, entries, actions and dialogs; Git/GitHub status, numstat, conflict, stage, discard, commit/push/PR and availability are service-owned. Refresh/errors coordinated outside rendering; canonical settings/IDs/assets. Preserve command semantics, staged/unstaged/conflict distinctions and confirmations; exact reverse-golden equivalence and regression tests.

- [x] Move Git command execution into Git or source-control services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for Git command execution is Git or source-control services, not the previous inappropriate owner.

- [x] Move GitHub CLI execution into appropriate services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for GitHub CLI execution is appropriate services, not the previous inappropriate owner.

- [x] Move repository status retrieval into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for repository status retrieval is services, not the previous inappropriate owner.

- [x] Move Numstat retrieval and parsing into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for Numstat retrieval and parsing is services, not the previous inappropriate owner.

- [x] Move conflict classification and resolution operations into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for conflict classification and resolution operations is services, not the previous inappropriate owner.

- [x] Move staging and unstaging operations into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for staging and unstaging operations is services, not the previous inappropriate owner.

- [x] Move discard operations into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for discard operations is services, not the previous inappropriate owner.

- [x] Move commit and push operations into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for commit and push operations is services, not the previous inappropriate owner.

- [x] Move pull request creation and retrieval into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for pull request creation and retrieval is services, not the previous inappropriate owner.

- [x] Move business action availability calculations into appropriate domain logic.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for business action availability calculations is appropriate domain logic, not the previous inappropriate owner.

- [x] Separate reusable refresh, loading, and error coordination.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then there is distinct ownership for reusable refresh, loading, and error coordination without duplicated logic.

- [x] Separate cohesive source-control UI sections where appropriate.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then there is distinct ownership for cohesive source-control UI sections where appropriate without duplicated logic.

- [x] Keep rendering of change groups, file entries, action toolbars, dialogs, and status indicators within product components.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the candidate retains the required ownership or behavior: rendering of change groups, file entries, action toolbars, dialogs, and status indicators within product components.

- [x] Centralize source-control UI settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then there is one semantic configuration owner for source-control UI settings, with consumers using it and existing values preserved unless approved.

- [x] Centralize source-control runtime policy.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then there is one semantic configuration owner for source-control runtime policy, with consumers using it and existing values preserved unless approved.

- [x] Centralize static identifiers and assets.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then there is one semantic configuration owner for static identifiers and assets, with consumers using it and existing values preserved unless approved.

- [x] Rename ambiguous vocabulary, including `gitTone`.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the required semantic naming is reflected in ambiguous vocabulary, including `gitTone`, with affected consumers updated.

- [x] Preserve staged, unstaged, and conflict status distinctions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the candidate preserves staged, unstaged, and conflict status distinctions, as shown by applicable comparison or regression evidence.

- [x] Preserve existing confirmation and destructive-action behavior.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the candidate preserves existing confirmation and destructive-action behavior, as shown by applicable comparison or regression evidence.

- [x] Preserve Git and GitHub command semantics.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the candidate preserves Git and GitHub command semantics, as shown by applicable comparison or regression evidence.
