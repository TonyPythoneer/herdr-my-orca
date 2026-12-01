# herdr-my-orca

Native, Orca-inspired AI coding workspace for [Herdr](https://herdr.dev), built with Herdr layouts and GPUI mods.

## Features

- **Workspace:** projects, Git branches/worktrees, PR links, terminals, split panes, floating workspace and agent worktree following.
- **Agents:** installed/enabled CLI discovery, launch options, models/effort, permissions, command overrides, install guides and supported uninstall. See the [agent catalog](src/config/definitions/agent-catalog.ts); options vary by CLI.
- **Providers:** Model Providers settings, LiteLLM gateway (local/remote/quickstart), provider usage and free-tier monitoring where supported.
- **Tools:** file explorer/search, Source Control/diff, agent sessions/history, tasks and context handoff.
- **Status:** Claude, Codex, OpenCode, Antigravity, OMP and supported gateway usage, maintenance actions and workspace/external listening ports. Some right-sidebar tabs remain placeholders.

## Install

Install [Herdr App](https://herdr.dev/download/), open an agent, and paste this [Gallery-style](https://herdr.dev/gallery/) prompt:

```text
Read ~/.config/herdr-app/AGENTS.md, then add this layout:
https://github.com/TonyPythoneer/herdr-my-orca/tree/main
```

Review the agent's installation plan before approving it.

**Manual:** use a verified CI artifact (`herdr-my-orca.zip`) for your revision or build below. Back up existing config; install the delivery's `layouts/`, `mods/` (including `orca-assets/`) and `themes/` into `~/.config/herdr-app/`. Merge `keys.json`, `programs.json` and `settings.json` deliberately; do not overwrite personal settings or runtime data. Select the `orca` layout (Cmd/Ctrl+Shift+L).

**Review before installing:** the mods execute local commands, read files and may access the network. `programs.json` includes approval/sandbox-bypass flags; review permissions and personal paths. Preserve host mods and user data. See the [sync policy](.agents/skills/herdr-app-always-goes-live/SKILL.md).

Open **Agents** from bottom navigation to configure CLIs; use **Model providers** for gateway/provider settings and **+** → agent → **>** for supported launch options.

Optional Claude live quota: configure `statusLine` in `~/.claude/settings.json` to run `sh ~/.config/herdr-app/mods/orca-bottom-status-bar/claude-statusline.sh`. Preserve any existing status-line command via `HERDR_STATUSLINE`; otherwise the wrapper uses ccstatusline (PATH or npx). Usage sources include local CLI data and provider checks; some require existing authentication.

## Development

Read [AGENTS.md](AGENTS.md) first; [Epic management](.agents/skills/epic-management/README.md) formats supplied work, tracks execution and previews progress. TypeScript source: `src/`; tests: `test/`; delivery: `mods/`. Repo is authoritative; never edit generated output or infer source truth from live. See [naming](docs/naming.md) and [delivery mappings](src/build-entries.json).

Node 24; use the locked toolchain and commands from [CI](.github/workflows/ci.yml).

**Toolchain policy:** Vite+ first; pnpm only for project package management; minimal manifest; exact version pins (`pnpm@12.25.1`); frozen lockfile. No `npm`, `npx`, or `node_modules/.bin` wrappers.

**Clean-clone setup:**

```sh
corepack enable  # or install pnpm@12.25.1 by your preferred method
pnpm install --frozen-lockfile
```

**Command reference:**

```sh
vp install --frozen-lockfile        # install dependencies (frozen lockfile)
vp check                             # format, lint, and type checks
vp lint src test --type-aware --type-check --max-warnings 0   # type-aware lint + type check
vp run check:ui-ids                  # strict UI ID validation
vp run check:architecture            # architecture boundary validation
vp pack                              # pack TypeScript to JavaScript
HOME="$(mktemp -d)" HERDR_APP_HOME="$(mktemp -d)" vp test run test   # vitest suite in isolated HOME (add --coverage for coverage)
vpx src/tooling/build-orca-ui.ts --check --out .   # verify generated Orca UI
vp run pack:delivery                 # build delivery
vpx src/tooling/verify-output.ts --delivery        # verify delivery
python3 -m unittest discover -s ui-snapshot -p 'test_*.py'   # Python tests
python3 -I scripts/litellm-remote-health-test.py
python3 -I scripts/litellm-quickstart-test.py
python3 -I scripts/benchmark-pages-test.py
```

Build output: `tools/vite-plus-pilot/dist/delivery/`. For authorized mapped-output updates use `vpx src/tooling/build-orca-ui.ts --out .` after packing; verify drift. CI also checks config and Python tests.

## Native validation & performance

PRs into `ci/main` run [Native UI E2E](.github/workflows/native-ui-e2e.yml) and [Native UI Benchmark](.github/workflows/native-ui-benchmark.yml) against the same verified CI delivery. Application interaction acceptance is tracked in a separate native validation issue; it is not an Epic blocker. See [UI snapshot guide](ui-snapshot/README.md). Native unavailable ≠ development blocked; record NOT RUN.

```sh
python3 scripts/benchmark-pages.py --plan
python3 scripts/benchmark-pages.py --help
python3 scripts/benchmark-compare.py --help
```

Native measurements require an active macOS desktop, Herdr/hc and Pillow; use isolated fixtures. Review and approve reference/ROI content; provisional CI evidence is not visual approval or proof of speedup. Compare uninstrumented runs on identical hardware/build conditions, fixtures, viewport and references with ≥30 warm samples; report P50/P95/max and failures. Repeat P95 regressions >20% AND >20 ms; no hosted-runner timing gate. Separate diagnostic runs; missing evidence is not zero. Targets: feedback ≤100 ms, warm P95 ≤200 ms, local ready P95 ≤500 ms, startup ≤1000 ms; investigate >200/500/1000/2000 ms respectively. Frame budget 16.7 ms; frozen ≥700 ms (requires frame traces). Retention growth >16 MiB AND >10% is a candidate, not proof of leak. Screenshot times are proxies, not GPU/physical input timing.

CI benchmark artifacts: `ai-benchmark-report` (ai-report.json, report.md, next-actions.json). Resolve measurement blockers first; inspect evidence/source, add regression tests, rerun. No external LLM needed. [Historical benchmark procedure and attribution](https://github.com/TonyPythoneer/herdr-my-orca/blob/5392bd6ac860412157f3029a2b641d0f1f415874/README.md) (older layout/CI details are not current).
