# Epic: AI-first architecture

Source branch: refactor/ai-first-ui-architecture

Created: 2026-11-30. [Scope #38](https://github.com/TonyPythoneer/herdr-my-orca/issues/38) · [Upstream baseline](https://github.com/TonyPythoneer/herdr-my-orca/blob/bd6e6354785e3089a27ad58dcefcf3b446409d05/docs/migration/ai-first-architecture-tracking.md) · [Historical evidence](https://github.com/TonyPythoneer/herdr-my-orca/blob/3d7714190d393ed4079f4b0139b07d52f90eb137/docs/migration/ai-first-architecture-tracking.md).

Read [AGENTS.md](../../../AGENTS.md) and [epic-management](../../../.agents/skills/epic-management/SKILL.md).

Latest upstream evidence: [tracker at a6e5cd7](https://github.com/TonyPythoneer/herdr-my-orca/blob/a6e5cd7f8fc939d95be9d8d0cf29ccc818c0150d/docs/migration/ai-first-architecture-tracking.md). New evidence for T0014, T0015, T0016, T0017, T0018, T0027, T0028 and T0030 is preserved in their Scope; recorded upstream checks are historical, not new acceptance.

Additional upstream evidence: [tracker at 0cf68f9](https://github.com/TonyPythoneer/herdr-my-orca/blob/0cf68f950efa24805ba30c1817b2c5b08a87f2a7/docs/migration/ai-first-architecture-tracking.md). T0001, T0003 and T0028 retain the additional upstream audit and verification records in Scope; later progress reconciliation below determines matching recorded acceptance. These linked trackers are superseded as active plans by this Epic and its task contracts; they remain historical evidence only.

## Expected outcome

A native-compatible, AI-discoverable TypeScript architecture with canonical source/test ownership, semantic names and IDs, centralized static configuration, native reuse and verified delivery; existing behavior, persisted user data and installation/upgrade compatibility preserved. Deliver working code, tests, mappings and evidence, not a proposal or blanket rename.

## Completion definition (authorized 2026-12-01)

Owner authorization on 2026-12-01 changes this Epic's completion goal to logic migration and architecture refactoring only. Native Application interaction acceptance is moved to a separate GitHub issue. That issue is not a Blocker for this Epic or any Task; its completion is the passing of the designated native CI workflows.

An Epic Task is complete when:

- every required program logic migration is complete and original behavior is preserved at the logic level;
- architecture and Source-of-Truth requirements are met;
- all applicable non-native CI checks pass;
- all required unit and mock tests pass.

Native-only checklist items were moved out of Tasks to the native validation issue, keeping their original wording and source Task ID. Native NOT RUN is recorded there and never counts as a failure of this Epic. Push, remote CI, and live sync remain separate authorizations and are not covered by this change.

Native validation issue: [#58](https://github.com/TonyPythoneer/herdr-my-orca/issues/58).

## Revised acceptance (owner, 2026-12-01)

The Epic acceptance criteria are: compilation and type checking pass; all in-scope tests pass; CI passes. Other audit and review requirements are removed from the current scope and are not counted as completed. The current `check:ts` scope is explicitly accepted. Native interaction validation remains out of scope (issue 58).

## Exit gate

- [ ] All 30 tasks Done under the completion definition above; every non-native BDD Expected output verified against the final candidate.
- [ ] T0019/T0020/T0024 compatibility and authorized #37 scope reviewed and verified.
- [ ] T0030 rerun after final implementation; applicable non-native checks pass.
- [ ] Preserve verified Git history and all historical evidence before removal.

## Tasks

All 30 tasks are sequential by default; no task is certified independent. By maintainer authorization on 2026-11-30, only T0006 Tasks and T0007 Worktree Dialog may execute in parallel while T0002 remains active in its own task worktree. T0002 is not delegated. This is a bounded execution exception; each task remains on its own branch/worktree, shared integration is serialized, and no other task is released from its prerequisites. Directory-level Scope boundaries are restricted to each named responsibility and must be narrowed to actual affected files through discovery before edits. The 451 original requirements and 31 original overall outputs (historical, before T0031 moved to #58) were 482 BDD scenarios; 474 remain in the Epic. Progress reconciled against merged base [6c4b210](https://github.com/TonyPythoneer/herdr-my-orca/commit/6c4b210c86b5a0a66e0a6dcbd917760c1593b92b). The source tracker recorded 135/451 checks at 0cf68f9; source inspection and existing evidence support 15 additional checks (150/451 recorded). Of those, 116 map directly to incremental BDD acceptance and are checked (101 previously recorded plus 15 newly reconciled). The 32 final/current-documentation checks in T0029/T0030 and two narrower Discovery checks remain unchecked; evidence is retained in Scope and the historical tracker. The historical Report therefore records 116/482 scenario checks, not a fresh full-branch verification or an estimate of implementation completeness; the task files show 427 of 474 scenario checkboxes checked at this commit. All 30 overall delivery scenarios and all exit gates remain open. Task state records execution ownership; no current claim, worktree, completion SHA, or Done is inferred.

- [T0001 Canonical architecture](sequential-prerequisites/0001-canonical-architecture.md)
- [T0002 New Tab Menu](sequential-prerequisites/0002-new-tab-menu.md)
- [T0003 Workspace Settings](sequential-prerequisites/0003-workspace-settings.md)
- [T0004 Right Sidebar Agents](sequential-prerequisites/0004-right-sidebar-agents.md)
- [T0005 Context Menu](sequential-prerequisites/0005-context-menu.md)
- [T0006 Tasks](sequential-prerequisites/0006-tasks.md)
- [T0007 Worktree Dialog](sequential-prerequisites/0007-worktree-dialog.md)
- [T0008 Agent Settings](sequential-prerequisites/0008-agent-settings.md)
- [T0009 Agent Launch Options](sequential-prerequisites/0009-agent-launch-options.md)
- [T0010 Source Control](sequential-prerequisites/0010-source-control.md)
- [T0011 Header](sequential-prerequisites/0011-header.md)
- [T0012 Bottom Status Bar](sequential-prerequisites/0012-bottom-status-bar.md)
- [T0013 Pane Header and Bottom Ports](sequential-prerequisites/0013-pane-header-and-bottom-ports.md)
- [T0014 Remaining source audit](sequential-prerequisites/0014-remaining-source-audit.md)
- [T0015 Static configuration](sequential-prerequisites/0015-static-configuration.md)
- [T0016 Semantic naming](sequential-prerequisites/0016-semantic-naming.md)
- [T0017 Static UI IDs](sequential-prerequisites/0017-static-ui-ids.md)
- [T0018 Dynamic UI IDs](sequential-prerequisites/0018-dynamic-ui-ids.md)
- [T0019 Layout IDs](sequential-prerequisites/0019-layout-ids.md)
- [T0020 Mod IDs](sequential-prerequisites/0020-mod-ids.md)
- [T0021 Primitive reuse](sequential-prerequisites/0021-primitive-reuse.md)
- [T0022 Icons and assets](sequential-prerequisites/0022-icons-and-assets.md)
- [T0023 Native interactions](sequential-prerequisites/0023-native-interactions.md)
- [T0024 Source/delivery consistency](sequential-prerequisites/0024-source-delivery-consistency.md)
- [T0025 Architecture validation](sequential-prerequisites/0025-architecture-validation.md)
- [T0026 UI ID validation](sequential-prerequisites/0026-ui-id-validation.md)
- [T0027 Test ownership](sequential-prerequisites/0027-test-ownership.md)
- [T0028 Discovery tooling](sequential-prerequisites/0028-discovery-tooling.md)
- [T0029 Documentation](sequential-prerequisites/0029-documentation.md)
- [T0030 Non-native validation](sequential-prerequisites/0030-non-native-validation.md)
