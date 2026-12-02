# Test refactor handoff

Branch `feat/elon-musk`, PR #77 (base `develop`), pushed as one squashed commit.

## Working rules from the owner

- Make all edits first, then run the tests once as the final step. Measurement runs before editing are fine.
- Follow the "Test architecture and performance" section of AGENTS.md: table-driven by default, `test.concurrent` only for independent async cases that own their fixtures, no golden or snapshot files.
- Ask before pushing, opening PRs or merging.

## Verified state

All gates pass: `vp check`, `vp lint src test --type-aware --type-check --max-warnings 0`, `check:config`, `check:ui-ids`, `check:architecture`, `vp run deploy`, `vp test run src/test --coverage` (3,090/3,090), `vp test run .github/scripts` (21/21). The live layout `~/.config/herdr-app/layouts/orca.json` stayed unchanged.

| Measure                                 | Before this refactor | After           |
| --------------------------------------- | -------------------- | --------------- |
| Tests                                   | 2,075                | 3,090           |
| Wall time without coverage, median of 3 | 8.15s                | 7.67s           |
| Wall time with coverage, median of 3    | 14.09s               | 15.58s          |
| Line / branch coverage                  | 89.37% / 80.32%      | 89.37% / 80.33% |

`--maxWorkers` 8 and 12 match the default, 4 takes 12.0s and 2 takes 21.2s. Keep the default.

### Follow-up measurements (2026-12-02)

The follow-up fixed the order-dependent tests and re-measured the other five
items. Times are from one machine, so compare medians, not single runs.

| Measure                                 | Before follow-up     | After follow-up      |
| --------------------------------------- | -------------------- | -------------------- |
| Tests                                   | 3,090                | 3,090                |
| Wall time without coverage, median of 3 | 8.32s                | 6.88s                |
| Wall time with coverage, median of 3    | 15.30s               | 13.45s               |
| Line / branch coverage                  | 89.37% / 80.33%      | 89.37% / 80.33%      |
| Shuffle failures, seeds 11/2026/90210   | 2 / 0 / 2            | 0 / 0 / 0            |
| Slowest JSON file (includes queue time) | source-control 8.80s | source-control 1.98s |

The suite times above come from a host under load average ~26; earlier runs
of the same tree ranged from 6.88s to 8.30s without coverage and 13.45s to
17.01s with it, a spread larger than the diff. An A/B run that reverted the
only timing candidate (async `push-target` tests) was 7.00s, slightly faster
than the 7.25s with it, so suite-level deltas are machine variance, not a
measured win. The per-file numbers in remaining-work items 3 and 4 are the
evidence for those two changes.

## How the expectation tables were made

The behavior tests for source-control, worktree-dialog, new-tab-menu and agent-handoff, plus git-matrix, now assert explicit per-case expectations instead of `assert.ok(true)` or aggregate `out` objects. The values were verified, not just copied:

1. Restore the deleted golden tests from `e62a97bc` (`src/test/support/golden.ts` plus each `*.golden.test.ts` and `*.golden.json`; the source-control JSON comes from `94230a69`) and run them. All four passed on this tree, so current behavior equals the recorded behavior.
2. Dump each old flow record before hashing and compare it with the new test's observed summary for the same name.
3. Differences were traced to scenarios the migration had changed or weakened. Those were restored to the old setup. The only accepted changes are `refresh-context-change` (an audit fix) and `renderDefersRefresh` (not recorded as a flow before).
4. Delete the restored golden files again.

If behavior changes on purpose, update the affected table rows by hand and state why in the commit.

## Remaining work, in priority order

Status after the 2026-12-02 follow-up:

