# T0009 Native UI E2E source ownership and Vite+ entry

## Status

- [ ] Doing
  - `<Codex | GPT-6 | Default | 2026-12-01 15:52 UTC>`
- [x] Done <2026-12-02T00:00:23+08:00 | 6fc23c03e9ddf859e3a9f5a45e837706e0be5a54> — [Check T0009 in Epic entry](../epic-entry.md#tasks)

## Metadata

- Worktree: .worktrees/2026-12-01-source-driven-delivery/0009-native-ui-e2e
- Branch: epic/2026-12-01-source-driven-delivery/0009-native-ui-e2e
- Base: 1b9726e6cf759694f84a75161c7fb328e02a40e6
- Target: refactor/source-driven-delivery
- Integrated SHA: 6fc23c03e9ddf859e3a9f5a45e837706e0be5a54
- Finished: 2026-12-02T00:00:23+08:00
- Verification: `vp run test:native-ui-observer` 34/34; `vp test run src/test/vite-plus/ui-live.test.ts` 6/6; scoped `vp lint --type-aware --type-check --max-warnings 0` passed; Vite+ task dry-run, YAML/JSON parsing and `git diff --check` passed. Native/live capture NOT RUN by maintainer instruction.

## Scope

### Batch Read

- docs/source-driven-delivery-contract.md
- ui-snapshot/
- src/vite-plus/
- src/vite-plus/tasks/discovery/ui-live.ts :: ensureTool
- src/test/vite-plus/ui-live.test.ts
- vite.config.ts
- .github/workflows/native-ui-e2e.yml
- .github/workflows/ci.yml
- .github/workflows/native-ui-benchmark.yml
- AGENTS.md
- README.md
- docs/naming.md
- .agents/skills/herdr-app-always-goes-live/

### Write

- src/vite-plus/config/run.ts
- ui-snapshot/
- src/test/native-ui-e2e/
- src/vite-plus/tasks/discovery/ui-live.ts :: ensureTool
- src/test/vite-plus/ui-live.test.ts
- vite.config.ts
- .github/workflows/native-ui-e2e.yml
- .github/workflows/ci.yml
- AGENTS.md
- README.md
- docs/naming.md
- .agents/skills/herdr-app-always-goes-live/

### Logic

- Maintainer validation policy (2026-12-01): run only this task's listed test cases and necessary compile checks. Do not run live Herdr or native UI/E2E, screenshots, manual visual or interactive verification; mark those NOT RUN and non-blocking. Do not add whole-repository suites, benchmarks or duplicate clean builds beyond the task acceptance.
- Move ui-snapshot/ into src/test/native-ui-e2e/ as canonical source for real Herdr interaction, screenshots, scenario coverage, observer tests, Python/Swift helpers and gallery. Update actual references in owned paths, including workflow, task, docs and skill. Preserve native capture/evidence, verified delivery artifact, isolated HOME/foreground safety, recovery, real interaction and separately gated workflow. Native UI E2E remains opt-in and unavailable native execution is NOT RUN, not a non-native migration blocker.
- Register explicit Vite+ tasks for native execution and observer-only tests, retaining Python/Swift and requirements. Ordinary CI invokes observer logic tests without desktop/native execution, designated native CI consumes verified delivery and invokes capture via task. Keep triggers and release gates unchanged. Do not modify preview stubs, dependency manifest/lockfile or parser/type tooling.

- Native E2E implementation remains in src/test/native-ui-e2e/; register its opt-in task in root config or existing config/run.ts fragment. Preserve macOS/Herdr GUI requirements and NOT RUN semantics.

## Expected output (Points)

- [x] Native observer source and naming
  - Given existing UI snapshot observer and scenarios, tests and path consumers
  - When observer is relocated and non-native tests run through Vite+
  - Then native observer sources are under src/test/native-ui-e2e, old root ui-snapshot is retired, observer logic tests pass and references resolve

- [x] Native Vite+ task and separate workflow
  - Given relocated observer and verified delivery contract
  - When Vite+ task and CI workflow configuration are checked
  - Then real native execution remains explicitly separate and consumes verified delivery without changing capture or acceptance semantics; unavailable native execution is recorded NOT RUN

- [x] Native evidence compatibility
  - Given existing native evidence format and isolated fixture behavior
  - When non-native observer verification and available designated native checks run
  - Then evidence, coverage, fixture and safety contracts are preserved, and no native success is claimed without actual evidence
