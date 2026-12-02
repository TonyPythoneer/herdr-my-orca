from __future__ import annotations

import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path

import coverage_comment

BASE = "b" * 40
HEAD = "h" * 40


def summary(statements: float, branches: float = 50.0, functions: float = 60.0, lines: float = 70.0) -> dict:
    return {
        "total": {
            "statements": {"pct": statements},
            "branches": {"pct": branches},
            "functions": {"pct": functions},
            "lines": {"pct": lines},
        }
    }


class RenderTest(unittest.TestCase):
    def test_reports_delta_against_the_base_commit(self) -> None:
        text = coverage_comment.render(summary(81.0)["total"], summary(80.0)["total"], BASE, HEAD)
        self.assertIn("| Statements | 80.00% | 81.00% | +1.00 pts |", text)

    def test_identical_totals_show_zero_delta(self) -> None:
        totals = summary(80.0)["total"]
        text = coverage_comment.render(totals, totals, BASE, HEAD)
        self.assertIn("| Lines | 70.00% | 70.00% | 0.00 pts |", text)

    def test_missing_baseline_renders_na(self) -> None:
        text = coverage_comment.render(summary(80.0)["total"], None, BASE, HEAD)
        self.assertIn("| Statements | N/A | 80.00% | N/A |", text)
        self.assertIn("could not be measured", text)

    def test_footer_names_both_commits(self) -> None:
        text = coverage_comment.render(summary(80.0)["total"], summary(80.0)["total"], BASE, HEAD)
        self.assertIn(f"Base commit: `{BASE}`. Head commit: `{HEAD}`.", text)

    def test_never_mentions_a_main_branch_baseline(self) -> None:
        text = coverage_comment.render(summary(80.0)["total"], None, BASE, HEAD)
        self.assertNotIn("main", text)


class MainTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.current = self.dir / "current.json"
        self.current.write_text(json.dumps(summary(80.0)))

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def run_main(self, baseline: Path) -> str:
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            coverage_comment.main(
                [str(self.current), str(baseline), "--base-sha", BASE, "--head-sha", HEAD]
            )
        return out.getvalue()

    def test_absent_baseline_file_is_not_borrowed_from_elsewhere(self) -> None:
        text = self.run_main(self.dir / "absent.json")
        self.assertIn("| Lines | N/A | 70.00% | N/A |", text)

    def test_present_baseline_file_is_compared(self) -> None:
        baseline = self.dir / "baseline.json"
        baseline.write_text(json.dumps(summary(75.0)))
        text = self.run_main(baseline)
        self.assertIn("| Statements | 75.00% | 80.00% | +5.00 pts |", text)


if __name__ == "__main__":
    unittest.main()
