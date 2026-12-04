# T0005 Apply the rules to remaining repository code

## Status

- [ ] Doing
- [ ] Done — [Check T0005 at L28](../epic-entry.md#L28)

## Metadata

- Worktree:
- Branch:
- Base:
- Target: `feature/bottom-line-ai-first`

## Scope

### Batch Read

- `architecture-questions.md`
- `src/`
- `src/test/`
- `src/build-entries.json`
- `src/config/`

### Write

- Tracked repository source paths outside the completed T0003 and T0004 path sets
- `architecture-questions.md`

### Logic

- Audit the codebase beyond the branch diff, starting from concrete discovery, ownership, state, or delivery problems.
- Remove dead or duplicated code only after checking runtime references and behavior contracts.
- Apply the mandatory code readability and UI composition rules without mechanical file moves or directory templates.
- Record lower-priority architectural debt without expanding the active change beyond verified ownership boundaries.

## Expected output (Points)

- [ ] Remaining source owners have a repository-wide audit
  - Given tracked source paths outside T0003 and T0004
  - When their owners, dependencies, state, tests, and runtime boundaries are inspected
  - Then every remaining semantic owner is reviewed and any deferred risk is recorded
- [ ] Simplifications remove verified complexity
  - Given a suspected wrapper, duplicate, dead path, or layer violation
  - When callers and runtime contracts are traced
  - Then only verified unnecessary code is removed and observable behavior is covered
- [ ] Repository code satisfies readability constraints where changed
  - Given code selected for change by the audit
  - When its behavior and ownership are rewritten
  - Then flow is self-explanatory, UI composition is clear, and no code comments are added
