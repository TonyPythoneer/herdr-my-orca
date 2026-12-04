# Architecture questions for Herdr and AI-first source design

**Audience:** CTO and architecture owner

**Status:** T0002 selects `feature` as the source owner and `src/features/<feature>` as the pilot path. Repository-wide migration remains evidence-gated; no owner decision currently blocks the pilot.

## Executive assessment

Herdr loads generated Mods, while Orca source is mostly grouped by technical layer. That keeps build outputs clear, but one feature can span `declarative-ui`, `composables`, `services`, `config`, and `test`. A new agent must infer the feature owner, then follow imports across those roots.

Keep the Mod as the runtime and bundle boundary. Use the smallest cohesive product feature or operation as the source owner for private state, views, behavior, and tests. Keep genuine I/O boundaries, cross-feature coordination, stable contracts, and tooling in shared domains. Make discovery return the direct feature owner and focused tests first; leave transitive effects behind `impact`.

Do not move every file at once. Pilot this shape on one behavior, measure cold navigation, and keep it only if the owner and its flow become faster to find without adding a second registry.

## Historical assessment snapshot at `6fa2cd60`

This review uses `feature/bottom-line` at `6fa2cd60`. Its merge base with `develop` is `909561b67919883016852be8e6e3c5809a421b13`.

- The branch diff has 268 files, 27,459 insertions, and 3,811 deletions.
- It includes 163 changed TS or TSX paths under `src` outside tests, 83 changed test TS or TSX paths, and the root `vite.config.ts`. The repository has 771 tracked TS or TSX files under `src`. Deleted Picker files are included in the changed-path counts.
- Current source is grouped under `config` (161 files), `declarative-ui` (119), `services` (106), `composables` (37), `vite-plus` (27), `test` (320), `assets` (194), and `types` (3), plus `build-entries.json`.
- Large source owners include `src/declarative-ui/definitions/file-explorer/native-file-explorer.ts` (2,708 lines), `agent-settings/native-agent-settings.ts` (2,284), `workspace-settings/native-workspace-settings.ts` (2,053), and `left-sidebar/native-sidebar-projects.ts` (2,110).
- `src/build-entries.json` maps a Mod and output file to its native source. Vite+ builds one bundle per Mod. Layouts and persistent UI IDs live in separate canonical config files.
- `vp run discovery mod orca-files --json` returns 28 source paths and 211 related tests. The result includes transitive dependencies, so it is too broad as the default first read for a small Explorer change.
- `vp run discovery where files--search-summary` already resolves a component to its builder, ID declaration, Mod, and related tests. The discovery index can support a narrower source-owner view without a hand-maintained catalog.
- The baseline command `node_modules/.bin/vp test run` passed 3,833 of 3,835 tests across 301 files. Two tests fail before this refactor. `ui-index.test.ts` reads the deleted `docs/migration/src-mods-to-owner.json`. `resource-manager.test.ts` expects the text `Agent running` at line 455.

The counts above can be regenerated with `git diff --shortstat develop...HEAD`, `git diff --numstat develop...HEAD`, `git ls-files 'src/**/*.ts' 'src/**/*.tsx' | wc -l`, and `git ls-files src | awk -F/ 'NF>1 {print $2}' | sort | uniq -c | sort -nr`.

The current architecture and delivery rules are in `AGENTS.md:5-19`, `README.md:31-43`, and `docs/naming.md:9-48`. They already require source-driven discovery, stable IDs, explicit Mod entries, and separate ownership for UI, coordination, services, and configuration.

## Evidence from Claude and Codex sessions

Recent same-repository sessions from December 2 to 4 show repeatable costs. The following patterns should shape the architecture and the work protocol.

| Communication breakdown                                                                  | Direct transcript evidence                                                                                                                                                                                                                                                                                                                                                              | Architecture and execution control                                                                                                                                        |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Comparison and implementation were not kept as explicit stages.                          | Codex session `01a23e94-8335-77c1-a605-311f3d83296d`: the user asked to pull PR #81 into a separate worktree for comparison; the assistant first promised not to merge, then later reported Picker integrated into the current worktree (records 12, 17, 790). The session does not clearly mark the switch from comparison to implementation.                                          | Label each stage as read-only comparison, proposed patch, or applied change. Do not cross the boundary without stating the scope change.                                  |
| A direct deletion instruction was paused because later commits touched the same feature. | Codex session `01a23f7e-3049-77f1-b60c-08f6d303cf99`: after the user said to delete Picker and PR #81 (record 246), the assistant paused because new Picker commits appeared (793, 1017), then acknowledged it was over-cautious and proceeded (1728).                                                                                                                                  | Treat explicit actions as active until completed or explicitly revoked. Later commits are state to preserve selectively, not evidence that the instruction was withdrawn. |
| Progress reporting used the wrong unit and CI timing.                                    | Claude session `c1d4ddfc-5570-40a6-9602-ed1761e2f089`: the user asked for a `?/?` checklist ratio and clarified the goal required `451/451` before asking for input (records 533, 544). The user also specified waiting 30 minutes after pushing before checking CI (517).                                                                                                              | Name the authoritative denominator and completion condition in the task record. Follow requested CI wait intervals; report exact counts instead of inferred percentages.  |
| A successful host command was mistaken for an observed UI change.                        | Claude session `3e791024-abac-4337-b931-b112c6b2bb2e` records `overlay.close` returning `ok` while the overlay remained visible; invoking `mod.open` opened a duplicate (records 172–360).                                                                                                                                                                                              | Verify observable state after host actions. Put host command semantics behind a typed boundary and test the resulting state where possible.                               |
| Builds and checks observed shared or stale working trees.                                | Claude session `cc430649-78d6-4db9-af67-03ca6887aafb` reports `apply-live` copied other tasks' uncommitted changes because the command builds all outputs (record 538). Claude session `9cedda3e-0d85-4e27-8574-2d720b315e49` reported task completion from checkboxes without rerunning checks; a later run found another HEAD and source/generated mismatches (records 107, 389–439). | Build from a clean immutable candidate SHA. Keep agents in separate worktrees and attach each check result to its exact SHA and changed-file set.                         |
| A hand-maintained inventory duplicated source-derived facts.                             | Claude session `235b6ae3-0d20-4f2e-91c5-ac7052f0f081` removed the 521-row UI ID classification table after `check:ui-ids` became authoritative (records 630, 713).                                                                                                                                                                                                                      | Derive IDs, owners, outputs, and tests from existing source/config/build maps. Add no second registry for the same facts.                                                 |

