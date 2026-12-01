---
name: epic-management
description: A lightweight task state machine for formatting, execution, and status reporting.
---

## Formatting

The following steps MUST be performed in order:

1. The [Epic structure](examples/docs/epic-management/YYYY-MM-DD-title/) MUST be copied into `docs/epic-management/`.
2. Tasks MUST be formatted using only the [Task delivery contract template](examples/tasks/task-delivery-contract-template.md).
3. Requirements and their order MUST be preserved.
4. Four-digit Task IDs (0001–9999) MUST be assigned per Epic, starting at 0001 for every new Epic and increasing consecutively across both groups. The full Epic path plus Task ID is the unique identity.
5. Scope MUST contain Batch Read, Write and Logic subsections. Use exact file or semantic module paths and the smallest stable named definition that describes each existing modification target; never persist line-number selectors.
6. `Expected output (Points)` MUST be a checklist of verifiable BDD scenarios (Given/When/Then). Each Task's Done line MUST link to its own Task ID checkbox under `## Tasks` in `../epic-entry.md#tasks`.
7. Sequential prerequisites MUST be placed first.
8. Independent Tasks MUST be checked for disjoint write scopes and compatible contracts.
9. Both Task groups MUST be retained.
10. Each group's `.gitkeep` MUST be removed when populated.

- The populated Task is a binding delivery contract; state examples are illustrative.
- Task IDs MUST NOT be renumbered or reused within an approved or executing Epic. Unapproved, unstarted draft task plans MAY be reorganized and renumbered before execution with explicit maintainer approval; historical Epics MUST NOT be renumbered.
- Expected output (Points) is the sole Task acceptance standard.
- After execution begins, Task title, Scope (Batch Read, Write, Logic), Point text, BDD steps, ordering, Target and completion link are immutable. Only execution Status, required actual Git/ownership metadata, and existing Point checkbox marks may change. No agent may add, remove, reorder, rename, weaken or rewrite a Scope entry or Point during implementation. Do not rewrite the Epic requirements or task list; only verified progress checkboxes may change.

## Execution

Numbered steps MUST be performed in order.
A failed prerequisite MUST be resolved before dependent steps are started.

1. `AGENTS.md` MUST be read by the Primary Agent.
2. `epic-entry.md` MUST be read by the Primary Agent.
3. The selected eligible or owned Task contract MUST be read by the Primary Agent.
4. All known required Scope reads MUST be collected and retrieved as one Batch Read before implementation. Write paths are readable.
5. The applicable state transition MUST be executed.

- All Scope requirements MUST be implemented within Scope.
- Implementation decisions MUST be resolved autonomously.
- Required actions MUST be executed and verified with actual tools.
- Execution MUST NOT be replaced by plans, questions, or recommendations.
- Native NOT RUN does not block non-native work.

### Batch Read

- Retrieve known required instruction files and Task contracts together when their paths are known; evaluate them in the required order before acting.
- Collect all known required source reads across the current Task into one deduplicated batch. Use parallel/multi-file reads or one grouped read command; do not issue sequential per-file reads when the paths are already known.
- Under `### Batch Read`, list `<path>` for a whole file, `<module-directory>/` for discovery of relevant files in a semantic owner, or `<path> :: <symbol>` for a named definition. Qualify class methods, fields and nested definitions as `Class.method`, `Class.field` or dotted names. List each target separately. Resolve symbols against the current Base with batched `rg`/grep or existing symbol discovery, then read the definition and necessary surrounding context. Never persist line numbers or line ranges; transient search-result offsets MAY be used for the current read.
- Scope authors MUST use verified existing symbols when only a definition is needed; never invent names or omit necessary context. A directory selector means discover relevant files, not blindly read every file. Shared read-only paths MAY be referenced by multiple Tasks. Resolve missing or ambiguous symbols before edits; grep hits alone do not prove definition or ownership.
- Enumerate directory scopes and collect relevant paths before reading; do not dump unrelated files. Include required context from Write paths in the same batch. Read a whole file when safe edits or dependency analysis require it.
- Reuse already-read unchanged content; request only missing or changed definitions/files in a follow-up batch. Split a batch only for dependency discovery, required context, tool limits or output budgets; never silently omit or truncate required information.
- Under `### Write`, identify what must change, not how writes are scheduled. For each existing, known named target, specify the narrowest relevant stable symbol as `<path> :: <symbol>` (function, class, method, field, variable or type); use the simple name for a top-level definition and qualify members only as needed, e.g. `Tabs.render`. Use the exact file for new files, unnamed code, whole-file changes or tests without stable named functions; use a semantic module directory only for genuinely module-wide changes. Do not invent symbols, enumerate unaffected members, or add artificial module registries. Resolve symbols against the current source; if not yet knowable, keep the precise path and resolve the affected definitions before editing.
- Write selectors do not introduce parallel writes, Batch Write, symbol locks, or a new execution policy. Include required existing Write-path context in Batch Read; retain existing path-level ownership, prerequisite rules, ordered edits and verification.
- Historical flat Scope entries remain readable for reporting. New or unstarted reformatted tasks MUST use the three subsections and stable symbol selectors, not persistent line ranges.

