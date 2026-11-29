# AI-first architecture migration: task list (status view)

This file is a status view for the 28-task brief of 2026-11-29. It is not a second
source of truth. The authoritative checklist, with evidence per item, is
`docs/migration/ai-first-architecture-tracking.md`. When the two disagree, that file
wins, and this one must be updated to match.

Status key: DONE = implemented and verified; PARTIAL = some items done, others open;
TODO = not started. Native validation is NOT RUN for every task (no native
environment in this session).

## Last verified state

Work branch: `ai-first-migration-work` (worktree `scratchpad/work`), HEAD `d9c91d7`.

- Unit and logic tests: 171 files, 1453 tests, all passing.
- Architecture check: 0 errors (446 files, 227 runtime edges, 0 cycles).
- Strict UI ID check: 0 errors.
- Type and lint check, configuration check, vp check: pass.
- Build `--check`: 215 managed files match. Delivery pack and verify: pass.
- Isolated native load (`herdr-app check`): pass for every mod touched since the baseline. Warnings were compared with the baseline commit `b52c57b`; the ones that remain are identical to it.
- Not pushed. Remote CI not yet inspected.

## Task status

| #   | Brief task                                  | Status  | Evidence / open items                                                                                                                                                                                                                                                                                |
| --- | ------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Fix the architecture failure (diff parsing) | DONE    | Parser moved to services/source-control/diff-rows.ts; the existing build row maps it to the same deployed file. Architecture check 0 errors.                                                                                                                                                         |
| 2   | Tasks responsibility                        | PARTIAL | Save workflow, retry, editor save, run-now and task transforms moved to services; policy values in config; service tests incl. retry and exhaustion. Open: UI settings centralization, editor draft separation.                                                                                      |
| 3   | Worktree dialog                             | PARTIAL | Creation, branch discovery, switch blocker and switch moved to helpers with tests. Open: removal (still the service stub that reports unavailable), repository resolution, dialog geometry, stable identities for lists.                                                                             |
| 4   | Agent launch options                        | PARTIAL | Settings file read/write queue, gateway read, provider reads and remembered model moved to services with tests. Open: launch argument construction, option expansions, gateway route, manager read (manager-config is mapped only to the new-tab-menu mod), terminal start, model discovery, naming. |
| 5   | New tab menu                                | PARTIAL | Manager file read and programs.json overrides moved (withLocalProgramRuns). Open: catalog refresh, model discovery, launch arguments, generic identifiers tab-dropdown--item- (needs migration with exact mappings).                                                                                 |
| 6   | Workspace settings                          | PARTIAL | Legacy projects.* migration moved to the workspace service. Open: workspace retrieval and mutation, geometry, identifiers.                                                                                                                                                                           |
| 7   | Right sidebar agents                        | PARTIAL | File renamed to native-right-sidebar-agents.ts, class RightSidebarAgents. Open: live versus historical split, session parsing, polling, identities.                                                                                                                                                  |
| 8   | Context menu                                | TODO    | Open: checkout() Git commands, repository classification, action availability, generic identifiers.                                                                                                                                                                                                  |
| 9   | Agent settings                              | TODO    | Open: persistence, installation, provider operations, geometry (27x17 switch) verification.                                                                                                                                                                                                          |
| 10  | Source control                              | TODO    | Open: Git and GitHub operations, status and numstat services, gitTone rename, constants.                                                                                                                                                                                                             |
| 11  | Header                                      | TODO    | Open: sidebar visibility controller, drag and reorder, window operations, settings.                                                                                                                                                                                                                  |
| 12  | Bottom status bar                           | TODO    | Open: usage services, polling, watcher lifecycle, refresh-button divergence investigation.                                                                                                                                                                                                           |
| 13  | Pane header and bottom ports                | PARTIAL | Bottom ports: scan, open and terminate moved to services/ports/scan.ts. Open: pane header (all items), polling policy, identities.                                                                                                                                                                   |
| 14  | Diff viewer                                 | PARTIAL | Service owns parsing; width constants in config/ui-settings/diff-viewer.ts. Open: reload interval, row geometry, raw identifiers orca-diff-rows and orca-diff-x.                                                                                                                                     |
| 15  | Static configuration across the tree        | PARTIAL | Several families moved (tasks, worktree, diff, ports). Open: full scan of components, primitives, composables and services.                                                                                                                                                                          |
| 16  | Semantic naming                             | PARTIAL | native-agents-panel renamed. Open: Drawer, Rail, Strip, Tone, Crew and the other vocabulary items, and composables/tab-strip and agent-group.                                                                                                                                                        |
| 17  | Static and dynamic UI IDs                   | TODO    | Strict validator passes; semantic renames not started.                                                                                                                                                                                                                                               |
| 18  | Layout IDs                                  | TODO    | config/definitions/layout-ids.ts not created.                                                                                                                                                                                                                                                        |
| 19  | Mod IDs                                     | TODO    | config/definitions/mod-ids.ts not created.                                                                                                                                                                                                                                                           |
| 20  | Source and deployment consistency           | PARTIAL | Every new config file is mapped through the shared manifest (tasks, worktree). Seven legacy main entries still unmapped.                                                                                                                                                                             |
| 21  | Primitive and native asset audit            | TODO    | Audit not started.                                                                                                                                                                                                                                                                                   |
| 22  | Native interaction migration                | TODO    | Audit not started.                                                                                                                                                                                                                                                                                   |
| 23  | Architecture validator completion           | PARTIAL | Unresolved imports and fail-open checks added. Open: indirect-rendering, re-export and forbidden-directory fixtures.                                                                                                                                                                                 |
| 24  | UI ID validator completion                  | PARTIAL | Injected-prefix bindings verified across files. Open: generic-prefix rule (after consumers are migrated).                                                                                                                                                                                            |
| 25  | Test ownership                              | PARTIAL | Test files moved to their owners in several places. Open: test/helpers, test/shared, test/support, test/stubs review.                                                                                                                                                                                |
| 26  | Discovery and documentation                 | PARTIAL | where now lists canonical sources first. Open: surface-by-surface verification, README and AGENTS updates.                                                                                                                                                                                           |
| 27  | Reconcile the checklist                     | TODO    | The tracking document still has unchecked boxes for work that is done.                                                                                                                                                                                                                               |
| 28  | Final validation, push, remote CI           | TODO    | Push and CI inspection are waiting for owner approval.                                                                                                                                                                                                                                               |