The session labels above were verified from local transcripts. In particular, `1901c42d-d2dd-438c-a982-fba356022591` and `c1d4ddfc-5570-40a6-9602-ed1761e2f089` are Claude sessions, not Codex sessions. This corrects the previous draft's client attribution. These observations are workflow evidence; they do not prove that every suggested architecture change will reduce tokens. Measure cold-start reads on the same tasks before adopting directory migrations.

## Recommended source ownership

Treat a Herdr Mod as a delivery unit, not always as the best folder for every source file. A Mod can contain several product features, while one user workflow can span several Mods.

For feature-private code, use a feature-first folder. Keep its native entry, private operation state, view builders, and behavior tests together. Keep a one-control feature in one file. Split only when a named operation owns its own state or effect lifetime.

```text
src/
  features/
    file-explorer/
      native-file-explorer.ts
      search/
        search.ts
        search-view.ts
        search.test.ts
  services/
    files/
  composables/
    sidebar-visibility/
  declarative-ui/
    primitives/
    extensions/
  config/
    definitions/ui-ids/
    layouts/
    system-settings/
    ui-settings/
  types/herdr/
  assets/
  test/
    delivered/
    stubs/
    vite-plus/
  vite-plus/
    tasks/
```

`features` is the selected source-owner root for the pilot. Keep `build-entries.json` as the only source-to-runtime map; it maps each `(mod, file)` output to its source. Keep stable Mod IDs, layout IDs, host commands, persistent keys, settings, and shared UI IDs under their current canonical owners.

Two independent architecture candidates agreed on feature ownership for private UI and behavior, Mod boundaries for delivery, shared layers only for genuinely shared work, and discovery derived from source rather than a second registry. They proposed different roots: `surfaces` and `mods`. The directive's requirement to cover visual and nonvisual capabilities resolves that naming choice in favor of `features`; the Mod remains a runtime boundary. The first File Explorer result-view extraction provides a small ownership unit, while Search state, execution, and test migration remain the T0003 pilot.

Move code into `services` only for a real shared domain capability or an external I/O boundary. Keep cross-feature coordination in `composables`. Keep business-independent controls in `declarative-ui/native` and `declarative-ui/extensions`. Keep feature-private state with the operation that starts, cancels, and finishes it. Avoid one-caller forwarding layers and parallel copies of config.

For TypeScript state, use discriminated unions where modes exclude one another. Parse host and config input at the boundary, derive internal types from declarations or schemas, and keep unvalidated values as `unknown` instead of relying on casts.

Keep feature behavior tests beside source if Vitest and CI can collect them safely. Keep delivered-bundle tests, shared stubs, and Vite+ tests in `src/test`. A move must update Vitest collection, CI invocation paths, discovery, UI ID scans, architecture checks, and preview attribution in the same unit.

## Decisions for the architecture owner

### 1. What owns a source folder?

Choose between a Mod, a feature, or a broader workflow as the private source owner.

**Decision:** Use a feature: the smallest cohesive product capability or operation with one primary state and behavior owner. `src/features/<feature>` can represent UI and nonvisual work. A Mod is a delivery identity; a workflow can cross feature and Mod boundaries. Keep `build-entries.json` as the single mapping from runtime output to source.

This preserves Herdr's bundle model and maps the maintainer's feature request to a source owner. `surface` remains useful for UI ID scope; it is too UI-specific to own nonvisual features. Before T0003, reconcile `AGENTS.md` placement rules with feature-private code so it does not require private UI and behavior to remain split across layer roots.

### 2. Should tests move beside source?

The current `src/test` layout separates tests from feature code. Colocation makes an operation's behavior contract visible beside its owner, but Vitest and CI currently select `src/test` paths.

**Decision:** Feature-private behavior tests should be colocated. Keep delivered tests, shared stubs, and tooling tests central. The pilot may move tests only when Vitest, CI, coverage, discovery, and architecture checks are updated in the same verified unit.

### 3. What does the comment ban cover?

`AGENTS.md` forbids adding code comments. It does not require deleting existing compiler directives or legal notices.

**Decision:** Follow the exact rule in `AGENTS.md`: code comments MUST NOT be added. Do not weaken it to only explanatory comments. Preserve existing required compiler directives and legal notices unless an equivalent safe mechanism is available; T0002 does not delete or add code comments.

At the `408b0e29` removal checkpoint, Picker and its explanatory comments had been removed. The current branch conflict is recorded in the T0001 refresh below.

### 4. What proves lower token and thinking cost?

Do not use line count or directory depth as a proxy. Compare the same cold-start tasks before and after the pilot. Record files opened, source lines read, commands run, and model input tokens if available.

Use three tasks: change Explorer search behavior, trace a stale search result, and find the owner of a UI ID. The pilot target is one entry, one owner operation, and one focused test for a private search change. Choose a numeric reduction target after recording the baseline.

### 5. How should experimental host APIs be handled?

The Picker experiment introduced `element_at` and `layout_element_at` calls that were absent from the pinned `src/types/herdr/host.d.ts` snapshot; the host probe reported `null`. The Picker implementation and host wrapper have since been removed, so this is no longer an active product issue.

**Recommendation:** For any future host capability, verify behavior on the supported Herdr release, keep the call behind one service boundary, and do not widen shared declarations from an unverified experiment. Treat external results as `unknown` until parsed at that boundary.

### 6. How should a task prove completion?

Session history shows that source tests, bundle output, host load, and visible interaction have been called “done” at different times.

**Decision:** Give each task a falsifiable expected result. Run every check on the same SHA. For UI work, state separately whether the compiled bundle was verified, whether Herdr loaded it, and whether the interaction was observed under the triggering state. Native acceptance that cannot run is `NOT RUN`.

### 7. What was the Picker disposition at the removal checkpoint?

The owner had already directed removal. Commit `408b0e29` removes the Picker implementation, host service, IDs, shortcut, manifests, delivery assets, docs, and feature tests. PR #81 was closed without merging, and remote branch `feat/ui-picker` was deleted after verifying its head was `b16bf89e`. The built `dist/` contains no Picker Mod. Earlier implementation commits remain in local history.

## Migration order

