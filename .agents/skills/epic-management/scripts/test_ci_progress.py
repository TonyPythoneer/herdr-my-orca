import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

from ci_progress import EpicProgress, bar, markdown, read_progress, svg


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

    def test_conflicting_marks_are_visible_not_valid(self):
        task = read_progress(Path("0001-example.md"), contract("- [x] Doing\n- [x] Done"))
        self.assertTrue(task.done_marked)
        self.assertTrue(task.warning)
        self.assertIn("Invalid", task.status)

    def test_invalid_scenario_rejected(self):
        with self.assertRaises(ValueError):
            read_progress(Path("0001-example.md"), contract("- [ ] Doing\n- [ ] Done").replace("Then result", "And result"))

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
