#!/usr/bin/env python3
"""Usage: coverage_comment.py <current-summary.json> [baseline-summary.json]"""

from __future__ import annotations

import json
import sys
from pathlib import Path

METRICS = [
    ("Statements", "statements"),
    ("Branches", "branches"),
    ("Functions", "functions"),
    ("Lines", "lines"),
]


def pct(value: float) -> str:
    return f"{value:.2f}%"


def signed(value: float) -> str:
    return f"{'+' if value >= 0 else ''}{value:.2f} pts"


def load_total(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))["total"]


def render(current: dict, baseline: dict | None) -> str:
    out = [
        "<!-- herdr-coverage-report -->",
        "## Coverage (informational, never fails CI)",
        "",
        "| Metric | Previous | Current | Delta |",
        "|---|---:|---:|---:|",
    ]
    for label, key in METRICS:
        now = current[key]["pct"]
        before = (baseline or {}).get(key, {}).get("pct")
        if before is None:
            out.append(f"| {label} | no baseline | {pct(now)} | — |")
        else:
            out.append(f"| {label} | {pct(before)} | {pct(now)} | {signed(now - before)} |")
    out += [
        "",
        "Previous: latest successful `main` run (`coverage-summary` artifact)."
        if baseline
        else "No baseline: no successful `main` run with a `coverage-summary` artifact was found.",
    ]
    return "\n".join(out) + "\n"


def main(argv: list[str]) -> None:
    current_path = Path(argv[0])
    baseline_path = Path(argv[1]) if len(argv) > 1 and argv[1] else None
    baseline = (
        load_total(baseline_path)
        if baseline_path is not None and baseline_path.exists()
        else None
    )
    sys.stdout.write(render(load_total(current_path), baseline))


if __name__ == "__main__":
    main(sys.argv[1:])