1. Record the candidate SHA and working-tree changes separately. Keep the two baseline test failures named and fix or explicitly resolve them without weakening either assertion.
2. Pilot the selected feature owner on Explorer content search. Preserve command order, debounce timing, stale-result rejection, error states, IDs, focus, and close cleanup.
3. Teach discovery to show the exact registered entry, direct owner files, and direct tests first. Keep `impact` for the complete transitive graph. Derive results from existing build, config, and import sources.
4. Update architecture, ID, config, Vitest, CI, and preview checks for both old and new paths during the pilot. Delete old-path support only after the last owner moves.
5. Compare the same cold-start tasks against the baseline. Keep the new folder model only if it reduces reads without adding a second registry or weakening contracts.
6. Apply the selected model to the other changed source owners since `develop`, one feature at a time. Then inventory and apply it to the remaining tracked source.
7. Run the repository's applicable contract, type, lint, unit, and build checks for each verified unit. Record live native acceptance as `NOT RUN` unless the owner requests it and the required host is available.

## Historical verification checkpoints

At `e06fe53b`, `node_modules/.bin/vp test run` reports 299 passing files and two failing files. The failures are `src/test/vite-plus/ui-index.test.ts:447` and `src/test/declarative-ui/definitions/bottom-resource-manager/resource-manager.test.ts:455`. This is the baseline, not a regression from the architecture proposal.

The AI-first code commits are `b6e65634` (Explorer results view and icon lookup), `0c2752c4` (validated Usage Stats options and canonical dynamic IDs), `d186447f` (host command ownership separated from UI IDs), `0914c36c` (agent inventory cache I/O moved from the UI controller to a service), `fde58877` (project-review payload validation moved to the workspace-settings service), `459751f0` (Add Project review view extracted from its large UI owner), `9a093f61` (210 branch-added comments removed from 67 TypeScript files), and `6fa2cd60` (Workspace Space scan and removal flows decomposed into named steps). Result-row and review rendering are self-contained with explicit callbacks, persisted cache values retain their key and shape, project-review payloads have one validated parser, stable IDs remain unchanged, and both host command strings were preserved. These are targeted checkpoints; the audit of all 163 changed source paths and the subsequent repository-wide pass remain open.

After removing Picker, the full suite reported 299 passing files and 3,819 passing tests, with the same two baseline failures listed above. Focused Explorer tests passed 13/13, Context Menu tests passed 77/77, and focused cleanup plus Explorer tests passed 33/33. `vp check` passed formatting for all 18 changed source and test paths and lint for the 11 lintable paths. `check:architecture` passed with 767 source files, 1,158 runtime edges, and zero errors after the three new modules were temporarily made visible to its Git-index reader. `check:ui-ids --list` passed with 545 definitions, zero errors, zero legacy values, and zero hardcoded IDs. `vp run deploy` built 30 outputs and 284 installation files; the delivered `dist/mods/orca-files/main.js` contains the three stable search ID prefixes and matches the typed bundle at SHA-256 `02189d55b1a2b8068b10083583162e3298ad56753e10257aa0e76de54b974c5a`. No Picker source or output remains. Live native acceptance and token-count comparison are `NOT RUN`; the refactor's token savings are not yet measured.

At `0914c36c`, focused Agent Settings tests passed 120/120. `check:herdr-types`, `check:architecture` (771 files, 1,159 runtime edges), and `check:ui-ids` (545 definitions) passed. `vp run deploy` built 30 outputs and 284 installation files; `dist/mods/orca-agent-settings/main.js` matches `.vite/typed/mods/orca-agent-settings/main.js` at SHA-256 `6c1b05178afa02e57701a57eb4a00f2e116da02e10886f3ce2b32e82668f2ba6`. The full suite passed 3,822 tests across 300 files; the same two baseline failures remain (`ui-index.test.ts` references a deleted migration file, and the resource-manager test expects stale copy). The new cache service preserves `agent-manager.inventory.v1`, including safe handling of malformed or unavailable storage. Live native acceptance remains `NOT RUN`.

At `fde58877`, Workspace Settings and Add Project tests passed 34/34. `check:herdr-types`, architecture, and UI-ID checks passed again. The full suite passed 3,829 tests across 300 files with the same two baseline failures. `vp run deploy` built 30 outputs and 284 installation files; the delivered Workspace Settings bundle matches the typed bundle at SHA-256 `e991e5d8bdc9cfedae53dda9d946ea1c2af4d377313a9531fe291854970bfa89`. Project-review payload validation now lives beside the existing folder-scan service and has positive and invalid-input cases.

At `459751f0`, the focused Add Project and workspace-options suites passed 34/34. Formatting, lint, `check:herdr-types`, `check:architecture` (772 files, 1,163 runtime edges), and `check:ui-ids` (545 definitions) passed. `vp run deploy` built 30 outputs and 284 installation files; the delivered Workspace Settings bundle matches the typed bundle at SHA-256 `54c23bb7b0412d7109da5dfe701cad682da00ead515489468d24d0089620ec72`.

At `9a093f61`, an AST-based audit found and removed 210 newly added code comments from 67 changed TypeScript files. The full suite passed 3,829 tests across 300 files, with the same two baseline failures. Type, architecture, UI-ID, format and deploy checks passed.

At `6fa2cd60`, an AST-based scan found zero added TypeScript comments relative to `develop`. The focused Workspace Space service and UI tests passed 18/18. The service file now separates root collection, cached checkout lookup, checkout target construction, bounded measurement and result construction; removal separately checks review approval, workspace activity and empty-workspace cleanup. Lint on that service, `check:herdr-types`, architecture (772 files, 1,163 runtime edges), and UI-ID checks passed. The full suite passed 3,829 tests across 300 files, with the same two baseline failures. `vp run deploy` built 30 outputs and 284 installation files; the delivered Resource Manager bundle matches the typed bundle at SHA-256 `99672626ba653584135c9048163da333e05f2c1d2ec6af4fa9d21e81835bf45b`. Branch-wide lint reports 87 warnings across 169 changed TypeScript files: 30 max-line, 26 nested-ternary, 22 complexity, 6 max-parameter, 2 shadowing, and 1 duplicate-import warnings.

The cleanup and AI-first commits are local and have not been pushed to `origin/feature/bottom-line`. PR #81 is closed and remote branch `feat/ui-picker` is deleted. The AI-first code audit is still incomplete: 163 changed source paths under `src`, 83 changed test paths, and the remaining repository code have not yet received a full pass.

## T0001 baseline refresh — 2026-12-04

This section records the current isolated no-Picker candidate. It supersedes earlier current-state counts above; those checkpoints remain historical.

### Candidate and repository state

