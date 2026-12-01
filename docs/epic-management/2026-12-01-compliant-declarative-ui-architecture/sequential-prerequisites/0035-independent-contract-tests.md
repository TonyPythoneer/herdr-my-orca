# T0035 Replace duplicate launch rendering assertions with independent contracts

## Status

- [x] Doing
  - `Claude Code | Haiku 5.5 | Default | 2026-12-01T22:19+0800`
- [x] Done
  - `Claude Code | Haiku 5.5 | Default | 2026-12-01T22:23+0800`
  - Integrated locally into `refactor/compliant-declarative-ui-architecture` at `6aa4cd0cc6a9942e27ccc555a25f64c7603d2541`. Owner instruction: merge locally and delete the worktree and branch. The branch push step was not performed.

## Metadata

- Worktree: .worktrees/2026-12-01-compliant-declarative-ui-architecture/0035-independent-contract-tests
- Branch: epic/2026-12-01-compliant-declarative-ui-architecture/0035-independent-contract-tests
- Base: 57f78f9150eb72918bfda572b2db5041b390b9eb
- Target: refactor/compliant-declarative-ui-architecture

## Scope

- Read: test/components/agent-launch/option-toggles.test.ts
- Read: src/test/components/agent-launch/option-toggles.test.ts
- Read: test/components/agent-launch/reset-defaults-button.test.ts
- Read: src/test/components/agent-launch/reset-defaults-button.test.ts
- Read: test/components/agent-launch/agent-launch-options.behavior.test.ts
- Read: src/test/components/agent-launch/agent-launch-options.behavior.test.ts
- Read: test/components/agent-launch/settings.flow.test.ts
- Read: src/test/components/agent-launch/settings.flow.test.ts
- Read: test/services/agent-launch/render.golden.test.ts
- Read: src/test/services/agent-launch/render.golden.test.ts
- Read: test/stubs/gpui-recording.ts :: recordedElement
- Read: src/test/stubs/gpui-recording.ts :: recordedElement
- Read: test/support/agent-config-worlds.ts :: AGENT_CONFIG_WORLDS
- Read: src/test/support/agent-config-worlds.ts :: AGENT_CONFIG_WORLDS
- Read: docs/compliant-declarative-ui-release-evidence.md
- Write: test/components/agent-launch/option-toggles.test.ts
- Write: src/test/components/agent-launch/option-toggles.test.ts
- Write: test/components/agent-launch/reset-defaults-button.test.ts
- Write: src/test/components/agent-launch/reset-defaults-button.test.ts
- Write: test/services/agent-launch/render.golden.test.ts
- Write: src/test/services/agent-launch/render.golden.test.ts
- Write: docs/compliant-declarative-ui-test-coverage.md
- Logic: After T0034, compare existing expectations before deleting anything. Use shared contract cases for truly parameter-only instances. Preserve separate tests for binding behavior, accessibility, surface IDs, nested actions, persistence, lifecycle, state, errors and host-only checks. Choose the listed current or relocated test paths using the T0031 record.
- Logic: Prove the replacement with controlled changes to a fixed prop, ID or binding and verify the intended contract fails. Preserve relevant golden ID equivalence by exact forward and reverse mapping if an independently approved identity migration is ever needed. An unchanged expected value must remain independently authored.

## Expected output

- [x] Equivalent coverage
  - Given The old and proposed assertions and their mapped behaviors
  - When The test contracts are consolidated
  - Then Every removed assertion is covered by a named independent equivalent and unique behavior cases remain

- [x] Independent failure evidence
  - Given A temporary wrong accessibility label, static ID, or action binding
  - When Each fault is introduced separately and the contract runs
  - Then The corresponding assertion fails, and all checks pass after each fault is removed

## Completion notes

- Removed one duplicate golden assertion (`codex, provider list open` provider check); a named test in `agent-config-view.test.ts` and `model-providers/launch.test.ts` covers it. Coverage record: `docs/compliant-declarative-ui-test-coverage.md`.
- Fault evidence: three separate temporary faults in `src` (Fast accessibility label, Fast static ID, Fast click binding) each made the matching assertions fail; the source was restored from git and the suite passed (186 tests).
- Replaced production-constant expected values in `option-toggles.test.ts` with literals.
