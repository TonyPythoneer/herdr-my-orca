# Props, State and Render Cause

## Goal

Capture shallow prop previews, state previews and the cause of each render in debug builds.

## Scope

Debug build only; production never contains it; enforced by `verifyProfileArtifact`.

## Design

### Props

`jsxDEV` passes props to the collector. It stores a shallow preview per JSX occurrence: strings quoted and cut at 60 chars, numbers, booleans and null as text, functions as `f`, arrays as `Array(n)`, objects as their first 5 keys. Children are skipped. It also records the keys that changed since the previous render of the same callsite occurrence.

### State

`DebugOrca` previews the own fields of each role instance after render and lists changed fields.

### Render cause

The recorder tracks the active store action. Each `invalidation.request` event records it as cause.

## Data and privacy

Props and state values may be shown in dev builds, but values stay in memory and are never written to saved recordings. Shallow previews only, no deep diff, and store state itself is not snapshotted.

## Limits

Shallow previews only. No deep diff. Store state itself is not snapshotted.

## Acceptance checks

- `jsxDEV` stores a shallow preview and changed keys per occurrence.
- State previews list own fields and changed fields after render.
- Each invalidation records the active store action as cause.
- Production and profiling artifacts contain none of this code.
