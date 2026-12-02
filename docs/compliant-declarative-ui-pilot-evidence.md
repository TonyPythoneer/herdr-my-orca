# Compliant declarative UI pilot evidence

> Historical evidence recorded 2026-12-01. Legacy paths named below (`mods/`, `layouts/`, `themes/`, `orca-ui/`, `src/tooling/`, `tools/vite-plus-pilot/`) were removed or relocated later; current delivery is described in [source-driven delivery contract](source-driven-delivery-contract.md).

Task: [T0033 Migrate a bounded launch-options composition](epic-management/2026-12-01-compliant-declarative-ui-architecture/sequential-prerequisites/0033-agent-launch-pilot.md). Scope: the Fast toggle and launch-arguments row on the launch popup and the settings page. Native acceptance: **NOT RUN** (macOS runner unavailable here).

## Method

1. Behavior tests were written and committed against the unchanged baseline (`f4f8d9be`) before any production edit.
2. Candidate changes were separate commits, so each could be adopted or reverted alone.
3. Managed copies were regenerated with `build-orca-ui` in write mode, never edited by hand.
4. The decision follows the Logic rule: adopt only if duplication is removed or the contract is clearer at comparable cost, and all checks pass.

## Baseline tests (committed first, `f4f8d9be`)

- `test/components/agent-launch/agent-launch-options.behavior.test.ts`: +108 lines, 8 cases in `fast mode on both consuming surfaces`.
  - Fast supported, unsupported, and absent, each on the launch popup and the settings page: right ID, `Fast: off` label, click registered only when applicable, no Fast ID when the option is absent.
  - Reorder, hide and restore of a model: row ID stays `prefix + model.id`, selection unchanged, persisted hidden list keyed by model ID.
- The baseline run passed all 36 tests in that file.

## Candidates

| Commit                              | Change                                                                                                            | Source lines                                     | Managed output                                                              | Decision                                                                                                                                       |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `bee6148f` (reverted in `7849b7bc`) | Launch-arguments row declared from element slots, inside `agent-config-view.ts`                                   | `agent-config-view.ts` 26 changed lines          | `agent-config-view.js` 45391 → 45675 bytes in both launch and settings mods | **Retain baseline.** It moves one composition into a second representation and removes no duplication. Its managed cost is +284 bytes per mod. |
| `07e0f21b`                          | Shared activation pair (enabled click, disabled opacity) factored from `fastModeButton` and `booleanOptionToggle` | `option-toggles.ts` 85 → 90 lines (+35/−30 diff) | `option-toggles.js` 2028 → 1980 bytes in both mods                          | **Adopt.** It removes a duplicated pair of `when` calls at the same chain position, so each element's recorded call order is unchanged.        |

Why A was a separate file first: a new `launch-arguments.ts` module was not registered in the legacy managed table. The regenerated copy imported a path the mod did not contain, and `verify-output --delivery` failed. The declaration was inlined instead, and then reverted.

## Regenerated managed paths

- Candidate A: `mods/orca-agent-launch-options/agent-config-view.js`, `mods/orca-agent-settings/agent-config-view.js`. Both reverted with the candidate.
- Candidate B: `mods/orca-agent-launch-options/option-toggles.js`, `mods/orca-agent-settings/option-toggles.js`. Kept.

## Commands and exit codes (retained state, `07e0f21b` with A reverted)

| Command                                                         | Exit                        |
| --------------------------------------------------------------- | --------------------------- |
| `vp lint src test --type-aware --type-check --max-warnings 0`   | 0                           |
| `vp test run test --coverage` (259 files, 1799 tests)           | 0                           |
| `python3 -m unittest discover -s ui-snapshot -p 'test_*.py'`    | 0                           |
| `python3.14 -m unittest … test_ci_progress.py`                  | 0                           |
| `vp pack`                                                       | 0                           |
| `vpx src/tooling/build-orca-ui.ts --check --out .`              | 0 (521 managed files match) |
| `vp run pack:delivery`                                          | 0                           |
| `vpx src/tooling/verify-output.ts --delivery`                   | 0                           |
| `vpx src/tooling/check-config.ts`                               | 0                           |
| `vp run check:ui-ids`                                           | 0                           |
| `vp run check:architecture`                                     | 0                           |
| `test/services/agent-launch/render.golden.test.ts` (unmodified) | 0                           |

Failed runs recorded and fixed, not waived:

- The full suite failed twice on `sync-shared` and `build-orca-ui` because it ran before `vp pack` refreshed `dist`. Re-running after pack passed.
- `build-orca-ui --check` needed `vp pack` before it could run in a fresh worktree.

## Payload

- T0031 baseline payload digest: `b884db3298056bb57dc02332a872af1bce9db1bcdcebe762800851cd822d16e5`.
- Retained candidate payload digest (756 files): `789c79edd89c2a98e3ffb40fa94a44cb8c8be665d365d7650243880372280b8c`. It differs from the baseline only by the adopted `option-toggles.js` copies.

## Case coverage

- Supported, unsupported and absent Fast: new cases above.
- Reorder and nested visibility: new identity case above.
- Loading: `agent-config-view.test.ts` "shows a loading line until models arrive and the load error once they fail".
- Outside dismissal and Escape: `agent-config-view.test.ts` "keeps the popup open on an internal mouse-down and closes both overlays on Escape".
- Launch action order: `agent-launch-options.behavior.test.ts` "launch runs the exact argv, closes the overlay after the terminal opens, and saves the choices".

## Left unconverted

- `fastModeButton` and `booleanOptionToggle` still differ in their static chains (width and justify for Fast, padding and text size for the boolean). These differences are the element's identity, not duplication.
- The launch-arguments row composition (candidate A) stays in `agent-config-view.ts`.
- Native render, QuickJS import and keyboard behavior are NOT RUN.
