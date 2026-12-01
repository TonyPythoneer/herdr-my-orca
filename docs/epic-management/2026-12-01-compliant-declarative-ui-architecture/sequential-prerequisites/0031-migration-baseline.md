# T0031 Lock the migration baseline and release criteria

## Status

- [ ] Doing
- [x] Done
  - `Claude Code | Haiku 5.5 | Default | 2026-12-01T21:41+08:00`
  - Integrated locally into `refactor/compliant-declarative-ui-architecture` at `01a730bac3df3c4cba303508dbc87b6cbe98626d` (fast-forward). Owner instruction: merge locally and delete the worktree and branch. The branch push step was not performed and is not required by that instruction.

## Metadata

- Worktree: .worktrees/2026-12-01-compliant-declarative-ui-architecture/0031-migration-baseline
- Branch: epic/2026-12-01-compliant-declarative-ui-architecture/0031-migration-baseline
- Base: d77a394d654d20e9156a35ed635ffc343d31dbaf
- Target: refactor/compliant-declarative-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/compliant-declarative-ui-architecture.md
- Read: docs/compliant-declarative-ui-walkthrough.md
- Read: src/build-entries.json
- Read: src/tooling/architecture-contract.ts :: checkArchitecture
- Read: src/tooling/ui-index.ts :: buildIndex
- Read: types/herdr/release.json
- Read: types/herdr/host.d.ts :: View
- Read: .github/workflows/ci.yml
- Read: .github/workflows/native-ui-e2e.yml
- Read: ui-snapshot/interactions.json
- Write: docs/compliant-declarative-ui-migration-baseline.md
- Logic: Create the Epic's Source branch from integrated develop. Confirm the exact paths, pinned tools, baseline delivery and #58 native evidence route. Complete the baseline inventory.
- Logic: Inventory every src/build-entries.json entry. Identify parameter-only candidates, shared consumers, runtime-owned components, and unmapped #37 entries. Classify external and persisted IDs independently from UI IDs. Record commands, baseline output digests, user data compatibility, and the rollback unit for each candidate.
- Logic: Define an observable no-regression gate. To release a converted entry, require equivalent source, recording, delivery, and applicable native evidence on the candidate. Require a rehearsed rollback using the previous verified payload. Keep unsupported entries on their known implementation until a successor passes these gates.

## Expected output

- [x] Pinned baseline and inventory
  - Given A clean Source checkout and the integrated release pin
  - When The baseline is recorded
  - Then Every mapped entry has its owner, candidate status, shared consumers, verification command, and rollback unit

- [x] Host and delivery dependencies
  - Given The actual #58 status
  - When The migration is scheduled
  - Then The record names each concrete prerequisite, owning work, and designated native acceptance command or runner

- [x] Reference evidence
  - Given The verified baseline delivery and existing user data fixtures
  - When The inventory and baseline run finish
  - Then The record contains the SHA, verified payload digest, exact settings and ID contracts, and explicit failed or NOT RUN checks