- `develop` and `origin/develop`: `9499d5488fa54ae797bdab778f227085f468bbe3`.
- Merge base with the AI-first source branch: `909561b67919883016852be8e6e3c5809a421b13`.
- Application-code checkpoint: `d5b3b726`; the later source-branch changes through `91b6ff15` add Epic planning records only.
- AI-first source branch: `feature/bottom-line-ai-first` at `91b6ff152eff6ee879a695129284da675ad1a304`.
- T0001 clean baseline candidate at Doing: `b2661111093c40cd4fef69d6c41cd2fe1c5909e9`.
- Test-fix candidate: `acf2190ed192f8b284728d9ec0618be79b7908c2`. It changes only the two test files named below; runtime source is unchanged.
- Task worktree: `.worktrees/2026-12-04-ai-first-architecture-transformation/0001-establish-trustworthy-baseline`, on `epic/2026-12-04-ai-first-architecture-transformation/0001-establish-trustworthy-baseline`. Git status was clean at both recorded candidates. `dist/` and `.vite/typed/` are ignored build outputs.
- Worktrees at baseline: the `develop` checkout, this T0001 worktree, `feature/bottom-line-ai-first`, and the original `feature/bottom-line` worktree. The original worktree was left untouched and retains its pre-existing untracked `.audit/` directory.
- The current candidate is local-only; `gh run list --branch feature/bottom-line-ai-first --limit 5` returned no runs. CI status for this candidate is therefore `NOT AVAILABLE`.
- Runtime build inputs include 30 `src/build-entries.json` entries (29 Mods, with a second output for Agent Launch Options), static Mod manifests, one layout, `pnpm@12.25.1`, and Vite+ `1.9.0`. The `pnpm-lock.yaml` SHA-256 is `d4c01caf5705868a57d85955313e42ac8fdb35794e1e5683d3687dbeb426e56b`; `src/build-entries.json` SHA-256 is `f037f9e64020fcaa6d7b69d7ac360b5520ab3322b90614a18847d81061decc05`.

| Snapshot                                      | Changed paths | Insertions | Deletions |
| --------------------------------------------- | ------------: | ---------: | --------: |
| `d5b3b726` from merge base                    |           268 |     27,505 |     3,811 |
| `feature/bottom-line-ai-first` at `91b6ff15`  |           278 |     27,978 |     3,811 |
| Test-fix candidate `acf2190e` from merge base |           278 |     27,991 |     3,817 |

The source branch contains 163 changed production TS/TSX paths and 83 changed test TS/TSX paths, out of 771 tracked TS/TSX files under `src`. The complete tracked `src` inventory has 968 files: 320 tests, 194 assets, 161 config files, 119 declarative UI files, 106 service files, 37 composables, 27 Vite+ files, 3 type files, and `build-entries.json`. Current large owners measure 2,708 lines for File Explorer, 2,284 for Agent Settings, 2,053 for Workspace Settings, and 2,110 for Sidebar Projects.

### Discovery baseline

Commands run with `node_modules/.bin/vp run discovery`:

- `where files--search-summary --json` resolves the component to `content-search-results.ts`, the canonical `FILES__SEARCH_SUMMARY_ID`, owner `orca-files`, and `mods/orca-files/main.js`. It returns five related Explorer test paths.
- `where files--search-include-field --json` resolves the stable filter ID to `native-file-explorer.ts` and `FILES__SEARCH_INCLUDE_FIELD_ID`.
- `impact src/declarative-ui/definitions/file-explorer/content-search-results.ts --json` reports three direct imports, one direct dependent, four direct tests, three IDs, and one delivered bundle (`mods/orca-files/main.js`). The direct imports are `files-ids.ts`, `text-search.ts`, and `file-explorer-theme.ts`; the direct dependent is `native-file-explorer.ts`.
- `impact src/declarative-ui/definitions/file-explorer/native-file-explorer.ts --json` reports 24 direct imports, three direct tests, 26 UI IDs, and the same delivered bundle.
- `mod orca-files --json` returns 31 source paths and 214 related tests. This is a broad Mod inventory, not the direct context needed for a search-result change.
- `index --out /tmp/herdr-ai-first-discovery-index.json` exposes the source-derived import graph. The search view has 3 direct and 2 transitive imports; the native File Explorer entry has 24 direct and 6 transitive imports.

The current `impact` output exposes direct relations; transitive edges require the source-derived index and a graph walk. Cold-start token/time measurements are `NOT MEASURED`; the direct, transitive, and Mod-wide results above are kept distinct.

### Baseline test failures and resolution

At baseline candidate `b2661111`, `node_modules/.bin/vp test run` was first run before generating required bundles. It reported 39 failing tests across nine files: 37 failures were missing `.vite/typed/` or `dist/` artifacts, while the two contract failures below remained after `node_modules/.bin/vp run deploy`.

After deploy, the full suite reported 3,829 passing and two failing tests out of 3,831:

1. `ui-index.test.ts` read `docs/migration/src-mods-to-owner.json`, which is absent from this candidate but present on current `develop`. Replace that historical map check with a check that every active `build-entries.json` source exists. This tests the candidate's current source of truth without restoring a duplicate registry.
2. `resource-manager.test.ts` expected the old `Agent running` row label and a 74 px PTY list. Commit `f4f92816` removed the status text and changed the measured list height to 64 px. Keep the current UI: the test now checks the terminal row ID, its accessibility label, visible actions, and the 64 px layout. No runtime behavior changed.

Both corrected test files pass together (115/115); the full suite passes 302/302 files and 3,831/3,831 tests at `acf2190e`. No assertion was removed without replacing its current contract.

Planning defects discovered during this work: the T0001 Batch Read initially omitted `resource-pty-panel.ts`, which owns the terminal row; a follow-up read confirmed the behavior change in `f4f92816`. `RESOURCE_MANAGER_COPY.agentRunning` remains unused after that UI change and is deferred to the repository-wide audit. The Task's Batch Read combines several symbols after one `::` selector for both `architecture-contract.ts` and `discovery/ui.ts`; the Epic skill requires one symbol per selector, and `report.py` rejects the contract as an invalid stable symbol selector. Since T0001 is Doing and Scope is immutable, the contract was not rewritten; the Epic report remains unavailable until an authorized contract repair.

### Checks and delivery

At test-fix candidate `acf2190e`:

