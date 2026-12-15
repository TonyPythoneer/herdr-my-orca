<img src="docs/assets/app-icon.svg" width="128" alt="Asura">

# herdr-my-orca

An Orca-inspired native AI coding workspace for [Herdr](https://herdr.dev). Manage projects, Git worktrees, terminal sessions and multiple coding agents in one window.

## What it solves

- **Workspace:** switch between projects, branches and agent sessions without losing context.
- **Agents and providers:** configure installed CLIs, launch options, permissions and model providers.
- **Development tools:** browse files, review changes, manage tasks and hand off context.
- **Visibility:** see supported agent usage and listening ports.

## Install

Install [Herdr App](https://herdr.dev/download/), then tell your agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this layout: https://github.com/TonyPythoneer/herdr-my-orca/tree/distribution
```

Back up your Herdr configuration first. Review the command permissions and any approval or sandbox bypass flags in `programs.json`.

## Development

- [AGENTS.md](AGENTS.md): source ownership, development rules and verification.
- [CI](.github/workflows/ci.yml): current pinned toolchain, checks and delivery build.

Source map, from the UI inward (each layer imports only the ones below it):

| Path                                         | Owns                                                                 |
| -------------------------------------------- | -------------------------------------------------------------------- |
| `src/ui/{regions,overlays,pages,components}` | Native-tag TSX by surface; `components` holds business-free controls |
| `src/stores`                                 | Authoritative product state by domain                                |
| `src/services`                               | Internal workflows                                                   |
| `src/apis`                                   | Herdr, native and external integrations                              |
| `src/storage`                                | Persistence mechanics                                                |
| `src/models`, `src/types`                    | Shared data shapes and host typings                                  |
| `src/config`                                 | Static ids, layouts, settings and `ui-settings` geometry             |
| `src/vite-plus`                              | Build, compiler, checks, deploy and the debug/profiling runtime      |
| `src/test`                                   | Vitest suites mirroring `src`                                        |

Install the pinned toolchain with `vp install --frozen-lockfile`. Edit canonical TypeScript in
`src/`; `vp run build` creates and verifies the production delivery in `dist/`. It does not run the
independent CI checks, install the result into a live Herdr home, or publish it.
TypeScript imports omit the file extension, and imports inside `src/` use the `@/` alias (see
`AGENTS.md`). `vp pack` bundles those TypeScript modules before delivery.
UI TSX tags are Herdr/GPUI builders, not a browser DOM. The registry in
`src/vite-plus/config/native-tags.ts` lists them: `div`, `svg`, `img`, `h_flex`, `v_flex`, lists, and
the capitalized controls such as `Button`, `Input`, `HoverCard` and `Popover`. Every attribute is
a builder method (`px={8}`, `flex_1`, `on_click={...}`); there is no `style` prop. Controls take a
stable `id` and an `accessibility_label`. `src/app.tsx` uses `<column>`, `<row>`, `<block>` and
`<stack>`; the host-free layout runtime lowers those tags into the serializable Herdr layout
consumed by build and discovery tasks. `AGENTS.md` lists the UI composition rules.
The display name and identifier prefix (`APP_NAME`, `APP_PREFIX`) are the only naming configuration,
in `src/config/definitions/app.ts`.

`vp run build` defaults to the production profile. Build an isolated debug or profiling delivery with
`vp run build:debug` or `vp run build:profiling`; these write under `.vite/debug/dist` and
`.vite/profiling/dist` and cannot replace `dist/`. Install with `vp run apply`, or use
`vp run apply:debug` / `vp run apply:profiling` for the matching profile. `apply` synchronizes the
built files into the live Herdr home, preserves user-edited settings, keys and programs, and removes
stale files from Orca-owned mods and layouts. Set `HERDR_APP_HOME` to target an isolated app home.

The debug build registers `orca.header--devtools` in the command palette. It opens a separate,
non-modal Orca DevTools window with Components and Builders views, source locations, observed
bounds, recorder events and a Pick mode. Use Pick while the app view remains visible,
hover an observed app element and click it: the click selects the element, ends Pick and hands it to DevTools.
The inspector reports only JSX calls and Herdr builders whose metadata and attachment paths were
captured; it cannot inspect host-owned terminal internals or arbitrary native hit-test results.
Profiling keeps recording without the
inspector; production includes neither.

`vp run dev` watches `src/`, rebuilds the debug profile and applies it after each burst of changes; set `HERDR_APP_HOME` to install into an isolated home while iterating.

Use `vp run discovery find <term>` and related commands to inspect the static UI index, source ownership, IDs, tests and delivery impact. Use `vp run discovery where '<UI ID>'` to find the source for a native control without a visual picker.

Profiling and debug builds keep a bounded local recording of View lifecycles, component renders, tasks, `herdr.exec`/`herdr.run` calls, invalidations and named actions. It never stores command arguments or output, settings contents, prompts, tokens or exception messages. Inspect it with `vp run discovery recording <path>`, filtered by `--kind`, `--role`, `--symbol`, `--action` or `--trace`; add `--json` for scripts.
