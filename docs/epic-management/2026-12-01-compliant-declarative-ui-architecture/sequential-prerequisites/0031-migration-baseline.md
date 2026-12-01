# T0031 Lock the migration baseline and release criteria

## Status

- [ ] Doing
- [ ] Done

## Metadata

- Worktree:
- Branch:
- Base:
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
- Logic: Create the Epic's Source branch from integrated develop. Confirm the #60 incorporation state, exact paths, pinned tools, baseline delivery and #58 native evidence route. Treat #60's deploy and preview prerequisites as external dependencies. Complete the baseline inventory while those dependencies are pending.
- Logic: Inventory every src/build-entries.json entry. Identify parameter-only candidates, shared consumers, runtime-owned components, and unmapped #37 entries. Classify external and persisted IDs independently from UI IDs. Record commands, baseline output digests, user data compatibility, and the rollback unit for each candidate.
- Logic: Define an observable no-regression gate. To release a converted entry, require equivalent source, recording, delivery, and applicable native evidence on the candidate. Require a rehearsed rollback using the previous verified payload. Keep unsupported entries on their known implementation until a successor passes these gates.

## Expected output

- [ ] Pinned baseline and inventory
  - Given A clean Source checkout and the integrated release pin
  - When The baseline is recorded
  - Then Every mapped entry has its owner, candidate status, shared consumers, verification command, and rollback unit

- [ ] Host and delivery dependencies
  - Given The actual #60 and #58 statuses
  - When The migration is scheduled
  - Then The record names each concrete prerequisite, owning work, and designated native acceptance command or runner

- [ ] Reference evidence
  - Given The verified baseline delivery and existing user data fixtures
  - When The inventory and baseline run finish
  - Then The record contains the SHA, verified payload digest, exact settings and ID contracts, and explicit failed or NOT RUN checks
