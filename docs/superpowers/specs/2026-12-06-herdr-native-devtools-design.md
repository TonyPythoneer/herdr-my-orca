# Herdr Native DevTools Design

## First deliverable

Task 2 delivers a debug snapshot that answers two questions about an Orca render: which JSX callsites ran, and which Herdr builders can be traced from the returned view root. Report one captured example, the links it proves, and the gaps a maintainer would encounter. The same workstream then uses that snapshot for the palette command, interactive picker and inspector.

## Why inspect at the JSX and builder boundaries?

The application already has both boundaries. Its JSX runtime calls a function component synchronously or sends an intrinsic tag to `renderNativeTag`. For example, `<p>` sets the paragraph role on a builder selected by style. That builder can be a GPUI `div`, `h_flex`, or `v_flex`. A function component can return that same object. Each source callsite explains something different about the result. [JSX runtime](../../../src/ui/runtime/jsx-runtime.ts) · [Native tag adapters](../../../src/ui/runtime/html-tags.ts)

React Native DevTools links the component tree to screen selection, highlights and render timings. It also offers props/state inspection and directs platform-level debugging to Android Studio and Xcode. Android Layout Inspector and Xcode View Debugger let developers select a view from the visual layout or hierarchy and read details for the same selection. Orca adopts that two-way navigation for the portion it observes. [React Native DevTools](https://reactnative.dev/docs/react-native-devtools) · [Android Layout Inspector](https://developer.android.com/studio/debug/layout-inspector) · [Xcode View Debugger](https://developer.apple.com/documentation/xcode/diagnosing-issues-in-the-appearance-of-your-running-app)

A static source index can identify candidate factories and JSX locations. Conditional branches, repeated instances, returned object identity and reported bounds require runtime evidence. Herdr 0.1.20 offers per-element pointer callbacks. It lacks host-wide tree enumeration and arbitrary coordinate hit-testing. Capturing the existing app render path gives maintainers instance-level evidence within those limits. [Pinned host declarations](../../../src/types/herdr/host.d.ts)

## Snapshot contract

| Record             | Evidence required                                                                                                           | What a maintainer can read                                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| JSX occurrence     | Successful instrumented JSX call in this render and the identity of its return value                                        | Safe repo-relative callsite, intrinsic tag or generic component kind, unique render-local `instanceId`, and a link to the returned node |
| Native builder     | Recognized GPUI/Herdr factory evaluated in this render                                                                      | Allowlisted builder kind, factory callsite, render-local node ID and optional approved semantic ID                                      |
| Builder child edge | Observed supported attachment on the recognized receiver succeeds with known child identity and preserved receiver identity | Parent and child in the builder tree                                                                                                    |
| Element bounds     | Finite, nonnegative-size bounds reported by the element's mouse-move callback for the current view, render and node         | Last reported rectangle, when available                                                                                                 |

Keep the JSX records separate from native metadata. A tag and two wrapper components may all point to one builder. Two calls from the same source have distinct `instanceId` values even if they return the same object. Distinct returns from one callsite may point to different builders. When a reachable JSX result has unknown native provenance, keep its source association and mark its native node unobserved. A raw builder may have no JSX association.

The Components view groups occurrences by observed view. It shows component-parent relationships only where explicit evidence establishes them. Shared return identity proves a result mapping. JSX argument evaluation, timestamps, callback order, lexical nesting and builder containment alone cannot establish component ownership. Occurrences with unknown ancestry remain individually selectable under the view. The Builders view follows proven child edges from the root and marks incomplete coverage. This permits a useful partial component view at the Task 2 checkpoint.

Publish only root-reachable records for a successful synchronous render. Failed and superseded renders cannot overwrite the latest valid snapshot. Reject stale node references after a new render or a view close. Bound views, nodes, attachments, occurrences, depth and event history, and expose drops. Render-local weak identity tracking ends with the render. Retained records contain serializable metadata only.

## Inspector experience

A debug-only command, `orca.header--devtools`, opens a non-modal inspector while the inspected view stays visible. Use the existing Orca core window route and module instance to read collector and recorder snapshots. Exclude the inspector's own renders. Close its subscriptions and pending work with the window.

Compose the inspector in TSX. Function components return Herdr elements. The repository’s `orca-native/jsx-runtime` invokes those components and maps intrinsic tags such as `<div>` and `<button>` through `renderNativeTag`. The inspector uses this native JSX path without a React or browser DOM dependency. It currently needs no icons or new SVG assets. When a standard product glyph is needed, the build already resolves its stable asset path from the pinned `lucide-static` package; custom/provider artwork remains source-owned. [JSX runtime](../../../src/ui/runtime/jsx-runtime.ts) · [Lucide asset resolution](../../../src/vite-plus/tasks/deploy/static-assets.ts)

- Search Components or Builders with the keyboard. Select a row to see its callsite, copy the repo-relative file and line, inspect available bounds and follow observed result links in either direction. Multiple JSX callsites for one builder remain individually visible.
- Enable Pick and hover an instrumented element to preview its builder and associated JSX occurrences. `on_hover` reports entry/exit. `on_mouse_move` supplies window and local positions plus bounds. Shift-click the hovered element in its app window to pin it, then confirm the pinned candidate in DevTools. Herdr 0.1.20 provides no cross-window highlight surface or arbitrary hit-test API, so this inspector does not draw an outline over the app window.
- Keep multiple candidates available for explicit pinning. Clear unpinned hover previews on exit; clear all candidates on replacement, close or cancel. Keep pinned candidates until one of those cleanup boundaries. For terminal content, host internals, deferred children and unsupported builder chains, show the nearest observed evidence and its coverage limit. Tree search remains usable without bounds.
- Show recent recorder events and durations. Filter by view identity and JSX callsite where available. A shared callsite can match several instances. Attribute an event to a single occurrence only with an explicit shared instance identifier.

## Profiles and privacy

| Build                | Capture and interaction                                                                                          |
| -------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Production (default) | Normal Orca entry and delivery. Exclude the recorder, added capture helpers, inspector and picker command.       |
| Profiling            | Existing recorder and render timing. Exclude the added component/builder snapshot, inspector and picker command. |
| Debug                | Recorder, bounded in-memory snapshots, the DevTools command, picker and inspector.                               |

Allow only source identifiers from known repository files, allowlisted kinds, local numeric identities, exported static UI IDs or approved prefixes, finite bounds and existing recorder metadata. Omit dynamic ID suffixes, labels, text, props, state, terminal data, file contents, absolute paths and pointer history. Any future inspection of component values requires a separately opted-in, explicitly sanitized projection. Keep all data local to the core module. Exclude a DOM, VDOM, generic state debugger, remote transport, persisted shared-state bus and additional runtime dependencies.

## Acceptance by stage

1. **Task 2 coverage.** Provide a representative snapshot through the debug JSX path. Identify the component callsite, intrinsic callsite, returned builder, verified attachments and a gap. Report any missing link in the example, bounds availability, tested cases, drops, and evidence from all three built profiles. A unit fixture or emitted bundle can verify a specific contract. Label it accordingly.
2. **Inspector experience.** Verify command gating, both directions of selection, ambiguous or missing mappings, stale picks, event filtering, accessible controls, privacy and cleanup through non-native tests.
3. **Delivery.** Check exact profile outputs, existing contracts, types, lint, unit tests and builds. Apply must reject a dist artifact whose profile markers do not match the selected apply task. Observer failures must preserve return values, exceptions and application input handling. Report live native acceptance, screenshots and native benchmarks as `NOT RUN`.
