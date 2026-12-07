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
- [Epic management](.agents/skills/epic-management/README.md): organize work and review progress.
- [CI](.github/workflows/ci.yml): current pinned toolchain, checks and delivery build.

Install the pinned toolchain with `vp install --frozen-lockfile`. Edit canonical TypeScript in
`src/`; `vp run build` creates and verifies the production delivery in `dist/`. It does not run the
independent CI checks, install the result into a live Herdr home, or publish it.
TypeScript imports that resolve to source modules omit the file extension. Use extensionless `@/…`
imports for new cross-directory paths under `src/`; Vite resolves the alias during packing, and
Vite+ script execution reads it from `tsconfig.json`. `vp pack` bundles those TypeScript modules
before delivery.
UI TSX uses lowercase tags that the native JSX runtime maps to Herdr/GPUI builders, not a browser
DOM. `<div>`, `<span>` and `<p>` create native layout elements; `<button>` creates a Herdr button
and requires a stable `id` plus an `aria-label`. Its `style` prop supports the typed layout and text
properties used by GPUI. `src/app.tsx` uses `<column>`, `<row>`, `<block>` and `<stack>`; the
host-free layout runtime lowers those tags into the serializable Herdr layout consumed by build and
discovery tasks.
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
hover an observed app element and Shift-click it to pin the candidate, then confirm it in DevTools.
The inspector reports only JSX calls and Herdr builders whose metadata and attachment paths were
captured; it cannot inspect host-owned terminal internals or arbitrary native hit-test results.
Profiling keeps recording without the
inspector; production includes neither.

Use `vp run discovery find <term>` and related commands to inspect the static UI index, source ownership, IDs, tests and delivery impact. Use `vp run discovery where '<UI ID>'` to find the source for a native control without a visual picker.

Profiling and debug builds collect a bounded local recording of View init/update/render/close, JSX component render callsites, `Context.spawn` task lifecycles, imported `herdr.exec` and `herdr.run` command calls, invalidation requests from `Context.notify()` callsites, the named `workspace.options.writeOptions` store action, and reads/writes through the agent-settings storage boundary. The Agent Settings enabled toggle is a named user action whose trace links its spawned task, settings persistence and task-context invalidation. Actions record the owning View role and runtime instance. The trace report also lists renders from that same View instance as unlinked context; it does not claim the invalidation caused them. The host does not expose an Entity identity through this Context API. The recorder holds at most 2,048 events, writes every 256 events, and flushes when a View closes.

Inspect a file with `vp run discovery recording <path>`. Filter by `--kind view.render`, `--role <mod-id>`, `--symbol 'src/file.tsx#L12:C4'`, or `--action src/ui/pages/agent-settings/native-agent-settings.ts#toggleEnabled`. The action report includes its trace ID; pass it as `--trace <trace-id>` to show the linked task, storage and invalidation events. Add `--json` for scripts. Reports link roles, JSX symbols, action sources, command API modules, task callsites, invalidation callsites and storage operations to source files and delivered bundles. Text output includes event counts, duration median/p95/max, the latest 50 trace events in sequence order, same-instance View renders without causal attribution, and the 10 slowest observed calls.

The recorder does not retain command arguments, command output, settings contents, prompts, tokens or exception messages. It counts imported `herdr.exec` and `herdr.run` calls; other host APIs are not instrumented. Task lifecycle events cover `Context.spawn`; timer callback lifecycles and confirmed cancellation completion are not exposed. A direct cancellation request is recorded only when the returned Task is tracked. `Context.notify()` identifies the source callsite; the host Entity is unavailable, so the report does not infer that an invalidation caused a later View render. Recordings are rejected when their build identity does not match the current checkout. JSX symbols identify source callsites for this build; they are not persistent native element IDs. Durations use wall-clock milliseconds and exclude native layout, paint, GPU, garbage collection and Rust allocation time.

See [Distribution](docs/distribution.md) for verification, publishing, rollback and source maps.
