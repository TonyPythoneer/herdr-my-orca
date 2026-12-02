# Compliant declarative UI exit gate record

> Historical evidence recorded 2026-12-01. Legacy paths named below (`mods/`, `layouts/`, `themes/`, `orca-ui/`, `src/tooling/`, `tools/vite-plus-pilot/`) were removed or relocated later; current delivery is described in [source-driven delivery contract](source-driven-delivery-contract.md).

Epic: `2026-12-01-compliant-declarative-ui-architecture`. Source: `refactor/compliant-declarative-ui-architecture` (local, not pushed). Recorded 2026-12-01 after T0031 to T0038 were integrated locally.

## Task state

All eight Tasks (T0031 to T0038) are Done with integrated SHAs recorded in each contract. Native and live verification are waived by owner decision: acceptance is the test and check suite.

## Pinned source checks and suites (Expected output: rerun after the independent Tasks join)

| Check                                                         | Result                          |
| ------------------------------------------------------------- | ------------------------------- |
| `vp install --frozen-lockfile`                                | exit 0                          |
| `vp check`                                                    | exit 0                          |
| `vp lint src test --type-aware --type-check --max-warnings 0` | exit 0                          |
| `vp test run test --coverage`                                 | exit 0, 262 files, 1828 tests   |
| `vp pack` then `vp run pack:delivery`, two clean builds       | exit 0 both                     |
| Two clean builds: path, mode and sha256 manifest              | identical, 756 files            |
| `vpx src/tooling/verify-output.ts --delivery`                 | exit 0                          |
| `vpx src/tooling/build-orca-ui.ts --check --out .`            | exit 0, 521 managed files match |

Payload digest (sha256 of the sorted path, mode and sha256 manifest): `e1e07af2a665369caf1ac594e0c1b57a5924b60baf3106f8afd94a89d034bf85`.

## Payload comparison and compatibility (Expected output: current and previous hashes, rollback, user overrides)

- Previous payload: the pre-epic baseline at `30723978` (origin/develop before the epic), built with the same commands. 756 paths in both payloads, same set of paths. Differing files (5): `mods/orca-agent-launch-options/option-toggles.js`, `mods/orca-agent-settings/option-toggles.js`, `mods/orca-files/main.js`, `mods/orca-header/header-controls.js`, `mods/orca-welcome-page/main.js`.
- Previous payload digest (same manifest method): `573e34a0beecb1e84692a152dd6c85438309b830ff7a0fda7c33fb7d0dc6893c`. Current payload digest: `e1e07af2a665369caf1ac594e0c1b57a5924b60baf3106f8afd94a89d034bf85`.
- Rollback: the preserved-prior-output test (T0034) shows a rejected candidate leaves the prior payload byte-identical. A live reinstall is NOT RUN, owner-waived.
- User overrides and unknown fields: `test/services/agent-launch/settings-compatibility.test.ts` (3 tests, exit 0). A saved preset override keeps the user's preset fields, a top-level update keeps unknown fields, and the JSON round trip keeps both.

## Inventory and retained owners (Expected output: review before proposing another batch)

- Inventory: `docs/compliant-declarative-ui-migration-baseline.md` (126 build entries, classes and rollback units).
- Test replacements: `docs/compliant-declarative-ui-test-coverage.md` (T0035). One duplicate golden assertion removed, covered by named tests.
- Retained runtime owners and reasons: `docs/compliant-declarative-ui-file-explorer-evidence.md`, `docs/compliant-declarative-ui-header-welcome-evidence.md`.
- Pilot decision: `docs/compliant-declarative-ui-pilot-evidence.md`. Adopted the shared toggle activation shell. Retained the launch-arguments row as baseline.
- Open owner decision: T0032 compile-time per-agent reference check was not applied to the production literal, because it changed managed copies. The test-time declaration contract stands. Re-applying the compile-time version needs owner approval.

## Verdict

Source checks, suites, clean builds, verification, the previous-payload comparison and the override compatibility test pass. Native and live rollback acceptance are owner-waived. The exit gate is satisfied under the owner's acceptance rule.
