# T0010 Source Control

## Status

- [ ] Doing
- [x] Done `<2026-11-30T22:30+08:00 | b69547ba>`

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

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Source Control UI renders groups, entries, actions and dialogs; Git/GitHub status, numstat, conflict, stage, discard, commit/push/PR and availability are service-owned. Refresh/errors coordinated outside rendering; canonical settings/IDs/assets. Preserve command semantics, staged/unstaged/conflict distinctions and confirmations; exact reverse-golden equivalence and regression tests.

- [ ] Move Git command execution into Git or source-control services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for Git command execution is Git or source-control services, not the previous inappropriate owner.

- [ ] Move GitHub CLI execution into appropriate services.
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

- [ ] Move conflict classification and resolution operations into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for conflict classification and resolution operations is services, not the previous inappropriate owner.

- [ ] Move staging and unstaging operations into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for staging and unstaging operations is services, not the previous inappropriate owner.

- [ ] Move discard operations into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for discard operations is services, not the previous inappropriate owner.

- [ ] Move commit and push operations into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for commit and push operations is services, not the previous inappropriate owner.

- [ ] Move pull request creation and retrieval into services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for pull request creation and retrieval is services, not the previous inappropriate owner.

- [ ] Move business action availability calculations into appropriate domain logic.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the canonical owner for business action availability calculations is appropriate domain logic, not the previous inappropriate owner.

- [ ] Separate reusable refresh, loading, and error coordination.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then there is distinct ownership for reusable refresh, loading, and error coordination without duplicated logic.

- [ ] Separate cohesive source-control UI sections where appropriate.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then there is distinct ownership for cohesive source-control UI sections where appropriate without duplicated logic.

- [ ] Keep rendering of change groups, file entries, action toolbars, dialogs, and status indicators within product components.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the candidate retains the required ownership or behavior: rendering of change groups, file entries, action toolbars, dialogs, and status indicators within product components.

- [ ] Centralize source-control UI settings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then there is one semantic configuration owner for source-control UI settings, with consumers using it and existing values preserved unless approved.

- [ ] Centralize source-control runtime policy.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then there is one semantic configuration owner for source-control runtime policy, with consumers using it and existing values preserved unless approved.

- [ ] Centralize static identifiers and assets.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then there is one semantic configuration owner for static identifiers and assets, with consumers using it and existing values preserved unless approved.

- [x] Rename ambiguous vocabulary, including `gitTone`.
  - Given the historical tracker marked this requirement verified, but the current candidate still requires revalidation
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the required semantic naming is reflected in ambiguous vocabulary, including `gitTone`, with affected consumers updated.

- [ ] Preserve staged, unstaged, and conflict status distinctions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the candidate preserves staged, unstaged, and conflict status distinctions, as shown by applicable comparison or regression evidence.

- [ ] Preserve existing confirmation and destructive-action behavior.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the candidate preserves existing confirmation and destructive-action behavior, as shown by applicable comparison or regression evidence.

- [ ] Preserve Git and GitHub command semantics.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Source Control owners and exercise Git actions, status distinctions and reverse-golden regression tests
  - Then the candidate preserves Git and GitHub command semantics, as shown by applicable comparison or regression evidence.
