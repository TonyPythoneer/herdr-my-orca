# T0015 Static configuration

## Status

- [x] Doing
  - <Claude Code | Sonnet 5.5 | Unknown | 2026-11-30T23:59+08:00>
- [x] Done
  - <Buffy | DeepSeek V4.1 Flash | Unknown | 2026-12-01T00:12+0800>
  - Integrated as `72226dd9` into `refactor/ai-first-ui-architecture` (fast-forward).

## Metadata

- Worktree: /Users/tonyyang/git/herdr-my-orca/.worktrees/2026-11-30-ai-first-architecture/0015-static-configuration
- Branch: epic/2026-11-30-ai-first-architecture/0015-static-configuration
- Base: 63993c62673233cbc51a2668d94ab9082b7473bc
- Target: refactor/ai-first-ui-architecture

## Scope

- Read: AGENTS.md
- Read: docs/naming.md
- Read: .agents/skills/herdr-app-always-goes-live/SKILL.md
- Read: package.json
- Read: .github/workflows
- Read: docs/persisted-state-compatibility.md
- Write: src
- Write: test
- Write: src/build-entries.json
- Write: orca-ui/shared/manifest.json
- Write: mods
- Logic: Limit changes to this task's named responsibilities and actual affected consumers inside the listed paths; directory paths are boundaries, not blanket authorization. Use discovery to identify exact affected files before edits. Generated delivery may change only via existing authorized build mappings; no hand edits, new unauthorized mappings or weakened validation.
- Logic: Historical status (reference only; no current claim or completion): IN PROGRESS.
- Logic: Apply AGENTS/naming config ownership/units. No global design-token scale, equal-value merges or blind literal extraction. Existing diff/floating/split/welcome/confirm layout/timer extractions preserve values. Evidence e8708e2, 90b7324.
- Logic: Upstream a6e5cd7 (historical, reverify final candidate): Evidence: partial prior work exists under `src/config/ui-settings/` and `src/config/system-settings/`. The status bar minimum and fallback refresh intervals now have one definition each in `src/config/system-settings/status-bar.ts`, consumed by both refresh composables and the native status bar; values remain 2,000ms and 300,000ms.

## Evidence

Final candidate `77e09311` on this branch. Verification (all run in this worktree):

- `pnpm run test:ts`: 245 files, 1733/1733 tests passed.
- `pnpm run check:ts`: 0 warnings, 0 errors.
- `pnpm run check:architecture`: 836 files, 679 runtime edges, 0 errors.
- `pnpm run check:ui-ids`: 365 definitions, 0 errors, 0 non-conforming values, 0 hardcoded ID sites.
- `pnpm run check:herdr-types`: passed.
- `node scripts/check-config.mjs`: 66 JSON files, 24 mod manifests and 1 layout validated.
- `vpx src/tooling/ui.ts config validate` / `config audit`: no violations.
- `pnpm run pack:ts`, `vpx src/tooling/build-orca-ui.ts --force --out .`, then `--check --out .`: 488 managed files match (179 shared sources, 127 entries, 360 shared rows).
- Mod relative-import scan after regeneration: only the pre-existing `mods/orca-sidebar-projects/left-sidebar-agents.js -> ./agent-rail-view.js` gap remains (legacy, not introduced here).

Native validation, screenshots and benchmarks: NOT RUN (separate acceptance, no native infrastructure in this environment).

### UI settings

Owner directory `src/config/ui-settings/`; consumers are the native components/composables named below.