- `node_modules/.bin/vp run check:herdr-types`: passed.
- `node_modules/.bin/vp run check:architecture`: passed; 772 files, 1,163 runtime edges, zero errors.
- `node_modules/.bin/vp run check:ui-ids --list`: passed; 545 definitions, zero errors, zero non-conforming values, zero hardcoded ID sites.
- `node_modules/.bin/vp fmt --check` on the two changed test files: passed.
- `node_modules/.bin/vp lint`: exit 0 with 77 existing warnings (26 max-lines-per-function, 23 nested ternaries, 20 complexity, 6 max-params, and 2 shadowing). The changed test files are outside the linted source set.
- `node_modules/.bin/vp run deploy`: passed; 30 compiled outputs and 284 installation files. All 30 delivered JavaScript bundles match `.vite/typed/` byte-for-byte. `orca-files/main.js` SHA-256: `02189d55b1a2b8068b10083583162e3298ad56753e10257aa0e76de54b974c5a`.
- No Picker entry exists in `src/build-entries.json`, and no delivered JavaScript bundle path contains Picker.
- Native Herdr interaction, live application, and CI are `NOT RUN` for this local candidate. Cold-start token/time measurements are `NOT MEASURED`.

### Current Picker conflict

The original `feature/bottom-line` worktree advanced to `76b3376df4f862d0f0335f82c2f38647b03823e8` (`feat(ui-picker): restore control-level inspection`). `origin/feature/bottom-line` remains at `459751f0`, so the local branch is six commits ahead. The Picker commit is committed on that original branch; it was not an uncommitted edit and this report does not alter it.

The current CTO Directive says Picker must stay removed and forbids live deployment. A separate Codex session contains the later user instruction “go to live from your part.” These instructions conflict. The isolated `feature/bottom-line-ai-first` candidate follows the current Directive, preserves the original branch unchanged, and was built with no Picker entry or artifact. PR #81 remains closed; it is not reopened.

## T0002 architecture decision — 2026-12-04

**Candidate:** `feature/bottom-line-ai-first` at `b90e9cab825de93f439895a93404b4ec715f96b3`. Production source is unchanged from the tested T0001 candidate; T0001 changed two test files, and this candidate adds only task-completion metadata.

### Ownership decision

Use **feature** as the semantic and physical source owner. A feature is the smallest cohesive product capability or operation with one primary owner for its private state and behavior. The pilot path is `src/features/file-explorer/search/`. Keep the directory shape proportional to real responsibilities; a feature does not need standard `components/`, `hooks/`, `types/`, or `utils/` subfolders.

| Candidate                 | Decision                      | Evidence                                                                                                                                                                                                                                                                  |
| ------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `features`                | Select                        | Describes visual and nonvisual product capabilities and matches the directive's feature-private ownership. A search operation can own its state, rendering, and behavior tests without pretending to be a Herdr runtime unit.                                             |
| `surfaces`                | Reject as the source root     | Clear for user-facing UI, but too narrow for nonvisual operations and cross-surface capabilities. Keep “surface” for the UI and stable-ID scope where it already has meaning.                                                                                             |
| `mods`                    | Reject as the source root     | A Mod is the Herdr identity and delivery boundary. The current build map has 30 output entries and 29 distinct Mod IDs; Agent Launch Options has separate `main.js` and `pi-provider.js` outputs. A Mod can contain multiple capabilities, and a workflow can cross Mods. |
| `containers`              | Reject                        | It describes a UI/layout implementation concept and would be confused with GPUI containers.                                                                                                                                                                               |
| Existing layer roots only | Reject as the ownership model | They classify implementation technology, so a private operation is split between view, state, service, config, and central test paths. Keep shared boundaries, but make feature ownership the first navigation step.                                                      |

`src/build-entries.json` remains the single source-to-runtime map. It continues to map `(mod, file)` to the native source and output. Feature names do not replace Mod IDs, layout IDs, host commands, persistent keys, settings, or canonical UI IDs. No second source, feature, or delivery registry is justified.

### Responsibility boundaries

- **Features** own private product behavior: state, operation flow, feature-only parsing, view composition, event handlers, and focused behavior tests. Features may depend on shared capabilities; they do not import another feature's private files.
- **Services** own real external I/O boundaries and domain capabilities shared for a concrete reason. `src/services/files/workspace-files.ts` invokes `herdr.exec` and remains the File Explorer's host/file-system boundary even though the current source graph has one product importer.
- **Composables** own reused reactive lifecycle or coordination across components/features. A one-importer count is a review signal, not proof of dead code. Pure keyboard rules used only by File Explorer, such as `src/composables/file-explorer/tree-nav.ts`, are feature-private candidates for the pilot.
- **Declarative UI** keeps business-independent host controls and engine extensions. The actual source directories are `src/declarative-ui/native/` and `src/declarative-ui/extensions/`; there is no `src/declarative-ui/primitives/` directory. Product-specific definitions move with their feature when a verified task changes them.
- **Configuration** retains canonical, cross-boundary definitions: stable IDs, runtime identities, layouts, and shared policy. Feature-only implementation values should stay local when they are not reusable settings. Preserve current defaults and units when relocating a value.
- **Types** are shared only across real ownership or host boundaries. Pinned Herdr declarations remain the contract; external results are parsed once at the boundary and remain `unknown` until validated.
- **Tests** for feature-private behavior belong beside their feature when collection, coverage, discovery, and CI all include that path. Delivered-bundle, cross-feature integration, tooling, and shared-stub tests stay central.

### Current graph evidence

- On this candidate, `where files--search-summary --json` resolves the canonical ID to `content-search-results.ts`, its `FILES__SEARCH_SUMMARY_ID` declaration, owner Mod `orca-files`, output `mods/orca-files/main.js`, and five related test paths.
- `impact` for `content-search-results.ts` reports three direct imports, one direct dependent, four direct tests, three stable/dynamic IDs, and one delivered bundle. The native File Explorer entry has 24 direct imports, three direct tests, 26 IDs, and the same output. The default Mod inventory returns 31 source paths and 214 tests, which is too broad as the first read for a Search-only change.
- Applying the feature boundary to the existing Search behavior maps its private flow to `features/file-explorer/search`, its stable IDs and policy to canonical config, the `rg` host call to the file I/O service, and `orca-files/main.js` to the unchanged Mod output. T0003 verified this ownership and derived the focused behavior tests from imports; no feature registry was added.
- Search currently spans the native File Explorer entry, `content-search-results.ts`, `services/files/text-search.ts`, `services/files/workspace-files.ts`, `composables/file-explorer/tree-nav.ts`, canonical IDs/policy, and centrally stored tests. `workspace-files.ts` is host I/O; `text-search.ts` and tree navigation are feature-specific logic. Preserve `FILES__SEARCH_DEBOUNCE_MS`, the 200-hit limit, all IDs, debounce, cancellation, stale-result rejection, and visible error behavior during T0003.
- The source-derived import graph has 38 of 105 service modules and 23 of 37 composables with one production-source importer. These counts identify audit candidates, not dead code. External I/O, persistence, build entrypoints, and independent domain operations can remain valid with one importer. T0004/T0005 must trace actual callers and side effects before moving or deleting any candidate.
- T0002 identified `services/files/text-search.ts` and `composables/file-explorer/tree-nav.ts` as possible feature-private moves. T0003 moved Search orchestration, rendering, result rows, and behavior tests into `src/features/file-explorer/search/`, but left the parser and tree navigation in their existing owners under its immutable write scope. Re-evaluate those candidates in T0004/T0005 before moving them. Keep `src/services/files/workspace-files.ts` at the Host I/O boundary because it invokes `herdr.exec`.
- T0003 expanded discovery and architecture checks for `src/features`, derived feature component/test relations from source imports, separated direct owner lookup from impact output, and included untracked source in architecture validation. Mod output ownership still comes from `src/build-entries.json`; feature source ownership is derived from path and imports. No parallel feature registry was added.
- `src/vite-plus/tasks/check/ui-id-contract.ts` now scans feature paths, but its input list remains Git-index-derived. It therefore does not prove coverage of arbitrary untracked UI source. T0006 should make UI-ID validation cover the complete candidate source set and review the Search input and toggle IDs against `src/config/definitions/ui-ids/files-ids.ts` without renaming any existing stable ID.
- Vitest now collects `src/**/*.test.ts`, and CI runs `vp test run src --coverage`. T0003 verified feature-local test collection and coverage attribution; T0006 should preserve that behavior when simplifying discovery or CI.

