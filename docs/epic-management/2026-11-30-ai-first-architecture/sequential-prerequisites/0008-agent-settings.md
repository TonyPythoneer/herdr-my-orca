# T0008 Agent Settings

## Status

- [ ] Doing
- [ ] Done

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
- Write: src/components/agent-settings
- Write: src/components/left-sidebar
- Write: src/primitives
- Write: src/services/agent-settings
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Targets src/components/agent-settings/, left-sidebar agent list. Existing services/agent-settings and agent-settings-page-layout.ts; switch geometry test/config/ui-settings/agent-settings/agent-rail.test.ts. Main entry mapped (T0024); verify remaining shared outputs and native behavior (NOT RUN). Evidence 90b7324.

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Agent Settings sidebar and provider screens use semantic names, service-owned inventory/install/persistence/provider CRUD, reusable selection and logo/avatar UI. Global/agent/provider identities and independent actions remain distinct. Switch visual AND hit area exactly 27×17 px; avatar and switch do not cross-trigger. Provide regression evidence and native hit-test evidence when available (T0031).

- [ ] Rename legacy Agent Rail terminology according to actual Agent Settings Sidebar or agent-list responsibilities.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the required semantic naming is reflected in legacy Agent Rail terminology according to actual Agent Settings Sidebar or agent-list responsibilities, with affected consumers updated.

- [ ] Separate agent configuration persistence from rendering.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then agent configuration persistence and rendering have distinct responsibilities and no inappropriate coupling.

- [ ] Separate agent installation and installation-status detection.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then there is distinct ownership for agent installation and installation-status detection without duplicated logic.

- [ ] Separate agent inventory retrieval.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then there is distinct ownership for agent inventory retrieval without duplicated logic.

- [ ] Separate provider configuration operations.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then there is distinct ownership for provider configuration operations without duplicated logic.

- [ ] Separate model provider addition, modification, and deletion operations.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then there is distinct ownership for model provider addition, modification, and deletion operations without duplicated logic.

- [ ] Separate reusable agent/provider selection coordination.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then there is distinct ownership for reusable agent/provider selection coordination without duplicated logic.

- [ ] Preserve global selection as a distinct semantic identity.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the candidate preserves global selection as a distinct semantic identity, as shown by applicable comparison or regression evidence.

- [ ] Reuse existing Selectable Avatar implementations.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the applicable consumers reuse existing Selectable Avatar implementations and preserve equivalent behavior.

- [ ] Reuse existing Agent Logo and Provider Logo components where appropriate.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the applicable consumers reuse existing Agent Logo and Provider Logo components where appropriate and preserve equivalent behavior.

- [ ] Preserve independent avatar selection, enablement, and installation actions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the candidate preserves independent avatar selection, enablement, and installation actions, as shown by applicable comparison or regression evidence.

- [ ] Centralize remaining sidebar geometry, row dimensions, avatar dimensions, selection indicators, and switch geometry.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then there is one semantic configuration owner for remaining sidebar geometry, row dimensions, avatar dimensions, selection indicators, and switch geometry, with consumers using it and existing values preserved unless approved.

- [ ] Centralize all remaining project-owned UI identifiers.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then there is one semantic configuration owner for all remaining project-owned UI identifiers, with consumers using it and existing values preserved unless approved.

- [ ] Mandatory enable switch geometry — Visible switch width is exactly 27px.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then Visible switch width is exactly 27px.

- [ ] Mandatory enable switch geometry — Visible switch height is exactly 17px.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then Visible switch height is exactly 17px.

- [ ] Mandatory enable switch geometry — Clickable area is exactly 27 × 17px.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then Clickable area is exactly 27 × 17px.

- [ ] Mandatory enable switch geometry — Remove the previous oversized invisible clickable area of approximately 34 × 27px.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the specified obsolete or redundant items are absent: the previous oversized invisible clickable area of approximately 34 × 27px.

- [ ] Mandatory enable switch geometry — Preserve switch position and appearance.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the candidate preserves switch position and appearance, as shown by applicable comparison or regression evidence.

- [ ] Mandatory enable switch geometry — Preserve thumb geometry.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the candidate preserves thumb geometry, as shown by applicable comparison or regression evidence.

- [ ] Mandatory enable switch geometry — Preserve the surrounding selectable avatar dimensions.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the candidate preserves the surrounding selectable avatar dimensions, as shown by applicable comparison or regression evidence.

- [ ] Mandatory enable switch geometry — Clicking the switch does not accidentally select the avatar.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then Clicking the switch does not accidentally select the avatar.

- [ ] Mandatory enable switch geometry — Clicking the avatar does not accidentally toggle the switch.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then Clicking the avatar does not accidentally toggle the switch.

- [ ] Mandatory enable switch geometry — Add or update relevant non-native regression tests.
  - Given the current Source and this task's mandatory Scope for Mandatory enable switch geometry
  - When the implementer and verifier inspect Agent Settings owners and exercise provider/agent actions and relevant regression checks; use native hit-test evidence for actual hit geometry
  - Then the required additions exist and applicable tests pass: or update relevant non-native regression tests.