- Widths/heights: `TAB_BAR__HEIGHT_PX`, `TAB_BAR__SIDEBAR_DEFAULT_OPEN_PX`, `PANE_HEADER__*_SIZE_PX`, `RIGHT_SIDEBAR_*_WIDTH_PX`, `FILE_EXPLORER__*_WIDTH_PX/HEIGHT_PX`, `WORKSPACE_CARD__*`.
- Padding/margin: `*__PADDING_*`, `*__MARGIN_*` (e.g. `SOURCE_CONTROL__NOTE_PADDING_*`, `TAB_BAR__TAB_ROOT_PADDING_X_PX`).
- Spacing/gaps: `*__GAP_PX` (e.g. `AGENT_SETTINGS__SECTION_GAP_PX`, `TAB_BAR__TAB_CONTENT_GAP_PX`).
- Border radius: `*__RADIUS_PX` / `*__BORDER_RADIUS_PX` (e.g. `AGENT_SETTINGS__BANNER_BORDER_RADIUS_PX`, `TAB_BAR__TAB_BUTTON_RADIUS_PX`).
- Icon dimensions: `*__ICON_SIZE_PX` (e.g. `TAB_BAR__TAB_ICON_SIZE_PX`, `SOURCE_CONTROL__ICON_SIZE_PX`, `AGENT_SETTINGS__BACK_ICON_SIZE_PX`).
- Typography: `*__TEXT_SIZE_PX` / `*__FONT_SIZE_PX` / line heights (e.g. `FILE_EXPLORER__MENU_TEXT_SIZE_PX`, `SOURCE_CONTROL__ENTRY_MENU_TEXT_SIZE_PX`, `TAB_BAR__TAB_TEXT_SIZE_PX`).
- Opacity: `AGENT_SETTINGS__DISABLED_OPACITY`, `AGENT_SETTINGS__QUIET_ROW_OPACITY`, `TAB_BAR__DRAGGING_TAB_OPACITY`, `TAB_BAR__INACTIVE_TAB_IDENTITY_OPACITY`, `SOURCE_CONTROL__DISABLED_OPACITY`, `FILE_EXPLORER__PROMPT_BUTTON_HOVER_OPACITY`.
- Animation durations: `src/config/ui-settings/sidebar-animation.ts`, `SIDEBAR_VISIBILITY__*SETTLE_MS`, `TAB_BAR__SLIDE_MS`, `TAB_BAR__HOVER_FADE_MS`.
- Hover delays: `AGENT_LAUNCH_OPTIONS__HOVER_CARD_OPEN_DELAY_MS/CLOSE_DELAY_MS`, `NEW_TAB_MENU__HOVER_CARD_OPEN_DELAY_MS/CLOSE_DELAY_MS`.
- Drag activation distances: `TAB_BAR__TAB_DRAG_DISTANCE_PX`, `TAB_DRAG__*`, `PANE_HEADER__DRAG_*`.
- Clickable areas: `*__BUTTON_SIZE_PX`, `*__HIT_WIDTH_PX/HIT_HEIGHT_PX`, `TAB_BAR__TAB_BUTTON_SIZE_PX`.
- Scroll behavior: `TAB_BAR__SCROLL_EPSILON_PX`, `TAB_BAR__SCROLL_FRACTION`, `TAB_BAR__MIN_SCROLL_STEP_PX` (consumed by `composables/tab-bar/tab-bar-scroll.ts`).
- Layout stabilization delays: `SIDEBAR_VISIBILITY__PIN_SETTLE_MS`, `RESIZE_SETTLE_MS`, `SHOW_SETTLE_MS`, `HIDE_SETTLE_MS`.
- Visible item counts: `PANE_HEADER__AGENT_GROUP_STACK_VISIBLE_COUNT`, `WORKSPACE_CARD__MAX_CLUSTER_ICONS_COUNT`, `WORKSPACE_CARD__MAX_SUMMARY_GROUPS_COUNT`, `USAGE_BAR__SEGMENT_COUNT`, `AGENT_SETTINGS__LITELLM_MODEL_PREVIEW_COUNT`.

### System settings

Owner directory `src/config/system-settings/` with the listed consumers; values are unchanged from before extraction.

