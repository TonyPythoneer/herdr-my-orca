# herdr-my-orca

An Orca-inspired native AI coding workspace for [Herdr](https://herdr.dev). Manage projects, Git worktrees, terminal sessions and multiple coding agents in one window.

## What it solves

- **Workspace:** switch between projects, branches and agent sessions without losing context.
- **Agents and providers:** configure installed CLIs, launch options, permissions and model providers.
- **Development tools:** browse files, review changes, manage tasks and hand off context.
- **Visibility:** see supported agent usage and listening ports.

## Install

Install [Herdr App](https://herdr.dev/download/) and ask an agent:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this layout:
https://github.com/TonyPythoneer/herdr-my-orca/tree/main
```

Review the installation plan, local command permissions and approval/sandbox-bypass flags in the installed `programs.json`. Back up existing configuration and preserve personal settings, host mods and runtime data. Select the Orca layout; open **Agents** to configure CLIs.

Claude live quota is optional; Herdr does not read or change Claude Code's `statusLine` configuration.

## Development

- [AGENTS.md](AGENTS.md): source ownership, development rules and verification.
- [Epic management](.agents/skills/epic-management/README.md): organize work and review progress.
- [CI](.github/workflows/ci.yml): current pinned toolchain, checks and delivery build.
- [UI snapshot guide](src/test/native-ui-e2e/README.md): separate native validation.

Install the pinned toolchain with `vp install --frozen-lockfile`. Edit canonical TypeScript in
`src/`; generated delivery files are created by `vp run deploy` in `dist/`. That command runs the
source checks, builds a candidate, verifies it and promotes it; it does not install or publish it.
The display name and identifier prefix (`APP_NAME`, `APP_PREFIX`) are the only naming configuration,
in `src/config/definitions/app.ts`.

Use `vp run discovery find <term>` and related discovery commands to inspect source on demand. `vp run discovery preview` renders every panel and the menus, popups and dialogs they open into an offline SVG gallery at `artifacts/ui-preview/index.html`, with switchable component names, declared sizes and events; it is a sketch from source, not a native rendering.
Native UI validation remains a separate CI workflow.

For a preview handoff, copy the component's **交接連結** or give the next agent the view and UI ID from `artifacts/ui-preview/catalog.json`. Run `vp run discovery where '<UI ID>'` to find the current source and tests. After a source symbol rename, regenerate the gallery. The link resolves in the same view as long as the UI ID stays unique there. For a component without a unique UI ID, use its parent or view link and include the source path, current symbol, and parent chain.

Run observer-only tests with `vp run test:native-ui-observer`. The opt-in native capture task is `vp run test:native-ui-e2e --target . --out /tmp/herdr-ui-snapshot --local`.
