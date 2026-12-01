# Epic: Compliant Declarative UI Architecture

Source branch: refactor/compliant-declarative-ui-architecture

Created 2026-12-01. [Issue #62](https://github.com/TonyPythoneer/herdr-my-orca/issues/62) · [Technical comment](https://github.com/TonyPythoneer/herdr-my-orca/issues/62#issuecomment-7308979225)

## Expected outcome

Migrate independently verifiable parameter-only UI to typed TypeScript composition. Preserve native contracts, canonical configuration, product action ownership, independent bundles and user data. Implement the launch-options pilot first. Publish evidence for each subsequent adoption or retention decision. [Architecture decisions](../../compliant-declarative-ui-architecture.md) · [Walkthrough and local evidence](../../compliant-declarative-ui-walkthrough.md)

Zero-risk migration means a release requires demonstrated equivalence on the affected contracts and a rehearsed rollback. Any unverified regression surface keeps the affected rollout pending. Complete unaffected work while native acceptance is pending.

The future Source branch is an implementation integration branch cut from current develop after this planning PR. Use #58's designated macOS acceptance independently of ordinary source checks. Follow the current Task template. Read scope entries form the Batch Read. Each Task's Expected output checklist is its completion contract. All Tasks are Todo.

## Exit gate

- [x] All Task Points pass on the final integrated candidate and all Tasks meet the Epic Management completion contract.
- [x] Rerun pinned source checks, the full behavior and delivery suites, two clean builds and exact payload validation after the independent Tasks join.
- [x] Record native import and applicable rendering and interaction evidence (owner-waived NOT RUN, 2026-12-01; see `docs/compliant-declarative-ui-exit-gate.md`) for every converted surface. Any pending native case keeps its affected release pending.
- [x] Verify current and previous payload hashes, the rollback rehearsal, and compatibility of user overrides, settings, IDs and unknown persisted fields.
- [x] Review the all-entry inventory, accepted test replacements, measured maintenance cost and the reason for every retained runtime owner before proposing any further batch.

## Tasks

### Sequential prerequisites

- [x] [T0031 Lock the migration baseline and release criteria](sequential-prerequisites/0031-migration-baseline.md)
- [x] [T0032 Validate canonical option references and typed UI bindings](sequential-prerequisites/0032-typed-declaration-contract.md)
- [x] [T0033 Migrate a bounded launch-options composition](sequential-prerequisites/0033-agent-launch-pilot.md)
- [x] [T0034 Verify the candidate payload and rehearse rollback](sequential-prerequisites/0034-delivery-and-native-equivalence.md)
- [x] [T0035 Replace duplicate launch rendering assertions with independent contracts](sequential-prerequisites/0035-independent-contract-tests.md)

Start T0031 first, then complete T0032, T0033, T0034 and T0035 in order. A rejected pilot closes the implementation path pending an approved successor contract. Do not promote its candidate or start adoption Tasks.

### Independent parallel tasks

- [x] [T0036 Expose declaration relationships in discovery and recorded preview](independent-parallel-tasks/0036-source-discovery-and-preview.md)
- [x] [T0037 Adopt typed composition for repeated header and welcome controls](independent-parallel-tasks/0037-header-and-welcome-adoption.md)
- [x] [T0038 Use declarations where file-explorer behavior stays independently testable](independent-parallel-tasks/0038-file-explorer-native-boundaries.md)

Once the prerequisites pass, each parallel Task uses the same verified baseline and owns disjoint paths. Integrate one at a time and reverify each candidate on the latest Source commit. Run the exit gate after all three are integrated. Keep later surface batches outside this wave until the integrated result supports adoption.