- Polling intervals: `AGENT_SETTINGS__STATUS_POLL_INTERVAL_MS`, `PANE_HEADER__DRAG_POLL_INTERVAL_MS`, `FLOAT_WORKSPACE__POLL_INTERVAL_MS`, `BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_POLL_INTERVAL_MS`.
- Refresh intervals: `SOURCE_CONTROL__REFRESH_INTERVAL_MS`, `SIDEBAR_PROJECTS__WORKSPACE_REFRESH_INTERVAL_MS`, `BOTTOM_STATUS_BAR__GATEWAY_REFRESH_INTERVAL_MS`, `PANE_HEADER__AGENT_GROUP_REFRESH_INTERVAL_MS`, `DIFF_VIEWER__RELOAD_INTERVAL_MS`.
- Minimum refresh: `BOTTOM_STATUS_BAR__MIN_REFRESH_INTERVAL_MS` (2,000ms) and `BOTTOM_STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS` (300,000ms), consumed by `refresh-gate.ts` and the native status bar.
- Cache TTL: `PORTS__CACHE_TTL_MS`, `RIGHT_SIDEBAR_HEADER__PROBE_TTL_MS`, `SIDEBAR_PROJECTS__STALE_CHECK_TTL_MS`, `BOTTOM_STATUS_BAR__WORKTREE_CHECKOUT_CACHE_TTL_MS`, `NEW_TAB_MENU__MODEL_CACHE_TTL_MS`, `NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS`, `MODEL_CATALOG__TTL_MS`.
- Positive vs negative TTL: `PULL_REQUEST__FOUND_CACHE_TTL_MS` for a positive entry and `PULL_REQUEST__NO_REVIEW_REFRESH_INTERVAL_MS` for an empty/miss entry, selected in `services/source-control/review-store.ts`.
- Retry intervals/limits: `TASK__RETRY_INTERVAL_MS`, `TASK__SLOW_RETRY_INTERVAL_MS`, `TASK__SLOW_RETRY_AFTER_COUNT`, `TAB_DRAG__MOUNT_POLL_LIMIT`.
- Timeouts: `AGENT_SETTINGS__SHELL_PROBE_TIMEOUT_MS`, `AGENT_SETTINGS__INSTALL_CHECK_TIMEOUT_MS`, `BOTTOM_NAVIGATION__PROBE_TIMEOUT_MS`, `SESSION_HISTORY__SCAN_TIMEOUT_MS`.
- Debounce: `FILES__SEARCH_DEBOUNCE_MS`.
- Resource limits: `FILES__MAX_SEARCH_HIT_COUNT`, `DIFF_VIEWER__MAX_LINE_COUNT`, `SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT`, `PORTS__MAX_COUNT`, `PULL_REQUEST__MAX_CACHE_ENTRIES_COUNT`.
- Retention limits: `SIDEBAR_PROJECTS__MAX_RETAINED_OPERATIONS_COUNT`, `TASK__NOTE_MAX_LENGTH`.
- Scheduling policy: `BOTTOM_NAVIGATION__TICK_INTERVAL_MS`, `TASK__RETRY_INTERVAL_MS`, `TASK__SLOW_RETRY_AFTER_COUNT`, `TASK__RESET_PROBE_MAX_AGE_MS`.
- Watcher policy: `LEFT_SIDEBAR__FOCUS_WATCH_INTERVAL_MS`, `BOTTOM_STATUS_BAR__WATCHED_USAGE_FOLDERS`.
- Failure thresholds: `LEFT_SIDEBAR__FOCUS_LOST_TICK_LIMIT_COUNT`, `TASK__SLOW_RETRY_AFTER_COUNT`.
- Editable static defaults: `DEFAULT_AGENTS`, `DEFAULT_AGENTS_TEXT`, `DEFAULT_PROMPT` in `agent-launch-specs.ts`, consumed by the agent-launch settings form.

### Definitions

