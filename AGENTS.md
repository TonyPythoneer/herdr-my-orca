# AGENTS.md

All rules binding (BCP 14): MUST NOT bypass, weaken or reinterpret to finish/pass CI. Exceptions require maintainer approval + documented scope/reason. Report actual blockers. Minimize context, never correctness/security/reliability/native compatibility.

## Architecture

- Self-explanatory code: precise names/types/cohesive boundaries. No explanatory source comments (retain legal notices/tooling directives/generated metadata), redundant wrappers, speculative abstractions, arbitrary splitting or layers.
- `src/` owners: `src/declarative-ui/native` and `extensions` = primitives (business-agnostic UI/intrinsic interaction); `src/declarative-ui/definitions` = components (product UI); composables = reusable stateful coordination; services = business/I/O; config = static settings/definitions; tooling = development/validation. Stores only for actual shared runtime state. No `src/mods/`, deployment-shaped source, or new generic shared/features/containers/common/helpers/misc/utils directories.
- Primitives cannot depend on product/business services; composables cannot render/import product components; services cannot render/own view state; config cannot import implementation; runtime cannot depend on tooling. No cycles, duplicated implementation, global event bus/dispatcher or gratuitous shared mutable state.
- Native entries colocated with semantic owner: `native-<role>.ts`, registered explicitly in `src/build-entries.json`. Generated delivery exists only in ignored `dist/` (`vp run deploy`); there is no tracked root `mods/`. Each registered entry compiles to one self-contained bundle in its mod directory named `${APP_PREFIX}-<name>` (`APP_PREFIX` in `src/config/definitions/app.ts`). Naming changes go only through `APP_NAME`/`APP_PREFIX`. Tests mirror source under `src/test/`; delivered-only tests/fixtures under `src/test/delivered/<mod>/`.
- CI-only tooling lives in `.github/scripts/` as Python standard-library scripts that workflows call directly, never through Vite+ tasks. Application and development tooling stay under `src/`; CI scripts neither import from nor run inside them.

## Naming, IDs, config

- Name by actual behavior (Base UI/Radix anatomy, Tailwind-inspired properties/states), not appearance. Components/types PascalCase; functions/state camelCase; files kebab-case; useX only for genuine composables. [Vocabulary](docs/naming.md).
- Classify identifiers before changing: UI element, Layout, Mod, Command, external native contract, persisted identity, test-only key. Preserve external contracts/user data; explicitly report unresolved compatibility. Migrate all affected source/tests/discovery/native interaction definitions/snapshots together. Goldens require exact expectations compared under the active static configuration; no blind regeneration/hash replacement.
- Interactive controls require stable IDs/accessibility labels via supported native APIs; independent actions remain independent. Every static project UI ID is an individually exported complete string literal in `src/config/definitions/ui-ids/`, grouped by surface: `COMPONENT__PROPERTY_ID` or `COMPONENT__PROPERTY_ID_PREFIX` → `scope--semantic-identifier[-stable-target-identity]`.
- Distinct surfaces = distinct IDs even with identical suffixes. Shared UI receives surface-specific IDs at boundary; preserve lifecycle. Dynamic IDs = complete canonical semantic prefix (e.g. agent-launch-options--model-hover-card-trigger-) + stable runtime identity; never array index/translated label. Numeric domain identity allowed; stable across sort/filter/insert/remove. Builders only for genuine composition/encoding/collision prevention; no trivial builders or scopedId equivalents. Static identities static; only dynamic identities resolved at runtime. No global ID registry/duplicate dictionaries.
- Single semantic owner for reusable static settings in `src/config/{ui-settings,system-settings,definitions}/`; primitives in ui-settings/primitives/. Use `COMPONENT__PROPERTY_UNIT` and explicit units; preserve values unless approved. No indiscriminate derived/protocol/algorithm-local extraction, unrelated equal-value merges, duplicate native JSON, secrets/live state/user overrides in config.

## Native & delivery

- Inspect pinned Herdr/GPUI/gpui-kit/gpui-base and existing code before UI/icons/events/integration. Priority: equivalent native → existing implementation → native composition → custom only with documented missing capability. No duplicate hand-drawn generic icons, redundant bridges or rename-only native wrappers. Preserve logos/licenses.
- Preserve native event names/signatures/order/propagation/nested actions/keyboard equivalents/cancellation/cleanup. Raw handlers handleClick/handleMouseDown/handleHoverChange; public callbacks onSelect/onValueChange/onOpenChange; domain actions selectAgent/closeTab. Distinguish visual hover/state, click/press/release, wheel/scroll position, selected/hovered/focused/highlighted. Share only genuinely common behavior.
- Independent mod bundles: Vite+ native bundling/tree shaking/inlining only (literal preferred; bundle-local constants allowed). No generated JS edits, custom compiler rewrites, global defines, post-build substitutions, runtime cross-mod/config/source UI-ID imports. Verify actual build before removing legacy runtime paths/claiming distribution or native build success.
- Repo is authoritative; live never blocks development. Read `.agents/skills/herdr-app-always-goes-live/SKILL.md` before Herdr UI/config edits. Sync only authorized and available.

## Scope & progress

- #38 architecture/config/naming/discovery; #37 build readiness; #34 branch distribution; #35 toolchain. Legacy manifests/paths/JS are debt, not precedent. No alternate build pipeline or unrelated scope expansion.
- For Epic/task work, read `.agents/skills/epic-management/SKILL.md`; active Epics live in `docs/epic-management/`. Own assigned tasks through verified output and acceptance. Keep reference contracts and machine-consumed inventories current.

## Discovery

Before edits, use `vp run discovery` subcommands such as `find button`, `where <id>`, `outline <mod>`, `pages`, and `config find <term>`. Read cohesive relevant source/dependencies. Source-derived index: update maps/tests/skills/docs with renames. Discovery reads canonical source on demand and does not require a generated index or a build. Do not use live UI queries as a development gate. Never invent native capabilities/commands.

## Verification

- Native (`native-*`, UI E2E, screenshots, benchmarks) is separate acceptance, not development prerequisite. Missing native infrastructure MUST NOT stop/defer/reduce work or trigger human intervention alone. Continue independent work; only actual dependencies/demonstrated failures block affected tasks. Record native unavailable as NOT RUN, never PASSED. Use designated native CI when available; fix evidenced failures. Never weaken/remove/bypass native checks or compatibility.
- Native UI observer source lives in `src/test/native-ui-e2e/`; use `vp run test:native-ui-observer` for its non-native logic tests and `vp run test:native-ui-e2e` only for opt-in real-app capture.
- Epic source-migration tasks run only their listed tests and necessary compile checks. Do not run live Herdr/native UI, screenshots, manual visual or interactive verification as a development gate; record them as NOT RUN.
- Complete all available non-native checks: relevant dependency/naming/config/ID/native-reuse, types, lint, unit/logic tests, architecture/config, build. Use existing narrow checks; no unrelated compiler/heavy routine benchmark. Run available native behavior checks. Report exact commands/results, unverified behavior and remaining work; no completion without required non-native verification. Preserve approved before/after AI readability benchmark outside routine CI. No unauthorized publication/merge.