## Commits on the work branch (since b1e87bd)

- `3b4077b` refactor: move agent manager file reads out of the new tab menu
- `99a0b6d` docs: record the Task 2 slice in the tracking checklist
- `b7708eb` refactor: move the legacy projects shared-state migration to the workspace service
- `8e8075f` docs: record the Task 3 slice in the tracking checklist
- `35477f6` refactor: rename the right sidebar agents component to its actual role
- `d9cff83` refactor: move bottom ports process I/O into the ports scan service
- `a13eaae` docs: record the Task 13 bottom ports slice in the tracking checklist
- `a373ed5` fix: move diff parsing to the source-control service and clear the architecture check
- `7969800` docs: record the diff architecture fix in the tracking checklist
- `3bfe077` refactor: move the task save workflow and task mutations into the task service
- `5b11c7f` docs: record the task save workflow migration in the tracking checklist
- `7de8057` refactor: move worktree creation, branch discovery and switching out of the dialog
- `1e89333` docs: record the worktree dialog migration in the tracking checklist
- `9cfeed6` refactor: move settings persistence and provider memory out of the agent launch view
- `fe7f580` docs: save the task list as a status view of the migration brief
- `ae3119c` refactor: move launch provider lookup and option expansions out of the launch view
- `d9c91d7` refactor: move the remembered model variant write out of the launch view

## Owner decisions needed

- Whether the new brief overrides the earlier rule against a second tracking document. This file is a status view only.
- Approval to push `ai-first-migration-work` (or to merge it into the owner branch) so remote CI can be inspected.
- Removal of a test earlier (the flow-nodes identity test) still needs sign-off.
