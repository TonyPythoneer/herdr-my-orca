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

Review the installation plan, local command permissions and approval/sandbox-bypass flags in `programs.json`. Back up existing configuration and preserve personal settings, host mods and runtime data. Select the Orca layout; open **Agents** to configure CLIs.

Claude live quota is optional; Herdr does not read or change Claude Code's `statusLine` configuration.

## Development

- [AGENTS.md](AGENTS.md): source ownership, development rules and verification.
- [Epic management](.agents/skills/epic-management/README.md): organize work and review progress.
- [CI](.github/workflows/ci.yml): current pinned toolchain, checks and delivery build.
- [UI snapshot guide](ui-snapshot/README.md): separate native validation.

Edit canonical TypeScript in `src/`; do not hand-edit generated output.
