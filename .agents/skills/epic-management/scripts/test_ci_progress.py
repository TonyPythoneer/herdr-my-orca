import unittest
import xml.etree.ElementTree as ET
from pathlib import Path
from unittest.mock import patch

from ci_progress import EpicProgress, bar, markdown, matches_source_branch, read_progress, snapshot, svg


def contract(status: str, checked: bool = True) -> str:
    return (
        "# T0001 Example & test\n\n## Status\n\n" + status
        + "\n\n## Expected output\n\n- [" + ("x" if checked else " ")
        + "] Delivery\n  - Given input\n  - When tested\n  - Then result\n"
    )


class ProgressTest(unittest.TestCase):
    def test_counts_only_expected_output(self):
        task = read_progress(Path("0001-example.md"), contract("- [ ] Doing\n- [ ] Done"))
        self.assertEqual((task.passed, task.total, task.status), (1, 1, "Todo"))
        self.assertFalse(task.done_marked)

    def test_linked_points_format(self):
        source = contract("- [ ] Doing\n- [ ] Done — [Check T0001 in Epic entry](../epic-entry.md#tasks)")
        task = read_progress(Path("0001-example.md"), source.replace("## Expected output", "## Expected output (Points)"))
        self.assertEqual((task.passed, task.total, task.status, task.warning), (1, 1, "Todo", ""))

    def test_conflicting_marks_are_visible_not_valid(self):
        task = read_progress(Path("0001-example.md"), contract("- [x] Doing\n- [x] Done"))
        self.assertTrue(task.done_marked)
        self.assertTrue(task.warning)
        self.assertIn("Invalid", task.status)

    def test_invalid_scenario_reports_raw_counts_with_warning(self):
        task = read_progress(Path("0001-example.md"), contract("- [ ] Doing\n- [ ] Done").replace("Then result", "And result"))
        self.assertEqual((task.passed, task.total), (1, 1))
        self.assertIn("recorded checkboxes only", task.warning)

    def test_no_scenario_checkboxes_rejected(self):
        with self.assertRaises(ValueError):
            read_progress(Path("0001-example.md"), contract("- [ ] Doing\n- [ ] Done").replace("- [x] Delivery", "Delivery"))

    def test_source_branch_exact_match(self):
        source = "# Epic: A\n\nSource branch: `refactor/alpha`\n\n## Tasks\nSource branch: other"
        self.assertTrue(matches_source_branch(source, "refactor/alpha"))
        self.assertFalse(matches_source_branch(source, "refactor/alpha-child"))
        self.assertFalse(matches_source_branch(source, "other"))
        self.assertFalse(matches_source_branch("# Epic: B", "refactor/alpha"))
        with self.assertRaises(ValueError):
            matches_source_branch("Source branch: refactor/alpha\nSource branch: other", "refactor/alpha")

    def test_snapshot_reads_only_matching_tasks(self):
        a = "docs/epic-management/2026-01-01-alpha"
        b = "docs/epic-management/2026-01-02-beta"
        entry_a, entry_b = a + "/epic-entry.md", b + "/epic-entry.md"
        task_a = a + "/sequential-prerequisites/0001-example.md"
        task_b = b + "/sequential-prerequisites/0002-unrelated.md"
        def fake_git(*args: str) -> str:
            if args[0] == "rev-parse":
                return "abc"
            if args[0] == "ls-tree":
                return "\0".join((entry_a, entry_b, task_a, task_b))
            return {
                "abc:" + entry_a: "# Epic: A\n\nSource branch: refactor/alpha\n",
                "abc:" + entry_b: "# Epic: B\n\nSource branch: refactor/beta\n",
                "abc:" + task_a: contract("- [ ] Doing\n- [ ] Done"),
            }[args[1]]
        with patch("ci_progress.git", side_effect=fake_git):
            result = snapshot("HEAD", "refactor/alpha")
            self.assertEqual([(epic.path, epic.passed) for epic in result], [(a, 1)])
            self.assertEqual(snapshot("HEAD", "epic/2026-01-01-alpha/0001-example"), [])
            self.assertEqual(snapshot("HEAD", "ci/epic-progress-report"), [])

    def test_comparison_and_svg(self):
        path = Path("0001-example.md")
        status = "- [ ] Doing\n- [ ] Done"
        now = EpicProgress("epic", "A & B", (read_progress(path, contract(status)),))
        before = EpicProgress("epic", "A & B", (read_progress(path, contract(status, False)),))
        result = markdown([now], [before], "abc", "Previous PR head", "")
        self.assertIn("+100.0 pp", result)
        self.assertIn("| +1 |", result)
        self.assertIn("A &amp; B", result)
        self.assertIn("Unavailable", markdown([now], None, "abc", "Unavailable", ""))
        ET.fromstring(svg([now], [before], "abc", "Previous PR head", ""))
        self.assertEqual(bar(0, 0, 3), "⬜⬜⬜")


if __name__ == "__main__":
    unittest.main()
