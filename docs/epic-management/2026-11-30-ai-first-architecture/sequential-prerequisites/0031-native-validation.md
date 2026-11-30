# T0031 Native validation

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
- Write: src
- Write: test
- Write: docs
- Write: scripts
- Write: mods
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): NATIVE VALIDATION NOT RUN.
- Logic: Native stage separate, never blocks actionable work. Designated native E2E/screenshots/input/hit-testing/benchmarks and before/after AI readability benchmark when available; preserve workflows/compatibility. Prior native NOT RUN. Completion requires all applicable criteria verified; record actual external blockers, never waive acceptance.
- Logic: Progress reconciliation at `0cf68f9` (source inspection; no new runtime test run): The tracker and the recorded prior gates explicitly state `NATIVE VALIDATION NOT RUN`. This check records the unavailable environment only, not a successful native test; native acceptance and Epic closure remain open.
- Logic: Progress reconciliation on merged base 6c4b210: 1 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.
- Logic: Interim native diagnostic (2026-11-30, not final acceptance): [PR #45](https://github.com/TonyPythoneer/herdr-my-orca/pull/45) targets `ci/main` solely for the existing native workflows; never merge this diagnostic PR. Test head `3d2ac74e06bd281cb35795b089b0499fc8ec831d` has the identical Git tree `e5c146eb1ea5ab263b5ccef404d197a0b06b0e3f` as source `07b7d838bf5551f3feb626ed7affab22c77fa265`. Its only change relative to the previous source `aeb0208` is formatting an import in `src/components/header/header-controls.ts`, resolving the earlier CI formatting failure. Existing workflows and tests were unchanged by the diagnostic branch. [CI](https://github.com/TonyPythoneer/herdr-my-orca/actions/runs/46399045178): Check and Build passed, Test in progress at observation. [Native UI E2E](https://github.com/TonyPythoneer/herdr-my-orca/actions/runs/46399045194) and [Native UI Benchmark](https://github.com/TonyPythoneer/herdr-my-orca/actions/runs/46399045156) started; native acceptance is PENDING, not PASSED. No additional BDD Point or task state is claimed. Reverify the final candidate after earlier sequential tasks are complete.

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then A native acceptance record tied to the final candidate: actual UI interaction, screenshot, input/hit-test, performance and applicable AI-readability evidence from designated environment; failures and coverage gaps explicit. Preserve tests/workflows/compatibility. If unavailable, report NATIVE VALIDATION NOT RUN, continue non-native work, and keep Epic open; no fabricated pass.

- [x] Record the unavailable validation as `NATIVE VALIDATION NOT RUN`.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the applicable native acceptance check in the designated environment, or record its actual availability
  - Then an unavailable native environment is recorded as `NATIVE VALIDATION NOT RUN`, with no fabricated pass or closed Epic.

- [ ] Preserve existing native tests.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the applicable native acceptance check in the designated environment, or record its actual availability
  - Then the candidate preserves existing native tests, as shown by applicable comparison or regression evidence.

- [ ] Preserve existing native workflows.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the applicable native acceptance check in the designated environment, or record its actual availability
  - Then the candidate preserves existing native workflows, as shown by applicable comparison or regression evidence.

- [ ] Preserve native compatibility requirements.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the applicable native acceptance check in the designated environment, or record its actual availability
  - Then the candidate preserves native compatibility requirements, as shown by applicable comparison or regression evidence.

- [ ] Continue all non-native implementation.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the applicable native acceptance check in the designated environment, or record its actual availability
  - Then the candidate and recorded evidence satisfy this requirement: Continue all non-native implementation.

- [ ] Complete all available verification.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier run the applicable native acceptance check in the designated environment, or record its actual availability
  - Then the candidate and verification evidence demonstrate completion of all available verification.
