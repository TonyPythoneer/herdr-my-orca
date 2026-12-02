#!/usr/bin/env python3
"""Usage: ci_delivery.py fetch|verify <dir>   (requires HEAD_SHA; fetch also needs GH_TOKEN and REPO)"""

from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
import time
from pathlib import Path
from typing import Callable

ARTIFACT_ZIP = "herdr-my-orca.zip"
CHECKSUM_FILE = "herdr-my-orca.zip.sha256"
DEADLINE_SECONDS = 3600
POLL_SECONDS = 30


def fail(message: str) -> None:
    print(f"::error::{message}")
    sys.exit(1)


def require_env(*names: str) -> dict[str, str]:
    values = {}
    for name in names:
        value = os.environ.get(name)
        if not value:
            sys.exit(f"{name} is required")
        values[name] = value
    return values


def verify(directory: Path, head: str) -> None:
    expected_digest, expected_name = (directory / CHECKSUM_FILE).read_text().split()[:2]
    if expected_name != ARTIFACT_ZIP:
        sys.exit(f"checksum file names {expected_name!r}, expected {ARTIFACT_ZIP!r}")
    digest = hashlib.sha256((directory / ARTIFACT_ZIP).read_bytes()).hexdigest()
    if digest != expected_digest:
        sys.exit(f"{ARTIFACT_ZIP}: checksum mismatch")

    manifest = json.loads((directory / "manifest.json").read_text())
    if manifest["schema"] != 1:
        sys.exit(f"unsupported manifest schema: {manifest}")
    if manifest["pr_head_sha"] != head:
        sys.exit(f"manifest pr_head_sha {manifest['pr_head_sha']} != {head}")
    if manifest["commit"] != head:
        sys.exit(f"manifest commit {manifest['commit']} != {head}")
    if manifest["zip_sha256"] != digest:
        sys.exit("zip digest does not match manifest")
    print(f"verified commit {head}, zip sha256 {digest}")


def latest_run(repo: str, head: str) -> dict | None:
    listing = subprocess.run(
        [
            "gh", "run", "list", "--repo", repo, "--workflow", "ci.yml",
            "--event", "pull_request", "--limit", "100",
            "--json", "databaseId,headSha,status,conclusion",
        ],
        check=True,
        capture_output=True,
        text=True,
    ).stdout
    matches = [run for run in json.loads(listing) if run["headSha"] == head]
    return matches[0] if matches else None


def download_artifact(repo: str, run_id: int, head: str, directory: Path) -> None:
    subprocess.run(
        [
            "gh", "run", "download", str(run_id), "--repo", repo,
            "-n", f"herdr-delivery-{head}", "-D", str(directory),
        ],
        check=True,
    )


def wait_for_successful_run(
    repo: str,
    head: str,
    list_runs: Callable[[str, str], dict | None],
    sleep: Callable[[float], None],
    clock: Callable[[], float],
) -> int:
    deadline = clock() + DEADLINE_SECONDS
    while True:
        run = list_runs(repo, head)
        run_id = run["databaseId"] if run else None
        status = run["status"] if run else None
        if status == "completed":
            conclusion = run.get("conclusion") or ""
            if conclusion != "success":
                fail(f"CI run {run_id} concluded '{conclusion}' for {head}")
            return run_id
        if clock() >= deadline:
            fail(f"no completed CI run for {head} within 60 minutes")
        print(f"waiting for CI on {head} (run={run_id or 'none'}, status={status or 'none'})", flush=True)
        sleep(POLL_SECONDS)


def fetch(
    directory: Path,
    head: str,
    repo: str,
    *,
    list_runs: Callable[[str, str], dict | None] = latest_run,
    download: Callable[[str, int, str, Path], None] = download_artifact,
    sleep: Callable[[float], None] = time.sleep,
    clock: Callable[[], float] = time.monotonic,
) -> None:
    run_id = wait_for_successful_run(repo, head, list_runs, sleep, clock)
    download(repo, run_id, head, directory)
    verify(directory, head)


def main(argv: list[str]) -> None:
    if len(argv) != 2 or argv[0] not in ("fetch", "verify"):
        sys.exit("usage: ci_delivery.py fetch|verify <dir>")
    mode, directory = argv[0], Path(argv[1])
    head = require_env("HEAD_SHA")["HEAD_SHA"]
    if mode == "verify":
        verify(directory, head)
    else:
        fetch(directory, head, require_env("GH_TOKEN", "REPO")["REPO"])


if __name__ == "__main__":
    main(sys.argv[1:])
