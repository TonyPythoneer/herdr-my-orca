# AGENTS.md

## Binding architecture contract

MUST and MUST NOT are absolute repository requirements (BCP 14). Agents MUST NOT waive, bypass, weaken or silently reinterpret them to finish a task or pass CI. Maintainer approval is REQUIRED for any exception; document scope and rationale. Report blockers instead of violating the contract.

- Optimize for the minimum context necessary for a **correct** change; correctness, security, reliability and native compatibility are mandatory.
- Code MUST be self-explanatory. Use precise names, types and cohesive boundaries. MUST NOT add explanatory source comments; retain required legal notices, tooling directives and generated metadata. No redundant wrappers, speculative abstractions, arbitrary file-per-part splitting or unnecessary layers.
- Canonical TypeScript responsibilities: `src/primitives/` (business-agnostic UI and intrinsic interactions), `components/` (product UI), `composables/` (reusable stateful coordination), `services/` (business operations and I/O), `config/` (static settings and definitions), `tooling/` (development/validation). `src/mods/` MUST NOT exist. Root `mods/` is Herdr deployment output, not a source layer; source architecture MUST NOT mirror deployment architecture. A mod's entry point MUST be colocated with its semantic owner as kebab-case `native-<role>.ts`. When `src/build-entries.json` maps it to `mods/<mod>/main.js`, that delivered file is generated. Where no row exists yet, the delivered `main.js` is hand-written legacy output tracked as #37 debt; it MUST NOT be replaced by hand-editing or by adding build rows outside #37. Tests MUST mirror their source owner path under `test/`; tests and fixtures of delivered-only artifacts live in `test/delivered/<mod>/`. Stores are optional and require actual shared runtime state. MUST NOT add new generic shared/features/containers/common/helpers/misc/utils catch-all directories.
- Primitives MUST NOT depend on product logic or business services. Composables MUST NOT render UI or import product components. Services MUST NOT render UI or own view state. Config MUST NOT import implementation. Runtime MUST NOT depend on tooling. No circular dependencies, duplicated implementation, global event bus or gratuitous shared mutable state.
- Every project-owned identifier MUST describe its actual role. Use Base UI/Radix anatomy and Tailwind-inspired property/state vocabulary; classify by behavior, not visual resemblance. Components/types PascalCase, functions/state camelCase, filenames kebab-case; useX only for genuinely composable logic. See [naming](docs/naming.md) for vocabulary.
- UI IDs MUST use `scope--semantic-identifier[-stable-target-identity]`. Stable identity, not array index or translated label. Interactive controls MUST have stable IDs and accessible labels using supported native APIs. Independent actions MUST stay independent. Preserve external host and persisted contracts; migrate project-owned IDs with all consumers.
- Every static project-owned UI ID MUST be an individually exported complete string literal constant under `src/config/definitions/ui-ids/`, grouped by its actual UI surface. Constant names follow `COMPONENT__PROPERTY_ID` (static) or `COMPONENT__PROPERTY_ID_PREFIX` (prefix); values follow `scope--semantic-identifier[-stable-identity]`.
- Different surfaces are different UI identities: identical semantic suffixes across surfaces are not duplicate canonical definitions. Shared components MUST consume surface-specific definitions selected at the surface boundary, preserving native lifecycle behavior. A generic `scopedId(id)` or any equivalent helper that concatenates scope and identifier MUST NOT exist.
- Dynamic UI IDs MUST use a complete, centrally defined semantic prefix (for example `agent-launch-options--model-hover-card-trigger-`) followed by a stable runtime identity. Builders are permitted only for genuine identity composition, deterministic encoding or collision prevention; trivial concatenation MUST NOT introduce a builder. Array positions MUST NOT be UI identities; a stable domain identity that contains a number is valid, and must stay stable under sorting, filtering, insertion and removal.
- Before changing any identifier, classify it as UI element ID, Layout ID, Mod ID, Command, external native contract, persisted identity or test-only key. Preserve external contracts and persisted user data; any unresolved compatibility requirement MUST be reported explicitly, never silently declared an exception.
- Every affected consumer MUST be updated together: source, tests, discovery mappings, native interaction definitions and snapshots. Golden updates MUST be justified by exact identifier mappings and reverse-mapping equivalence; blind regeneration or hash replacement to suppress regressions is forbidden.
- MUST NOT introduce a global runtime identifier registry, duplicate identifier dictionaries, custom compiler transformations or post-build string substitution. Use native Vite+ bundling, tree shaking and inlining; literal inlining is preferred, bundle-local constants are acceptable, and delivered Mods MUST NOT depend on runtime imports of source UI ID modules.
- Define static identities statically. Resolve only genuinely dynamic identities at runtime.
- Static reusable settings MUST have a single semantic owner in `config/ui-settings/`, `config/system-settings/` or `config/definitions/`; primitive settings in `ui-settings/primitives/`. Use `COMPONENT__PROPERTY_UNIT` and explicit units where relevant. Preserve values, except explicitly approved changes. Do not extract derived, protocol or algorithm-local values indiscriminately, merge unrelated equal literals, duplicate native JSON, or put secrets/live state/user overrides in static config.
- Native first: MUST inspect pinned Herdr/GPUI/gpui-kit/gpui-base and existing project implementations before creating UI, icons, events or integration. Reuse equivalent native capability, then existing implementation, then compose native elements; custom implementation requires a documented missing capability. MUST NOT hand-draw duplicate generic icons, add redundant bridges, or wrap native APIs just to rename them. Preserve brand logos and licensing.
- Preserve native event names/signatures. Raw handlers handleClick/handleMouseDown/handleHoverChange; public callbacks onSelect/onValueChange/onOpenChange; business actions selectAgent/closeTab. Distinguish visual hover from state, click from press/release, wheel from scroll position, selected from hovered/focused/highlighted. Preserve ordering, propagation, nested actions, keyboard equivalents, cancellation and cleanup. Reuse only genuinely common behavior; no global dispatcher.
- Build target: independent native mod bundles using only Vite+ native bundling/tree shaking/inlining; MUST NOT edit generated JS or add custom compiler rewrites, global defines, post-build substitutions or runtime cross-mod/config imports. Do not claim native build verification without evidence.

