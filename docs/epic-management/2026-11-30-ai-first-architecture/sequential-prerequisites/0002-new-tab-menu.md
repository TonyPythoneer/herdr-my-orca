# T0002 New Tab Menu

## Status

- [x] Doing
  - `<Codex | GPT-6 | N/A | 2026-11-30T17:28+08:00>`
- [ ] Done

## Metadata

- Worktree: .worktrees/2026-11-30-ai-first-architecture/0002-new-tab-menu
- Branch: epic/2026-11-30-ai-first-architecture/0002-new-tab-menu
- Base: c8ad6e3489c2f8c8fd7148c4ceb8beb651b44392
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src/components/new-tab-menu
- Write: src/services
- Write: src/composables
- Write: src/config
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Target src/components/new-tab-menu/native-new-tab-menu.ts. Existing services/agent-launch/manager-config.ts, services/new-tab-menu/{catalog,launch-args,model-cache}.ts and new-tab-menu config. Reconcile remaining direct I/O and state; reuse, never duplicate. Evidence e8708e2.
- Logic: Progress reconciliation at `0cf68f9` (source inspection; no new runtime test run): `native-new-tab-menu.ts:325,574` delegates manager settings and argv construction to `services/agent-launch/manager-config.ts:7,23` and `services/new-tab-menu/launch-args.ts:4`. Catalog retrieval (`:350`) and model cache/probe (`:532,540`) are also delegated, but the broader catalog refresh and model retrieval acceptance stays open pending an ownership audit; refresh/selection coordination remains in the view.
- Logic: Progress reconciliation on merged base 6c4b210: 2 scenario checkboxes carry matching recorded acceptance from the source audit/tracker at 0cf68f9 and the reconciliation evidence above or prior Scope evidence. This records incremental delivery progress, not a fresh test pass on the merged base. Reverify affected checks on the final candidate; overall delivery and task completion remain open.

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Native new-tab component contains UI composition/bindings; catalog/discovery/cache/config/launch arguments are service-owned; reusable selection/async coordination is composable-owned; constants have semantic config owners. Existing terminal/agent/model actions and availability behavior remain; tests and authorized delivery mapping agree.

- [ ] Move agent catalog retrieval and refresh operations into the appropriate agent catalog service.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect New Tab Menu owners and run its relevant regression and authorized delivery checks
  - Then the canonical owner for agent catalog retrieval and refresh operations is the appropriate agent catalog service, not the previous inappropriate owner.

- [ ] Move agent availability detection into agent discovery services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect New Tab Menu owners and run its relevant regression and authorized delivery checks
  - Then the canonical owner for agent availability detection is agent discovery services, not the previous inappropriate owner.

- [ ] Move model retrieval and model cache operations into model-related services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect New Tab Menu owners and run its relevant regression and authorized delivery checks
  - Then the canonical owner for model retrieval and model cache operations is model-related services, not the previous inappropriate owner.

- [x] Move agent manager configuration reading and parsing into configuration services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect New Tab Menu owners and run its relevant regression and authorized delivery checks
  - Then the canonical owner for agent manager configuration reading and parsing is configuration services, not the previous inappropriate owner.

- [x] Move launch argument construction into agent launch services.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect New Tab Menu owners and run its relevant regression and authorized delivery checks
  - Then the canonical owner for launch argument construction is agent launch services, not the previous inappropriate owner.

- [ ] Move reusable agent and model selection state into appropriately named composables where genuine reuse or workflow coordination exists.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect New Tab Menu owners and run its relevant regression and authorized delivery checks
  - Then the canonical owner for reusable agent and model selection state is appropriately named composables where genuine reuse or workflow coordination exists, not the previous inappropriate owner.

- [ ] Move loading, error, and asynchronous refresh coordination out of rendering methods.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect New Tab Menu owners and run its relevant regression and authorized delivery checks
  - Then loading, error, and asynchronous refresh coordination no longer reside in rendering methods and have a canonical owner.

- [ ] Move remaining static layout, spacing, dimensions, and interaction settings into `config/ui-settings/new-tab-menu.ts`.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect New Tab Menu owners and run its relevant regression and authorized delivery checks
  - Then the canonical owner for remaining static layout, spacing, dimensions, and interaction settings is `config/ui-settings/new-tab-menu.ts`, not the previous inappropriate owner.

- [ ] Move remaining polling, caching, retry, and refresh policy into `config/system-settings/new-tab-menu.ts` or existing semantic owners.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect New Tab Menu owners and run its relevant regression and authorized delivery checks
  - Then the canonical owner for remaining polling, caching, retry, and refresh policy is `config/system-settings/new-tab-menu.ts` or existing semantic owners, not the previous inappropriate owner.

- [ ] Move static asset definitions into the appropriate configuration definitions.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect New Tab Menu owners and run its relevant regression and authorized delivery checks
  - Then the canonical owner for static asset definitions is the appropriate configuration definitions, not the previous inappropriate owner.

- [ ] Keep menu rendering, product-specific composition, and interaction bindings within the component.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect New Tab Menu owners and run its relevant regression and authorized delivery checks
  - Then the candidate retains the required ownership or behavior: menu rendering, product-specific composition, and interaction bindings within the component.

- [ ] Update tests and existing authorized build mappings.
  - Given the current Source and this task's mandatory Scope
  - When the implementer and verifier inspect New Tab Menu owners and run its relevant regression and authorized delivery checks
  - Then the affected tests and existing authorized build mappings reflect the current canonical implementation.
