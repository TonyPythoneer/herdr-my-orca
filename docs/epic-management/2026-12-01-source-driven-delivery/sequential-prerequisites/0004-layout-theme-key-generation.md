# T0004 Layout, theme and key definitions

## Status

- [ ] Doing
  - `<Codex | GPT-6 | Default | 2026-12-01 14:23 UTC>`
- [x] Done <2026-12-01T14:48:51Z | 133db80c28a38d2da177bc397f25b5bbc4c9a36b> — [Check T0004 in Epic entry](../epic-entry.md#tasks)

## Metadata

- Worktree: .worktrees/2026-12-01-source-driven-delivery/0004-layout-theme-key-generation
- Branch: epic/2026-12-01-source-driven-delivery/0004-layout-theme-key-generation
- Base: 3fc2739690ac86b0f444eab0d4c3ac8bd68121e8
- Target: refactor/source-driven-delivery
- Integrated SHA: 133db80c28a38d2da177bc397f25b5bbc4c9a36b
- Finished: 2026-12-01T14:48:51Z

## Scope

### Batch Read

- docs/source-driven-delivery-contract.md
- layouts/
- themes/
- keys.json
- src/config/definitions/product.ts
- src/config/definitions/layout-ids.ts
- src/config/definitions/mod-ids.ts
- src/config/definitions/herdr-commands.ts :: HERDR__COMMAND_ID
- src/config/definitions/pane-commands.ts
- src/config/definitions/ui-ids/
- src/config/ui-settings/
- src/vite-plus/
- src/vite-plus/tasks/deploy/orca-ui-manifests.ts
- src/test/vite-plus/
- src/test/config/

### Write

- src/config/layouts/
- src/config/themes/
- src/config/keys.ts
- src/config/definitions/layout-ids.ts
- src/config/definitions/
- src/config/ui-settings/
- src/vite-plus/
- src/test/config/

### Logic

- Maintainer validation policy (2026-12-01): run only this task's listed test cases and necessary compile checks. Do not run live Herdr or native UI/E2E, screenshots, manual visual or interactive verification; mark those NOT RUN and non-blocking. Do not add whole-repository suites, benchmarks or duplicate clean builds beyond the task acceptance.
- Define typed layouts, themes and shortcut bindings under canonical source. Reference existing IDs, commands and geometry; preserve exact host schema, stacks, props, placement, order, dimensions, colors and shortcut semantics. No invented Scene abstraction.
- Keep original runtime files until the source-driven delivery consumer is migrated; do not edit generated output manually.
- Consume the canonical typed Product Identity definition established by T0003; generate product-owned layout filenames, theme names/references, layout shortcut scopes and appropriate labels from it. Reuse canonical mod and command definitions, preserving default output and host-fixed keys.json. Do not duplicate prefix strings in layout/theme/key definitions.
- Derive each delivered layout's preview reference from the canonical layout and Product Identity; expose layout geometry and theme definitions as reusable typed inputs for SVG generation. Preserve host-compatible preview references and avoid a separately maintained preview geometry model.
  Superseded by maintainer decision 2026-12-02: static naming configuration; see the decision record in epic-entry.md.
- Validate static UI IDs, layout/mod/command/theme/shortcut/asset references and collisions before serialization; precompute only immutable config-derived values. Preserve dynamic view state, actual GPUI geometry, events and user preferences; no duplicate editable UI schema.

## Expected output (Points)

- [x] Layout equivalence
  - Given the current layout inventory
  - When typed layout definitions are serialized
  - Then all layout trees and references preserve the existing Herdr contract

- [x] Theme and key equivalence
  - Given the current themes and key bindings
  - When the typed definitions are serialized
  - Then all theme values and scoped shortcuts preserve their semantics and reference valid definitions

- [x] Static reference validation
  - Given canonical typed definitions and invalid-reference fixtures
  - When build-time validation and serialization run
  - Then invalid references fail before delivery, valid outputs preserve host schema and dynamic state remains runtime-bound

## Retired by maintainer decision 2026-12-02

Superseded by the static naming configuration (see the decision record in the [Epic entry](../epic-entry.md)). The text is moved verbatim, including its second scenario; checkbox markers are removed so the retired Point is not read as acceptance.

- Configurable layout, theme and key identity
  - Maintainer decision 2026-12-02: superseded by static naming configuration. Replacement acceptance: Changing the canonical static application name and prefix produces consistently named delivery outputs through the same build pipeline.
  - Given the default identity and a distinct valid prefix
  - When typed layout, theme and key definitions are generated for each identity
  - Then filenames, references and scoped bindings agree with the chosen identity, host-fixed names remain unchanged and default behavior is equivalent

  - Given typed layout, theme and product definitions
  - When the layout is serialized for a selected identity
  - Then the preview path references the corresponding generated SVG and the generator can reuse the same hierarchy, geometry and theme values without duplicated definitions
