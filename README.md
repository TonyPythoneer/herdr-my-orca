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
`src/`; generated delivery files are created by `vp run deploy` in `dist/`. That command runs the
source checks, builds a candidate, verifies it and promotes it; it does not install or publish it.
The display name and identifier prefix (`APP_NAME`, `APP_PREFIX`) are the only naming configuration,
in `src/config/definitions/app.ts`.

Run `vp run --dry-run --json bundle` to inspect the bundle task and its predicted cache status.
Use `vp run -vv bundle` to see the files Vite Task tracks. The Build job restores the Vite Task
cache through GitHub Actions and uploads its pre-build plans as the `vite-task-plans` artifact.
`vp run deploy` verifies the candidate before promoting it on every run, including cache hits.

Use `vp run discovery find <term>` and related discovery commands to inspect source on demand.
Run `vp run ui-preview` to generate an offline gallery from source at `artifacts/ui-preview/index.html`. The gallery shows component names, declared sizes, layout, and events.

For a preview handoff, copy the component's **交接連結** or give the next agent the view and UI ID from `artifacts/ui-preview/catalog.json`. Run `vp run discovery where '<UI ID>'` to find the current source and tests. After a source symbol rename, regenerate the gallery. The link resolves in the same view as long as the UI ID stays unique there. For a component without a unique UI ID, use its parent or view link and include the source path, current symbol, and parent chain.

See [Distribution](docs/distribution.md) for verification, publishing, rollback and source maps.
