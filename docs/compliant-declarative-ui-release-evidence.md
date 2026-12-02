# Compliant declarative UI release evidence

> Historical evidence recorded 2026-12-01. Legacy paths named below (`mods/`, `layouts/`, `themes/`, `orca-ui/`, `src/tooling/`, `tools/vite-plus-pilot/`) were removed or relocated later; current delivery is described in [source-driven delivery contract](source-driven-delivery-contract.md).

Task: [T0034 Verify the candidate payload and rehearse rollback](epic-management/2026-12-01-compliant-declarative-ui-architecture/sequential-prerequisites/0034-delivery-and-native-equivalence.md). Status: **Doing**. Native acceptance: **NOT RUN**.

## Candidate

- Source: `refactor/compliant-declarative-ui-architecture` (includes T0031 to T0033; T0033 adopted the shared toggle shell and retained the baseline launch-arguments row).
- Pinned tools: `vite-plus` 1.8.0 and pnpm from the lockfile, `vp install --frozen-lockfile` exit 0.

## Reproducible delivery (Expected output 1): PASSED

Two clean builds, each after `rm -rf tools/vite-plus-pilot/dist` and `vp pack`, then `vp run pack:delivery`:

| Command                                       | Exit |
| --------------------------------------------- | ---- |
| build 1: `vp pack`, `vp run pack:delivery`    | 0    |
| build 2: `vp pack`, `vp run pack:delivery`    | 0    |
| `vpx src/tooling/verify-output.ts --delivery` | 0    |

The path, mode and sha256 manifests of the two builds are byte-identical: 756 files, with the reference manifest digest `4103e420dedb958cc84e8672939179a8c5935b2cad6be38f440649a7e8a1c154`. `verify-output --delivery` passed, which covers the development-file and out-of-mod import rules.

## Failure preserves verified output (Expected output 2): PASSED

`writeAndVerifyDelivery` now writes the candidate into a sibling staging directory, verifies it there, and replaces the prior output only after verification succeeds. A rejected candidate removes its staging directory and rethrows.

- Test: `test/tooling/declarative-ui-delivery.test.ts`. It seeds a prior verified output, passes a rejected candidate (`const broken = ;`), requires a throw naming `mods/demo/main.js`, and requires the prior output to be byte-identical afterwards.
- Before the fix the test failed: the rejected bytes overwrote the prior output (`"const broken = ;"` received for `"const prior = 'verified';"`).
- Commands: `vp test run` on the three delivery test files, 12 tests, exit 0. `vp lint src test --type-aware --type-check --max-warnings 0`, exit 0. `vp run pack:delivery` and `vpx src/tooling/verify-output.ts --delivery`, exit 0.

## Pinned native verification (Expected output 3): NOT RUN, owner-waived

The designated runner is `.github/workflows/native-ui-e2e.yml` (`macos-15`). It is not available in this environment. Nothing here is recorded as PASSED. Owner decision on 2026-12-01: live verification is not an acceptance requirement for this epic. Acceptance is the test and check suite.

## Rollback (Expected output 4): rehearsed by test, live reinstall owner-waived

The rollback guarantee is the preserved prior output tested above: after a rejected candidate, the previously verified payload is byte-identical. A live reinstall through the release procedure is NOT RUN and owner-waived.