### Exclusive task ownership

![Execution workflow and exclusive task pools](workflow.svg)

- Exactly one Task MUST be owned by each active Primary Agent.
- Each active Task MUST be owned by exactly one Primary Agent.
- A Task Pool consists of its Primary Agent and its delegated Sub-agents, including descendants.
- Points MAY be shared within the same Task Pool.
- The same Task contract, branch, and worktree MUST be used by all pool members.
- Participation by any other Primary Agent or its Sub-agents MUST NOT be allowed.
- Parallel execution MUST be limited to independent eligible Tasks with disjoint write scopes.
- State transitions and acceptance MUST be controlled by the owning Primary Agent.
- Read-only reporting and scheduling metadata do not grant execution access.

### Todo → Doing

Reference: [Todo](examples/tasks/0001-todo.md) → [Doing](examples/tasks/0001-doing.md).

1. Prerequisites MUST be verified.
2. Exclusive ownership MUST be claimed atomically by the Primary Agent.
3. Branch and worktree names MUST be derived from the Task contract path.
4. The local Task branch MUST be created from the latest Source commit.
5. The dedicated local Git worktree MUST be created by the Primary Agent.
6. Worktree registration MUST be verified using `git worktree list --porcelain`.
7. Worktree path, checked-out branch, and Base commit MUST be verified.
8. Git metadata and actual Primary Agent attribution MUST be recorded (Unknown/N/A where applicable).
9. Doing MUST be marked only after all preceding checks pass.
10. Doing MUST be executed immediately.

- A conflicting or ambiguous claim MUST NOT authorize execution.
- Implementation and Sub-agent dispatch MUST NOT begin before Doing.
- Todo MUST be retained if setup fails.
- Failed setup MUST be resolved safely or its provisional claim released.
- A main checkout, another Task's worktree, or a plain directory MUST NOT be substituted.

#### Naming convention

- Epic: the full Epic directory name (`YYYY-MM-DD-<epic-slug>`).
- Task: the Task filename stem (`<task-id>-<task-slug>`, without `.md`).
- Branch: `epic/<epic>/<task>`.
- Worktree: `.worktrees/<epic>/<task>` relative to the repository root.
- Additional suffixes and overwriting unrelated environments MUST NOT be allowed.

### Doing

1. Ownership MUST be verified before execution or resumption.
2. Worktree registration, path, and branch MUST be verified.
3. The Completion goal MUST be executed.

- Execution MUST be suspended if environment verification fails.
- Doing and ownership MUST be retained until the environment is restored.

#### Completion goal

On Todo → Doing and Doing → Doing, the following steps MUST be performed in order:

1. The current Task contract MUST be read by the Primary Agent.
2. All remaining unchecked Expected output Points (`[ ]`) MUST be set as the Primary Agent's goal. Treat every Point as a binding implementation requirement; do not debate, reinterpret away, seek routine approval for, or substitute any Point. Resolve implementation decisions autonomously.
3. Each remaining Point MUST be implemented.
4. Each implemented Point MUST be tested.
5. Failed or regressed Points MUST be reopened if checked, fixed, and retested.
6. Each Point's BDD scenario MUST be verified.
7. Each Point MUST be marked `[x]` only after its BDD scenario passes.
8. Verified changes MUST be committed without losing requirements or meaningful history.
9. The Task contract MUST be reread after each completed batch.
10. Steps 3–9 MUST be repeated for the remaining Points until zero unchecked Points remain.
11. Doing → Done MUST be executed immediately after all Points pass.

