# AI-First Architecture Migration: Tracking Checklist

This is the single resume point for the remaining migration. It keeps the full
31-task checklist from the owner's brief, with one status per task and the
evidence for each completed item. Do not shorten it, remove tasks, or narrow the
acceptance criteria. The architecture contract is `AGENTS.md`; this document
records progress against it.

## Status legend

```text
TODO
IN PROGRESS
IMPLEMENTED
VERIFIED
BLOCKED BY EXTERNAL DEPENDENCY
NATIVE VALIDATION NOT RUN
```

A task is `VERIFIED` only when every applicable acceptance criterion is met and
the evidence is recorded below. Native validation (native-* scripts, native UI
E2E, screenshots, native benchmarks, native mouse input, hit-testing, AI
readability benchmark) is recorded as `NATIVE VALIDATION NOT RUN` unless the
designated native CI environment has produced evidence. It is never `PASSED`.

## Baseline gates (before this migration pass)

Measured on branch `refactor/ai-first-ui-architecture` at `b52c57b` after
`npm ci` (the worktree's `node_modules` was empty before the install). Commands
mirror the non-native steps of `.github/workflows/ci.yml`.

| Gate                                | Command                                                                | Result                                                                        |
| ----------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Format and lint                     | `./node_modules/.bin/vp check`                                         | exit 1: formatting issue in `spike/REPORT.md` (pre-existing baseline failure) |
| Type-aware lint and type check      | `npm run check:ts`                                                     | exit 0                                                                        |
| Configuration and manifests         | `node scripts/check-config.mjs`                                        | exit 0                                                                        |
| Strict UI ID validation             | `npm run check:ui-ids`                                                 | exit 0                                                                        |
| Pack TypeScript                     | `npm run pack:ts`                                                      | exit 0                                                                        |
| Unit and logic tests                | `npm run test:ts`                                                      | exit 0, 165 files, 1405 tests passed                                          |
| Generated Orca UI                   | `./node_modules/.bin/vpx src/tooling/build-orca-ui.ts --check --out .` | exit 0                                                                        |
| Pack delivery                       | `npm run pack:delivery`                                                | exit 0                                                                        |
| Verify delivery                     | `./node_modules/.bin/vpx src/tooling/verify-output.ts --delivery`      | exit 0                                                                        |
| Tests leave tracked files unchanged | `git diff --exit-code`                                                 | exit 0                                                                        |
| Native validation                   | native-* scripts, native UI E2E, screenshots, benchmarks               | NATIVE VALIDATION NOT RUN (no native environment in this session)             |

Note: an earlier run with empty `node_modules` produced 27 false failures
(`exit null`, missing `vpx`). Those were environment failures and are not
baseline code failures.

## Coordination

- Lead: `t1p2` (Claude Code, this session).
- Helper: pi + kilo worker `t1p3` in this worktree, requested by the owner. The
  helper receives small, scoped briefs, owns only the files listed in its brief,
  does not commit, and reports back with `hc send t1p2`.
- Only the lead commits. Commits use explicit paths.

## Task 1: Preserve the Canonical Architecture

Status: IN PROGRESS

- [x] Ensure the canonical source structure remains: `src/primitives/`, `src/components/`, `src/composables/`, `src/services/`, `src/config/`, `src/tooling/`.
- [x] Ensure `src/mods/` does not exist.
- [x] Keep root `mods/` as the deployment destination only.
- [x] Keep native entry points colocated with their semantic component owners using `native-<role>.ts`.
- [ ] Eliminate any remaining source organization that mirrors deployment mod directories rather than actual responsibilities.
- [ ] Ensure tests mirror their canonical source owners.
- [ ] Preserve `test/delivered/` exclusively for delivered-only implementations.

Do not introduce generic `shared`, `common`, `helpers`, `utils`, `features`, `containers`, or `misc` directories.

Expected result: Every source file has a clear semantic owner, and its location communicates its responsibility without requiring additional documentation.

Evidence:

- Baseline: `src/mods/` absent; top-level `src/` holds only the six canonical layers plus `build-entries.json`.
- Current audit (2026-11-30): top-level `src/` still contains only the six canonical layers plus `build-entries.json`; `src/mods/` is absent; all 24 `main.js` build entries point to a `native-*.ts` under `src/components/`; root `mods/` remains deployment outputs. The remaining source-directory and test-mirror audit stays open under Task 14/27.
- Open: `test/shared/` has been removed. `test/helpers/` contains the shared fixture and handler-capture test tools (`orca-ui-fixture.ts`, `capture-handlers.loader.mjs`); Task 27 still owns the final test ownership review.

## Task 2: Complete New Tab Menu Responsibility Separation

Status: IN PROGRESS

Target: `src/components/new-tab-menu/native-new-tab-menu.ts` (1106 lines at baseline).

- [ ] Move agent catalog retrieval and refresh operations into the appropriate agent catalog service.
- [ ] Move agent availability detection into agent discovery services.
- [ ] Move model retrieval and model cache operations into model-related services.
- [ ] Move agent manager configuration reading and parsing into configuration services.
- [ ] Move launch argument construction into agent launch services.
- [ ] Move reusable agent and model selection state into appropriately named composables where genuine reuse or workflow coordination exists.
- [ ] Move loading, error, and asynchronous refresh coordination out of rendering methods.
- [ ] Move remaining static layout, spacing, dimensions, and interaction settings into `config/ui-settings/new-tab-menu.ts`.
- [ ] Move remaining polling, caching, retry, and refresh policy into `config/system-settings/new-tab-menu.ts` or existing semantic owners.
- [ ] Move static asset definitions into the appropriate configuration definitions.
- [ ] Keep menu rendering, product-specific composition, and interaction bindings within the component.
- [ ] Update tests and existing authorized build mappings.

Reuse existing services instead of creating duplicate implementations.

Expected result: Changing model discovery, launch arguments, agent availability, or cache policy does not require understanding the menu rendering implementation.

Evidence:

- Slice T2-A (pi worker, reported; result independently verified by the lead): MANAGER_FILE and the agent-manager.json read moved into services/agent-launch/manager-config.ts as readManagerConfig; the programs.json run-override logic moved there as the generic withLocalProgramRuns (AgentRow stays in the component). Component state handling, knownAgents call and rendering are unchanged.
- Delivered: mods/orca-tab-dropdown/main.js and manager-config.js regenerated by build-orca-ui (check: 212 match, after pack:ts).
- Gate run: test:ts 166 files / 1421 tests passed; check:ts exit 0.
- Not started in Task 2: model retrieval and cache operations, agent availability detection, launch argument construction, selection state composables, static dimensions and cache policy centralization, asset definitions. (`src/services/new-tab-menu/model-cache.ts`, `src/config/ui-settings/new-tab-menu.ts`, `src/config/system-settings/new-tab-menu.ts`). Remaining work is not started in this pass.

- New tab menu (brief Task 5 slice): catalog and launch-argument helpers in services/new-tab-menu/catalog.ts and launch-args.ts with tests; geometry in config/ui-settings/new-tab-menu.ts. The tab-dropdown identifiers were migrated afterwards (see Task 17). Commit e8708e2.

## Task 3: Complete Workspace Settings Responsibility Separation

Status: IN PROGRESS

Target: `src/components/workspace-settings/native-workspace-settings.ts` (833 lines at baseline).

- [x] Move workspace discovery and retrieval into workspace services.
- [x] Move workspace creation, modification, and deletion operations into workspace services where applicable.
- [x] Move configuration persistence and filesystem operations into services.
- [ ] Separate reusable workspace selection and asynchronous workflow coordination from rendering.
- [ ] Move static workspace settings UI dimensions and interaction geometry into UI settings.
- [ ] Move runtime policy, retry, timeout, and refresh settings into system settings.
- [x] Centralize remaining project-owned identifiers.
- [x] Preserve existing workspace selection and configuration behavior.
- [x] Update tests and authorized deployment mappings.

Expected result: The component owns workspace settings presentation, while workspace business operations can be understood, modified, and tested independently.

Evidence: prior partial work exists (`src/services/workspace-settings/workspace-options.ts`).

- Workspace settings (brief Task 6 slice): readProjectChoices and rememberProjectFolder in services/workspace-settings/workspace-options.ts keep the persisted keys git.cache.v2 and projects.saved.v1; tests added. Commit aab56f0.
- Workspace settings geometry (brief Task 6 slice): config/ui-settings/workspace-settings-layout.ts consumed by native-workspace-settings.ts, values unchanged. Commit 757849e.
- Workspace Settings service follow-up (2026-11-30): moved live `spaces()` / `machines()` host inventory reads and the folder-to-`space.new` operation into `services/workspace-settings/workspace-options.ts`; persistence remains there. Focused component and service tests pass (30 tests), and the prescribed build regenerated two mapped outputs with all 368 managed files matching. UI IDs pass strict validation. Remaining boundary: `sidebarFrame` still uses the shared 28px slide offset, whose owner is `sidebar-animation.ts`; mapping that setting into this mod needs #37 scope.

## Task 4: Complete Right Sidebar Agents Responsibility Separation

Status: IN PROGRESS

Target: `src/components/right-sidebar/native-agents-panel.ts` (957 lines at baseline).

- [ ] Rename the file according to its actual Right Sidebar Agents responsibility.
- [ ] Separate live agent discovery from session-history discovery.
- [ ] Move process inspection, filesystem access, CLI calls, and session retrieval into relevant services.
- [ ] Move session parsing and transformation into services.
- [ ] Separate polling, refresh coordination, loading state, and error state from rendering.
- [ ] Preserve watcher and subscription cleanup.
- [ ] Move static list dimensions, spacing, icon sizes, and interaction settings into UI configuration.
- [ ] Move session discovery limits, refresh intervals, and cache policy into system configuration.
- [ ] Distinguish live agent identity from historical session identity.
- [ ] Update component names, function names, identifiers, tests, and discovery mappings.

Expected result: Agent discovery, session retrieval, and refresh behavior are independently maintainable without modifying the sidebar rendering implementation.

Evidence:

- Slice T3-A (pi worker, reported; independently verified by the lead by reading the diff): the legacy projects.* migration moved to services/workspace-settings/workspace-options.ts as migrateLegacyProjectsShared, with SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY and SIDEBAR_PROJECTS_COUNT_KEY. Conditions, order and persisted key strings are unchanged. Known cleanup: the component imports the constants with alias names; rename them in a later pass.
- Delivered: mods/orca-workspace-settings/main.js and workspace-options.js regenerated (build --check 212 match).
- Native load: herdr-app check mods/orca-workspace-settings exit 0, no warnings.
- Gate run: test:ts 166 files / 1421 tests passed; check:ts exit 0; architecture check: the known blocked item only.
- Not started in Task 3: workspace discovery and creation/modification/deletion services, runtime policy centralization, selection coordination.

- Right sidebar agents (brief Task 7 slice): OMP session listing, reading and parsing in services/agent-sessions/omp-session-history.ts with tests; layout in config/ui-settings/right-sidebar-agents-layout.ts; scan limits and refresh intervals in config/system-settings/session-history.ts. The live versus historical identity split is not done. Commit 757849e.

## Task 5: Complete Context Menu Responsibility Separation

Status: IN PROGRESS

Target: `src/components/context-menu/native-context-menu.ts` (1315 lines at baseline).

- [ ] Move Git repository classification into Git services.
- [ ] Move repository root and common-directory queries into Git services.
- [ ] Move business command execution into the corresponding domain services.
- [ ] Move terminal operations into terminal services.
- [ ] Move workspace operations into workspace services.
- [ ] Move tab operations into tab services.
- [ ] Move worktree operations into worktree services.
- [ ] Separate business action availability from menu rendering.
- [ ] Keep menu item composition and native menu interaction within the component.
- [ ] Centralize reusable menu dimensions and interaction settings.
- [ ] Replace index-based or ambiguous menu identifiers with stable action identifiers.
- [ ] Preserve menu dismissal, focus, cancellation, nested actions, and event propagation.

In particular, inspect `checkout()` and its direct Git commands.

Expected result: Context menus describe available actions and present them, while execution and repository inspection belong to the corresponding business services.

Evidence:

- Item 1 done: src/components/right-sidebar/native-agents-panel.ts renamed to native-right-sidebar-agents.ts (git mv); default class AgentsPanel renamed RightSidebarAgents; build row right-sidebar-agents-main source updated; test import and docs/naming.md updated. Delivered mods/orca-right-sidebar-agents/main.js regenerated (only the class name and banner changed).
- Native load: herdr-app check exit 0; its two WARN lines are identical to the baseline commit b52c57b.
- Gate run: test:ts 166 files / 1421 tests passed; check:ts exit 0; architecture: only the known blocked item.
- Not started in Task 4: separating live discovery from session history, process and filesystem access, session parsing, polling and error state, list dimension centralization, the live versus historical identity split.

- Context menu checkout classification (brief Task 8 slice): classifyCheckout and GitKind in services/source-control/checkout-kind.ts, with tests. Commit 06b9735.
- Context menu rules (brief Task 8 slice): worktreeFacts, worktreeRows, moveTabRows and the section break rules in services/tabs/context-menu.ts with 11 unit tests; rendering and host reads stay in the component. Commit 3a8aa3d.
- Shared context-menu data types (`MenuProps`, `MenuTarget`, `Row`, `RowArgs`) moved to `src/services/tabs/context-menu-types.ts`; the component and tab services import them from that non-component owner. `rg native-context-menu src/services` returns no reverse imports. Four affected test files pass (25 tests), focused lint/type check passes, and `pnpm check:architecture` reports 650 files, 430 runtime edges, 0 errors. Commit `37fff98`.

## Task 6: Complete Tasks Responsibility Separation

Status: IN PROGRESS

Target: `src/components/tasks/native-tasks.ts` (844 lines at baseline).

- [ ] Separate task retrieval and persistence from rendering.
- [ ] Move task creation, update, deletion, and execution operations into task services.
- [ ] Move scheduling calculations and task policy into appropriate services.
- [ ] Move static scheduling defaults and runtime limits into system settings.
- [ ] Separate reusable task editor and selection coordination where appropriate.
- [ ] Centralize task UI dimensions, spacing, and identifiers.
- [ ] Rename ambiguous task controls according to their actual behavior.
- [ ] Distinguish task enable toggles from visual status badges.
- [ ] Preserve task scheduling, reset, enablement, and execution behavior.

Expected result: Task scheduling and persistence can be changed without modifying task editor rendering.

Evidence (brief Task 2, 2026-11-29):

- Save workflow: the optimistic retry loop, conflict detection, commit then scan order, and the editor save moved into services/tasks/tasks.ts as saveTaskMutation and saveTasksText. The component receives an outcome and only sets its state. Test: test/services/tasks/tasks.test.ts (success, concurrent change merged by retry, exhausted retries, invalid text, throwing mutation, editor save, editor conflict, pure transforms). Mutation check: setting the retry count to 1 fails the concurrency test.
- Task policy: WRITE_ATTEMPTS, refresh interval, scan command, ping prompt, default task name, time and launch arguments moved to config/system-settings/task-policy.ts. Provider and window labels moved to config/definitions/task-providers.ts. The shared manifest maps that definitions file to mods/orca-tasks/task-providers.js (one entry). Count assertions in three tooling tests were updated by exactly that one entry.
- Behaviour note: the saved flag is now set only after a full save. The old code set it before the post-commit scan command, so a failing scan could leave it set on a conflict.
- Gate run: test:ts 168 files / 1431 tests passed; architecture 0 errors; herdr-app orca-tasks warning identical to baseline.
- Not done in Task 2: the scheduling display helpers remain in the component (presentation only); the editor draft and rendering are unchanged.

Evidence:

- Slice T6-A (pi worker t1p3, reported and independently verified): moved FILE, SHARED, WRITE_ATTEMPTS, CHANGED_WHILE_SAVING, sharedText, adoptFreshText and commitTasks from src/components/tasks/native-tasks.ts into src/services/tasks/tasks.ts. Logic and SHARED key names are unchanged. The save retry loop stays in the component, using the moved constants.
- Delivered: mods/orca-tasks/main.js, mods/orca-tasks/tasks.js and mods/orca-status-footer/tasks.js regenerated by build-orca-ui --out . (check: 212 match).
- Gate run 4: test:ts 166 files / 1419 tests passed; check:ts exit 0.
- Not started in Task 6: scheduling calculations and task policy into services, static scheduling defaults, editor and selection coordination, dimensions, control renames, enable-toggle versus status-badge split. Evidence: partial prior work exists (`src/services/tasks/tasks.ts`, `src/config/system-settings/task-policy.ts`).

- Tasks UI settings (brief Task 2 slice): static geometry in config/ui-settings/task-layout.ts (named task-layout so the delivered basename does not collide with services/tasks/tasks.ts), consumed by native-tasks.ts, values unchanged. Editor draft separation not done. Commit 00bf0b9.

## Task 7: Complete Worktree Dialog Responsibility Separation

Status: IN PROGRESS

Target: `src/components/worktree-dialog/native-worktree-dialog.ts` (758 lines at baseline).

- [x] Move Git worktree retrieval into worktree services.
- [x] Move Git branch retrieval into Git services.
- [x] Move worktree creation and removal operations into worktree services.
- [ ] Move repository validation and filesystem operations into services.
- [ ] Separate loading and error handling from dialog rendering.
- [ ] Separate reusable branch and worktree selection coordination.
- [ ] Centralize dialog dimensions, spacing, and interaction settings.
- [ ] Centralize runtime limits, retry policy, and timeout settings.
- [ ] Replace array-index-based worktree and branch identifiers with stable domain identities.
- [ ] Preserve confirmation, cancellation, focus, and existing Git behavior.

Expected result: The dialog presents and coordinates worktree operations without implementing Git operations directly.

Evidence (brief Task 3, 2026-11-29):

- Creation: branch-name validation (branchNameError), the add argument construction (worktreeAddArgs) and the add operation (addWorktree, with show-ref and the add timeout) moved to services/worktrees/helpers.ts. The dialog computes the target path and then opens the space.
- Branch discovery: loadBranchState (symbolic-ref, for-each-ref, branch rows). Switching: switchBlockerFor (status porcelain, with the agent state passed in) and switchToBranch. The dialog keeps the busy flag, error and close behaviour.
- Constants: WORKTREE__ADD_TIMEOUT_MS to config/system-settings/worktree-policy.ts; focus delay and spinner to config/ui-settings/worktree-dialog.ts. Both are mapped through the shared manifest to mods/orca-worktree (two entries).
- Tests: test/services/worktrees/helpers.test.ts now covers the branch name rules, add arguments, add timeout, add failure fallback, branch state, switch blocker and switch failure, with a recording git mock.
- Manifest counts (tooling tests): shared sources 71, shared copies 152, managed outputs 215.
- Gate run: test:ts 168 files / 1438 tests; architecture 0 errors; herdr-app orca-worktree warnings identical to the baseline.
- Superseded: the prior `removeWorktree` stub was replaced by `inspectRemoval`, `removalBlocker`, and `removeWorktree` in `src/services/worktrees/remove.ts`; `test/services/worktrees/remove.test.ts` verifies safe removal, refusal on changed/untracked paths, ignored-file warnings/deletion after confirmation, main-checkout protection, and status-read failure. The component displays ignored paths before the destructive action.

Evidence:

- Commit 83bce62.
- Slice T7-A done by pi worker t1p3 (report received), verified by the lead: moved checkouts, git, remoteHome, repoOf and types WorktreeRepo, WorktreeCheckout, BRANCH_REF_ARGS from src/components/worktree-dialog/native-worktree-dialog.ts into the existing src/services/worktrees/helpers.ts. Moved bodies are identical to HEAD except that git, remoteHome and repoOf gained `export`. switch.test.ts import path updated.
- Delivered: mods/orca-worktree/helpers.js and main.js regenerated by build-orca-ui (--out .). Gate run 2: vp test passed.
- Not started in Task 7: worktree and branch list stable identity audit, loading/error separation, selection coordination, remaining dialog dimensions and runtime policy centralization.
- Removal service is now implemented and covered as described above; remaining work includes worktree/branch identity review, loading/error and selection coordination, remaining policy centralization, and a full behavior audit.

- Worktree dialog geometry (brief Task 3 slice): frame padding and gap, filter input height and row heights in config/ui-settings/worktree-dialog.ts. Commit e8708e2.

## Task 8: Complete Agent Settings Responsibility Separation

Status: IN PROGRESS

Targets: `src/components/agent-settings/`, `src/components/left-sidebar/agent-rail-view.ts` (904 lines at baseline).

- [ ] Rename legacy Agent Rail terminology according to actual Agent Settings Sidebar or agent-list responsibilities.
- [ ] Separate agent configuration persistence from rendering.
- [ ] Separate agent installation and installation-status detection.
- [ ] Separate agent inventory retrieval.
- [ ] Separate provider configuration operations.
- [ ] Separate model provider addition, modification, and deletion operations.
- [ ] Separate reusable agent/provider selection coordination.
- [ ] Preserve global selection as a distinct semantic identity.
- [ ] Reuse existing Selectable Avatar implementations.
- [ ] Reuse existing Agent Logo and Provider Logo components where appropriate.
- [ ] Preserve independent avatar selection, enablement, and installation actions.
- [ ] Centralize remaining sidebar geometry, row dimensions, avatar dimensions, selection indicators, and switch geometry.
- [ ] Centralize all remaining project-owned UI identifiers.

Mandatory enable switch geometry:

- [ ] Visible switch width is exactly 27px.
- [ ] Visible switch height is exactly 17px.
- [ ] Clickable area is exactly 27 × 17px.
- [ ] Remove the previous oversized invisible clickable area of approximately 34 × 27px.
- [ ] Preserve switch position and appearance.
- [ ] Preserve thumb geometry.
- [ ] Preserve the surrounding selectable avatar dimensions.
- [ ] Clicking the switch does not accidentally select the avatar.
- [ ] Clicking the avatar does not accidentally toggle the switch.
- [ ] Add or update relevant non-native regression tests.

Expected result: Agent Settings has independently maintainable business operations and UI components, with clearly separated interactive controls.

Evidence: `orca-agent-settings` is a hand-written delivered mod (#37 debt); see the divergence record below.

- Agent settings geometry (brief Task 9 slice): config/ui-settings/agent-settings/agent-settings-page-layout.ts (14 values) consumed by views, permission-menu and provider-view; the persistence, install and provider operations were already in services/agent-settings. Switch 27x17 stays pinned by test/config/ui-settings/agent-settings/agent-rail.test.ts. Commit 90b7324.

## Task 9: Complete Agent Launch Options Responsibility Separation

Status: IN PROGRESS

Target: `src/components/agent-launch/agent-config-view.ts` (2277 lines at baseline).

- [ ] Move saved configuration retrieval into agent configuration services.
- [ ] Move configuration writes and persistence into services.
- [ ] Move output style file discovery into output style services.
- [ ] Move directory creation and filesystem operations into services.
- [ ] Move direct CLI execution into relevant services.
- [ ] Move model and provider resolution into services.
- [ ] Move configuration parsing and business validation into services.
- [ ] Move launch command construction into launch services.
- [ ] Separate reusable loading, saving, selection, and error coordination.
- [ ] Separate independently cohesive product UI sections where doing so improves task locality.
- [ ] Centralize UI settings.
- [ ] Centralize system settings.
- [ ] Centralize identifiers and static definitions.
- [ ] Complete legacy Flyout naming migration.
- [ ] Preserve existing configuration file formats and user data.

Inspect direct operations such as `exec("ls", ...)`, `exec("mkdir", ...)`, `writeTextFile(...)`. These business and filesystem operations must not remain embedded inside reusable UI rendering logic.

Expected result: Agent configuration, output styles, provider selection, model selection, and launch operations each have clear semantic owners. Changing one business operation must not require loading a 2,278-line UI implementation into context.

Evidence:

- Launch decision and tab request (brief Task 4 slice): agentDisabledMessage, withHerdrEnvArgv and openAgentTab in services/agent-launch/agent-flyout.ts, with tests in test/services/agent-launch/agent-flyout.test.ts. The disabled check still runs before the command is built. Commit a334f64.
- Model discovery (brief Task 4 slice): discoverModelCatalog in services/agent-launch/model-catalog.ts runs the version probe and model listing and rejects an empty list. checkCatalog and refresh in the view share it, and listModels stays as the view-level test seam. Commit 428a4eb.
- Saved-configuration parsing (brief Task 4 slice): parseSavedAgentSettings and SavedAgentState in services/agent-launch/agent-configuration.ts replace the inline JSON parse in loadSavedConfiguration, with tests in test/services/agent-launch/agent-configuration.test.ts. Commit ffd9f42, owner corrected afterwards.
- Hover card section (brief Task 4 UI slice): hoverCardIds and hoverCardPopup in components/agent-launch/hover-card-popup.ts, mapped to the flyout and settings mods. Commit 06b9735.
- Provider list section (brief Task 4 UI slice): providerIcon and providerList in components/agent-launch/provider-list.ts, mapped to the flyout and settings mods. providerList has no production caller (only tests), so it is kept as extracted. Commit 389ffa4.
- Model list section (brief Task 4 UI slice): modelList, hiddenRows and modelSelectionItem in components/agent-launch/model-list.ts, mapped to the flyout and settings mods; agent-config-view.ts is now 1990 lines. Commit 1058344.

- Agent manager file (approved decision, 2026-11-29): one parser (parseManagerSettings) and one reader (readManagerSettings) in services/agent-launch/manager-config.ts. The duplicate parser in agent-configuration.ts is removed. The launch view and the new tab menu use the service. The single-output build row is superseded and the file is mapped through the shared manifest to the flyout, settings and tab dropdown mods. Service tests: test/services/agent-launch/manager-config.test.ts. Commit e3f5683.

- Slice T9-A (pi worker t1p3, reported and independently verified by reading the diff): listCustomOutputStyles (ls and parse, with the same empty-list fallback) and ensureOutputStyleFile (read, mkdir, template write, same order) moved from components/agent-launch/agent-config-view.ts into services/agent-launch/output-style.ts. Component keeps all UI state.
- Delivered: mods/orca-agent-flyout and mods/orca-agent-settings agent-config-view.js and output-style.js regenerated by build-orca-ui.
- Not started in Task 9: saved configuration retrieval and writes, direct exec and writeTextFile sites outside output styles (provider file, settings, agent manager), model and provider resolution, Flyout naming, UI sections, centralization of settings. Evidence: partial prior work exists (`src/services/agent-launch/*`, `src/config/definitions/agent-launch-*.ts`).
- Command preview section (brief Task 4 UI slice): launchCommandPreview and the copy button in components/agent-launch/command-preview.ts with explicit inputs (the copy guard is a callback), mapped to the flyout and settings mods. Commit 264974b.

## Task 10: Complete Source Control Responsibility Separation

Status: IN PROGRESS

Target: `src/components/source-control/native-source-control.ts` (2141 lines at baseline).

- [ ] Move Git command execution into Git or source-control services.
- [ ] Move GitHub CLI execution into appropriate services.
- [ ] Move repository status retrieval into services.
- [ ] Move Numstat retrieval and parsing into services.
- [ ] Move conflict classification and resolution operations into services.
- [ ] Move staging and unstaging operations into services.
- [ ] Move discard operations into services.
- [ ] Move commit and push operations into services.
- [ ] Move pull request creation and retrieval into services.
- [ ] Move business action availability calculations into appropriate domain logic.
- [ ] Separate reusable refresh, loading, and error coordination.
- [ ] Separate cohesive source-control UI sections where appropriate.
- [ ] Keep rendering of change groups, file entries, action toolbars, dialogs, and status indicators within product components.
- [ ] Centralize source-control UI settings.
- [ ] Centralize source-control runtime policy.
- [ ] Centralize static identifiers and assets.
- [x] Rename ambiguous vocabulary, including `gitTone`.
- [ ] Preserve staged, unstaged, and conflict status distinctions.
- [ ] Preserve existing confirmation and destructive-action behavior.
- [ ] Preserve Git and GitHub command semantics.

Expected result: Git operations, source-control state coordination, and UI rendering are separate, independently testable responsibilities.

Evidence: partial prior work exists (`src/services/source-control/`, `src/config/system-settings/git-review-policy.ts`). `native-source-control.ts` is mapped to generated `mods/orca-changes/main.js` by `src/build-entries.json`.

- Current slice: Git status retrieval, numstat parsing, and status-row transformation moved from the component into `src/services/source-control/git-status.ts`; the existing `parseStatus` export is preserved for `mods/orca-files/main.js`. Tests: `test/services/source-control/git-status.test.ts` (2 cases). Targeted test, lint/type check, architecture check, strict UI ID check, and build mapping check passed. The existing mapping regenerated `mods/orca-files/git-status.js`, which was copied to the matching live path and verified; `herdr-app check mods/orca-files` passed with a scheduler warning (not compared against baseline). `pnpm pack:ts` completed with native host modules reported as external dependencies. Not committed.
- Source-control CI fix (commit `5ca96bb9`): renamed three component state fields to match the test contract (`hoveredFilePath`, `isCommitMenuOpen`, `isCommitMessageFocused`). Reverse-mapping those state names in generated output yielded zero differences across 25 render records, 133 flow records, and 9 handler records; the 35 UI IDs were unchanged. The updated golden fixture is justified by that exact equivalence proof. `pnpm exec vp test run test/components/source-control/main.golden.test.ts` passed.

## Task 11: Complete Header Responsibility Separation

Status: IN PROGRESS

Target: `src/components/header/native-tab-bar.ts` (1469 lines at baseline).

- [ ] Move sidebar visibility coordination into the existing sidebar visibility composable.
- [ ] Rename legacy `Drawer` terminology.
- [ ] Separate reusable drag and reorder coordination.
- [ ] Separate layout restoration logic from rendering.
- [ ] Move window retry and host operations into their correct semantic owners.
- [ ] Move tab business operations into tab services.
- [ ] Separate tab label and agent identity resolution from rendering where appropriate.
- [ ] Keep tab bar composition and product-specific event bindings within components.
- [ ] Centralize header and sidebar animation settings.
- [ ] Centralize retry, polling, and timeout settings.
- [ ] Complete header-related naming migration.
- [ ] Complete header-related UI identifier migration.
- [ ] Preserve sticky active tabs.
- [ ] Preserve tab drag-and-drop behavior.
- [ ] Preserve left, right, and middle-click behavior.
- [ ] Preserve nested close-button propagation.
- [ ] Preserve sidebar animation and width transitions.

Settings to review and migrate, preserving values: `SIDEBAR_STEP_MS = 16`, `SIDEBAR_RESIZE_SETTLE_MS = 80`, `SIDEBAR_SHOW_SETTLE_MS = 50`, `SIDEBAR_HIDE_SETTLE_MS = 80`, `LEAVE_RENDER_MS = 1`, `SIDEBAR_DEFAULT_OPEN = 259`, `DRAWER_MIN_OPEN_PX = 120`, `SETTINGS_BUTTON_INSET = 4`, `TAB_DRAG_DISTANCE = 12`, `WINDOW_RETRY_MS = 50`, `PANEL_RESTORE_TIMEOUT_MS = 1000`, `WINDOW_RETRIES = 20`, `OVERLAY_PROBE_MS = 300`, `SLIDE_GRACE_MS = 60`, `DRAG_POLL_MS = 16`.

Expected result: Header rendering, sidebar visibility, drag coordination, tab operations, and runtime policy have clear and independent ownership.

Evidence: partial prior work exists (`src/composables/sidebar-visibility/`, `src/composables/tab-drag/`, `src/config/ui-settings/sidebar-animation.ts`, `src/config/ui-settings/header/tab-bar.ts`).

- Audit: `native-tab-bar.ts` maps to generated `mods/orca-header/main.js` by `src/build-entries.json`; `pack:delivery` verifies the generated output. Existing tab-drag, sidebar visibility, tab service, and settings extractions were confirmed. Remaining source-side responsibilities still need migration.

## Task 12: Complete Bottom Status Bar Responsibility Separation

Status: IN PROGRESS

Target: `src/components/bottom-status-bar/native-bottom-status-bar.ts` (746 lines at baseline).

- [ ] Move usage retrieval into usage services.
- [ ] Move gateway usage operations into gateway usage services.
- [ ] Move local provider usage discovery into services.
- [ ] Separate polling and refresh coordination from rendering.
- [ ] Separate watcher registration and lifecycle coordination.
- [x] Move terminal movement operations into terminal or workspace services.
- [ ] Move Git queries into Git services.
- [ ] Move usage parsing and transformation into usage services.
- [x] Preserve refresh-button behavior.
- [x] Preserve provider usage indicators.
- [x] Preserve terminal movement behavior.
- [ ] Preserve watcher cleanup.
- [ ] Centralize static UI settings.
- [ ] Centralize provider usage and refresh policy.
- [ ] Complete legacy status-bar naming migration.

Settings to review and migrate, preserving values: `MIN_REFRESH_MS = 2000`, `FALLBACK_MS = 300000`, `FOLLOW_TTL_MS = 60000`, `FOLLOW_POLL_MS = 50`, `FOLLOW_WAIT_MS = 4000`.

Expected result: Usage retrieval, polling policy, terminal operations, and visual status indicators are independently maintainable.

Evidence: partial prior work exists (`src/services/usage/`). `orca-status-bar` is a hand-written delivered mod (#37 debt) and has the known refresh-button divergence.

- Current slice: foreground terminal cwd parsing, linked-worktree checkout retrieval, and terminal movement moved into `src/services/worktrees/wt-follow.ts`; mirrored service coverage plus the existing component flow suite passed (39 tests). Targeted lint/type, architecture, and strict UI ID checks passed. Polling coordination, policy settings, refresh divergence, and legacy naming remain open. Not committed; the delivered status-bar mod remains unchanged under #37.
- Worktree follow polling and movement coordination now run through `src/composables/bottom-status-bar/worktree-follow.ts`; the component no longer duplicates checkout, CWD, and movement orchestration. The refresh button and four maintenance segments now consume canonical IDs. `pnpm exec vp test run test/components/bottom-status-bar/status-flow.test.ts`: 28 passed; `pnpm check:ts`, `pnpm check:architecture` (636 files, 374 runtime edges, 0 errors), and `pnpm check:ui-ids` (303 definitions, 0 errors) passed. Delivery build and native behavior remain unverified.

## Task 13: Complete Pane Header and Bottom Ports Migration

Status: IN PROGRESS

Targets: `src/components/pane-header/` (745-line main), `src/components/bottom-ports/` (611-line main).

Pane Header:

- [ ] Separate pane and terminal business operations from rendering.
- [ ] Separate agent group discovery and membership operations.
- [ ] Separate reusable interaction coordination where appropriate.
- [ ] Centralize pane header dimensions, icon sizes, and spacing.
- [ ] Centralize pane action identifiers.
- [ ] Distinguish close-pane from close-tab behavior.
- [ ] Distinguish title controls from toolbar controls.
- [ ] Preserve split-right and split-down behavior.
- [ ] Preserve independent nested actions.
- [ ] Complete legacy Crew terminology migration.

Bottom Ports:

- [ ] Move port and process discovery into services.
- [ ] Move external port operations into services.
- [ ] Move process inspection and termination operations into services.
- [ ] Separate refresh and watcher coordination.
- [ ] Centralize polling intervals and resource limits.
- [ ] Centralize list dimensions and interaction settings.
- [ ] Use stable port/process identities.
- [ ] Preserve external port behavior.
- [ ] Preserve existing popover and collapsible behavior.

Expected result: Both components contain presentation and interaction composition rather than reusable business operations.

Evidence:

- Slice T13-A (pi worker, reported; diff reviewed and verified by the lead): the two lsof scans moved into services/ports/scan.ts as scanListeningProcesses; the opener choice and exec as openPortUrlInBrowser; the kill call as terminatePortProcess. Component keeps state, notify calls, the signature and the panel rendering. Known cleanup: a non-null assertion on port.pid remains; the canStop guard makes it safe.
- Delivered: mods/orca-status-ports/main.js and scan.js regenerated (build --check 212 match after pack:ts).
- Native load: herdr-app check mods/orca-status-ports exit 0, no warnings.
- Gate run: test:ts 166 files / 1421 tests passed; check:ts exit 0; architecture: only the blocked diff-data item.
- Not started in Task 13: pane header (all items), bottom ports polling policy centralization and stable port identity review. (`src/services/ports/`, `src/config/system-settings/ports.ts`).

- Pane header settings (brief Task 13 slice): geometry in config/ui-settings/pane-header.ts, polling and refresh policy in config/system-settings/pane-header-policy.ts, values unchanged; no inline IO found to move. Commit 00bf0b9.

## Task 14: Audit All Remaining Source Files

Status: IN PROGRESS

- [ ] Inspect every canonical runtime TypeScript file.
- [ ] Identify any remaining business operations embedded in rendering.
- [ ] Identify rendering logic inside services or composables.
- [ ] Identify product-specific logic inside primitives.
- [ ] Identify static configuration inside implementation files.
- [ ] Identify duplicate business implementations.
- [ ] Identify unnecessary wrappers.
- [ ] Identify incorrect dependency direction.
- [ ] Identify legacy naming.
- [ ] Correct all independently actionable violations.

Layer rules: Primitives are business-agnostic UI and intrinsic UI interactions. Components are product-specific presentation and composition. Composables are reusable stateful coordination and lifecycle. Services are business operations, I/O, persistence and external integrations. Config is immutable static configuration and definitions. Tooling is build, development, discovery and validation.

Do not split files merely because they are large. Do not force every component to have a composable. Do not create one file per function. Do not introduce speculative abstractions.

Expected result: Every remaining source file satisfies its semantic layer responsibility.

Evidence:

- Superseded (2026-11-29, new brief Task 1): the blocker was resolved without a manifest change and without a contract change. components/diff/diff-rows.ts moved to services/source-control/diff-rows.ts; the existing build row diff-rows now maps that service source to the same deployed mods/orca-diff/diff-rows.js. Parsing functions and ROW stay in the service. Width constants moved to config/ui-settings/diff-viewer.ts and diffWidth stays in native-diff.ts (its row exists). Generated diff-data.js and diff.js import ./diff-rows.js inside the mod; herdr-app check shows the same warning as the baseline.
- Experiment (2026-11-29, verification worktree, not merged): moving diffLines and untrackedPreview into services/source-control/diff-lines.ts with a re-export gives 0 architecture errors and passes check:ts, but the generated mods/orca-diff/diff-data.js imports ./services/source-control/diff-lines.js, which is missing from mods/orca-diff. Module load fails (ERR_MODULE_NOT_FOUND) and verify-output --delivery exits 1. Patch saved in the scratchpad.
- Validator hardening merged (fast-forward to 7789e73): unresolved relative imports in src fail; injected *IdPrefix bindings must use canonical values, and interpolated injected prefixes need such a binding.

- Commit 416f7f0 (layer moves).
- Baseline (validator, Task 25): 8 layer violations. Fixed 7:
  1. config/definitions/new-tab-models.ts imported SPECS from services; now imports config/definitions/agent-launch-specs.ts (the definition owner). Build row "models" regenerated: the side-effect import of agent-flyout.js is gone. The import chain has no module-level side effects (grep check: agent-flyout.ts none; codex-provider.ts top-level only string constants).
  2. composables/left-sidebar/flow-nodes.ts was a pure re-export of gpui-kit div; removed with its test, which asserted only that re-export identity.
  3. composables/left-sidebar/focus.ts renders gpui elements; moved to components/left-sidebar/focus.ts (its only consumer is its test; no product consumer found).
  4. components/header/drop-zone.ts (pure geometry) moved to composables/tab-drag/drop-zone.ts; build row orca-header-drop-zone source updated; test moved to test/composables/tab-drag/.
  5. components/header/header-layout.ts moved to composables/tab-strip/header-layout.ts; importers updated (header-controls, native-tab-bar, tab-drop, legacy-parity test).
  6. services/projects/project.ts rendered repoMark (gpui svg, image, h_flex) moved to components/left-sidebar/repo-mark.ts; constants to config/ui-settings/repo-mark.ts and config/definitions/repo-mark-assets.ts; fakeCx moved to test/support/fake-async-context.ts; test moved to test/components/left-sidebar/repo-mark.test.ts.
     DIVERGENCE: delivered mods/orca-sidebar-projects/project.js is hand-written legacy (no build row) and still contains repoMark. This source change does not ship until #37.
- BLOCKED BY EXTERNAL DEPENDENCY (1): services/source-control/diff-data.ts imports diffLines and untrackedPreview from components/diff/diff-rows.ts. Moving them out removes exports that the delivered hand-written mods/orca-diff/diff-data.js imports from the generated mods/orca-diff/diff-rows.js, which would break delivery. Sharing them through a service needs a shared-copy/manifest change (orca-ui/shared/manifest.json) that is outside this task. Decision needed from the maintainer (#37/#38).
- Build after moves: `build-orca-ui.ts --out . --force` wrote 2 files (mods/orca-header/drop-zone.js, mods/orca-tab-dropdown/models.js); `--check --out .` reports 212 managed files match.
- Refresh-policy slice (2026-11-30): `native-bottom-status-bar.ts` now imports its 2,000ms minimum and 300,000ms fallback refresh intervals from `config/system-settings/status-bar.ts`, removing duplicate local definitions without changing values. Focused status-flow and refresh-gate tests passed (30 tests); full test suite passed (214 files / 1,619 tests), architecture check passed (657 files / 436 runtime edges), strict UI IDs passed, delivery pack and verifier passed, and generated-output check reports 368 managed files match. Native validation: `NOT RUN`.

## Task 15: Complete Static Configuration Centralization

Status: IN PROGRESS

UI settings:

- [ ] Centralize reusable widths and heights.
- [ ] Centralize padding and margin.
- [ ] Centralize spacing and gaps.
- [ ] Centralize border radius.
- [ ] Centralize icon dimensions.
- [ ] Centralize typography settings.
- [ ] Centralize opacity settings.
- [ ] Centralize animation durations.
- [ ] Centralize hover delays.
- [ ] Centralize drag activation distances.
- [ ] Centralize clickable areas.
- [ ] Centralize scroll behavior settings.
- [ ] Centralize layout stabilization delays.
- [ ] Centralize visible item counts.

System settings:

- [ ] Centralize polling intervals.
- [ ] Centralize refresh intervals.
- [ ] Centralize minimum refresh intervals.
- [ ] Centralize cache TTL.
- [ ] Distinguish positive and negative cache TTL.
- [ ] Centralize retry intervals.
- [ ] Centralize retry limits.
- [ ] Centralize timeouts.
- [ ] Centralize debounce intervals.
- [ ] Centralize resource limits.
- [ ] Centralize retention limits.
- [ ] Centralize static scheduling policy.
- [ ] Centralize watcher policy.
- [ ] Centralize failure thresholds.
- [ ] Centralize editable static defaults.

Definitions:

- [ ] Centralize project-owned UI identifiers.
- [ ] Centralize project-owned Layout identifiers.
- [ ] Centralize project-owned Mod identifiers.
- [ ] Centralize static command definitions.
- [ ] Centralize agent and provider definitions.
- [ ] Centralize static status definitions.
- [ ] Centralize reusable asset definitions.
- [ ] Centralize reusable logo definitions.
- [ ] Centralize static storage and schema contracts where appropriate.

Configuration naming uses semantic names with explicit units, for example `TAB_BAR__HEIGHT_PX`, `AGENT_ROW__HEIGHT_PX`, `SIDEBAR__RESIZE_STABILIZATION_DELAY_MS`, `TAB_DRAG__ACTIVATION_DISTANCE_PX`, `USAGE__MIN_REFRESH_INTERVAL_MS`, `USAGE__FALLBACK_REFRESH_INTERVAL_MS`, `SOURCE_CONTROL__MAX_STATUS_ENTRY_COUNT`, `SOURCE_CONTROL__REFRESH_INTERVAL_MS`.

- [ ] Remove duplicate canonical definitions.
- [ ] Preserve all existing values except explicitly approved behavior changes.
- [ ] Keep derived values as calculations.
- [ ] Keep algorithm-local and protocol-specific constants near their implementation.
- [ ] Keep runtime state, user overrides, secrets, and credentials outside static configuration.
- [ ] Preserve native JSON as actual runtime inputs.

Do not create arbitrary global design tokens. Do not merge unrelated constants because their values happen to match. Do not blindly extract every number or string.

Expected result: An AI changing an application setting can locate its canonical definition without inspecting rendering or business implementation files.

Evidence: partial prior work exists under `src/config/ui-settings/` and `src/config/system-settings/`. The status bar minimum and fallback refresh intervals now have one definition each in `src/config/system-settings/status-bar.ts`, consumed by both refresh composables and the native status bar; values remain 2,000ms and 300,000ms.

- Diff viewer settings (brief Task 14 slice): reload interval in config/system-settings/diff-viewer.ts, row height, padding, gap and gutter width in config/ui-settings/diff-viewer.ts, values unchanged. Raw identifiers orca-diff-rows and orca-diff-x untouched. Commit e8708e2.
- Static settings for floating workspace, split menu, welcome page and confirm dialog (brief Task 15 slice): per-component layout files under config/ui-settings, timer intervals in config/system-settings, values unchanged. Commit 90b7324.

## Task 16: Complete Semantic Naming Migration

Status: IN PROGRESS

Vocabulary to apply according to actual behavior: Flyout → Agent Launch Options; Rail → Agent Settings Sidebar or actual list role; Drawer → Sidebar Visibility Controller; DrawerSpec → Sidebar Visibility Config; Panel → Right Sidebar (when describing that region); Pane → Pane or Terminal Pane; Avatar → Selectable Avatar or actual logo-button role; Pill → Selection Indicator or actual toggle/badge role; Tile → Agent Logo Highlight / Avatar Highlight; Mark → Location-specific Logo Icon; Canvas → App Background; Fillet → Active Tab Bottom Curve; Own Fills → Agents With Original Logo Colors; Mono Mark → Theme-Tinted Program Logo; Hit Area → Clickable Area; Glyph → Location-specific Icon; Tone → Status Color; Inset → Offset or Padding; Settle → Layout Stabilization Delay; Probe → Purpose-specific Check; Rail Geometry → Agent Settings Sidebar Row Layout; New Menu → New Tab Menu; Native Clock → Width Transition Driver; Switch Knob → Switch Thumb; Switch Body → Switch Track or Root; Strip → Tab Bar; Crew → Agent Group; Footer → Bottom Navigation; Landing → Welcome Page; Float Workspace → Floating Workspace; Handoff → Agent Context Handoff, where applicable.

Classification (module-private functions in native-new-tab-menu.ts, not exported, not a shared-state, persisted or overlay key, file has a build row): `flyoutX` → `agentLaunchOptionsX`; `railUnofficialOrder` → `unofficialAgentGroupOrder`. `native-agents-panel.ts` and `agent-rail-view.ts` were already renamed in earlier slices. `Drawer`, `DrawerEnv`, `DrawerSpec`, and `TAB_STRIP_SLIDE_MS` no longer occur in active source. `gitTone` was renamed to `gitStatusColor` in the mapped Source Control and File Explorer sources; the `orca-changes` and `orca-files` outputs were regenerated through the manifest build. Header and Source Control delivery are no longer blocked by missing build rows.

- Welcome Page/header naming slice: `Landing`, `LandingTheme`, `landingTheme`, and the local `canvas` theme property became `WelcomePage`, `WelcomePageTheme`, `welcomePageTheme`, and `appBackground`; raw host `theme().canvas` remains unchanged. Header `edgeFillet` and its booleans now name the active tab bottom curve. The welcome-page and header outputs are generated from their mapped TypeScript sources.
- Bottom Navigation naming slice (2026-11-30): `WorkspaceChrome`, `FooterTheme`, `footer()`, `footerBar`, and `FOOTER_ICON_DIR` became `BottomNavigation`, `BottomNavigationTheme`, `bottomNavigation()`, `bottomNavigationBar`, and `BOTTOM_NAVIGATION_ICON_DIR`. The existing `orca-status-footer` deployment path and mod identity are preserved as the current delivery contract.
- Agent Settings logo-button naming slice (2026-11-30): renamed the agent-list avatar helper, hover state, geometry fields, and size/radius settings to describe the logo button; generated sidebar outputs were regenerated through `pack:ts`. UI ID values and the avatar-highlight prefix were preserved. Focused tests, all 1,619 TypeScript tests, architecture/UI-ID checks, delivery build and pack verification passed. `check:ts` did not effectively lint this worktree; `check:herdr-types` reports the pre-existing stale pinned-host snapshot. Native validation: `NOT RUN`.

- [ ] Rename applicable files.
- [ ] Rename applicable directories.
- [ ] Rename applicable component names.
- [ ] Rename applicable types.
- [x] Rename applicable functions in the built new-tab menu.
- [ ] Rename applicable state variables.
- [ ] Rename applicable configuration constants.
- [x] Update all consumers in the built new-tab menu.
- [x] Existing new-tab behavior tests exercise the renamed functions through their public behavior.
- [ ] Update discovery mappings.
- [ ] Update active documentation.

Use precise names describing behavior. Use PascalCase for components and types, camelCase for functions and state, kebab-case for filenames, and `useX` only for genuinely composable logic. Preserve external APIs, native contracts, protocol values, and persisted identities unless a compatible migration is implemented.

Expected result: No unexplained legacy vocabulary remains in active canonical source. Every retained legacy occurrence has a legitimate external, compatibility, or historical reason.

Evidence: `src/components/new-tab-menu/native-new-tab-menu.ts` is mapped by a build row. The header and source-control names listed above are retained until #37 provides verified build rows for their hand-written delivery files.

## Task 17: Complete Static UI ID Migration

Status: IN PROGRESS

- [ ] Ensure every project-owned static UI ID is an individually exported complete string literal.
- [ ] Place every definition under `src/config/definitions/ui-ids/`.
- [ ] Group definitions according to their actual UI surfaces.
- [ ] Ensure constant names describe the actual control or action.
- [ ] Ensure ID values describe the actual control or action.
- [ ] Eliminate duplicate canonical definitions.
- [ ] Eliminate hardcoded project-owned IDs from implementation files.
- [ ] Ensure independent surfaces have independent identities.
- [ ] Preserve accessible labels.

Required format: `COMPONENT__PROPERTY_ID` and `COMPONENT__PROPERTY_ID_PREFIX`; values `scope--semantic-identifier` or `scope--semantic-identifier-stable-target-identity`.

Expected result: Every static UI identity has exactly one discoverable canonical owner.

Evidence: `src/config/definitions/ui-ids/` exists with 29 surface files; `check:ui-ids` passes at baseline.

- Welcome Page/header IDs (2026-11-30): added individually exported IDs for Add Project and Create Workspace; renamed the header dynamic prefix to active-tab-bottom-curve while preserving its stable side/tab suffix. Reverse mapping is recorded in `docs/ui-id-classification.md`; tests exercise both Welcome Page IDs and normalize the header golden through that exact prefix map. The generated ID modules are bundled locally under their owning mods. Strict validation reports 336 definitions, 0 errors, 0 non-conforming values, and 0 hardcoded ID sites.
- Bottom Navigation IDs (2026-11-30): the four project-owned button IDs now have complete constants in `bottom-navigation-ids.ts`; `docs/ui-id-classification.md` records old-to-new mappings. `agents` and `tasks` in `layouts/orca.json` remain layout identities. Source, shared manifest, delivered output and regression test are updated together.
- Source Control dialog IDs (2026-11-30): the Create PR and Force Push Cancel/Confirm controls now use their four existing canonical constants. The golden normalizes only these exact four ID values back to their pre-migration strings, and the classification rows point to the actual `native-source-control.ts` consumers. Focused golden passed (3 tests); strict UI-ID validation reports 340 definitions with 0 errors and 0 hardcoded sites; architecture check passed (657 files, 436 runtime edges); delivery pack and output verification passed. Native validation: `NOT RUN`.
- Agent Settings Page IDs (2026-11-30): replaced 15 inline LiteLLM, permission, refresh, conflict, and detection IDs in `page-view.ts` with individually exported constants in `agent-settings-page-ids.ts`. Exact old-to-new mappings are recorded and the migration-map test passes. The typed Agent Settings output was regenerated through `pack:ts` and `build-orca-ui.ts`; strict-checker and full-suite results are pending for the combined changes. No Agent Settings page golden exists to update.
- Bottom Navigation tests cover each accessible button ID and independent command, along with the existing active-state and scheduler flows. The former `test/config/definitions/footer-flow.test.ts` now follows its component owner under `test/components/bottom-navigation/`.
- Source Control discard IDs now use their existing canonical constants in the UI source. Old-to-new mappings are recorded in `docs/ui-id-classification.md`; the golden test maps those exact three new values back to the prior values before hashing, so unrelated output drift still fails.

- New Tab Menu identifiers (brief Task 17 slice): tab-dropdown--popup, --model-picker, --tip- and --item- are now new-tab-menu--popup, --model-picker, --tip-, --new-terminal-tab, --open-agent-settings, --back-to-agent-list, --new-agent-tab-<agent key>, --select-model-<agent>-<model> in config/definitions/ui-ids/new-tab-menu-ids.ts. The old-to-new table is in docs/ui-id-classification.md and the reverse mapping is tested. Golden hashes changed only through these renames: with the new ids mapped back to the old ones, the previous golden hashes are reproduced exactly (checked by temporarily mapping inside the hash, then restored). Mod id orca-tab-dropdown and the shared key orca-tab-dropdown.bounds are unchanged. Commit e1924da.

- Split menu and context menu identifiers (brief Task 17 slice): split-menu--item- became one action-specific constant per row (split-terminal-right, split-right-with-file-browser, toggle-pane-expansion, close-split-pane and so on) and context-menu--item- became context-menu--command-<command identity>. Old-to-new tables are in docs/ui-id-classification.md, reverse mappings are tested, and the golden render hashes were verified by mapping the new ids back to the old ones against the original goldens. Commit adc8d9d.
- Generic prefix-word rule (brief Task 24 slice): src/tooling/ui-id-contract.ts rejects a UI id whose semantic name is the generic word item, with passing and failing fixtures; the repo is at 0 errors (206 definitions). Commit adc8d9d.

- UI identity review (brief Task 17 slice): per-target verdicts in docs/migration/ui-id-review.md. Migrated: pane-header ids (close-tab-from-pane, split-pane-right, split-pane-down) plus new ids, role and accessible labels for the split-from-title and open-pane-commands controls; workspace-options option id; agent-settings install link id. Pane header golden proof: stripping the added id, role and accessibility_label entries from 26 nodes and mapping close-tab-from-pane back to close-pane in the new dump reproduces the previous sha256 06dac35d... exactly. Blocked by #37: header tab bar, source control, bottom status bar, agent launch options entry, agent rail ids (agent-rail-view.ts has no build row). Commit 4f44958.

## Task 18: Complete Dynamic UI ID Migration

Status: IN PROGRESS

- [x] Inspect every dynamic project-owned UI ID.
- [x] Eliminate array indices used as runtime identities.
- [x] Eliminate translated labels used as runtime identities.
- [ ] Eliminate ambiguous action identifiers.
- [x] Eliminate generic scope-concatenation helpers.
- [x] Ensure every dynamic ID consumes a complete canonical semantic prefix.
- [ ] Ensure stable identities survive sorting.
- [ ] Ensure stable identities survive filtering.
- [ ] Ensure stable identities survive insertion and removal.
- [ ] Ensure simultaneously rendered copies cannot collide.
- [ ] Ensure agents, providers, and global selection cannot collide.
- [ ] Ensure independently actionable controls have distinct IDs.

Do not introduce `scopedId(id)`, `createId(scope, id)`, or `buildScopedId(scope, name)`. Dedicated identity composition is permitted only when actual deterministic encoding or collision prevention is required.

Required New Tab Menu identities: `new-tab-menu--popup`, `new-tab-menu--new-terminal-tab`, `new-tab-menu--new-agent-tab-<agent-id>`, `new-tab-menu--open-agent-settings`, `new-tab-menu--select-model-<stable-model-id>`, `new-tab-menu--back-to-agent-list`. Replace `TAB_DROPDOWN__ITEM_ID_PREFIX` / `"tab-dropdown--item-"` with action-specific definitions.

Required UI identity review: `header--close-tab-<tab-id>`, `header--tab-drag-drop-target-<tab-id>`, `pane-header--close-pane-<pane-id>`, `pane-header--close-tab-from-pane-<pane-id>`, `pane-header--split-pane-right-<pane-id>`, `pane-header--split-pane-down-<pane-id>`, `agent-settings--select-agent-<agent-id>`, `agent-settings--select-provider-<provider-id>`, `agent-settings--select-global`, `agent-settings--agent-enable-switch-<agent-id>`, `agent-settings--install-agent-<agent-id>`, `agent-settings--add-more-selection-provider`, `left-sidebar--search-worktrees-trigger`, `left-sidebar--width-transition-driver`, `right-sidebar--view-switcher`, `right-sidebar--width-transition-driver`, `agent-sessions--live-agent-item-<agent-id>`, `agent-sessions--session-history-item-<session-id>`, `source-control--change-list-viewport`, `source-control--context-menu-item-<action-id>`, `workspace-options--option-<stable-option-id>`. Also: context menus, split menus, worktree lists, branch lists, port lists, task controls, dialogs, floating workspace, bottom status bar, bottom navigation, agent context handoff.

For every changed ID: update canonical source, all consumers, unit and logic tests, discovery, native interaction scripts, relevant snapshots, and golden mappings; preserve external contracts and persisted data. Golden changes require exact identifier mapping and reverse-mapping equivalence. Do not blindly regenerate golden files.

Expected result: UI identities describe actual actions, remain stable, and can be reliably discovered and used by AI agents and native automation.

Evidence:

- Read-only inventory of UI `.id()` callsites across components/primitives/composables identified surface-unscoped IDs in the shared agent configuration selectors. These now use separate Agent Launch Options and Agent Settings definitions for model, effort, source, model-group, option-select, and checklist controls. Option choices use stable value identities; the “create new output style” action has its own complete static ID.
- Updated the primitive SelectList contract to accept explicit item IDs and labels, avoiding use of translated display text as identity. Source, tests, and `docs/ui-id-classification.md` were updated together.
- `pnpm exec vp test run test/components/agent-launch/agent-config-view.test.ts`: 45 passed. `pnpm check:ts` passed. `pnpm check:ui-ids`: 303 definitions, 0 errors, 0 non-conforming values, 0 hardcoded sites.
- Replaced the singleton tab-drop overlay ID with `header--tab-drag-drop-target-<tab-id>`, using the dragged tab's stable ID. Updated component interactions, the migration map, classification and UI-ID review; the identity is project-owned and has no persisted or host contract use. The header state-matrix golden changed at seven overlay occurrences; reverse-mapping the new ID to the old singleton reproduces the previous digest exactly.
- `providerModelItemId` encodes the provider/model tuple and filters model names to unique strings. Added a regression case showing the same model keeps its ID through insertion, removal, filtering and reordering; its focused suite passes.
- Remaining dynamic-ID inventory across other surfaces and full stability/identity review are still open.
- Full `.id()` callsite audit found no array-index identities and no translated label identity: the Sidebar Agent Category suffix comes from hard-coded `Official`/`Unofficial` values. Generic scope helper use remains prohibited by the Task 26 contract.
- Confirmed and fixed Agent Settings' two inline `am-` prefixes by using the existing `AGENT_SETTINGS__INSTALL_GUIDE_LINK_ID_PREFIX` and adding `AGENT_SETTINGS__AGENT_DETAIL_ID_PREFIX`; the key remains the stable agent identity. The outputs are regenerated through the mapped build.
- New Tab Menu model rows now reserve the dedicated `default` identity and keep only the first row for each model ID, preserving provider order. Regression coverage verifies reserved-default and repeated-ID cases render unique selector IDs. Focused coverage passed 29/29; full suite passed (214 files / 1,621 tests); strict UI-ID validation reports 340 definitions with 0 errors and 0 hardcoded sites; architecture check passed (657 files, 436 runtime edges); delivery pack and verification passed. Native validation: `NOT RUN`.
- Provider/model IDs now URI-encode the JSON tuple `[providerId, modelId]`, avoiding delimiter collisions; the view renders only unique string model names, leaving persisted values untouched. `test/components/agent-settings/provider-model-ids.test.ts` covers tuple collision and duplicate/malformed model values. Workspace option IDs now encode their present field tuples; `test/components/workspace-settings/option-id.test.ts` covers delimiter collisions and stability across list positions. These are UI identities, not persisted state, and no native interaction script consumes their legacy suffix. File-search matches use path/line/column as a location identity, which remains stable under result sorting, filtering, insertion, and removal; editing the file above a match intentionally changes the location identity. Full validation: 211 test files / 1,592 tests; type, architecture, strict UI ID, config, format, and delivery packaging passed. Other dynamic surfaces and required New Tab Menu IDs remain open.

## Task 19: Complete Layout ID Migration

Status: IN PROGRESS

- [ ] Inventory all current Layout IDs.
- [ ] Identify every consumer.
- [ ] Classify project-owned versus external host identities.
- [ ] Identify persisted state dependencies.
- [ ] Implement compatible migrations for project-owned identities.
- [ ] Update layout JSON.
- [ ] Update runtime consumers.
- [ ] Update configuration definitions.
- [ ] Update tests.
- [ ] Update discovery.
- [ ] Update native interaction definitions.
- [ ] Preserve installation and upgrade behavior.
- [ ] Preserve existing user data.

Canonical definitions go in `src/config/definitions/layout-ids.ts`. Target layout IDs: `header-tab-bar`, `left-sidebar-navigation`, `left-sidebar-projects`, `main-content`, `terminal-page`, `welcome-page`, `agent-settings-page`, `model-providers-page`, `tasks-page`, `right-sidebar`, `right-sidebar-header`, `right-sidebar-content`, `right-sidebar-explorer`, `right-sidebar-agent-sessions`, `right-sidebar-attached-worktrees`, `right-sidebar-pr-checks`, `right-sidebar-source-control`, `right-sidebar-checks`, `right-sidebar-ports`, `bottom-navigation`, `bottom-status-bar`, `bottom-ports`, `floating-workspace`.

Do not introduce duplicate mutable layout configuration. Do not blindly replace generic strings throughout the repository.

Expected result: Layout identities are semantically named, centrally discoverable, and compatible with existing runtime and persisted state.

Evidence: none yet. Persisted-state constraints are in `docs/persisted-state-compatibility.md`.

- Layout IDs (brief Task 18 start): config/definitions/layout-ids.ts holds the center stack, terminals, tasks and agent-settings ids, checked against layouts/orca.json by test; consumed by native-tasks and native-bottom-navigation. Other consumers still use literals. Commit 06b9735.
- Layout IDs, consumers (brief Task 18 slice): the remaining center-stack, terminals, agent-settings, model-providers and right-sidebar-body literals in eight consumers now use config/definitions/layout-ids.ts, mapped to seven delivered mods. native-tab-bar.ts has no build row yet, so its delivered JS still holds the literals (same values, #37 debt). Commit aab56f0.

## Task 20: Complete Mod ID Migration

Status: IN PROGRESS

Canonical definitions go in `src/config/definitions/mod-ids.ts`.

| Legacy ID              | Target ID                   |
| ---------------------- | --------------------------- |
| `orca-agent-flyout`    | `orca-agent-launch-options` |
| `orca-tab-dropdown`    | `orca-new-tab-menu`         |
| `orca-status-footer`   | `orca-bottom-navigation`    |
| `orca-status-bar`      | `orca-bottom-status-bar`    |
| `orca-float-workspace` | `orca-floating-workspace`   |
| `orca-landing`         | `orca-welcome-page`         |

- [x] Audit all remaining Mod IDs.
- [ ] Update applicable mod manifests.
- [ ] Update applicable layout references.
- [ ] Update applicable build manifests.
- [ ] Update command references.
- [ ] Update keymaps.
- [ ] Update resource paths.
- [ ] Update asset references.
- [ ] Update installation references.
- [ ] Update upgrade references.
- [ ] Update discovery mappings.
- [ ] Update tests.
- [ ] Preserve compatibility and user data.

Do not leave references pointing to obsolete Mod IDs. Where a build or deployment dependency prevents a rename, document the exact affected identity, consumers, dependency, and required migration.

Expected result: Mod identities consistently describe their actual responsibilities, with no unexplained legacy naming or broken integration references.

Evidence:

- Read-only audit at `ee1f511c` classified all six requested IDs and their consumers. Each has a `main.js` build row; the `#37` missing-entry blocker no longer applies. Four IDs are checked-in layout slots; only `orca-float-workspace.toggle` is in `keys.json`. `orca-agent-flyout` and `orca-tab-dropdown` prefix shared runtime keys; `orca-status-bar/claude-statusline.sh` documents an installed user settings path. All six are already represented by `src/config/definitions/mod-ids.ts`.
- Literal text counts from the audit are search inventories (they include docs, snapshots, generated files and assets), not runtime consumer counts: `orca-agent-flyout` 318 matches / 61 files; `orca-tab-dropdown` 200 / 45; `orca-status-footer` 62 / 23; `orca-status-bar` 124 / 26; `orca-float-workspace` 116 / 31; `orca-landing` 39 / 19.
- `docs/persisted-state-compatibility.md` now distinguishes checked-in layout/keymap references from uninspected live layout state and installed directories. A compatible migration is still required before changing any of these IDs; no runtime rename has been made.

## Task 21: Complete Primitive Reuse Audit

Status: IN PROGRESS

Primitive families to audit: Button, IconButton, Switch, Toggle, ToggleGroup, Checkbox, RadioGroup, Select, Menu, ContextMenu, Popover, Collapsible, ScrollArea, Dialog, AlertDialog, Toolbar, Tooltip, HoverCard, Avatar, Badge, Separator, Field, List, Tree.

For each applicable primitive:

- [x] Identify existing implementations.
- [x] Identify actual native equivalents.
- [x] Identify duplicate implementations.
- [x] Identify existing consumers.
- [x] Reuse native functionality where equivalent.
- [x] Otherwise reuse existing project primitives where behavior matches.
- [x] Otherwise compose existing native functionality.
- [x] Retain custom implementations only when a genuine missing capability justifies them.
- [x] Update consumers.
- [x] Preserve behavior and appearance.
- [x] Preserve accessibility.
- [ ] Preserve native lifecycle behavior.

Do not create every primitive simply because it appears in this list. Do not wrap native APIs merely to rename them. Do not introduce web UI frameworks.

Expected result: Common UI behavior is implemented once under the appropriate primitive owner wherever genuine reuse exists.

Evidence:

- `docs/migration/audit-primitives-assets.md` has a family matrix for the listed primitive families, current project and native implementations, consumers, duplicate findings, and behavior differences.
- Two behavior-compatible renderer cases now reuse project primitives: copy launch command uses `DialogButton`, and save option editor uses `IconButton`. Their component tests and generated output mappings are recorded in the audit. No other behavior-identical custom renderer was identified for safe extraction.
- Native `Button` is used directly for right-sidebar panel toggles and Agent Settings refresh; the custom `AgentAvailabilitySwitch` remains because the host switch exposes no geometry options for its required 27×17 track and row-scoped behavior. Product-only list items and dialogs compose native GPUI elements. Consumer mappings were updated for the two primitive reuses, and focused tests preserve rendered contracts, labels, and click behavior.
- Native lifecycle behavior still needs validation in the designated native environment; native checks remain NOT RUN.

## Task 22: Complete Icon and Asset Audit

Status: IN PROGRESS

- [x] Inventory existing generic close icons.
- [x] Inventory chevron icons.
- [x] Inventory add icons.
- [x] Inventory search icons.
- [x] Inventory check icons.
- [x] Inventory menu icons.
- [x] Inventory refresh icons.
- [x] Inventory collapse and expand icons.
- [x] Identify equivalent native icons.
- [x] Identify duplicate visual assets.
- [ ] Reuse existing assets where geometry, appearance, theming, and licensing are equivalent.
- [ ] Remove safely redundant assets.
- [ ] Centralize reusable static asset definitions.
- [x] Preserve brand logos.
- [x] Preserve agent logos.
- [x] Preserve provider logos.
- [x] Preserve original logo color policy.
- [x] Preserve theme-tinting policy.
- [ ] Preserve licensing and notices.

Different UI identities do not automatically require different visual assets. Do not introduce hand-drawn duplicates of existing generic icons.

Expected result: Equivalent icons and visual resources have clear ownership without unnecessary duplicate implementations.

Evidence:

- `docs/migration/audit-primitives-assets.md` inventories the eight icon categories, finds no native icon glyph catalog in the pinned host surface, and records 13 exact structural groups across 28 files among 178 delivered SVGs.
- Asset provenance audit (2026-11-30): 20 of 95 unlisted SVGs now have exact Lucide provenance (5 at pinned 44bfe3f, 15 at earlier commits); 75 remain unresolved. All 103 listed rows were reverified against their upstream blobs, with no mismatches or missing files. The governing license for the 15 historical commits remains unresolved; SVG bytes were unchanged. Details and exact unresolved set are in `docs/migration/audit-primitives-assets.md`.
- Consolidated the duplicate `chevron-right--orca-changes.svg` path to `chevron-right--orca-agent-settings.svg`; manifest consumers and generated references were updated. The hovered-note golden change is justified by this one SVG path substitution. The files-named alias remains because an older generated `mods/orca-sidebar-projects/cards.js` still references it and its source is absent.
- The consolidation did not touch brand, agent or provider logo files; logo colors and theme tinting remain unchanged. Added the upstream Lucide license and an exact-match provenance list for 83 SVGs; 95 other SVGs still lack verified provenance.
- Remaining: review the other 12 structural groups, complete safe removals, finish reusable asset-path ownership without runtime config imports, and verify provenance for the remaining 95 SVGs.

## Task 23: Complete Native Interaction Migration

Status: IN PROGRESS

- [ ] Primary click.
- [ ] Secondary click.
- [ ] Middle click.
- [ ] Mouse down.
- [ ] Mouse up.
- [ ] Mouse move.
- [ ] Hover enter and leave.
- [ ] Scroll wheel.
- [ ] Drag start.
- [ ] Drag move.
- [ ] Drag end.
- [ ] Drop.
- [ ] Cancellation.
- [ ] Focus.
- [ ] Keyboard interaction.
- [ ] Nested action propagation.
- [ ] Event cleanup.
- [ ] Watcher cleanup.

Raw handler naming: `handleClick`, `handleMouseDown`, `handleMouseUp`, `handleMouseMove`, `handleHoverChange`, `handleScrollWheel`, `handleDragStart`, `handleDragMove`, `handleDragEnd`, `handleDrop`. Public callbacks: `onSelect`, `onValueChange`, `onOpenChange`, `onActivate`, `onReorder`, `onContextMenu`. Business actions: `selectAgent`, `closeTab`, `openFileDiff`. State: `isHovered`, `isPressed`, `isDragging`, `hoveredItemId`, `selectedItemId`, `draggedItemId`, `dropTargetId`.

- [ ] Distinguish visual hover styling from hover state.
- [ ] Distinguish mouse-down from click.
- [ ] Distinguish scroll wheel from scroll-position changes.
- [ ] Distinguish selected, hovered, focused, and highlighted state.
- [ ] Centralize reusable interaction settings.
- [ ] Extract genuinely reusable interaction coordination.
- [ ] Preserve native event names and signatures.
- [ ] Preserve event ordering.
- [ ] Preserve propagation.
- [ ] Preserve cancellation.
- [ ] Preserve keyboard equivalents.
- [ ] Preserve independent actions.
- [ ] Preserve lifecycle cleanup.

Do not introduce a global event bus, a global mouse store, or a global event dispatcher. Do not indiscriminately add `stopPropagation`.

Expected result: Interaction behavior follows consistent ownership and naming without unnecessary abstractions or changes to native behavior.

Evidence: inventory exists in `docs/native-interaction-inventory.md`.

- Native interaction vocabulary (brief Task 22 slice): findings in docs/migration/audit-native-interaction.md; raw key handlers renamed to handleKeyDown in the context menu, split menu, new tab menu and worktree dialog (tests updated, behavior unchanged). Cleanup and keyboard-equivalence gaps are listed in the audit, not changed. Native behavior: NOT RUN. Commit 2991ecc.

## Task 24: Resolve Source and Deployment Consistency

Status: IN PROGRESS

Entries requiring explicit investigation: `orca-agent-flyout`, `orca-header`, `orca-changes`, `orca-status-bar`, `orca-agent-settings`, `orca-sidebar-projects`, `orca-files`.

- [x] Refresh the actual deployment inventory for the seven named entries.
- [x] Identify the canonical source of each named deployment entry.
- [x] Identify which of the named entry points are generated.
- [x] Identify which entry points remain legacy JavaScript.
- [ ] Identify typed sources that do not reach the deployed application.
- [ ] Identify duplicated editable implementations.
- [ ] Identify any source/deployment behavioral divergence.
- [x] Investigate the known Bottom Status Bar refresh-button divergence.
- [ ] Complete independently actionable source and configuration migration.
- [x] Update existing authorized build mappings where required.
- [ ] Preserve existing deployed behavior.
- [x] Verify generated outputs through the existing build process.

Do not hand-edit generated JavaScript. Do not create parallel editable implementations. Do not introduce unauthorized build-system changes. Do not replace native bundling with custom compiler transformations, import rewriting, or post-build string substitution.

If an entry requires a separate build-system migration, record: the exact entry; its canonical TypeScript source; its deployed JavaScript source; the exact missing build capability; the current divergence; the required resolution.

Expected result: Every deployment entry is accounted for, all independently actionable inconsistencies are resolved, and no unverified deployment implementation is represented as completed.

Evidence:

- Bottom Status Bar source comparison found the TypeScript source omitted the canonical refresh-button ID and still used legacy update-segment IDs, while delivered `mods/orca-status-bar/main.js` used the canonical constants. Source now consumes those definitions; the click handler and segment actions remain unchanged. The existing flow suite passes 28/28. Details: `docs/migration/audit-status-bar-refresh.md`.
- Rebuilt changed typed and shared outputs through `pnpm pack:ts`, `build-orca-ui.ts`, and `pnpm pack:delivery`; `build-orca-ui.ts --check --out .` reports 365 managed files match, and `verify-output.ts --delivery` passes. The matching seven Orca UI generated files are tracked at commit `5ca96bb9`.
- Current build inventory confirms every named `main.js` is generated and tracked: `orca-agent-flyout` (`native-agent-flyout.ts`, 2 typed entries / 37 shared outputs), `orca-header` (`native-tab-bar.ts`, 22 / 15), `orca-changes` (`native-source-control.ts`, 26 / 9), `orca-status-bar` (`native-bottom-status-bar.ts`, 13 / 3), `orca-agent-settings` (`native-agent-settings.ts`, 12 / 43), `orca-sidebar-projects` (`native-sidebar-projects.ts`, 3 / 20), and `orca-files` (`native-file-explorer.ts`, 8 / 7). No new build mapping was needed. These counts are manifest records, not behavior coverage counts.
- There are unmanaged JavaScript artifacts under the seven deployment directories that still need classification: `mods/orca-agent-flyout/pi-provider.mjs`; `mods/orca-sidebar-projects/cards.js`, `flow-host.mjs`, `flow-nodes.mjs`, `left-sidebar-agents.js`, and `rail-order.js`. Some have no in-repo runtime importer; the older `cards.js` still has a delivered-only asset reference. They were preserved pending source/consumer recovery and packaging review.
- `npm run pack:delivery` now verifies 367 managed outputs, including the new Welcome Page UI ID module; the report has 601 installation files, 366 typed runtime copies, 251 compiled sources, 235 byte-preserved files, and 14 excluded test files. `verify-output.ts --delivery` passes. `gitStatusColor` source renames in Source Control and File Explorer regenerated their mapped outputs; no source/output mismatch remains for those edits.
- The typed files outside the mapped entry/shared outputs, the unmanaged artifact ownership, and source/deployment behavior beyond the known Status Bar divergence remain under review.

## Task 25: Implement Architecture Boundary Validation

Status: VERIFIED (architecture check 0 errors after the diff relocation)

- [x] Config importing implementation layers.
- [x] Runtime importing tooling.
- [x] Primitives importing product components.
- [x] Primitives importing business services.
- [x] Composables importing product components.
- [x] Services importing product components.
- [x] Prohibited rendering dependencies inside services.
- [x] Prohibited rendering dependencies inside composables.
- [x] Circular dependencies among canonical runtime modules.
- [x] Reintroduction of `src/mods/`.
- [x] Introduction of forbidden generic architecture directories.
- [x] Unsupported runtime cross-mod dependencies.

Distinguish valid type-only dependencies from prohibited runtime dependencies. Reuse existing parsers and tooling where appropriate. Do not introduce a heavy compiler or custom compilation transformation.

For every automated rule: add a valid test fixture, add an invalid test fixture, prove the invalid fixture is rejected, and prove the valid fixture is accepted. Integrate lightweight architecture validation into ordinary CI.

Expected result: Future changes cannot silently violate objectively enforceable architectural boundaries while ordinary CI remains green.

Evidence:

- Validator: src/tooling/architecture-contract.ts (`npm run check:architecture`). CI step "Architecture boundary validation" added to .github/workflows/ci.yml after the UI ID step.
- Rules: config-imports-implementation, runtime-imports-tooling, primitives-import-product, composables-import-components, services-import-components, non-ui-layer-renders (value imports of gpui-kit/gpui-base in services, composables, config), circular-dependency (Tarjan SCC over runtime value edges), mods-directory-reintroduced, generic-architecture-directory (src/ only), cross-mod-import (delivered mods), unparseable (fails closed).
- Type-only imports are not runtime dependencies and are accepted. Value imports, re-exports and dynamic import() are checked.
- Fixtures: test/tooling/architecture-contract.test.ts, 12 tests. Every rule has an accepted and a rejected fixture.
- Real repository (2026-11-30, commit 207666b and later): 499 files, 274 runtime edges, 0 cycles, 0 errors. Transitive checks (service or composable reaching a UI library or a component through a re-export chain) were added with fixtures in test/tooling/architecture-contract.test.ts.

- Architecture validator (brief Task 23 slice): transitive checks reject a service or composable that reaches a UI library or a component through a re-export chain; fixtures in test/tooling/architecture-contract.test.ts. Commit aab56f0.

## Task 26: Strengthen UI ID Validation

Status: VERIFIED

- [x] Duplicate canonical definitions.
- [x] Invalid constant names.
- [x] Invalid ID formats.
- [x] Hardcoded project-owned IDs.
- [x] Missing canonical definitions.
- [x] Invalid identifier imports.
- [x] Prohibited generic scope concatenation.
- [x] Clearly identifiable index-based runtime identities.
- [x] Duplicate static identities.
- [x] Invalid dynamic prefixes.

Add positive and negative test fixtures. Do not claim that automated format validation proves semantic correctness.

Expected result: UI ID formatting, definition ownership, and objectively detectable identity violations are automatically enforced.

Evidence:

- Existing checks kept: duplicate definitions, constant naming, ID value format, hardcoded sites, unresolved imports, duplicate values.
- Added (src/tooling/ui-id-contract.ts, tests in test/tooling/ui-id-contract.test.ts): generic scope helpers (scopedId, createId, buildScopedId) are rejected; index-based runtime identities (interpolated i, index, *Index, position, pos) are rejected; a dynamic identity must start with a canonical *_PREFIX (or a single or ternary of them), or with a surface-injected *IdPrefix parameter.
- Current result after subsequent UI ID definitions: `pnpm check:ui-ids` → 336 definitions, 0 errors, 0 non-conforming values, 0 hardcoded sites.
- Added malformed-definition coverage: all exported definitions are inventoried, malformed constant names and non-string initializers are reported, and malformed exports remain visible to import resolution. Tests: `test/tooling/ui-id-contract.test.ts` (10 cases). Targeted test and lint/type check passed; included in commit `5ca96bb9`.
- Manual check: ModelSelectionItem's injected visibilityIdPrefix receives a canonical ternary at components/agent-launch/agent-config-view.ts:1034 (read and verified).
- Named import aliases now resolve against the imported export name before `as`: aliasing a defined ID export passes, while aliasing a missing export still fails. Focused tests: 13 passed; `pnpm check:ts` passed; strict UI ID validation reports 333 definitions before the latest agent-detail prefix, and 334 now. Included in commit `5ca96bb9`.
- Extended index-identity detection to arithmetic expressions, `findIndex()` and `indexOf()` inside dynamic IDs. Tests reject each form and accept a stable domain ID containing a number. The New Tab Menu migration replaced `TAB_DROPDOWN__ITEM_ID_PREFIX` with action-specific IDs, satisfying the generic-prefix gate.
- Current verification before the Welcome Page/header IDs: `pnpm exec vp test run test/tooling/ui-id-contract.test.ts` → 14 passed; `pnpm check:ts`, `pnpm check:ui-ids` (334 definitions, 0 errors), `vp check` and `git diff --check` pass. `vp check` retains the existing `scripts/orca-ui-fixture.mjs` function-length warning.

## Task 27: Complete Test Ownership and Regression Coverage

Status: IN PROGRESS

- [ ] Ensure tests mirror the final source ownership.
- [ ] Move business operation tests alongside corresponding service ownership.
- [ ] Move state coordination tests alongside corresponding composable ownership.
- [x] Keep product UI tests alongside corresponding component ownership.
- [x] Keep primitive tests alongside primitive ownership.
- [x] Keep delivered-only tests under `test/delivered/`.
- [x] Update moved imports.
- [x] Update mocked module paths.
- [x] Update dynamic imports.
- [ ] Update test fixtures.
- [x] Preserve existing coverage.
- [ ] Add missing regression coverage for extracted responsibilities.
- [x] Add regression tests for dynamic ID stability.
- [ ] Add regression tests for independent interactive controls.
- [x] Add regression tests for architecture validation.
- [x] Verify tests do not unexpectedly modify tracked files.

Do not remove tests. Do not weaken assertions. Do not introduce excessive mocking. Do not update golden files merely to make failing tests pass.

Expected result: Each migrated responsibility remains independently testable, and existing behavior is protected against regression.

Evidence:

- Historical mirror baseline (2026-11-29): 166 test files; 90 of them (excluding test/delivered) had no same-path owner under src/ or mods/. Examples included legacy mod-named paths. Task 27 evidence below records later moves; remaining test ownership review is still open.
- test/shared is gone (all files moved to mirrored owners, commit 389ffa4 and the follow-up move of agent-config-view.test.ts). test/helpers (shared fixtures), test/support and test/stubs stay as shared test infrastructure, not source-owner tests. Latest gate at `37fff98`: 210 files, 1,589 tests passed; remote CI's tracked-file check passed.
- Test ownership moves so far: test/composables/tab-drag/drop-zone.test.ts, test/components/left-sidebar/focus.test.ts and test/components/left-sidebar/repo-mark.test.ts follow their new source owners. test/support/fake-async-context.ts is a shared test helper.
- Moved component behavior golden tests from service folders to their component owners: source control `test/components/source-control/main.golden.test.ts` and agent handoff `test/components/agent-handoff/main.golden.test.ts`. Their fixtures and delivered recording harnesses stay under `test/delivered/`; updated `docs/migration/test-mirror.json` to match.
- Corrected all six stale mirror destinations to live owners: tab drag `drop-zone.test.ts`, sidebar `flow-host.test.ts` and component `focus.test.ts`, plus Diff data/view fixtures and diff-row coverage. All 135 destinations in `test-mirror.json` now exist; no tests were removed.
- Added the missing owner-mirrored `test/primitives/select.test.ts` coverage for selected values, separate option click handlers, disabled triggers, and scroll viewport behavior. The full Vitest suite passed with 212 files and 1,598 tests.
- Baseline 165 test files, 1405 tests; now 166 files, 1418 tests (commits a2eea6a, 416f7f0, 83bce62).

- Test ownership (brief Task 25 slice): every file under test/shared moved to its mirrored owner path (primitives, services, config/definitions, components, delivered/orca-assets); test/shared is gone. Commits 389ffa4 and 74140b4.
- Workspace-card dynamic identity coverage (2026-11-30): `test/components/left-sidebar/workspace-card.test.ts` adds six cases for stable workspace, unread, and agent-trigger IDs under sibling reorder/removal, distinct workspaces, agent visibility, and drag reorder. Source IDs and runtime behavior were unchanged. Focused left-sidebar tests pass (81 tests); the full suite passes with 213 files and 1,608 tests.
- Workspace-card interaction coverage (2026-11-30): six more tests characterize nested agents/unread clicks and press/release propagation, and confirm card rename behavior when propagation is not stopped. These exercise current behavior, including right-press bubbling to the card menu. The recorder-based tests simulate containment propagation; they do not dispatch native events. Focused results: 12 workspace-card tests and 87 left-sidebar tests passed.
- Source Control interaction coverage (2026-11-30): added separate-control assertions for file discard and discard-all dialogs. They verify Cancel closes without a git command and Confirm re-verifies before discard. The recorder harness does not dispatch native events; native UI validation remains NOT RUN. The existing render goldens are checked after reversing only the three exact discard ID mappings.
- Latest local result after the nested interaction and discovery changes: full Vitest suite 214 files / 1,619 tests passed. Type/lint, strict UI-ID validation (340 definitions), architecture (657 files, 435 runtime edges), config validation, build check (368 managed outputs), delivery verification, formatting and diff checks passed. `vp check` retains one existing max-lines warning in `scripts/orca-ui-fixture.mjs`.

## Task 28: Complete Discovery Tooling Migration

Status: IN PROGRESS

Commands to verify: `vpx src/tooling/ui.ts find button`, `vpx src/tooling/ui.ts where <id>`, `vpx src/tooling/ui.ts outline <mod>`, `vpx src/tooling/ui.ts pages`, `vpx src/tooling/ui.ts config find <term>`.

- [x] Ensure discovery reflects the current canonical source architecture.
- [x] Ensure identifier lookup resolves the canonical definition.
- [x] Ensure identifier lookup resolves actual consumers.
- [x] Ensure Header, Agent Launch Options, and Agent Settings lookup resolves the correct semantic owner.
- [x] Ensure native entry lookup resolves the actual typed entry.
- [x] Ensure configuration lookup resolves the canonical setting.
- [x] Ensure `orca-agent-flyout` tests for shared manifest sources are discoverable.
- [x] Ensure deployment mapping is discoverable.
- [x] Remove stale source-directory assumptions.
- [x] Remove stale identifier mappings.
- [x] Remove obsolete active naming aliases unless compatibility requires them.

Verify representative discovery for: Header, New Tab Menu, Agent Launch Options, Agent Settings, Right Sidebar Agents, Source Control, Bottom Status Bar, Workspace Settings, Tasks, Worktree Dialog.

Evidence:

- Representative owner checks (2026-11-30): `outline` resolves Right Sidebar Agents, Source Control, Bottom Status Bar, Workspace Settings, and Tasks to their canonical source owners; `find worktree-dialog` resolves the dialog source and settings. No mapping discrepancy found. Use `find` for the worktree dialog because it is not a page mod.
- Follow-up lookup fixes: `outline orca-agent-flyout` now prints the typed native entry and its exact `src/build-entries.json` output, even though the file exports a default factory call rather than a named declaration. `where sidebar-projects--workspace-list` now lists its canonical definition and runtime consumer. Regression tests cover both cases. `mods/orca-tab-dropdown/tab-dropdown-ids.js` is unreferenced and absent from current build manifests; the active New Tab Menu definitions already live in `src/config/definitions/ui-ids/new-tab-menu-ids.ts`. The orphan delivery file remains legacy output under #37, not a canonical owner.
- `config find TAB_BAR` resolves the tab bar constants to `src/config/ui-settings/header/tab-bar.ts`; `pages` lists the current layout mounts and mod/native ownership. `find button` returns canonical component controls. `where source-control--discard-cancel-button` resolves the runtime control and lists both its UI ID definition and source consumer.
- Follow-up audit of the reported gaps: current `outline orca-agent-flyout` resolves `src/components/agent-launch/native-agent-flyout.ts` to `mods/orca-agent-flyout/main.js`; `where sidebar-projects--workspace-list` lists runtime source consumers and its definition; `outline orca-tab-dropdown` shows the four orphan `TAB_DROPDOWN__*` declarations only in legacy `mods/orca-tab-dropdown/tab-dropdown-ids.js`, while the active owner is `src/components/new-tab-menu/native-new-tab-menu.ts`. These findings are already covered by the current index; the orphan output is retained as #37 legacy debt.
- Source-directory audit: `knownSources()` covers components, primitives, composables, services, and config; component discovery intentionally scans only render-owning components, primitives, and composables. No stale source-root assumption was found.
- Final alias/mapping audit (2026-11-30): discovery source paths had no stale mappings; all 93 destinations in `docs/migration/src-mods-to-owner.json` now exist and are regression-checked. Updated seven stale destinations to current owners and removed the retired pure-reexport owner. Removed the byte-identical, non-entry `native-agent-launch-options.ts` alias; its tests now import the canonical `native-agent-flyout.ts`. Active UI ID classification paths now use the renamed Right Sidebar Agents source. The `TAB_DROPDOWN__*` references remain only in an unmapped legacy delivered file under #37; current source definitions are canonical.

- Verified commands (read-only): find button, where <id>, pages, config find TAB_BAR, outline orca-tab-dropdown --ui all run.
- Defect found and fixed (commit bde3403): where <id> listed only delivered mod copies and hid canonical src consumers, because references() scanned mod files first and stopped after the limit. Canonical runtime source directories now come first. Regression test in test/tooling/ui.test.ts. Example: where HEADER__CLOSE_TAB_ID_PREFIX now lists src/components/header/tab-item.ts:322 first.
- The earlier representative-query claim was too broad: several display-name searches returned configuration hits without surfacing their owning component. This slice adds explicit discovery terms for Header, Agent Launch Options, and Agent Settings, returns each matched mod's canonical native entry path, and includes tests importing sources delivered through `orca-ui/shared/manifest.json`. Focused coverage verifies all three display-name lookups and shared-source tests for `orca-agent-flyout`; other representative queries remain to be checked against their semantic owners.

Expected result: An AI can directly locate the relevant component, service, composable, configuration, identifier, test, and deployment entry without scanning unrelated implementation files.

## Task 29: Complete Documentation and Agent Instructions

Status: VERIFIED

Documents: `AGENTS.md`, `README.md`, `docs/naming.md`, `.agents/skills/`.

- [x] Remove obsolete source architecture instructions.
- [x] Remove obsolete active naming instructions.
- [x] Document actual layer responsibilities.
- [x] Document current source locations.
- [x] Document current discovery commands.
- [x] Document current configuration ownership.
- [x] Document current UI ID conventions.
- [x] Document actual native entry ownership.
- [x] Document test ownership.
- [x] Document native validation policy.
- [x] Ensure active documentation agrees with the implementation.
- [x] Clearly mark historical plans as superseded.
- [x] Avoid creating multiple conflicting sources of truth.

Do not use documentation to justify unfinished implementation.

Expected result: Future AI agents receive one consistent architecture contract and can navigate the actual implementation correctly.

Evidence:

- Updated `README.md` and `docs/naming.md` with current source ownership, config/test locations, discovery commands, native entry ownership, and native validation policy. `docs/migration/tasklist.md` and `docs/vite-plus-migration.md` now identify themselves as superseded historical snapshots. Repo `AGENTS.md` was not changed.
- Audited `.agents/skills/herdr-app-always-goes-live/SKILL.md`: its description makes live sync conditional on authorization, and its managed-output step defers to the current verified project command.
- Final active-document audit found two README inaccuracies and no remaining conflicts in `AGENTS.md`, `docs/naming.md`, or active skills. README now identifies `WorktreeFollow` in `src/composables/bottom-status-bar/worktree-follow.ts` as the watcher and lists Antigravity/OMP alongside the three existing usage sources. Historical migration plans already carry superseded markers.

## Task 30: Execute All Available Non-Native Validation

Status: VERIFIED

Baseline results are in the table above. Commands to run after each batch: `npm run check:ts`, `npm run test:ts`, `npm run check:ui-ids`, `npm run pack:ts`, `npm run pack:delivery`, `./node_modules/.bin/vp check`, `node scripts/check-config.mjs`, `./node_modules/.bin/vpx src/tooling/build-orca-ui.ts --check --out .`, `./node_modules/.bin/vpx src/tooling/verify-output.ts --delivery`, `git diff --exit-code`.

- [x] Type checking passes.
- [x] Lint passes.
- [x] Unit tests pass.
- [x] Logic tests pass.
- [x] Relevant Python tests pass.
- [x] Configuration validation passes.
- [x] UI ID validation passes.
- [x] Architecture validation passes.
- [x] Circular dependency validation passes (included in architecture validation; 0 errors).
- [x] Discovery validation passes (`find`, `where`, `outline`, `pages`, and `config find` for the context-menu surface).
- [x] Existing authorized build verification passes.
- [x] Existing delivery verification passes.
- [x] Tests leave tracked files unchanged (remote CI guard passed).
- [x] No new unexplained warnings remain; local `vp check` emits one warning in unchanged `scripts/orca-ui-fixture.mjs`.
- [x] No validation has been weakened.
- [x] Review the complete final diff.
- [x] Commit and push verified changes.
- [x] Inspect applicable remote CI results.
- [x] Investigate and fix failures within the authorized scope.

Evidence: latest completed local and remote gates at commit `37fff98`:

- `./node_modules/.bin/vp check`: exit 0; all 583 files formatted. It reports one existing max-lines warning in unchanged `scripts/orca-ui-fixture.mjs`; PR Check passes.
- `pnpm check:ts`: exit 0 with `--max-warnings 0`.
- `pnpm test:ts`: exit 0; 210 files, 1,589 tests passed.
- Python validation: `python3 -m unittest discover -s ui-snapshot -p 'test_*.py'` (34 passed), `python3 -I scripts/litellm-remote-health-test.py` (3 passed), `python3 -I scripts/litellm-quickstart-test.py` (self-check passed), and `python3 -I scripts/benchmark-pages-test.py` (24 passed).
- `node scripts/check-config.mjs`: exit 0; 67 JSON files, 24 mod manifests, 1 layout.
- `pnpm check:ui-ids`: exit 0; 333 definitions, 0 errors, 0 non-conforming values, 0 hardcoded ID sites.
- `pnpm check:architecture`: exit 0; 650 files, 430 runtime edges, 0 errors.
- `pnpm pack:ts`: exit 0.
- `./node_modules/.bin/vpx src/tooling/build-orca-ui.ts --check --out .`: exit 0; 365 managed files match.
- `pnpm pack:delivery`: exit 0; 365 managed outputs.
- `./node_modules/.bin/vpx src/tooling/verify-output.ts --delivery`: exit 0; export shapes and configured runtime probes passed.
- Remote run `46351423269`: Check, Test, Build, and aggregate CI all passed. The test job's tracked-file cleanliness check passed.
- Changes committed and pushed as `37fff98` to `refactor/ai-first-ui-architecture`.
- Native validation: NATIVE VALIDATION NOT RUN.

Latest local verification for the current uncommitted batch (2026-11-30): `vp test run` passed (214 files, 1,619 tests); `npm run check:ts`, `npm run check:ui-ids` (340 definitions), `npm run check:architecture` (657 files, 435 runtime edges), `node scripts/check-config.mjs`, build check (368 managed files), `npm run pack:delivery` (602 installation files; 368 managed outputs), `verify-output.ts --delivery`, `vp check`, and `git diff --check` passed. `vp check` reports one existing max-lines warning in `scripts/orca-ui-fixture.mjs`. Native validation: NOT RUN.

Earlier gate evidence:

- Latest targeted checks after the Task 12 and Task 18 changes: Agent Config View 45/45; Bottom Status Bar flow 28/28; `pnpm check:ts` exit 0; `pnpm check:architecture` exit 0 (636 files, 374 runtime edges, 0 errors); `pnpm check:ui-ids` exit 0 (303 definitions, 0 errors).

- vp check: exit 0 (after formatting the 12 files flagged at baseline, including spike/REPORT.md)
- check:ts: exit 0 · check-config: exit 0 · check:ui-ids: exit 0 (191 definitions, 0 errors, 0 hardcoded sites)
- check:architecture: exit 1 · 435 files, 214 runtime edges, 0 cycles, 1 error (BLOCKED, see Task 14)
- pack:ts: exit 0 · test:ts: exit 0, 166 files, 1418 tests passed (baseline 165 files, 1405 tests)
- build-orca-ui --check --out .: exit 0, 212 managed files match · pack:delivery: exit 0 · verify-output --delivery: exit 0
- tests leave tracked files unchanged: yes (git diff digest before and after test:ts is identical)
- Native validation: NATIVE VALIDATION NOT RUN.
  Commit and push: commits are local only. Push not performed (memory: ask before pushing; CI is red on the blocked architecture item). Commit and push are gated by the local-first rule (`feedback_local-first-no-pr`): push this branch only, no PR and no merge without explicit approval.

## Task 31: Native Validation Policy

Status: NATIVE VALIDATION NOT RUN

Native validation is a separate acceptance stage. Unavailable native infrastructure is recorded as `NATIVE VALIDATION NOT RUN`, is not a development blocker, and does not reduce any independently actionable task.

- [ ] Record the unavailable validation as `NATIVE VALIDATION NOT RUN`.
- [ ] Preserve existing native tests.
- [ ] Preserve existing native workflows.
- [ ] Preserve native compatibility requirements.
- [ ] Continue all non-native implementation.
- [ ] Complete all available verification.

Evidence: the `native-ui-*.yml` workflows are present in `.github/workflows/` and were not run locally.

---

## Divergence record for hand-written delivered mods

`AGENTS.md` forbids hand-editing a delivered `main.js` that has no build row and forbids adding build rows outside #37. Source changes for these surfaces are implemented but do not ship until #37 lands. Each entry below is recorded as "implemented in source, not delivered" until a build row exists.

| Surface                         | Source                                                                             | Delivered                                                                                                            | Divergence                                                                                | Required resolution                                    |
| ------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| orca-sidebar-projects: repoMark | src/components/left-sidebar/repo-mark.ts (moved from services/projects/project.ts) | mods/orca-sidebar-projects/project.js (hand-written legacy, no build row)                                            | source no longer has repoMark in services; delivered file still has it                    | #37: typed entry plus build row                        |
| orca-diff: diff-data            | src/services/source-control/diff-data.ts imports components/diff/diff-rows.ts      | mods/orca-diff/diff-data.js (hand-written legacy) imports diffLines and untrackedPreview from generated diff-rows.js | 1 architecture violation blocked                                                          | #37 or shared-copy manifest decision by the maintainer |
| orca-header: drop-zone          | src/composables/tab-drag/drop-zone.ts                                              | mods/orca-header/drop-zone.js (generated, regenerated)                                                               | none in delivered behaviour                                                               | none                                                   |
| orca-tab-dropdown: models       | src/config/definitions/new-tab-models.ts                                           | mods/orca-tab-dropdown/models.js (generated, regenerated)                                                            | side-effect import of agent-flyout.js removed; no module-level side effects in that chain | none                                                   |

## Final completion criteria

Not yet met. See the Final Completion Criteria in the owner brief. The migration
is not complete while any task above is not `VERIFIED` or explicitly
`BLOCKED BY EXTERNAL DEPENDENCY`.
