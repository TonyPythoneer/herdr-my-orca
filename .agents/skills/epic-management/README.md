# Epic management

Organize large changes into scoped, verifiable tasks so multiple agents can work without conflicting edits, lost requirements or ambiguous completion. Give maintainers a single place to review progress and acceptance evidence.

- [Skill](SKILL.md): instructions for organizing and executing work.
- [Epic template](examples/docs/epic-management/YYYY-MM-DD-title/) and [Task template](examples/tasks/task-delivery-contract-template.md): define outcomes and acceptance criteria.

## Review progress

```sh
python3 .agents/skills/epic-management/scripts/report.py
open artifacts/epic-report.html
```

The report summarizes recorded task progress and remaining requirements. It is read-only and does not replace actual acceptance checks.