- UI identifiers: `src/config/definitions/ui-ids/*` (365 individually exported definitions; `check:ui-ids` strict passes).
- Layout identifiers: `src/config/definitions/layout-ids.ts`, consumed by header, settings and sidebar code.
- Mod identifiers: `src/config/definitions/mod-ids.ts`, consumed by `shared()`/`setShared()` calls.
- Command definitions: `herdr-commands.ts` and `pane-commands.ts`.
- Agent/provider definitions: `agent-catalog.ts` (catalogue, keys and `AGENT_HANDOFF_SPECS`), `agent-launch-specs.ts`, `new-tab-models.ts`, `task-providers.ts`, `freebuff.ts` (canonical Freebuff id/name/homepage/run/icon), `usage-provider-marks.ts`.
- Status definitions: `agent-status.ts`, with `satisfies Record<Status, Status>` against the Herdr host type.
- Reusable assets: the per-surface `*-assets.ts` maps (agent-settings, bottom-status-bar, context-menu, header-controls, new-tab-menu, orca-changes, right-sidebar-header, sidebar-projects, split-menu, welcome-page) plus `WORKSPACE_CARD__AGENT_ICON_PATHS`.
- Reusable logos: `repo-mark.ts`, `usage-provider-marks.ts` and the logo entries in the asset maps (per-surface icons remain surface-specific where the artwork differs).
- Storage/schema contracts: `tasks-storage.ts`, `agent-launch-storage.ts`, `agent-settings-selection.ts`.
- Duplicate definitions removed: earlier dedupe of agent status, task storage, agent defaults and asset maps; this candidate removes the duplicated Freebuff id/name/homepage/run/icon literals and the duplicated handoff agent table, and removes twelve unused `TAB_BAR__*` constants.
- Values preserved: every extracted constant keeps its previous literal value; the Freebuff and handoff moves are value-identical, and `test:ts` covers their consumers.
- Derived values stay calculations: e.g. `TAB_BAR__SETTINGS_BUTTON_HEIGHT_PX = TAB_BAR__HEIGHT_PX - inset * 2`, `AGENT_SETTINGS__CURL_TIMEOUT_MS = AGENT_SETTINGS__CURL_MAX_SECONDS * 1000`, `DEFAULT_AGENTS_TEXT = JSON.stringify(DEFAULT_AGENTS, null, 2)`.
- Local/protocol constants stay local: shell parsing regexes/limits in `unofficial-apps.ts`, diff/parse protocol details, and the 16ms poll/step constants and separate cache TTLs that legitimately differ by role were not merged.
- Runtime state, user overrides, secrets and credentials stay out of config: settings/programs/manager files remain runtime I/O; config contains no credentials or live state.
- Native JSON remains runtime input: `layouts/`, `themes/`, `keys.json`, `programs.json`, `settings.json` are unchanged and not duplicated into config.

### Deliberate non-merges (equal values, different responsibilities)

Five 16ms poll/step constants (`TAB_BAR__DRAG_POLL_MS`, `TAB_DRAG__POLL_INTERVAL_MS`, `PANE_HEADER__DRAG_POLL_INTERVAL_MS`, `TAB_BAR__SIDEBAR_STEP_MS`, `SIDEBAR_VISIBILITY__STEP_MS`); `MODEL_CATALOG__TTL_MS` vs `NEW_TAB_MENU__MODEL_CACHE_TTL_MS` (separate caches); tab-bar vs tab-drag tick counts; agent-settings vs source-control disabled opacity; header vs status-bar codex logos (artwork differs). These are distinct owners, not duplicates.

## Expected output

- [x] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Static reusable UI/system/definition values have one semantic owner and explicit units; source consumes canonical values without unrelated equal-value merges. Preserve exact prior values unless approved, keep derived/protocol/local constants and runtime/user/secrets out of config; native JSON remains runtime input. Config/ID/behavior tests pass.

- [x] UI settings — Centralize reusable widths and heights.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for reusable widths and heights, with consumers using it and existing values preserved unless approved.

- [x] UI settings — Centralize padding and margin.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for padding and margin, with consumers using it and existing values preserved unless approved.

- [x] UI settings — Centralize spacing and gaps.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for spacing and gaps, with consumers using it and existing values preserved unless approved.

- [x] UI settings — Centralize border radius.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for border radius, with consumers using it and existing values preserved unless approved.

- [x] UI settings — Centralize icon dimensions.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for icon dimensions, with consumers using it and existing values preserved unless approved.

- [x] UI settings — Centralize typography settings.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for typography settings, with consumers using it and existing values preserved unless approved.

- [x] UI settings — Centralize opacity settings.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for opacity settings, with consumers using it and existing values preserved unless approved.

- [x] UI settings — Centralize animation durations.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for animation durations, with consumers using it and existing values preserved unless approved.

- [x] UI settings — Centralize hover delays.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for hover delays, with consumers using it and existing values preserved unless approved.

- [x] UI settings — Centralize drag activation distances.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for drag activation distances, with consumers using it and existing values preserved unless approved.

- [x] UI settings — Centralize clickable areas.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for clickable areas, with consumers using it and existing values preserved unless approved.

- [x] UI settings — Centralize scroll behavior settings.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for scroll behavior settings, with consumers using it and existing values preserved unless approved.

