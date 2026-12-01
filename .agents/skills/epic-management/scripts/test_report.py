# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
import tempfile
import unittest
from pathlib import Path

from report import GROUPS, GitSnapshot, ReportRenderer, TaskKind, TaskStatus, TEMPLATE_PATH, read_epic, read_task


class EpicReportTest(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.epic = Path(self.temp.name) / "2026-11-30-example"
        self.epic.mkdir()
        for group in GROUPS:
            folder = self.epic / group
            folder.mkdir()
            (folder / ".gitkeep").touch()
        (self.epic / "epic-entry.md").write_text(
            "# Epic: Example\nSource branch: develop\n## Expected outcome\nWorking code\n"
            "## Exit gate\n- [ ] All integrated\n", encoding="utf-8")

    def task(self, group: str, number: str, scope: str, status: str = "Todo") -> Path:
        folder = self.epic / group
        folder.mkdir(exist_ok=True)
        (folder / ".gitkeep").unlink(missing_ok=True)
        doing = "- [ ] Doing"
        done = "- [ ] Done"
        metadata = "- Worktree:\n- Branch:\n- Base:\n- Target: develop"
        criterion = "- [ ] Implement"
        if status in ("Doing", "Done"):
            doing = ("- [x]" if status == "Doing" else "- [ ]") + " Doing\n  - " + chr(96) + "<Codex | GPT | High | 2026-11-30T13:44+08:00>" + chr(96)
            metadata = f"- Worktree: .worktrees/{number}\n- Branch: epic/{number}\n- Base: abc1234\n- Target: develop"
        if status == "Done":
            done = "- [x] Done " + chr(96) + "<2026-11-30T14:44+08:00 | def5678>" + chr(96)
            criterion = "- [x] Implement"
        path = folder / f"{number}-example.md"
        path.write_text(f"# T{number} Example\n## Status\n{doing}\n{done}\n## Metadata\n{metadata}\n"
                        f"## Scope\n- Write: {scope}\n## Expected output\n{criterion}\n  - Given a task\n  - When it is executed\n  - Then Working <code>\n", encoding="utf-8")
        return path

    def test_valid_report(self) -> None:
        self.task("sequential-prerequisites", "0001", "src/shared", "Done")
        self.task("independent-parallel-tasks", "0002", "src/a", "Doing")
        self.task("independent-parallel-tasks", "0003", "src/b")
        epic = read_epic(self.epic)
        self.assertEqual({t.status for t in epic.tasks}, {"Todo", "Doing", "Done"})
        result = ReportRenderer().render([epic], GitSnapshot("develop", "abc1234", "Clean", None))
        self.assertIn("1/3 (33.3%)", result)
        self.assertIn("Working &lt;code&gt;", result)
        self.assertIn('data-value="Independent">Independent <small>2</small>', result)
        self.assertEqual(result.count('aria-pressed="true" data-value="All"'), 2)
        self.assertEqual(result.count("<tr data-task "), 3)
        self.assertIn('data-type="Independent" data-status="Doing"', result)
        self.assertIn('aria-controls="e0-T0002"', result)
        self.assertIn('id="e0-T0002" class="task-detail" hidden', result)
        self.assertIn('data-value="Done">Done <small>1</small>', result)
        self.assertIn('color-scheme:dark', result)
        self.assertIn('class="tasks-table"', result)
        self.assertIn('class="stack"', result)
        self.assertIn('class="scenarios"', result)
        self.assertNotIn("Legacy:", result)

    def test_multiple_epic_details_are_unique(self) -> None:
        self.task("sequential-prerequisites", "0001", "src/a")
        epic = read_epic(self.epic)
        result = ReportRenderer().render([epic, epic], GitSnapshot("develop", "abc1234", "Clean", None))
        self.assertEqual(result.count('id="e0-T0001"'), 1)
        self.assertEqual(result.count('id="e1-T0001"'), 1)
        self.assertEqual(result.count('aria-pressed="true" data-value="All"'), 4)
        self.assertIn('data-value="Independent">Independent <small>0</small>', result)

    def test_todo_with_recorded_scenario_progress(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/a")
        path.write_text(path.read_text().replace("- [ ] Implement", "- [x] Implement"), encoding="utf-8")
        result = ReportRenderer().render([read_epic(self.epic)], GitSnapshot("develop", "abc1234", "Clean", None))
        self.assertIn('data-status="Todo"', result)
        self.assertIn('1/1 (100.0%)', result)
        self.assertIn('<small>Integrated tasks</small><b>0/1</b>', result)

    def test_reject_flat(self) -> None:
        (self.epic / "0001-legacy.md").write_text("Status: VERIFIED", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "invalid task type"):
            read_epic(self.epic)

    def test_reject_both_checked(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/shared", "Done")
        path.write_text(path.read_text().replace("- [ ] Doing", "- [x] Doing"), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "both be checked"):
            read_epic(self.epic)

    def test_reject_overlap(self) -> None:
        self.task("independent-parallel-tasks", "0001", "src/a")
        self.task("independent-parallel-tasks", "0002", "src/a/b.ts")
        with self.assertRaisesRegex(ValueError, "overlaps"):
            read_epic(self.epic)

    def test_reject_barrier(self) -> None:
        self.task("sequential-prerequisites", "0001", "src/shared")
        self.task("independent-parallel-tasks", "0002", "src/a", "Doing")
        with self.assertRaisesRegex(ValueError, "prerequisite barrier"):
            read_epic(self.epic)

    def test_reject_done_without_acceptance(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/shared", "Done")
        path.write_text(path.read_text().replace("- [x] Implement", "- [ ] Implement"), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Done requires"):
            read_epic(self.epic)


    def test_reject_missing_bdd_step(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/a")
        path.write_text(path.read_text().replace("  - When it is executed\n", ""), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "BDD requires"):
            read_epic(self.epic)

    def test_reject_duplicate_acceptance_section(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/a")
        path.write_text(path.read_text() + "\n## Acceptance criteria\n- [ ] Duplicate\n", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "unexpected task sections"):
            read_epic(self.epic)

    def test_claim_history_newest_first(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/shared", "Doing")
        claim = "  - " + chr(96) + "<Pi | DeepSeek | Unknown | 2026-11-30T14:44+08:00>" + chr(96)
        path.write_text(path.read_text().replace("- [x] Doing\n", "- [x] Doing\n" + claim + "\n"), encoding="utf-8")
        task = read_epic(self.epic).tasks[0]
        self.assertEqual(len(task.claims), 2)
        self.assertEqual([claim.cli for claim in task.claims], ["Pi", "Codex"])
        rendered = ReportRenderer().task(task)
        self.assertIn("Claim history", rendered)
        self.assertIn("Codex", rendered)
        self.assertIn("DeepSeek", rendered)
        self.assertLess(rendered.index("DeepSeek"), rendered.index("Codex"))
        self.assertNotIn("Lease ends", rendered)

    def test_reject_out_of_order_claim(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/shared", "Doing")
        claim = "  - " + chr(96) + "<Pi | DeepSeek | Unknown | 2026-11-30T14:44+08:00>" + chr(96)
        path.write_text(path.read_text().replace("- [ ] Done", claim + "\n- [ ] Done"), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "newest first"):
            read_epic(self.epic)


    def test_empty_sequential_group(self) -> None:
        self.task("independent-parallel-tasks", "0001", "src/a", "Doing")
        epic = read_epic(self.epic)
        self.assertEqual(len(epic.tasks), 1)
        self.assertEqual(epic.tasks[0].kind, "Independent")

    def test_missing_group_rejected(self) -> None:
        self.task("sequential-prerequisites", "0001", "src/a")
        folder = self.epic / "independent-parallel-tasks"
        (folder / ".gitkeep").unlink()
        folder.rmdir()
        with self.assertRaisesRegex(ValueError, "missing task directory"):
            read_epic(self.epic)

    def test_placeholder_with_tasks_rejected(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/a")
        (path.parent / ".gitkeep").touch()
        with self.assertRaisesRegex(ValueError, ".gitkeep must be empty and alone"):
            read_epic(self.epic)


    def test_read_only_scope_and_symbol(self) -> None:
        path = self.task("independent-parallel-tasks", "0001", "src/shared.ts")
        path.write_text(path.read_text().replace("- Write: src/shared.ts", "- Read: src/shared.ts :: check"), encoding="utf-8")
        self.task("independent-parallel-tasks", "0002", "src/other.ts")
        epic = read_epic(self.epic)
        task = next(t for t in epic.tasks if t.id == "0001")
        self.assertEqual(task.scope.write, ())
        self.assertIn("Read: src/shared.ts :: check", ReportRenderer().task(task))

    def test_batch_read_full_file_and_line_range(self) -> None:
        path = self.task("independent-parallel-tasks", "0001", "src/shared.ts")
        path.write_text(path.read_text().replace(
            "- Write: src/shared.ts",
            "- Read: src/full.ts\n- Read: src/shared.ts :: L12-L35"
            "\n- Read: src/shared.ts :: L50-L60",
        ), encoding="utf-8")
        self.task("independent-parallel-tasks", "0002", "src/shared.ts")
        task = next(t for t in read_epic(self.epic).tasks if t.id == "0001")
        self.assertEqual(task.scope.write, ())
        self.assertEqual([(str(p), selector) for p, selector in task.scope.read], [
            ("src/full.ts", ""), ("src/shared.ts", "L12-L35"),
            ("src/shared.ts", "L50-L60"),
        ])
        rendered = ReportRenderer().task(task)
        self.assertIn("Read: src/full.ts", rendered)
        self.assertIn("Read: src/shared.ts :: L12-L35", rendered)

    def test_write_line_range_rejected(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/shared.ts")
        path.write_text(path.read_text().replace(
            "- Write: src/shared.ts", "- Write: src/shared.ts :: L12-L35",
        ), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "invalid scope path/symbol"):
            read_epic(self.epic)

    def test_grouped_scope_and_qualified_symbols(self) -> None:
        path = self.task("independent-parallel-tasks", "0001", "src/header")
        path.write_text(path.read_text().replace(
            "- Write: src/header",
            "### Batch Read\n- src/config.ts\n- src/shared.py :: Registry.entry\n"
            "### Write\n- src/header/view.ts :: Tabs.render\n- test/header/\n"
            "### Logic\n- Preserve behavior",
        ), encoding="utf-8")
        self.task("independent-parallel-tasks", "0002", "src/shared.py")
        task = read_epic(self.epic).tasks[0]
        self.assertEqual([(str(p), s) for p, s in task.scope.read], [
            ("src/config.ts", ""), ("src/shared.py", "Registry.entry"),
        ])
        self.assertEqual([str(p) for p in task.scope.write], ["src/header/view.ts", "test/header"])
        self.assertEqual(task.scope.write_symbols, ("Tabs.render", ""))
        self.assertIn("Write: src/header/view.ts :: Tabs.render", ReportRenderer().task(task))

    def test_grouped_symbol_writes_still_overlap(self) -> None:
        for number, symbol in (("0001", "Tabs.render"), ("0002", "Tabs.close")):
            path = self.task("independent-parallel-tasks", number, "src/header.ts")
            path.write_text(path.read_text().replace(
                "- Write: src/header.ts",
                f"### Batch Read\n### Write\n- src/header.ts :: {symbol}\n### Logic\n- Preserve behavior",
            ), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "overlaps"):
            read_epic(self.epic)

    def test_grouped_scope_rejects_line_ranges(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/shared.ts")
        original = path.read_text()
        for selector in ("L12-L35", "L12", "12", "12-35"):
            for group in ("Batch Read", "Write"):
                with self.subTest(selector=selector, group=group):
                    entry = f"- src/shared.ts :: {selector}\n"
                    read = entry if group == "Batch Read" else ""
                    write = entry if group == "Write" else ""
                    scope = f"### Batch Read\n{read}### Write\n{write}### Logic\n- Preserve behavior"
                    path.write_text(original.replace("- Write: src/shared.ts", scope), encoding="utf-8")
                    with self.assertRaisesRegex(ValueError, "invalid stable symbol selector"):
                        read_epic(self.epic)

    def test_grouped_scope_requires_order(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/shared.ts")
        path.write_text(path.read_text().replace(
            "- Write: src/shared.ts",
            "### Write\n- src/shared.ts\n### Batch Read\n### Logic\n- Preserve behavior",
        ), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Scope requires Batch Read"):
            read_epic(self.epic)

    def test_reject_untagged_scope(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/a")
        path.write_text(path.read_text().replace("- Write: src/a", "- src/a"), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Read/Write"):
            read_epic(self.epic)

    def test_reject_legacy_sections(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/a")
        path.write_text(path.read_text() + "\n## Evidence\nold\n", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "unexpected task sections"):
            read_epic(self.epic)

    def test_reject_duplicate_id_across_groups(self) -> None:
        self.task("sequential-prerequisites", "0001", "src/a")
        self.task("independent-parallel-tasks", "0001", "src/b")
        with self.assertRaisesRegex(ValueError, "duplicate task ID"):
            read_epic(self.epic)


    def test_example_snapshots(self) -> None:
        examples = Path(__file__).resolve().parent.parent / "examples" / "tasks"
        for name, status, claims in (("todo", "Todo", 0), ("doing", "Doing", 1),
                                     ("doing-handoff", "Doing", 2), ("done", "Done", 2)):
            with self.subTest(name=name):
                task = read_task(examples / f"0001-{name}.md", TaskKind.INDEPENDENT, "develop")
                self.assertEqual(task.status, status)
                self.assertEqual(len(task.claims), claims)
                self.assertEqual(task.scope.logic, ("Print one line.",))
                if claims == 2:
                    self.assertEqual(task.claims[0].cli, "Codex")

    def test_logic_only_scope(self) -> None:
        path = self.task("independent-parallel-tasks", "0001", "src/a")
        path.write_text(path.read_text().replace("- Write: src/a", "- Logic: Inspect output only"), encoding="utf-8")
        task = read_epic(self.epic).tasks[0]
        self.assertEqual(task.scope.write, ())
        self.assertIn("Logic: Inspect output only", ReportRenderer().task(task))


    def test_external_template_and_escaped_values(self) -> None:
        path = self.task("independent-parallel-tasks", "0001", "src/a")
        path.write_text(path.read_text().replace("Working <code>", '<script>alert("x")</script> $branch'), encoding="utf-8")
        epic = read_epic(self.epic)
        result = ReportRenderer().render([epic], GitSnapshot("develop<&", "abc1234", "Clean", None))
        self.assertTrue(TEMPLATE_PATH.is_file())
        self.assertIn("develop&lt;&amp;", result)
        self.assertIn("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; $branch", result)
        self.assertNotIn('<script>alert("x")</script>', result)
        self.assertNotIn("<template id=", result)
        self.assertIn('data-tabs', result)

    def test_empty_report(self) -> None:
        result = ReportRenderer().render([], GitSnapshot("develop", "abc1234", "Clean", None))
        self.assertIn("No active Epics.", result)
        self.assertNotIn("$epics", result)


    def test_todo_rejects_worker_metadata(self) -> None:
        path = self.task("independent-parallel-tasks", "0001", "src/a")
        path.write_text(path.read_text().replace("- Branch:\n", "- Branch: epic/stale\n"), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Todo must not have worker"):
            read_epic(self.epic)

    def test_linked_points_and_epic_entry_sync(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/a", "Done")
        link = " — [Check T0001 in Epic entry](../epic-entry.md#tasks)"
        source = path.read_text().replace("## Expected output", "## Expected output (Points)")
        source = source.replace("\n## Metadata", link + "\n## Metadata", 1)
        source = source.replace("\n —", " —")
        path.write_text(source, encoding="utf-8")
        entry = self.epic / "epic-entry.md"
        base = entry.read_text()
        item = "\n## Tasks\n- [ ] [T0001 Example](sequential-prerequisites/0001-example.md)\n"
        entry.write_text(base + item, encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "out of sync"):
            read_epic(self.epic)
        entry.write_text(base + item.replace("- [ ]", "- [x]"), encoding="utf-8")
        self.assertIs(read_epic(self.epic).tasks[0].status, TaskStatus.DONE)

    def test_linked_points_requires_completion_link(self) -> None:
        path = self.task("sequential-prerequisites", "0001", "src/a")
        path.write_text(path.read_text().replace(
            "## Expected output", "## Expected output (Points)"
        ), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "requires linked Epic entry"):
            read_epic(self.epic)

    def test_typed_model_progress(self) -> None:
        self.task("sequential-prerequisites", "0001", "src/a", "Done")
        task = read_epic(self.epic).tasks[0]
        self.assertIs(task.status, TaskStatus.DONE)
        self.assertEqual((task.passed, task.total), (1, 1))
        self.assertEqual(task.metadata.target, "develop")
        self.assertEqual(task.claims[0].cli, "Codex")
        self.assertIsNotNone(task.completion)


if __name__ == "__main__":
    unittest.main()
