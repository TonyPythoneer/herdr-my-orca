# Console, Errors and Logpoints

## Goal

Capture console output, render errors and owner-defined logpoints in debug builds, and expose them in a Console tab.

## Scope

Debug build only; production never contains it; enforced by `verifyProfileArtifact`.

## Design

### Console

The debug entry wraps `console.log`, `info`, `warn` and `error`. It keeps calling the original and stores the last 200 entries, each with level, time and text cut at 300 chars.

### Errors

A render that throws is recorded as an error entry with its message and first stack lines, then rethrown unchanged.

### Logpoints

The owner lists `{ file, line, expression }` items in the ignored file `.vite/logpoints.json`. The debug transform inserts a call before the statement that starts on that line. The call evaluates the expression in place and records it as a log entry. A throwing expression records an error and never breaks the app.

### Console tab

DevTools gets a Console tab.

## Data and privacy

Props and state values may be shown in dev builds, but values stay in memory and are never written to saved recordings.

## Limits

No pausing or stepping. The QuickJS host exposes no debugger protocol.

## Acceptance checks

- Wrapped console methods keep calling the original and store up to 200 entries.
- A throwing render records an error entry then rethrows unchanged.
- Logpoints evaluate and record in place; throwing expressions record errors without breaking the app.
- DevTools Console tab shows the entries.
- Production and profiling artifacts contain none of this code.