- [x] UI settings — Centralize layout stabilization delays.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for layout stabilization delays, with consumers using it and existing values preserved unless approved.

- [x] UI settings — Centralize visible item counts.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for visible item counts, with consumers using it and existing values preserved unless approved.

- [x] System settings — Centralize polling intervals.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for polling intervals, with consumers using it and existing values preserved unless approved.

- [x] System settings — Centralize refresh intervals.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for refresh intervals, with consumers using it and existing values preserved unless approved.

- [x] System settings — Centralize minimum refresh intervals.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for minimum refresh intervals, with consumers using it and existing values preserved unless approved.

- [x] System settings — Centralize cache TTL.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for cache TTL, with consumers using it and existing values preserved unless approved.

- [x] System settings — Distinguish positive and negative cache TTL.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then the implementation represents the required distinct responsibilities or identities: positive and negative cache TTL.

- [x] System settings — Centralize retry intervals.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for retry intervals, with consumers using it and existing values preserved unless approved.

- [x] System settings — Centralize retry limits.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for retry limits, with consumers using it and existing values preserved unless approved.

- [x] System settings — Centralize timeouts.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for timeouts, with consumers using it and existing values preserved unless approved.

- [x] System settings — Centralize debounce intervals.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for debounce intervals, with consumers using it and existing values preserved unless approved.

- [x] System settings — Centralize resource limits.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for resource limits, with consumers using it and existing values preserved unless approved.

- [x] System settings — Centralize retention limits.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for retention limits, with consumers using it and existing values preserved unless approved.

- [x] System settings — Centralize static scheduling policy.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for static scheduling policy, with consumers using it and existing values preserved unless approved.

- [x] System settings — Centralize watcher policy.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for watcher policy, with consumers using it and existing values preserved unless approved.

- [x] System settings — Centralize failure thresholds.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for failure thresholds, with consumers using it and existing values preserved unless approved.

- [x] System settings — Centralize editable static defaults.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for editable static defaults, with consumers using it and existing values preserved unless approved.

- [x] Definitions — Centralize project-owned UI identifiers.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for project-owned UI identifiers, with consumers using it and existing values preserved unless approved.

- [x] Definitions — Centralize project-owned Layout identifiers.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for project-owned Layout identifiers, with consumers using it and existing values preserved unless approved.

- [x] Definitions — Centralize project-owned Mod identifiers.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for project-owned Mod identifiers, with consumers using it and existing values preserved unless approved.

- [x] Definitions — Centralize static command definitions.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for static command definitions, with consumers using it and existing values preserved unless approved.

- [x] Definitions — Centralize agent and provider definitions.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for agent and provider definitions, with consumers using it and existing values preserved unless approved.

- [x] Definitions — Centralize static status definitions.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for static status definitions, with consumers using it and existing values preserved unless approved.

- [x] Definitions — Centralize reusable asset definitions.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for reusable asset definitions, with consumers using it and existing values preserved unless approved.

- [x] Definitions — Centralize reusable logo definitions.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for reusable logo definitions, with consumers using it and existing values preserved unless approved.

- [x] Definitions — Centralize static storage and schema contracts where appropriate.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for static storage and schema contracts where appropriate, with consumers using it and existing values preserved unless approved.

- [x] Definitions — Remove duplicate canonical definitions.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then the specified obsolete or redundant items are absent: duplicate canonical definitions.

- [x] Definitions — Preserve all existing values except explicitly approved behavior changes.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then the candidate preserves all existing values except explicitly approved behavior changes, as shown by applicable comparison or regression evidence.

- [x] Definitions — Keep derived values as calculations.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then the candidate retains the required ownership or behavior: derived values as calculations.

- [x] Definitions — Keep algorithm-local and protocol-specific constants near their implementation.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then the candidate retains the required ownership or behavior: algorithm-local and protocol-specific constants near their implementation.

- [x] Definitions — Keep runtime state, user overrides, secrets, and credentials outside static configuration.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then the candidate retains the required ownership or behavior: runtime state, user overrides, secrets, and credentials outside static configuration.

- [x] Definitions — Preserve native JSON as actual runtime inputs.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then the candidate preserves native JSON as actual runtime inputs, as shown by applicable comparison or regression evidence.
