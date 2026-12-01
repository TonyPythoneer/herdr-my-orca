# Compliant Declarative UI Architecture

Use typed TypeScript composition for parameter-only UI. Use existing native render functions for the values and interactions resolved at runtime. Preserve the current launch-arguments row until a candidate removes enough repetition to justify its maintenance cost. The direct trial preserved recorded behavior and increased the maintained source. The ahead-of-time (AOT) trial generated the same implementation and added two maintained files. [Walkthrough and evidence](compliant-declarative-ui-walkthrough.md) · [Issue #62 and design discussion](https://github.com/TonyPythoneer/herdr-my-orca/issues/62)

## Source ownership

```text
src/
├── components/
│   └── agent-launch/          Product UI, typed composition and native entry
├── primitives/                Reusable intrinsic UI and native interaction
├── composables/               Reusable state coordination
├── services/                  Business actions and I/O
├── config/
│   ├── definitions/           AgentSpec, commands, static IDs and ID prefixes
│   ├── system-settings/
│   └── ui-settings/
└── tooling/                   Current validation, delivery and discovery
test/                          Current tests mirror source ownership
types/herdr/                   Current pinned host declarations
vite.config.ts                 Vite+ entry
```

After #60 delivers its planned relocation, use the resulting `src/assets/`, `src/types/`, `src/test/`, and `src/vite-plus/{config,plugins,tasks}/` paths. Keep the root configuration as the Vite+ registration point. Place project tasks under the applicable purpose. Introduce a plugin directory entry when a compiler extension has a verified consumer. [Source-driven delivery PR](https://github.com/TonyPythoneer/herdr-my-orca/pull/60)

The proposed `declarative-ui/{native,extensions,definitions}` tree would give each pilot artifact a second classification. Rendering already has two semantic owners. Product definitions belong with their consuming view. Shared interaction belongs in primitives. Host imports already declare native capabilities. Keep capability mapping and extension composition separate at the import boundary. A typed extension can call either a host API or an existing primitive without another registry. Revisit a dedicated directory when a later migration demonstrates a cohesive owner and the repository adopts that boundary explicitly.

Retire parameter-only components by migrating their callers and deleting the obsolete implementation in the same verified batch. Keep stateful product renderers where they own the view lifecycle. Keep reusable native interaction in primitives when it supplies behavior the host API lacks. The pilot supports retiring individual implementations. Retirement of either directory would require proof that every remaining responsibility has an equivalent semantic owner.

## Declaration and binding contract

- Use typed object literals for repeated fixed inputs. Derive their shape from the owning type or actual render function when possible. Resolve component and handler symbols through ordinary imports and TypeScript. A new composition of supported functions requires a change at the authoring site. A new host capability requires checking the pinned declarations and a representative behavior contract.
- Use `SPECS` for option keys, defaults, sections, and argv metadata. The launch-arguments row is a special case. Its explicitly ordered four columns differ from the `ui.rows` grouping used elsewhere in `sectionBody`. Validate the existing relationship before trying to derive one from the other. Tighten per-agent row and section references at the definition boundary. Preserve runtime `sectionsOf` fallback.
- A slot is the actual typed `Element` value or a typed rendering callback when laziness is required. Bind state and actions through the owning view or composable. Read theme, models, provider choice, visibility, user options, viewport and event results at runtime. Take care when converting eager children to callbacks or the reverse. Native builder calls can register events and depend on evaluation order.
- Import complete static ID literals from their existing canonical files. Apply the canonical dynamic prefix to a stable model or file identity. Preserve per-surface ID selection and independent nested actions. TypeScript can verify symbol and parameter shape. Existing cross-file ID and import-graph checks verify collisions, ownership and cycles. Extend those checks only where a concrete missed contract is demonstrated.
- Prefer actual GPUI capabilities. Use `h_flex`, `v_flex`, `div`, the relevant stateful components and existing theme tokens. A GPUI `Button` or `Switch` export alone does not establish equivalent behavior for `fastModeButton` or `IconButton`. Preserve icon slots, role, accessibility label, tooltip, disabled registration, click and mouse-down effects, and distinct keyboard handling. Treat stateful focus, scroll pairing, view teardown, watchers, and cancellation as native operations.

## Build, delivery and preview

TypeScript validates native calls and their bindings. Vite+ resolves source imports and emits ordinary ESM. Fixed literals or bundle-local constants are both valid when the delivery contract allows them. The host constructs native elements and runs closures. Dynamic iteration over model data remains an ordinary product operation.

Keep the current pipeline until #60 delivers the verified candidate-to-`dist/` path. Use #60's registered source checks, tests, pack and exact-candidate verification for future rollout. Preserve independent mod-local output, file modes, runtime host specifiers, versioned payload hashes and rollback to the last verified release. Keep compiler data, source definitions used solely at build time, discovery metadata and preview output out of delivery.

A new AOT backend requires a measured improvement over direct composition, bounded constructs, deterministic source output, diagnostics, path containment, deliberate handling of cyclic declarations, and independent emitter tests. If those conditions arise, generate ordinary TypeScript before native pack using one explicit Vite+ dependency or a supported input hook. Use a scratch path and validate emitted types and host imports. Release through the existing candidate gate. A transform that rewrites packed JavaScript is outside the repository contract.

Keep discovery source-derived and preview driven by the actual render entry under the repository's GPUI recorders. Record fixture inputs, node IDs, supported layout and event registration. Test actual native pixels, input delivery, focus and propagation through the separate native lane. A recording establishes what the code asked the host to do. The native lane establishes what the host actually did.

## Alternatives and adoption gates

| Alternative                                      | Decision                                                                                                                                                                  |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Existing native render method                    | Keep wherever already concise or lifecycle-sensitive. Its row ordering and direct calls form the pilot reference.                                                         |
| Direct typed objects plus named native calls     | Adopt when a specific repeated rendering or validation contract improves. Keep scope local and existing action owners intact.                                             |
| Product-specific AOT emitter                     | The tested emitter produced equivalent source at higher maintenance cost. Reconsider only with a measured repeated pattern that typed composition cannot express clearly. |
| Shared JSON tree with build-time json-render     | The available traversal and metadata utilities require a second representation and a GPUI emitter. Typed functions and native slots already meet the pilot's needs.       |
| Runtime renderer, DSL, schema parser or registry | Rejected. These add a second rendering path and dependencies to a pinned native host.                                                                                     |
| Rewrite the directory structure first            | Rejected. Moving owners, discovery, package paths and tests together would expand the rollback unit before a native behavior benefit is demonstrated.                     |

Every batch gets a baseline, a scoped change, a verified candidate, and a rollback rehearsal. A type or build failure, changed native event semantics, changed user-owned data, unresolved delivery import, or missing applicable interaction evidence stops release of the affected batch. Continue unrelated work and record the precise evidence gap. Retain separate contracts for unique behavior and consolidate duplicated assertions only after an independently authored replacement detects an intentional regression. Measure changed files, maintained lines and emitted bytes only over a defined comparison. [Epic and Task order](epic-management/2026-12-01-compliant-declarative-ui-architecture/epic-entry.md)