## Migration status and scope

[#38](https://github.com/TonyPythoneer/herdr-my-orca/issues/38) owns architecture, configuration, naming and discovery. [#37](https://github.com/TonyPythoneer/herdr-my-orca/issues/37), #34 and #35 own build readiness, branch distribution and toolchain work. The current checkout still contains legacy manifests, source paths and generated/handwritten JS; those are existing migration debt, not permission to expand it. The approved target above is binding for new work. Do not remove legacy runtime paths or claim the final distribution contract until the actual build is verified. Do not edit generated copies. Report blockers rather than inventing an alternate build pipeline.

## Discovery first

Read the applicable skills: `.agents/skills/orca-ui/SKILL.md` and `.agents/skills/herdr-app-always-goes-live/SKILL.md` (only sync live when authorized and available).

| Need                 | Existing discovery                         |
| -------------------- | ------------------------------------------ |
| Find reusable UI     | `vpx src/tooling/ui.ts find button`        |
| Locate exact control | `vpx src/tooling/ui.ts where <id>`         |
| Inspect mod          | `vpx src/tooling/ui.ts outline <mod>`      |
| Layout mounts        | `vpx src/tooling/ui.ts pages`              |
| Find static config   | `vpx src/tooling/ui.ts config find <term>` |
| Running app          | `vpx src/tooling/ui.ts tree --map`         |

Use discovery before editing; read relevant cohesive source and dependencies. The index is source-derived; update maps/tests/skills/docs with renames. Check the actual current package.json and CI before running commands. Legacy command examples are not authority for future toolchain changes. No DOM: native tree mapping is OCR/geometry, can collide with text, and live input requires an eligible unlocked desktop. Never invent native capability or command.

## Native validation policy

- Native validation (`native-*` scripts, native UI E2E, screenshots, native benchmarks) is a separate acceptance stage, not a prerequisite for development.
- MUST continue all actionable development work regardless of local native availability. Unavailable native infrastructure MUST NOT block, defer or reduce implementation, refactoring, migration or verification, and MUST NOT trigger a human-intervention request by itself.
- MUST complete all available non-native verification: type checking, lint, unit and logic tests, architecture and configuration validation, and build verification.
- MUST record unavailable native validation as `NOT RUN`, never `PASSED`. Use the designated native CI environment when available, and resolve real native failures when evidence appears.
- Only an actual implementation dependency or a demonstrated functional failure may block the affected task; independent tasks MUST continue.
- MUST NOT remove, disable, bypass or weaken native validation or native compatibility requirements.

## Completion gate

MUST verify relevant dependency/naming/config/ID/native-reuse rules, type checking, tests and build; run native UI behavior checks when available (see Native validation policy). Use existing narrow checks, not an unrelated compiler or heavy routine benchmark. MUST report exact commands/results, unverified behavior and remaining work; unavailable native validation is `NOT RUN`. MUST NOT claim completion when required non-native verification is missing. Preserve the approved before/after AI readability benchmark outside routine CI. No unrelated scope expansion, unauthorized publication or merge.
