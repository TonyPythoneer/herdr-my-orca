# T0004 Layout, theme and key definitions

## Status

- [ ] Doing
- [ ] Done

## Metadata

- Worktree:
- Branch:
- Base:
- Target: refactor/source-driven-delivery

## Scope

- Read: docs/epic-management/2026-12-01-source-driven-delivery/delivery-contract.md
- Read: layouts/
- Read: themes/
- Read: keys.json
- Read: src/config/definitions/
- Read: src/config/ui-settings/
- Write: src/config/layouts/
- Write: src/config/themes/
- Write: src/config/keys.ts
- Write: src/config/definitions/
- Write: src/config/ui-settings/
- Write: src/test/config/
- Write: src/build/
- Logic: Define typed layouts, themes and shortcut bindings under canonical source. Reference existing IDs, commands and geometry; preserve exact host schema, stacks, props, placement, order, dimensions, colors and shortcut semantics. No invented Scene abstraction.
- Logic: Keep original runtime files until the source-driven delivery consumer is migrated; do not edit generated output manually.
- Logic: Consume the canonical typed Product Identity definition established by T0003; generate product-owned layout filenames, theme names/references, layout shortcut scopes and appropriate labels from it. Reuse canonical mod and command definitions, preserving default output and host-fixed keys.json. Do not duplicate prefix strings in layout/theme/key definitions.
- Logic: Derive each delivered layout's preview reference from the canonical layout and Product Identity; expose layout geometry and theme definitions as reusable typed inputs for SVG generation. Preserve host-compatible preview references and avoid a separately maintained preview geometry model.

- Logic: Validate static UI IDs, layout/mod/command/theme/shortcut/asset references and collisions before serialization; precompute only immutable config-derived values. Preserve dynamic view state, actual GPUI geometry, events and user preferences; no duplicate editable UI schema.

## Expected output

- [ ] Layout equivalence
  - Given the current layout inventory
  - When typed layout definitions are serialized
  - Then all layout trees and references preserve the existing Herdr contract

- [ ] Theme and key equivalence
  - Given the current themes and key bindings
  - When the typed definitions are serialized
  - Then all theme values and scoped shortcuts preserve their semantics and reference valid definitions

- [ ] Configurable layout, theme and key identity
  - Given the default identity and a distinct valid prefix
  - When typed layout, theme and key definitions are generated for each identity
  - Then filenames, references and scoped bindings agree with the chosen identity, host-fixed names remain unchanged and default behavior is equivalent

- [ ] Canonical HERDR App UI Preview inputs
  - Given typed layout, theme and product definitions
  - When the layout is serialized for a selected identity
  - Then the preview path references the corresponding generated SVG and the generator can reuse the same hierarchy, geometry and theme values without duplicated definitions

- [ ] Static reference validation
  - Given canonical typed definitions and invalid-reference fixtures
  - When build-time validation and serialization run
  - Then invalid references fail before delivery, valid outputs preserve host schema and dynamic state remains runtime-bound