### Required task setup before implementation

T0003's initial Write scope allowed only the old File Explorer definitions and central tests. Before Doing, it was expanded to include the `src/features/file-explorer/search/` owner, Search-specific source/tests, `AGENTS.md`, source discovery, test discovery, architecture and UI-ID checks, `vite.config.ts`, and `.github/workflows/ci.yml`. Its unchanged BDD requirements still govern the pilot. The runtime entry and `src/build-entries.json` remain unchanged unless verified implementation evidence proves otherwise; no duplicate owner registry is planned.

T0006 originally named `vitest.config.ts`, which does not exist; its actual test and coverage configuration is `vite.config.ts`. The task contract was corrected while it was still Todo. T0003 reconciled the `AGENTS.md` placement rule with feature-private ownership so product behavior has one consistent boundary.

The already-started T0001 Scope contains multiple symbols after one `::`, which the Epic report parser rejects. T0002's Done link also points to generic `#tasks` rather than an exact checkbox. Their execution contracts are immutable after Doing, so do not rewrite them; record the report limitation and use exact selectors and task anchors for all unstarted tasks.

### Questions resolved and remaining

The prior questions about source-owner naming, test placement, comment policy, host capability checks, completion evidence, and Picker disposition are answerable from the directive, AGENTS, runtime contracts, and T0001 evidence. No owner answer is needed before T0003. Keep Picker absent; PR #81 stays closed. Add no code comments. Validate host capabilities against the pinned Herdr API and distinguish bundle verification, host loading, and observed UI behavior.

T0003 records a paired cold-agent task and a same-query discovery CLI comparison. Provider token counts remain unavailable; T0008 must repeat the cold-agent task with a fixed source-line counting rule and multiple runs. Report unavailable metrics as `NOT MEASURED`. No numeric product-level improvement threshold has been selected.

## T0003 File Explorer Search baseline — 2026-12-04

**Candidate:** `9862775951e18169e7f0f26260ea5f1f15609209`; no production code had changed at measurement time.

| Cold-start discovery task                                 | Command output lines | Elapsed seconds |
| --------------------------------------------------------- | -------------------: | --------------: |
| Locate the canonical Search summary ID and owner          |                   51 |           1.985 |
| Trace the native File Explorer owner and its dependencies |                  524 |           1.617 |
| Trace Search result rendering and tests                   |                   79 |           1.584 |
| Trace Search parsing and tests                            |                   42 |           1.607 |
| **Total for four discovery calls**                        |              **696** |       **6.793** |

Elapsed time is the measured local subprocess wall time; line counts include the Vite+ command line and JSON output. The ID query identifies the canonical declaration, `orca-files` owner, `mods/orca-files/main.js` output, and five File Explorer tests. The result-renderer impact has four graph-related tests. The 524-line native-owner result is inflated by listing configuration reached through the full transitive import closure, including unrelated declarations; this is a concrete discovery-cost defect for the pilot to remove. The owner lookup also returns every test mirrored under the File Explorer test directory instead of only tests importing or exercising the source.

### T0003 File Explorer Search result — 2026-12-04

**Candidate:** `5df9fbb256f1102e6198527eb3f2db4c78cba85c`.

The same four semantic discovery queries were run after the pilot. Query intent stayed the same; the result-renderer path changed with its owner:

```text
Before: vp run discovery where files--search-summary --json
        vp run discovery impact src/declarative-ui/definitions/file-explorer/native-file-explorer.ts --json
        vp run discovery impact src/declarative-ui/definitions/file-explorer/content-search-results.ts --json
        vp run discovery impact src/services/files/text-search.ts --json
After:  vp run discovery where files--search-summary --json
        vp run discovery impact src/declarative-ui/definitions/file-explorer/native-file-explorer.ts --json
        vp run discovery impact src/features/file-explorer/search/search-results.ts --json
        vp run discovery impact src/services/files/text-search.ts --json
```

| Discovery task                               | Before lines / seconds | After lines / seconds |       Line change |
| -------------------------------------------- | ---------------------: | --------------------: | ----------------: |
| Locate canonical Search summary ID and owner |             51 / 1.985 |            49 / 2.019 |                -2 |
| Trace native File Explorer impact            |            524 / 1.617 |           177 / 1.785 |              -347 |
| Trace Search result renderer and tests       |             79 / 1.584 |            38 / 1.628 |               -41 |
| Trace Search parser and tests                |             42 / 1.607 |            32 / 1.608 |               -10 |
| **Total**                                    |        **696 / 6.793** |       **296 / 7.040** | **-400 (-57.5%)** |

The CLI output became 57.5% shorter; this single run did not show a time improvement (measured elapsed time increased by 0.247 seconds). Treat timing as noisy and do not claim a speedup.

### Paired cold-agent task

Two fresh GPT-6-Luna agents at `max` reasoning independently completed the same read-only prompt against baseline commit `9862775951e18169e7f0f26260ea5f1f15609209` and pilot code commit `5df9fbb256f1102e6198527eb3f2db4c78cba85c`. Both received the same prompt to trace Search ownership, state, rendering, async host search, stale-result behavior, tests, and runtime output; neither could read architecture/task documents or prior reports. They ran concurrently in separate clean worktrees. The baseline was replayed after the pilot at its immutable SHA; it was not a pre-edit agent run. The model, reasoning level, and task prompt matched.

