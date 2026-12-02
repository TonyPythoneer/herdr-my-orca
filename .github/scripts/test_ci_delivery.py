from __future__ import annotations

import contextlib
import hashlib
import io
import json
import tempfile
import unittest
from pathlib import Path

import ci_delivery

HEAD = "a" * 40
REPO = "owner/repo"


def write_artifact(directory: Path, *, zip_bytes: bytes = b"zip", schema: int = 1, head: str = HEAD) -> None:
    digest = hashlib.sha256(b"zip").hexdigest()
    (directory / "herdr-my-orca.zip").write_bytes(zip_bytes)
    (directory / "herdr-my-orca.zip.sha256").write_text(f"{digest}  herdr-my-orca.zip\n")
    (directory / "manifest.json").write_text(
        json.dumps({"schema": schema, "pr_head_sha": head, "commit": head, "zip_sha256": digest})
    )


def run(run_id: int, status: str, conclusion: str | None = None) -> dict:
    return {"databaseId": run_id, "headSha": HEAD, "status": status, "conclusion": conclusion}


class FakeClock:
    def __init__(self) -> None:
        self.now = 0.0
        self.sleeps: list[float] = []

    def clock(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.sleeps.append(seconds)
        self.now += seconds


class VerifyTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_accepts_matching_artifact(self) -> None:
        write_artifact(self.dir)
        ci_delivery.verify(self.dir, HEAD)

    def test_rejects_tampered_zip(self) -> None:
        write_artifact(self.dir, zip_bytes=b"tampered")
        with self.assertRaises(SystemExit):
            ci_delivery.verify(self.dir, HEAD)

    def test_rejects_other_head(self) -> None:
        write_artifact(self.dir)
        with self.assertRaises(SystemExit):
            ci_delivery.verify(self.dir, "b" * 40)

    def test_rejects_unknown_schema(self) -> None:
        write_artifact(self.dir, schema=2)
        with self.assertRaises(SystemExit):
            ci_delivery.verify(self.dir, HEAD)


class FetchTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.clock = FakeClock()
        self.downloads: list[int] = []

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def download(self, repo: str, run_id: int, head: str, directory: Path) -> None:
        self.downloads.append(run_id)
        write_artifact(directory)

    def fetch(self, runs: list[dict | None]) -> None:
        remaining = list(runs)

        def list_runs(repo: str, head: str) -> dict | None:
            return remaining.pop(0) if len(remaining) > 1 else remaining[0]

        with contextlib.redirect_stdout(io.StringIO()):
            ci_delivery.fetch(
                self.dir,
                HEAD,
                REPO,
                list_runs=list_runs,
                download=self.download,
                sleep=self.clock.sleep,
                clock=self.clock.clock,
            )

    def test_waits_through_in_progress_runs_then_downloads_the_successful_one(self) -> None:
        self.fetch([None, run(7, "in_progress"), run(7, "completed", "success")])
        self.assertEqual(self.downloads, [7])
        self.assertEqual(self.clock.sleeps, [ci_delivery.POLL_SECONDS, ci_delivery.POLL_SECONDS])

    def test_fails_without_download_when_the_run_concluded_unsuccessfully(self) -> None:
        with self.assertRaises(SystemExit):
            self.fetch([run(9, "completed", "failure")])
        self.assertEqual(self.downloads, [])
        self.assertEqual(self.clock.sleeps, [])

    def test_times_out_after_the_deadline_without_a_completed_run(self) -> None:
        with self.assertRaises(SystemExit):
            self.fetch([None])
        self.assertEqual(self.downloads, [])
        self.assertEqual(len(self.clock.sleeps), ci_delivery.DEADLINE_SECONDS // ci_delivery.POLL_SECONDS)
        self.assertEqual(self.clock.now, ci_delivery.DEADLINE_SECONDS)


if __name__ == "__main__":
    unittest.main()
