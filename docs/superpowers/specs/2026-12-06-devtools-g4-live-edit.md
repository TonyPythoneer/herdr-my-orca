# Live Edit of Props and Style

## Goal

Let the owner edit a prop or style value for the selected row and apply it on the next render.

## Scope

Debug build only; production never contains it; enforced by `verifyProfileArtifact`.

## Design

DevTools has an Edit field and Apply / Clear buttons for the selected row. Input is `key=value`. The value is parsed as JSON when possible, otherwise treated as text. A key with no value means a zero-argument style method.

For a JSX selection, `jsxDEV` merges overrides into that callsite props before rendering. For a builder selection, the override method is called on the builder when it is attached to its parent, and on the root after render, after its own chain.

Overrides are in memory only and are cleared on Clear or app restart.

## Data and privacy

Overrides stay in memory and are never written to saved recordings.

## Limits

Applies on the next render of that view, triggered by pointer move. Unknown methods are ignored. No persistence.

## Acceptance checks

- Edit field accepts `key=value` and parses JSON when possible.
- Apply merges overrides for JSX selections and calls override methods for builder selections.
- Clear removes overrides; restart clears them.
- Unknown methods are ignored.
- Production and profiling artifacts contain none of this code.
