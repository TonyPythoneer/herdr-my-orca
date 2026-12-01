# T0034 Verify the candidate payload and rehearse rollback

## Status

- [ ] Doing
- [ ] Done

## Metadata

- Worktree:
- Branch:
- Base:
- Target: refactor/compliant-declarative-ui-architecture

## Scope

- Read: vite.config.ts :: defineConfig
- Read: src/tooling/pack-delivery.ts :: writeAndVerifyDelivery
- Read: src/tooling/verify-output.ts
- Read: src/tooling/pack-mod-local-imports.ts :: packModLocalImportsPlugin
- Read: src/build-entries.json
- Read: test/tooling/pack-delivery-pipeline.test.ts
- Read: src/test/vite-plus/pack-delivery-pipeline.test.ts
- Read: test/tooling/verify-output-pipeline.test.ts
- Read: src/test/vite-plus/verify-output-pipeline.test.ts
- Read: .github/workflows/native-ui-e2e.yml
- Read: ui-snapshot/capture.py :: verify_delivery
- Read: ui-snapshot/scenarios.py
- Read: docs/compliant-declarative-ui-pilot-evidence.md
- Write: src/test/vite-plus/deploy/declarative-ui-delivery.test.ts
- Write: src/test/native-ui-e2e/scenarios.py
- Write: docs/compliant-declarative-ui-release-evidence.md
- Logic: After T0033 and #60 source-only deployment, use the canonical deploy task and exact pack candidate. Keep existing import, manifest, file mode and allowlist checks. Extend independent tests for reproducibility, candidate failure and preservation of the previous dist. Verify the listed paths against the integrated #60 contract before claiming this Task. Resolve any mismatch during Task review. Coordinate native observer ownership with #58 and #60 before writing its scenario file.
- Logic: Run QuickJS imports in the pinned Herdr host for both affected mods. Run real native E2E against the verified artifact. Resolve stale observer routes in the owning native work, or use an approved dedicated native case that keeps foreground and coordinate checks and verifies actual actions. Keep unreproduced keyboard and AX behavior visible. Choose a rollout only after release evidence. Native unavailability permits unaffected development checks and leaves release acceptance pending.
- Logic: In an isolated home, retain a versioned copy of the previous verified payload. Simulate candidate failure before promotion. Reinstall or select the prior payload via the existing release procedure. Verify the previous UI opens and user-owned JSON plus unknown fields survive across rollback. Record hashes, commands, native evidence, and the abort threshold.

## Expected output

- [ ] Reproducible delivery
  - Given Two clean builds with identical source, tools and inputs
  - When The canonical deploy constructs and verifies both candidates
  - Then The path, mode, and digest manifests match and contain no development files, interpreter, or out-of-mod imports

- [ ] Failure preserves verified output
  - Given A prior verified dist and a deliberately rejected new candidate
  - When The deploy verification fails
  - Then The prior dist manifest and all its bytes are unchanged and the failure names the offending file or contract

- [ ] Pinned native verification
  - Given The exact candidate and baseline artifacts are installed separately in isolated Herdr homes
  - When Native import, rendering and applicable event cases run
  - Then Both mods load in pinned QuickJS and measured activation, propagation, focus, and dismissal match the baseline

- [ ] Rollback
  - Given A baseline release, pilot release, and fixture with user overrides and unknown fields
  - When The pilot is activated and then rolled back through the normal procedure
  - Then The prior digest and baseline UI return and the fixture's user-owned bytes remain valid and preserved
