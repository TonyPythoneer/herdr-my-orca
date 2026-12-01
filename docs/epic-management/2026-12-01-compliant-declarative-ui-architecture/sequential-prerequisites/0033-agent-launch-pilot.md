# T0033 Migrate a bounded launch-options composition

## Status

- [ ] Doing
- [ ] Done

## Metadata

- Worktree:
- Branch:
- Base:
- Target: refactor/compliant-declarative-ui-architecture

## Scope

- Read: src/components/agent-launch/native-agent-launch-options.ts
- Read: src/components/agent-launch/agent-config-view.ts :: launchArgumentsForm
- Read: src/components/agent-launch/agent-config-view.ts :: fastModeToggle
- Read: src/components/agent-launch/agent-config-view.ts :: renderSettings
- Read: src/components/agent-launch/option-toggles.ts :: fastModeButton
- Read: src/components/agent-launch/model-list.ts :: modelList
- Read: src/components/agent-launch/model-selection-item.ts :: ModelSelectionItem
- Read: src/components/agent-settings/native-agent-settings.ts
- Read: src/composables/agent-launch/model-selection.ts :: selectModelAndEffort
- Read: src/services/agent-launch/agent-launch.ts :: isFastModeAvailable
- Read: src/config/definitions/ui-ids/agent-launch-options-ids.ts
- Read: src/config/definitions/ui-ids/agent-settings-ids.ts
- Read: test/components/agent-launch/agent-launch-options.behavior.test.ts
- Read: src/test/components/agent-launch/agent-launch-options.behavior.test.ts
- Read: test/services/agent-launch/render.golden.test.ts
- Read: src/test/services/agent-launch/render.golden.test.ts
- Write: src/components/agent-launch/agent-config-view.ts
- Write: src/components/agent-launch/option-toggles.ts
- Write: src/components/agent-launch/launch-arguments.ts
- Write: test/components/agent-launch/agent-launch-options.behavior.test.ts
- Write: src/test/components/agent-launch/agent-launch-options.behavior.test.ts
- Write: test/components/agent-launch/option-toggles.test.ts
- Write: src/test/components/agent-launch/option-toggles.test.ts
- Write: docs/compliant-declarative-ui-pilot-evidence.md
- Logic: After T0032 and a verified #60 delivery entry point, compose a single launch-options row or cohesive group with real GPUI elements and a reused extension. Preserve theme, model data, per-agent option presence, focus, hover, input timing, propagation and persisted behavior. Use a cohesive product-owned declaration beside the native entry only when local separation reduces maintenance. Keep reusable intrinsic interaction in its current primitive owner.
- Logic: Compare the candidate and the baseline on both consuming surfaces. Include a supported and unsupported Fast model, missing Fast option, list reordering and nested visibility, loading, outside dismissal, Escape and launch action order. Record unchanged duplicate or parameter-only code candidates and the measured maintenance delta including tests.
- Logic: Integrate a production change only if the evidence supports removal of duplication or a clearer contract at comparable maintenance cost and the checks pass. A retained baseline requires the measured decision and leaves dependent migrations without an approved implementation pattern until reviewed.

## Expected output

- [ ] Independent behavioral parity
  - Given Equivalent controlled model catalogs, theme, selections and saved presets on both surfaces
  - When Recorded trees and actual registered callbacks are exercised
  - Then Child order, IDs, actions, event propagation, settings writes and launch argv stay equivalent

- [ ] Stable dynamic identity
  - Given The same model is moved, hidden, and restored
  - When The collection rerenders and the nested visibility action runs
  - Then The model ID stays stable, the child action does not select the model, and no setting uses the row index

- [ ] Conditional capability
  - Given Fast is enabled, disabled, and absent in separate fixtures
  - When The row renders and handlers are observed
  - Then The right surface ID and accessible label appear only when applicable, and disabled controls register no activation

- [ ] Adoption decision
  - Given The baseline and direct composition are measured on the same scope
  - When The pilot is reviewed
  - Then The evidence lists changed files, source and test lines, output bytes, and an explicit adopt or retain decision with verification results