| Cold-agent measure                              |       Baseline |          Pilot | Interpretation                                                                                                                                                                                                                                                                    |
| ----------------------------------------------- | -------------: | -------------: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wall time                                       |          4m32s |          3m12s | Pilot was 80 seconds (29.4%) faster in this single concurrent run.                                                                                                                                                                                                                |
| Directly excerpted source/config files          |             12 |             12 | Count of files with numbered source/config excerpts; incidental search-result hits excluded.                                                                                                                                                                                      |
| Unique lines in numbered source/config excerpts |          1,434 |          1,624 | Pilot read 190 more lines (13.2%); this is not a context reduction. The pilot agent's raw 1,628 count also included four one-line search hits.                                                                                                                                    |
| Shell commands                                  |             35 |             34 | One fewer command; not a meaningful change by itself.                                                                                                                                                                                                                             |
| Functional trace                                |       Accurate |       Accurate | Both agents correctly traced owner, state, rendering, async behavior, tests, and `mods/orca-files/main.js`. The pilot trace stayed within Search, native-entry integration, and required shared boundaries; four adjacent one-line `rg` hits were not opened for further reading. |
| Provider tokens                                 | `NOT MEASURED` | `NOT MEASURED` | Token telemetry was unavailable.                                                                                                                                                                                                                                                  |

The time result is not conclusive: it is one run and tasks ran concurrently. The pilot kept the number of directly excerpted files flat and reduced elapsed time in this sample, but the trace read more numbered source/config lines. This is mixed evidence, not an overall reasoning-cost improvement. Repeat in T0008 with a fixed counting rule and multiple runs. The after agent inspected an existing bundle but did not verify its provenance; the primary task independently built and hash-checked the delivered bundle below.

The pilot owns Search state, debounce, lifecycle, cancellation, stale-result rejection, view rendering, result rows, and focused behavior tests under `src/features/file-explorer/search/`. `src/declarative-ui/definitions/file-explorer/native-file-explorer.ts` remains the runtime entry; `src/services/files/workspace-files.ts` remains the Host I/O owner; the parser, canonical ID definitions, and build entry remain in their existing locations. The emitted Mod is still `mods/orca-files/main.js`.

Verification on the implementation candidate:

- Focused discovery, feature, and architecture tests: **7 files, 128 tests passed**.
- Full suite: **303 files, 3,845 tests passed**.
- Coverage run: **300 files, 3,824 tests passed**; aggregate coverage reported 90.22% lines, 88.91% statements, 90.25% functions, and 80.73% branches. The coverage provider reported parse failures for seven unchanged TypeScript files and excluded them; this is a coverage-report limitation, not a failing test.
- Type-aware lint, formatting, `check:herdr-types`, `check:architecture` (775 files, 1,171 runtime edges), and `check:ui-ids` (545 definitions, no errors) passed.
- `vp run deploy` passed: 30 compiled outputs and 284 installation files. The `orca-files` typed and delivered bundles match byte-for-byte at SHA-256 `ca17c655773cf2f9574f1d1f46c75d5ca6794f152155ae396d5cf8c48afa94aa`.
- Picker build-entry/artifacts remain absent. Other existing product controls whose names contain “picker” are unrelated and remain unchanged.
- Live Herdr interaction, runtime loading, and CI are `NOT RUN`. The coverage-provider limitation, incomparable source-read counts, and unmeasured token metrics remain explicit.
- The Search query input still has no stable ID, and three option toggles retain their existing inline IDs. T0003's immutable write scope excludes `files-ids.ts`; T0006 owns canonicalizing and validating these IDs without changing existing values. The pilot preserves existing ID values; the repository-wide stable-ID rule for every control remains open until T0006.

## T0004 changed-code audit — 2026-12-04

**Candidate:** `e9560c13dc4c24e891c5b63a756504da26208ab6`, based on merge-base `909561b67919883016852be8e6e3c5809a421b13`.

Git reports 264 changed `src` paths: 171 production TypeScript/TSX files, 86 tests, 6 assets, and `src/build-entries.json`. The completed T0003 path set overlaps this diff by 16 paths, so T0004's remaining audit set is 248 paths: 163 production files, 78 tests, 6 assets, and the build-entry file. T0003 had 18 owned paths overall; two removed historical paths are not present in the current merge-base diff. Counts come from `git diff --no-renames` and the `*.test.ts(x)` suffix, not the task note's earlier 18-path subtraction.

Baseline checks on this candidate:

- `check:herdr-types`, `check:architecture` (775 files, 1,171 runtime edges), and `check:ui-ids` (545 definitions, zero errors) passed.
- The first full test run, before generating delivery artifacts, reported 37 failures in 7 files because `.vite/typed/mods/*` and `dist/mods/*` were absent. `vp run deploy` then passed, producing 30 compiled outputs, 284 installation files, and 32 deploy-contract test passes. The full suite then passed: 303 files and 3,845 tests.
- The artifact-dependent first run is recorded as an invocation precondition failure; the post-deploy run is the candidate's passing baseline. This does not erase the initial result.

The path-by-path review is still in progress. No repository-wide completion claim follows from these baseline checks.

### Verified findings and corrections