1. **Done: order-dependent tests.** `resetHost()` did not reset `world.hc`, so a test that changed the foreground-cwd stub leaked into the next. `agents-flow` leaked `host.agents` and the `globalThis` mocks between cases. `host.ts` now resets `hc`; `agents-flow.test.ts` clears its hoisted host and globals in `beforeEach`. All three shuffle seeds pass.
2. **Measured, no change: coverage overhead.** Per file with `--coverage`: agent-config-view 2.33s, git-matrix 1.07s. Reusing one world per open state (30 -> 6 worlds per world name) left the targeted test at 1.45s, so it was reverted. The extra ~1.5s is coverage instrumentation, not per-case fixture setup.
3. **Done: `source-control/behavior.test.ts`.** The mocked module is imported once; every host and state binding forwards through `currentScope()` to the running case. This keeps fresh per-test scope without `vi.resetModules()`. 155/155 pass under seeds 11, 2026 and 90210. Per file: 1.43s -> 1.01s without coverage, 2.73s -> 1.94s with coverage. A future `test.concurrent` in this file would race `activeScope`; keep it sequential.
4. **Partial: `worktrees/create` converted, `switch` not.** `create.test.ts` now uses async `execFile` and `test.concurrent`; the hoisted run log is append-only and each case filters by its unique checkout folder. 4/4 pass under all three seeds; 0.74s -> 0.28s. `worktree-dialog/switch.test.ts` still shares mutable `host.props`/`spaces`/`agents`, so it stays sequential. `push-target`/`lease` async conversion was measured and reverted (sync 7.00s vs async 7.25s).
5. **Reviewed, no change.** `agent-launch-options` is already grouped by behavior and `repository-status` has three focused cases. Neither has repeated assertions that a table would make clearer, and no conversion had a measurable effect. `argv`, `new-tab-menu/models` and `ui-preview` keep their existing constraints.
6. **Not changed.** No reviewer objected to the table sizes. Trimming rows without dropping assertions remains optional.

## Risks

1. **Order-dependent tests are fixed for the known leaks.** A new status test that changes `world.hc` and does not call `resetHost()` can still leak into the next case. A new `agents-flow` test that sets `host.*` outside a case bypasses the new `beforeEach` reset.
2. **The expectation tables lock in current behavior.** They match what the removed goldens recorded. A bug the goldens had already recorded is therefore now asserted as correct. When behavior changes on purpose, the affected rows must be updated by hand.
3. **Exact render coverage was lost with the goldens.** Besides the 80 assertions fixed here, several migrated tests still check only structure (`typeof`, length or "has rows"). Examples: the new-tab-menu render tests, `header/render.test.ts`, `pane-header/render.test.ts`, and `services/agent-launch/render.test.ts` and `argv.test.ts`. A wrong label or layout in those surfaces would not fail a test.
4. **The threads pool behaves differently from forks.** In a worker thread, `os.homedir()` ignores a test's `process.env.HOME`, and `process.chdir` throws. `titlebar-height.ts` now reads `process.env.HOME` first. Any new code or test that relies on `homedir()` or `chdir` can silently touch the real home directory. Before that fix, a threads run rewrote three fields of the live layout `~/.config/herdr-app/layouts/orca.json` (titlebar row heights, `titlebar`, `traffic_lights`). The file now equals the repo layout, but the original values of those fields could not be recovered.
5. **Concurrent real-git tests compete for CPU.** `remove`, `diff-data` and `discard-snapshot` now start several git processes at once. On a loaded CI runner they could approach the 30s test timeout. Each case owns and removes its own temporary directory.
6. **Coverage runs remain slower and noisy.** The final medians were 15.66s against 7.25s, and repeats swing by more than 1.5s. The measured cause is instrumentation, not fixture setup (remaining-work item 2).
7. **The ui-preview step limit is a bound, not a proof.** Preview capture stops after 50 host steps. Output was identical with a limit of 1,000 for the current catalog only. A future surface with a longer finite chain would be captured half-loaded without a failure. Raise the limit or report exhaustion if that happens.
8. **Local tooling was repaired by hand.** In the main checkout `/Users/tonyyang/git/herdr-my-orca`, four `node_modules` symlinks pointed into the deleted worktree `.worktrees/remove-native-ui-validation`: `vite-plus`, `@types/node`, `@babel/parser` and `@vitest/coverage-v8`. They were relinked to that checkout's own `.pnpm` copies so lint and type checks can run. A clean `vp install` there is the proper fix.
9. **GitHub CI for PR #77 has not been checked.** Every gate passed locally only.
10. **Wall-clock deltas on this machine are not attributable to small diffs.** The suite got ~1.1s faster without coverage while coverage stayed flat; the async real-git conversion was 0.25s slower in A/B. Treat suite-level timings as noise unless a per-file A/B agrees.
11. **The live layout fingerprint is the only live-state proof.** This follow-up never wrote `~/.config/herdr-app/layouts/orca.json`; its mtime and SHA-1 matched before and after. Live Herdr, Windows and SSH behavior remain NOT RUN.
12. **The source-control module cache assumes sequential tests.** `activeScope` is module-global; adding `test.concurrent` to `source-control/behavior.test.ts` would route two cases to one scope. Keep that file sequential.

