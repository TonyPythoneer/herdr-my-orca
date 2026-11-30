# T0015 Static configuration

## Status

- [x] Doing
  - <Claude Code | Sonnet 5.5 | Unknown | 2026-11-30T23:59+08:00>
- [ ] Done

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

## Expected output

- [ ] Complete delivery outcome
  - Given the task's Scope, current Source and existing behavior
  - When the final candidate is implemented and verified against the full task contract
  - Then Static reusable UI/system/definition values have one semantic owner and explicit units; source consumes canonical values without unrelated equal-value merges. Preserve exact prior values unless approved, keep derived/protocol/local constants and runtime/user/secrets out of config; native JSON remains runtime input. Config/ID/behavior tests pass.

- [ ] UI settings — Centralize reusable widths and heights.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for reusable widths and heights, with consumers using it and existing values preserved unless approved.

- [ ] UI settings — Centralize padding and margin.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for padding and margin, with consumers using it and existing values preserved unless approved.

- [ ] UI settings — Centralize spacing and gaps.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for spacing and gaps, with consumers using it and existing values preserved unless approved.

- [ ] UI settings — Centralize border radius.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for border radius, with consumers using it and existing values preserved unless approved.

- [ ] UI settings — Centralize icon dimensions.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for icon dimensions, with consumers using it and existing values preserved unless approved.

- [ ] UI settings — Centralize typography settings.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for typography settings, with consumers using it and existing values preserved unless approved.

- [ ] UI settings — Centralize opacity settings.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for opacity settings, with consumers using it and existing values preserved unless approved.

- [ ] UI settings — Centralize animation durations.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for animation durations, with consumers using it and existing values preserved unless approved.

- [ ] UI settings — Centralize hover delays.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for hover delays, with consumers using it and existing values preserved unless approved.

- [ ] UI settings — Centralize drag activation distances.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for drag activation distances, with consumers using it and existing values preserved unless approved.

- [ ] UI settings — Centralize clickable areas.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for clickable areas, with consumers using it and existing values preserved unless approved.

- [ ] UI settings — Centralize scroll behavior settings.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for scroll behavior settings, with consumers using it and existing values preserved unless approved.

- [ ] UI settings — Centralize layout stabilization delays.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for layout stabilization delays, with consumers using it and existing values preserved unless approved.

- [ ] UI settings — Centralize visible item counts.
  - Given the current Source and this task's mandatory Scope for UI settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for visible item counts, with consumers using it and existing values preserved unless approved.

- [ ] System settings — Centralize polling intervals.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for polling intervals, with consumers using it and existing values preserved unless approved.

- [ ] System settings — Centralize refresh intervals.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for refresh intervals, with consumers using it and existing values preserved unless approved.

- [ ] System settings — Centralize minimum refresh intervals.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for minimum refresh intervals, with consumers using it and existing values preserved unless approved.

- [ ] System settings — Centralize cache TTL.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for cache TTL, with consumers using it and existing values preserved unless approved.

- [ ] System settings — Distinguish positive and negative cache TTL.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then the implementation represents the required distinct responsibilities or identities: positive and negative cache TTL.

- [ ] System settings — Centralize retry intervals.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for retry intervals, with consumers using it and existing values preserved unless approved.

- [ ] System settings — Centralize retry limits.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for retry limits, with consumers using it and existing values preserved unless approved.

- [ ] System settings — Centralize timeouts.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for timeouts, with consumers using it and existing values preserved unless approved.

- [ ] System settings — Centralize debounce intervals.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for debounce intervals, with consumers using it and existing values preserved unless approved.

- [ ] System settings — Centralize resource limits.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for resource limits, with consumers using it and existing values preserved unless approved.

- [ ] System settings — Centralize retention limits.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for retention limits, with consumers using it and existing values preserved unless approved.

- [ ] System settings — Centralize static scheduling policy.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for static scheduling policy, with consumers using it and existing values preserved unless approved.

- [ ] System settings — Centralize watcher policy.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for watcher policy, with consumers using it and existing values preserved unless approved.

- [ ] System settings — Centralize failure thresholds.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for failure thresholds, with consumers using it and existing values preserved unless approved.

- [ ] System settings — Centralize editable static defaults.
  - Given the current Source and this task's mandatory Scope for System settings
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for editable static defaults, with consumers using it and existing values preserved unless approved.

- [ ] Definitions — Centralize project-owned UI identifiers.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for project-owned UI identifiers, with consumers using it and existing values preserved unless approved.

- [ ] Definitions — Centralize project-owned Layout identifiers.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for project-owned Layout identifiers, with consumers using it and existing values preserved unless approved.

- [ ] Definitions — Centralize project-owned Mod identifiers.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for project-owned Mod identifiers, with consumers using it and existing values preserved unless approved.

- [ ] Definitions — Centralize static command definitions.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for static command definitions, with consumers using it and existing values preserved unless approved.

- [ ] Definitions — Centralize agent and provider definitions.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for agent and provider definitions, with consumers using it and existing values preserved unless approved.

- [ ] Definitions — Centralize static status definitions.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for static status definitions, with consumers using it and existing values preserved unless approved.

- [ ] Definitions — Centralize reusable asset definitions.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for reusable asset definitions, with consumers using it and existing values preserved unless approved.

- [ ] Definitions — Centralize reusable logo definitions.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for reusable logo definitions, with consumers using it and existing values preserved unless approved.

- [ ] Definitions — Centralize static storage and schema contracts where appropriate.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then there is one semantic configuration owner for static storage and schema contracts where appropriate, with consumers using it and existing values preserved unless approved.

- [ ] Definitions — Remove duplicate canonical definitions.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then the specified obsolete or redundant items are absent: duplicate canonical definitions.

- [ ] Definitions — Preserve all existing values except explicitly approved behavior changes.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then the candidate preserves all existing values except explicitly approved behavior changes, as shown by applicable comparison or regression evidence.

- [ ] Definitions — Keep derived values as calculations.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then the candidate retains the required ownership or behavior: derived values as calculations.

- [ ] Definitions — Keep algorithm-local and protocol-specific constants near their implementation.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then the candidate retains the required ownership or behavior: algorithm-local and protocol-specific constants near their implementation.

- [ ] Definitions — Keep runtime state, user overrides, secrets, and credentials outside static configuration.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then the candidate retains the required ownership or behavior: runtime state, user overrides, secrets, and credentials outside static configuration.

- [ ] Definitions — Preserve native JSON as actual runtime inputs.
  - Given the current Source and this task's mandatory Scope for Definitions
  - When the implementer and verifier inspect canonical settings and compare values, ownership and config/ID/behavior checks
  - Then the candidate preserves native JSON as actual runtime inputs, as shown by applicable comparison or regression evidence.
