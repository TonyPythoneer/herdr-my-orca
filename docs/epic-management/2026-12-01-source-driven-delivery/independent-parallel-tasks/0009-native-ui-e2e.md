# T0009 Native UI E2E source ownership and Vite+ entry

## Status

- [ ] Doing
- [ ] Done

## Metadata

- Worktree:
- Branch:
- Base:
- Target: refactor/source-driven-delivery

## Scope

- Read: docs/epic-management/2026-12-01-source-driven-delivery/delivery-contract.md
- Read: ui-snapshot/
- Read: src/test/
- Read: src/tooling/
- Read: vite.config.ts
- Read: .github/workflows/
- Read: AGENTS.md
- Read: README.md
- Read: docs/naming.md
- Write: ui-snapshot/
- Write: src/test/native-ui-e2e/
- Write: vite.config.ts
- Write: .github/workflows/native-ui-e2e.yml
- Write: .github/workflows/ci.yml
- Write: AGENTS.md
- Write: README.md
- Write: docs/naming.md
- Write: .agents/skills/herdr-app-always-goes-live/
- Logic: Move ui-snapshot/ into src/test/native-ui-e2e/ as canonical source for real Herdr interaction, screenshots, scenario coverage, observer tests, Python/Swift helpers and gallery. Update actual references in owned paths, including workflow, task, docs and skill. Preserve native capture/evidence, verified delivery artifact, isolated HOME/foreground safety, recovery, real interaction and separately gated workflow. Native UI E2E remains opt-in and unavailable native execution is NOT RUN, not a non-native migration blocker.
- Logic: Register explicit Vite+ tasks for native execution and observer-only tests, retaining Python/Swift and requirements. Ordinary CI invokes observer logic tests without desktop/native execution, designated native CI consumes verified delivery and invokes capture via task. Keep triggers and release gates unchanged. Do not modify preview stubs, dependency manifest/lockfile or parser/type tooling.

## Expected output

- [ ] Native observer source and naming
  - Given existing UI snapshot observer and scenarios, tests and path consumers
  - When observer is relocated and non-native tests run through Vite+
  - Then native observer sources are under src/test/native-ui-e2e, old root ui-snapshot is retired, observer logic tests pass and references resolve

- [ ] Native Vite+ task and separate workflow
  - Given relocated observer and verified delivery contract
  - When Vite+ task and CI workflow configuration are checked
  - Then real native execution remains explicitly separate and consumes verified delivery without changing capture or acceptance semantics; unavailable native execution is recorded NOT RUN

- [ ] Native evidence compatibility
  - Given existing native evidence format and isolated fixture behavior
  - When non-native observer verification and available designated native checks run
  - Then evidence, coverage, fixture and safety contracts are preserved, and no native success is claimed without actual evidence
