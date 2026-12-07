# Herdr JSX Tags Design

## Intent

Author native UI with lowercase JSX tags such as `<div>` and `<button>`, and author the app's Herdr layout in `app.tsx` with structural JSX tags. Let the pinned Vite+ Oxc transform lower TSX syntax; map UI tags to GPUI components without creating HTML or a DOM.

## Approaches

1. Emit HTML and render it in a browser-like host. Herdr has no DOM renderer, so this cannot produce the required desktop UI.
2. Use the normal JSX automatic runtime and a small typed intrinsic map for native UI; use a pure layout runtime for `app.tsx`. This reuses Oxc and keeps GPUI imports out of the `vpx` build task. This is the selected approach.
3. Add a custom compiler pass that rewrites each tag into a native builder import. This could remove the intrinsic string dispatch, but it adds AST transformation and source-map surface without changing the fact that each native element must still be constructed during View rendering.

## Design

- `src/ui/**/*.tsx` uses `orca-native/jsx-runtime`. Oxc lowers `<div>` to `jsx("div", props)`; the runtime maps supported intrinsic names to typed native factories for GPUI `NativeElement`s. Custom `<ComponentName>` functions continue to be invoked directly.
- The first native tag surface is `div`, `span`, `p`, and `button`. Only explicitly mapped props are accepted. `button` requires its stable `id` and accessibility label and maps `onClick` to the host click handler. No HTML string output, DOM, CSS parser, or browser event layer is added.
- `src/app.tsx` uses structural tags `column`, `row`, `block`, and `stack`; the `floating` property contains floating layout nodes. A host-free runtime in `src/config/layouts` turns structural tags into plain Herdr layout nodes. It imports no `gpui-kit`, `gpui-base`, or `herdr` modules.
- `vpx` does not load Vite/Rolldown plugins. The build task therefore runs under `tsconfig.layout.json`, which selects the layout JSX runtime. Vite+ `vp pack` continues to compile the native UI entries under `tsconfig.json`.
- `app.tsx` remains the serialized layout and role registry. It does not combine independent Herdr `View` lifecycles into one GPUI root.
- Existing layout IDs and native interactive IDs remain stable. This change does not infer dynamic domain identity from JSX source locations.

## Verification

- Unit tests prove native tags create the expected GPUI builder effects and preserve accessibility/event contracts.
- Unit tests prove layout tags produce plain serializable Herdr nodes and reject unsupported layout tags.
- Existing config/layout contract tests prove the compiled `app.tsx` output preserves all IDs and references.
- `vp run build` exercises both the layout `vpx` runtime and native `vp pack` runtime, then runs the existing artifact and QuickJS checks.