- Voluntary stops, routine approval waits, and Task switching MUST NOT be allowed while executable Points remain.
- Partial completion MUST NOT be reported as final.
- Scope and Point definitions MUST NOT be edited during execution, including after failure or discovery of a dependency. Do not remove, weaken, skip or falsely check Points. Verify the contract diff before each commit: only permitted status/metadata changes and checkbox marks may differ. A genuine conflict or blocker is recorded separately without changing the contract; continue all unaffected Points.
- Genuine blockers MUST be recorded in Git.
- Unaffected Points MUST still be executed.
- If no safe work remains, Doing and ownership MUST be retained or an exclusive handoff performed.
- The goal MUST be resumed after interruption or context exhaustion.
- The goal MUST be retained until integration and cleanup succeed.
- Explicit user stop instructions MUST be respected.

#### Handoff (Doing → Doing)

Reference: [Handoff](examples/tasks/0001-doing-handoff.md).

**Stall threshold: approximately 60 minutes without progress.** Prefer handoff; this is guidance, not automatic expiry.

1. All members of the previous Task Pool MUST be stopped or fenced.
2. Ownership MUST be transferred to one Primary Agent with no active Task.
3. The existing branch and worktree MUST be reused and verified.
4. Existing work and metadata MUST be preserved.
5. Actual Primary Agent attribution MUST be prepended (newest first).
6. Doing MUST be resumed immediately by the successor.

- Successor execution MUST NOT begin before transfer and verification succeed.
- Older attribution records are history, not concurrent owners.

### Doing → Done

Reference: [Done](examples/tasks/0001-done.md).

1. Zero unchecked Expected output Points MUST be verified.
2. All delegated work MUST be finished or stopped.
3. Every Expected output MUST pass on the final candidate.
4. Related verified commits MUST be squashed without losing required history.
5. The Task branch MUST be pushed.
6. The Task branch MUST be rebased onto the latest Target (= Source).
7. The rebased candidate MUST be reverified.
8. The reverified Task branch MUST be pushed; a guarded lease MUST be used if required.
9. Integration MUST be serialized.
10. The Task branch MUST be merged into the declared Target.
11. Integration and SHA reachability from Target MUST be verified.
12. The integrated SHA and finish time MUST be recorded.
13. Only after verified integration, clear Doing, record Done and follow its linked Epic entry to check the exact matching Task item. Commit both status updates together on the Target through its authorized integration path; verify both marks and the integrated SHA on Target. Never check an unrelated Task or the Epic exit gate merely because a Task finishes.
14. Cleanup MUST be executed immediately after synchronized completion.

- A different Target, an open PR, or a pushed branch MUST NOT be accepted as a completed merge.
- Doing MUST be retained if merge fails. Completion MUST NOT be reported until both the Task Done mark and its linked Epic entry checkbox are verified on Target.

#### Cleanup

1. All Sub-agents MUST be stopped from using the environment.
2. The worktree MUST be verified clean, including untracked files.
3. The Task branch MUST be verified fully merged into Target.
4. The local worktree MUST be removed using `git worktree remove` from outside it.
5. The local Task branch MUST be deleted using `git branch -d`.
6. The published Task branch MUST also be deleted if present, authorized, and fully merged.
7. Removal of the worktree path, registration, and required branches MUST be verified.
8. Ownership MUST be released only after cleanup succeeds.

- Target, unrelated resources, and Task metadata MUST be preserved.
- Dirty or unmerged environments MUST NOT be force-deleted.
- Cleanup failures MUST be recorded and resolved safely.
- Ownership MUST be retained until cleanup succeeds.
- Another Task MUST NOT be claimed or completion reported before cleanup succeeds.

## Removal

The following steps MUST be performed in order:

1. All Tasks MUST be verified Done.
2. All Task cleanup MUST be verified complete.
3. The exit gate MUST be verified passed.
4. The Epic MUST be removed separately.

- Verified Git history MUST be preserved.
- Unauthorized Git operations MUST NOT be performed.

## Report

Run `python3 .agents/skills/epic-management/scripts/report.py`.

Report is read-only and independent of execution.
