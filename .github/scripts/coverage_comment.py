#!/usr/bin/env python3
"""Usage: coverage_comment.py <current-summary.json> <baseline-summary.json> --base-sha SHA --head-sha SHA"""

from __future__ import annotations

import argparse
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
    if round(value, 2) == 0:
        return "0.00 pts"
    return f"{'+' if value > 0 else ''}{value:.2f} pts"


def load_total(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))["total"]


def render(current: dict, baseline: dict | None, base_sha: str, head_sha: str) -> str:
    out = [
        "<!-- herdr-coverage-report -->",
        "## Coverage (informational, never fails CI)",
        "",
        "| Metric | Base | Head | Delta |",
        "|---|---:|---:|---:|",
    ]
    for label, key in METRICS:
        now = current[key]["pct"]
        before = (baseline or {}).get(key, {}).get("pct")
        if before is None:
            out.append(f"| {label} | N/A | {pct(now)} | N/A |")
        else:
            out.append(f"| {label} | {pct(before)} | {pct(now)} | {signed(now - before)} |")
    out += ["", f"Base commit: `{base_sha}`. Head commit: `{head_sha}`."]
    if baseline is None:
        out.append(
            "No baseline: the base commit has no coverage artifact and could not be measured. "
            "Deltas are N/A."
        )
    return "\n".join(out) + "\n"


def main(argv: list[str]) -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("current", type=Path)
    parser.add_argument("baseline", type=Path)
    parser.add_argument("--base-sha", required=True)
    parser.add_argument("--head-sha", required=True)
    args = parser.parse_args(argv)
    baseline = load_total(args.baseline) if args.baseline.exists() else None
    sys.stdout.write(
        render(load_total(args.current), baseline, args.base_sha, args.head_sha)
    )


if __name__ == "__main__":
    main(sys.argv[1:])
