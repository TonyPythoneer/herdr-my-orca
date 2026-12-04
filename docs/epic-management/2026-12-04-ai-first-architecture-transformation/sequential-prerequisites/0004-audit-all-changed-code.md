# T0004 Audit all changed code

## Status

- [x] Doing
  - `<Codex | GPT-6 | Unknown | 2026-12-04T18:42+08:00>`
- [ ] Done — [Check T0004 at L27](../epic-entry.md#L27)

## Metadata

- Worktree: `.worktrees/2026-12-04-ai-first-architecture-transformation/0004-audit-all-changed-code`
- Branch: `epic/2026-12-04-ai-first-architecture-transformation/0004-audit-all-changed-code`
- Base: `e60e19a2e27bacb2ed172ef47f1185d543ddba6b`
- Target: `feature/bottom-line-ai-first`

## Candidate path set

- Diff base: `909561b67919883016852be8e6e3c5809a421b13` (`git merge-base develop HEAD` at task start).
- Git reports 264 changed `src` paths: 171 production TS/TSX, 86 tests, 6 assets, and `src/build-entries.json`.
- Excluding the 16 T0003-overlap source paths (8 production TS/TSX and 8 tests) leaves 248 paths: 163 production TS/TSX, 78 tests, 6 assets, and `src/build-entries.json`.
- Derive the exact current path set from Git with `--no-renames`; do not maintain a second file inventory.

## Scope

### Batch Read

- `architecture-questions.md`
- `src/`
- `src/test/`
- `src/build-entries.json`
- `src/vite-plus/tasks/discovery/ui.ts`

### Write

- All tracked source and related test paths returned by the source branch merge-base diff, excluding the completed File Explorer pilot paths from T0003
- `architecture-questions.md`

### Logic

- Review every changed production path and related test for ownership, behavior, state lifecycle, dependencies, duplication, runtime impact, testability, and delivery impact.
- Refactor only where named ownership or a clearer flow reduces local reasoning cost; preserve persisted values, IDs, commands, accessibility, event order, and output.
- Keep test placement and architecture changes within decisions established by T0002.
- Derive the changed path set from Git rather than adding a manually synchronized source registry.

## Expected output (Points)

- [ ] Every changed production path has a reviewed owner and behavior contract
  - Given the exact merge base and changed production path set
  - When each changed path is traced to callers, tests, configuration, and delivery
  - Then the reviewed path count equals the Git-derived path count and unresolved risks are recorded
- [ ] Changed logic follows the mandatory readability rules
  - Given changed logic with unclear ownership, branching, validation, or lifecycle
  - When the path is reviewed and refactored where justified
  - Then its flow is straightforward and self-explanatory, and no code comments are added
- [ ] Changed UI remains compositionally clear and contract-compatible
  - Given a changed UI owner or reusable component
  - When its hierarchy, interactions, IDs, and consumers are checked
  - Then the component is self-contained where reusable and all existing host and accessibility contracts remain intact
- [ ] Related tests remain collected and behavior-focused
  - Given each changed behavior and its existing test owner
  - When the applicable tests run
  - Then all required cases remain collected and assertions verify observable outcomes
