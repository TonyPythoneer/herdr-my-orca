# Inspector Overlay and Style Panel

## Goal

Draw a debug-only overlay in the inspected view that highlights the hovered or selected node and show a style panel for that node.

## Scope

Debug build only; production never contains it; enforced by `verifyProfileArtifact`.

## Design

### Pick mode

Hovering an observed element notifies its view. `DebugOrca` appends an absolutely positioned border box to the view root at the hovered node bounds minus root bounds. Taffy positions absolute children relative to the parent. The box has no handlers so it does not take pointer hits.

### Selected node

The node selected in DevTools is highlighted the same way.

### Pinning

Shift-click pins and DevTools selects the pinned builder immediately, with no confirm click.

### Style panel

The debug transform records the source text of the fluent methods chained on each factory call, for example `.p(16).gap(10).bg(theme.popover)`. `child` and `children` are skipped. Handler arguments show as an ellipsis. Each argument is cut at 40 chars and the whole string at 600. DevTools shows it as Style.

## Data and privacy

Props and state values may be shown in dev builds, but values stay in memory and are never written to saved recordings. Herdr `Context.notify` can only target an Entity, so another view re-renders when the pointer next moves over it, because mouse handlers get that view's `cx`.

## Limits

No host hit-test. Bounds exist only after the pointer reported them. Values are source text, not evaluated values.

## Acceptance checks

- Hovering an observed element shows the overlay border box at the correct bounds.
- The selected node in DevTools highlights the same way.
- Shift-click pins and selects the builder immediately.
- The style panel shows the recorded fluent chain with the stated cuts.
- Production and profiling artifacts contain none of this code.