## Open owner decisions

- Whether to merge PR #77.
- Clean-up: pi's stash `94230a69` is still on the stash list, and the backup refs `refs/backup/feat-elon-musk-stash-1642` and `refs/backup/feat-elon-musk-pre-squash` can be deleted once the PR merges.

---

# Repository audit handoff

The read-only audit covered commit `e62a97bc`. Herdr My Orca manages Git worktrees, files, terminals, and coding agents. The audit assumed one developer using several agents across local and SSH workspaces. The working tree contains fixes for the findings below.

The File Explorer regression reduced 101 directory-listing calls to one on a fixture with 100 expanded folders. The agent history regression reduced an unchanged 12-session scan from 13 host calls to one. These are command counts. End-to-end speed remains unmeasured. The cleanup removed a 174-line test backup.

## Must fix

### 1. Worktree removal can delete files the dialog never showed

In a disposable Git worktree, the initial inspection reported no ignored files. An ignored `.env` appeared before confirmation, and the removal path deleted it. Bind confirmation to the ignored paths shown to the user. If the final inspection finds a different list, keep the checkout and ask for confirmation again. Account for files created between the final inspection and Git removal. The regression check should create an ignored file after inspection and verify that the file survives. [Removal service](src/services/worktrees/remove.ts#L40) · [Dialog copy](src/declarative-ui/definitions/worktree-dialog/native-worktree-dialog.ts#L713)

### 2. Source Control can offer Stage All with a staged commit ready

In a real Git fixture, 1,000 unstaged entries pushed the only staged file past the display cap. With a commit message entered, the primary action became **Stage All**. Derive commit, stage, and conflict state from the full Git status before capping the visible rows. The regression check should put a staged file beyond the cap and require **Commit**. It should also verify that a conflict beyond the cap blocks commits. [Status cap](src/services/source-control/repository-status.ts#L51) · [Primary action](src/services/source-control/commit-action.ts#L25)

### 3. Run Now can drop requests behind a long task

A task can run for 180 seconds. The old runner expired a pending **Run Now** request after 60 seconds. A controlled-clock probe showed the second request expire without running. The runner now keeps one pending request until it can dispatch it. If that slot is occupied, the UI shows a busy message. The regression holds the runner for more than 60 seconds. [Scheduler](src/composables/bottom-navigation/scheduler.ts#L153) · [Task timeout](src/config/system-settings/task-policy.ts#L9)

### 4. Source Control can display the previous workspace's files

A probe switched workspaces while `git status` was in flight. The loader still ran two diff commands and returned the old workspace's files. The view accepts that result. Check that the workspace is still current before applying the result, and skip outstanding Git calls once the workspace changes. Verify that a switch during `git status` leaves the old files out of the view. [Status loader](src/services/source-control/repository-status.ts#L15) · [View update](src/declarative-ui/definitions/source-control/native-source-control.ts#L313)

### 5. Reset tasks can fire before their configured delay

A task with a 30-second delay showed the expected deadline before a quota reset. The same task became due one millisecond after the reset. Use the reset time plus the configured delay whenever that deadline is still in the future. Check the result immediately before the reset, one millisecond after it, and at the deadline. [Reset scheduling](src/services/tasks/tasks.ts#L281)

### 6. File search breaks colon-containing paths and hides command errors

Real ripgrep output for `plan:notes.txt` lost the filename suffix and produced an invalid line number. An invalid regex exited with code 2 and appeared as an empty result. Parse structured ripgrep output and distinguish the no-match exit code from a command error. Verify the exact path and line for the colon case, a visible error for invalid regex, and an ordinary empty state for a valid query with no matches. [Search parser](src/services/files/text-search.ts#L40) · [Command result](src/services/files/workspace-files.ts#L63)

### 7. Ports reports success when termination fails

A simulated `kill` exit code of 1 produced a success notification. Check the exit status and confirm the listener is gone before reporting that it stopped. Verify both a refused signal and a process that remains listening after accepting the signal. [Stop action](src/services/ports/scan.ts#L391)

## Performance

### 8. File Explorer lists every expanded directory on each refresh

The 10-second refresh awaits one command per directory. The root plus 100 expanded directories produced 101 listing calls. Batch the calls per host and verify the same ordering, limits, and per-directory error behavior. Compare directory-listing call counts using the same tree before and after the change. Measure end-to-end refresh time separately on local and SSH workspaces. [Refresh loop](src/declarative-ui/definitions/file-explorer/native-file-explorer.ts#L842) · [Directory listing](src/services/files/directory-listing.ts#L120) · [Refresh interval](src/config/system-settings/files-policy.ts#L4)

### 9. Agent history rereads unchanged sessions every minute

Two scans of the same 12 sessions made 26 host command calls. List paths and modification times together. Reuse parsed entries for unchanged files and refresh entries that change. An unchanged full scan should make one host call. Check changed and removed files in the same fixture. [History scan](src/services/agent-sessions/omp-session-history.ts#L223) · [Refresh timer](src/composables/right-sidebar/agent-session-coordination.ts#L44)

## Code removal

### 10. Delete the unused Codex provider test backup

`codex-provider.test.ts-E` added 174 tracked lines. It had no references and fell outside the test discovery pattern. All 16 test names also appear in the active test file. The working tree removes the backup. [Active tests](src/test/services/model-providers/codex-provider.test.ts) · [Test discovery](vite.config.ts#L110)

## Verification at the audited commit

- The scoped test run passed 1,657 tests across 245 files. The audit also ran `vp test run .github/scripts` separately and passed all 21 tests. Those 21 tests are part of the broader count.
- `vp run check:config`, `vp run check:ui-ids`, `vp run check:architecture`, and `git diff --check` passed.
- Parent-directory dependencies interfered with lint in the original checkout. In an isolated copy of the audited commit, `vp check`, `vp lint src .github/scripts vite.config.ts --type-aware --type-check --max-warnings 0`, and `vp pack` passed. `vp pack` compiled all 25 entries.
- Native Herdr checks, screenshots, Windows, SSH runtime behavior, and end-to-end benchmarks were NOT RUN. The audit excluded generated `mods` and `dist`, along with tests that consume delivery outputs. The source review traced high-risk paths and sampled product views and assets.

The scoped test command was:

```sh
vp test run \
  --exclude 'src/test/delivered/**' \
  --exclude 'src/test/vite-plus/delivery-bundles.test.ts' \
  --exclude 'src/test/vite-plus/titlebar-height.test.ts' \
  --exclude 'src/test/vite-plus/shared-codex-provider.test.ts' \
  --exclude 'src/test/vite-plus/shared-agent-launch-options.test.ts' \
  --exclude 'src/test/config/definitions/mod-ids.test.ts'
```

## Verification after the fixes

- `vp test run` passed all 1,735 tests across 263 files in a temporary checkout. The suite included the CI scripts and tests that read delivery outputs.
- `vp check`, `vp lint src .github/scripts vite.config.ts --type-aware --type-check --max-warnings 0`, and the config, UI ID, and architecture checks passed.
- `vp run deploy` built and verified all 25 entries in the temporary checkout. Native Herdr checks, screenshots, and live Windows and SSH behavior were NOT RUN.
- Worktree removal compares the confirmed paths against a fresh Git inspection. Git status and removal are separate operations. A write after the final inspection can still race deletion.
