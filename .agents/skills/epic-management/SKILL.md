---
name: epic-management
description: A lightweight task state machine for formatting, execution, and status reporting.
---

## Formatting

- Copy the [Epic structure](examples/docs/epic-management/YYYY-MM-DD-title/) into `docs/epic-management/` and format tasks using only the [Task delivery contract template](examples/tasks/task-delivery-contract-template.md). The populated task is a binding delivery contract; state examples are illustrative.
- Preserve requirements and order. Assign globally unique four-digit IDs (0001–9999); never renumber or reuse. Keep both task groups and remove each group's `.gitkeep` when populated.
- Keep sequential prerequisites first; independent tasks must have disjoint write scopes and compatible contracts.
- Define Scope with exact Read/Write paths, optional read symbols, and required Logic. Define Expected output as verifiable BDD scenarios (Given/When/Then); this is the sole task acceptance standard.

## Execution

Read AGENTS.md, epic-entry.md, the selected task, and batch its Scope reads (Write paths are readable). Every requirement in Scope and Expected output is mandatory. Implement within Scope; implement, test, fix, and verify until every Expected output passes. Never substitute implementation with questions, proposals, recommendations, or further planning. Resolve implementation decisions autonomously; if a blocker cannot be resolved, record it in Git, retain Doing, and continue unaffected work. Native NOT RUN does not block non-native work.

### Todo → Doing

Reference: [Todo](examples/tasks/0001-todo.md) → [Doing](examples/tasks/0001-doing.md).

- Claim atomically after prerequisites pass. Create the task branch and worktree from the latest declared Source commit.
- Populate Git metadata and actual attribution (Unknown/N/A where applicable); mark Doing.

#### Naming convention

- Epic: the full Epic directory name (`YYYY-MM-DD-<epic-slug>`).
- Task: the Task filename stem (`<task-id>-<task-slug>`, without `.md`).
- Branch: `epic/<epic>/<task>`.
- Worktree: `.worktrees/<epic>/<task>` relative to the repository root.

Derive both names directly from the contract path. Do not add agent, model, timestamps, random IDs, or other suffixes. Reuse the same branch and worktree throughout execution and handoffs; never overwrite an existing unrelated environment.

### Doing

- Check each Expected output only after verification. Commit verified changes; preserve requirements and meaningful Git history.

#### Handoff (Doing → Doing)

Reference: [Handoff](examples/tasks/0001-doing-handoff.md).

- **Stall threshold: approximately 60 minutes without progress.** Prefer handoff; this is guidance, not automatic expiry.
- Confirm the previous writer has stopped or is fenced. Reuse the task branch/worktree, preserve existing work and metadata, and prepend actual attribution (newest first).

### Doing → Done

Reference: [Done](examples/tasks/0001-done.md).

- Require all Expected output scenarios to pass. Squash related verified commits without losing required history; push, rebase onto latest Target, reverify, and push with a guarded lease if needed.
- Serialize merge into Target (= Source), verify integration, record finish time and reachable integrated SHA, clear Doing and mark Done.
- Remove the task branch/worktree only when clean and fully merged; retain Source and metadata. Never force-delete dirty or unmerged work.

## Removal

Remove the Epic separately only when all tasks are Done and the exit gate passes. Preserve verified Git history. No unauthorized Git operations.

## Report

Run `python3 .agents/skills/epic-management/scripts/report.py`.

Report is read-only and independent of execution.
