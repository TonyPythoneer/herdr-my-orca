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

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then A native acceptance record tied to the final candidate: actual UI interaction, screenshot, input/hit-test, performance and applicable AI-readability evidence from designated environment; failures and coverage gaps explicit. Preserve tests/workflows/compatibility. If unavailable, report NATIVE VALIDATION NOT RUN, continue non-native work, and keep Epic open; no fabricated pass.

- [ ] Record the unavailable validation as `NATIVE VALIDATION NOT RUN`.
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