- The worktree context-menu removal path could delete a linked checkout that was still active or used by a running/blocked agent or terminal. Batch cleanup had a use check, but the shared deletion service did not. The shared boundary now checks every same-host workspace rooted at or nested under the target checkout, then checks their agents and terminal panes. Tests cover active, blocked-agent, terminal, nested-path, and Windows-path cases. This closes the caller inconsistency and the nested-workspace gap found by Luna's independent review.
- Worktree deletion still has a conditional TOCTOU data-loss window: Git status and `git worktree remove` are separate operations. A file written after the final status check can be deleted, including ignored files on the non-force path. Current callers show the removal scope and recheck exact changed/ignored path lists; the shared boundary now also blocks app-visible active/in-use workspaces. A writer outside Herdr can still race the command. Git exposes no atomic status-and-remove operation; a hard guarantee needs writers quiesced or a recoverable quarantine/backup. This remains an explicit data-safety limitation, not a proven zero-risk path.
- Luna's second pass found panes in a parent workspace whose `cwd` is inside the checkout being removed. The original workspace-ID guard missed them. The shared removal check now blocks terminal panes and active-agent panes by normalized `cwd` as well as by workspace tabs; tests cover both parent-workspace cases. The Git status/removal TOCTOU remains.
- The legacy project migration treated any failed per-Mod directory listing as an empty store and could persist a partial catalog. The directory listing boundary now distinguishes missing paths (`ENOENT`) from other listing errors. Migration enumerates existing legacy Mod directories, skips absent ones, and aborts without writing the catalog when an existing store cannot be read. Tests cover an installation with only a subset of legacy stores and an unreadable existing store.
- The Workspace Space row displayed `Rescan` while cancellation was still draining, although `start()` returned the existing Promise. It now displays and disables `Cancelling scan`, and the click handler does not start another scan during that state. Service cancellation still drains the current scan before returning to idle.
- The provider usage detail's Used/Remaining toggle was a clickable `h_flex` without its own stable surface ID or explicit keyboard activation. It now uses `Button`, separate canonical Used/Left IDs, and Enter/Space activation; its render/behavior test verifies IDs, labels, state changes, and notifications.
- Footer visibility rows exposed checkbox semantics but had no tab stop or keyboard activation. They now support focus and Enter/Space while retaining their canonical IDs and click behavior. The context menu uses the existing footer placement helper to open above the bottom-bar trigger and clamp to viewport edges; its route payload still carries the original pointer point.
- Usage roster density options had radio roles and visual selection but did not expose checked state. Each radio now reports whether it is selected, and the roster test checks both selected and unselected states.
- The newly added provider-to-agent map violated the config naming contract. It is now `USAGE__PROVIDER_AGENT_KEYS`, with its three consumers updated; this is a source-only rename with no persisted or runtime value change.
- The left-sidebar/workspace-settings audit found retained grouped rows omitted secondary-workspace ports from their invalidation signature, the compact port count exposed a no-op button, and several form controls looked enabled while unavailable. Group signatures now include all workspace IDs; the count is labeled status; folder selection uses a labeled Button and reports picker errors; Import is disabled with no selections; busy form actions and the single-host selector expose disabled semantics. Focused tests cover these behaviors. Luna independently reviewed the fixes and found no regression in the reviewed paths.
- The resource-manager/floating-workspace audit found Enter/Space branches unreachable behind Tab-only guards, click-only sort/group controls, and a click-only shared floating-workspace trigger/menu. Keyboard activation now runs before Tab focus logic, sort/expand controls expose focus and Enter/Space behavior, and the shared trigger plus menu actions use Buttons with stable canonical IDs. The stale PTY indicator no longer claims button semantics. Tests cover these routes. Luna's review identified the findings; post-fix independent review remains pending.
- The new agent-bar cache accepted any object containing an `agents` array as a complete persisted cache. It now validates required fields and agent keys before restoring, preserves other machine slots and valid FreeBuff state on writes, and replaces malformed local entries. Cache tests cover invalid data, no-op writes and slot preservation. `AgentManager.restoreCache()` now relies on the cache boundary for parse/storage failures instead of swallowing errors around its own filter.
- Force apply checked symlink paths for file copies and individual file deletions but omitted retired Mod directories. A symlinked `mods/` root could therefore redirect recursive deletion outside the Herdr home when no delivered file needed copying. The plan now checks retired Mod paths too; a regression test keeps the outside target intact. `--delete` now reaches its existing selection/runtime safety checks even when `mods/` is absent; the destructive command itself was not run.
- Codex reset-offer and redemption requests used the shared curl wrapper without initializing its `headers` file. The shared request preamble now creates and traps the temp file, so usage, offer, and redeem use the same lifecycle. The integration fixture now verifies curl receives an existing `-D` file.
- Claude dedupe state could point to a transcript removed from the current listing, causing an unchanged duplicate transcript to stay unparsed and its usage to disappear from the total. The scanner now detects missing indexed owners, rebuilds the current owner index, and retains a pending marker until the cache write succeeds. A failed cache write leaves that marker for retry. Luna also found that header-only indexes were treated as valid; the scanner now persists per-file index rows and repairs incomplete indexes. Repair preserves unchanged cached totals and prioritizes their owners before changed transcripts; full cache rebuilding occurs when an indexed owner disappears. Behavior tests cover owner deletion, failed-write recovery, and header-only index repair with a new duplicate.
- Static delivery generation maintained a Lucide icon list that duplicated canonical product asset outputs, plus a second copy of the Lucide license. It now derives icons from canonical outputs and the installed icon files, and ships the existing canonical license once. The inventory test covers 216 derived icon outputs.
- `refreshUsage()` is the only production caller of `scanUsage()` found in this source audit, and its module-level promise coalesces concurrent refreshes within one runtime module instance. The scanner and sidecar are not locked across separate module/process instances sharing the app home. Confirm whether Herdr can run multiple independent instances of this Mod; if it can, sidecar writes need cross-instance serialization or a candidate-index publication protocol. No extra lock was added without evidence that multiple instances are supported.

The latest candidate (`95b3662` plus uncommitted worktree changes) passed the full suite: 303 files and 3,881 tests. `vp check` passed formatting on 807 files, lint, and TypeScript with zero errors and 73 warnings. `check:herdr-types` passed; `check:ui-ids` found 550 definitions and zero violations; `check:architecture` scanned 775 files and 1,172 runtime edges with zero errors; `check:config` validated 36 generated JSON files, 29 Mod manifests, and one layout. The Discovery config validator's 10 false positives are fixed: root-level config files use their basenames as categories, and the setting-name rule applies only to setting categories. Index tests cover all eight categories, unknown categories, and the complete repository index. The bundle build passed. `git diff --check` passed. Deploy, live apply/delete, and native-runtime acceptance were not run. The full changed-path audit remains incomplete.

### T0004 open questions and limits

- Herdr's supported concurrency model is still unverified. `scanUsage()` serializes requests within one module instance, but not separate Mod/process instances sharing the same app-home sidecar. Do not add a lock until host evidence confirms whether those instances can overlap.
- Worktree removal cannot atomically bind the final Git status to `git worktree remove`. A process outside the Herdr-visible pane/agent list can still write into the checkout in that interval. Stronger guarantees need a product decision on quiescing writers or preserving a recoverable backup.
- Two discovered-source gaps belong to T0006 and must be closed there: `discovery impact` currently reports direct imports/dependents without a transitive view, and the UI ID check's `loadFiles()` still uses tracked-only `git ls-files`, so a new untracked feature file can escape validation. Architecture checking already includes untracked, non-ignored `src` files. Keep owner discovery focused and provide transitive effects through the same source-derived index.
- The full audit of T0004's 163 changed production paths, 78 changed tests, six assets, and build-entry contract is incomplete. Remaining paths must be audited before this task can be marked Done.
