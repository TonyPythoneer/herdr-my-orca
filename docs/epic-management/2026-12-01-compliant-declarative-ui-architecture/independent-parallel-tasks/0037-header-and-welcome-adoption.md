# T0037 Adopt typed composition for repeated header and welcome controls

## Status

- [x] Doing
  - `Claude Code | Haiku 5.5 | Default | 2026-12-01T22:23+0800`
- [x] Done
  - `Claude Code | Haiku 5.5 | Default | 2026-12-01T22:35+0800`
  - Integrated locally into `refactor/compliant-declarative-ui-architecture` at `84b49e541872372e439bf3bc60f2a1d246bb57f6`. Owner instruction: merge locally and delete the worktree and branch. The branch push step was not performed.

## Metadata

- Worktree: .worktrees/2026-12-01-compliant-declarative-ui-architecture/0037-header-and-welcome-adoption
- Branch: epic/2026-12-01-compliant-declarative-ui-architecture/0037-header-and-welcome-adoption
- Base: e9a823f99db7bb73ebfd4a78f7368f6fa679cbfc
- Target: refactor/compliant-declarative-ui-architecture

## Scope

- Read: src/components/header/header-controls.ts :: windowControlButton
- Read: src/components/header/header-controls.ts :: tabScrollButton
- Read: src/components/header/tab-item.ts :: renderTabItem
- Read: src/components/welcome-page/native-welcome-page.ts :: actionButton
- Read: src/primitives/icon-button.ts :: IconButton
- Read: src/primitives/dialog-button.ts :: DialogButton
- Read: src/config/definitions/ui-ids/header-ids.ts
- Read: src/config/definitions/ui-ids/welcome-page-ids.ts
- Read: test/components/header/interactions.flow.test.ts
- Read: src/test/components/header/interactions.flow.test.ts
- Read: test/components/welcome-page/action-button.test.ts
- Read: src/test/components/welcome-page/action-button.test.ts
- Read: docs/compliant-declarative-ui-test-coverage.md
- Write: src/components/header/header-controls.ts
- Write: src/components/welcome-page/native-welcome-page.ts
- Write: test/components/header/interactions.flow.test.ts
- Write: src/test/components/header/interactions.flow.test.ts
- Write: test/components/welcome-page/action-button.test.ts
- Write: src/test/components/welcome-page/action-button.test.ts
- Write: docs/compliant-declarative-ui-header-welcome-evidence.md
- Logic: After T0035, convert only parameter-only renderers with matching style and behavior contracts. Start with the existing window controls and Welcome page action row. Reuse the existing IconButton and DialogButton, maintain distinct stable IDs and actions, and preserve original child order and host invocations.
- Logic: Keep tab drag, sticky tracking, dynamic overflow and native scope interactions with their current owners. Identify retiring wrappers and their consumers with exact baseline-to-candidate evidence. Use isolated delivery verification and a single independently revertible change per surface.

## Expected output

- [x] Direct composition without a compiler change
  - Given Several controls use one existing button contract
  - When An existing instance is rewritten as a typed declaration
  - Then Type checking resolves the native renderer and local action with no new import resolver, runtime registry or tooling edit

- [x] Distinct behavior
  - Given Header and Welcome controls with fixed IDs and runtime state
  - When Each control is triggered in its recorded or real host case
  - Then Only its original action runs, and hover, disabled state, accessibility, mouse-down and child order match independently recorded expectations

- [x] Scope and retirement
  - Given Candidates include parameter-only wrappers and stateful drag or scrolling owners
  - When The migration is reviewed and packed
  - Then The evidence lists the deleted wrappers and tests with equivalent coverage, the retained lifecycle owners, and the rollback payload
