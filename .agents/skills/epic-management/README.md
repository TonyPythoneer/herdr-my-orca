# Epic management

![Task state machine and independent human report](workflow.svg)

Formatting uses the [Epic structure](examples/docs/epic-management/YYYY-MM-DD-title/) and the single [Task delivery contract template](examples/tasks/task-delivery-contract-template.md). Scope defines mandatory implementation boundaries; Expected output defines the sole acceptance standard as checkbox BDD scenarios. Execution transitions Todo → Doing → Done and safely removes the merged task environment. Report reads the execution state independently.

- [Skill](SKILL.md)
- State illustrations: [Todo](examples/tasks/0001-todo.md), [Doing](examples/tasks/0001-doing.md), [Handoff](examples/tasks/0001-doing-handoff.md), [Done](examples/tasks/0001-done.md). Do not copy illustrative metadata as actual claims.
- [Report](scripts/report.py)

Each task owns exactly one deterministic branch (`epic/<epic>/<task>`) and worktree (`.worktrees/<epic>/<task>`), derived from the full Epic directory and Task filename stem. For example, `2026-11-30-hello-world/0001-hello-world.md` uses `epic/2026-11-30-hello-world/0001-hello-world` and `.worktrees/2026-11-30-hello-world/0001-hello-world`. Handoffs reuse both names.

```sh
python3 .agents/skills/epic-management/scripts/report.py
open artifacts/epic-report.html
```

Python 3.11+ (PEP 723, standard library only). The single typed report.py contains data models, parsing/validation, rendering, Git snapshot and CLI. HTML/CSS/JS live in [report.html](scripts/templates/report.html). Output is one offline HTML file with the dark preview layout, overview metrics, task table and expandable contract details. Task type (All / Sequential / Independent) and status (All / Todo / Doing / Done) filters default to All, combine independently, and update their counts. Filtering and expansion never modify Markdown.

```sh
python3 -m unittest discover -s .agents/skills/epic-management/scripts -p 'test_*.py'
```

The report validates structure and displays recorded scenario progress; it does not independently prove tests, Git ancestry or ownership. Handoff after approximately 60 minutes without progress is guidance, not automatic expiry.

The 31 architecture tasks use the delivery contract format. Historical checks and statuses remain evidence, not current acceptance; all scenarios require final-candidate verification. Task contracts and explicit owner authorizations define sequencing; independent work keeps separate branches and worktrees, and integration remains serialized.
