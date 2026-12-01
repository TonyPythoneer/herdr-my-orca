#!/usr/bin/env python3
import json
import os
from pathlib import Path
import subprocess
import shutil
import sys
from tempfile import TemporaryDirectory
import unittest
from typing import Any

ROOT = Path(__file__).resolve().parents[3]
SCRIPT = ROOT / "src/vite-plus/tasks/diagnostics/migrate-mod-id-config.py"
STATUSLINE = ROOT / "mods/orca-bottom-status-bar/claude-statusline.sh"
LIVE_SYNC = ROOT / "src/vite-plus/tasks/deploy/sync-refactor-live.py"
RENAMES = {
    "orca-agent-flyout": "orca-agent-launch-options",
    "orca-tab-dropdown": "orca-new-tab-menu",
    "orca-status-footer": "orca-bottom-navigation",
    "orca-status-bar": "orca-bottom-status-bar",
    "orca-float-workspace": "orca-floating-workspace",
    "orca-landing": "orca-welcome-page",
}


def run(kind: str, payload: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run([sys.executable, str(SCRIPT), kind], input=payload, text=True, capture_output=True)


class ModIdConfigMigrationTest(unittest.TestCase):
    def migrate(self, kind: str, data: dict[str, Any]) -> dict[str, Any]:
        result = run(kind, json.dumps(data))
        self.assertEqual(result.returncode, 0, result.stderr)
        return json.loads(result.stdout)

    def test_all_mod_commands_and_open_targets(self) -> None:
        original = {str(i): f"{old}.action:argument" for i, old in enumerate(RENAMES)}
        original.update({f"open-{i}": f"mod.open:{old}" for i, old in enumerate(RENAMES)})
        expected = {str(i): f"{new}.action:argument" for i, new in enumerate(RENAMES.values())}
        expected.update({f"open-{i}": f"mod.open:{new}" for i, new in enumerate(RENAMES.values())})
        self.assertEqual(self.migrate("keymap", {"global": original}), {"global": expected})

    def test_preserve_custom_bindings_and_idempotence(self) -> None:
        original = {"layout:orca": {"ctrl-alt-a": "orca-float-workspace.toggle", "custom": "send:orca-status-bar.refresh", "other": "orca-status-bar-extra.refresh", "new": "orca-bottom-status-bar.refresh", "disabled": None}, "terminal": {"unicode": "send:中文"}}
        expected = json.loads(json.dumps(original))
        expected["layout:orca"]["ctrl-alt-a"] = "orca-floating-workspace.toggle"
        migrated = self.migrate("keymap", original)
        self.assertEqual(migrated, expected)
        self.assertEqual(self.migrate("keymap", migrated), migrated)

    def test_layout_references_without_renaming_layout_ids_or_props(self) -> None:
        original = {"id": "orca-landing", "terminal_menu": "orca-agent-flyout", "children": [{"id": old, "content": {"mod": old, "props": {"mod": old}}} for old in RENAMES], "floating": [{"content": {"mod": "orca-float-workspace"}}], "content": {"pane": {"header": {"content": {"mod": "orca-status-bar"}}}}}
        expected = json.loads(json.dumps(original))
        expected["terminal_menu"] = "orca-agent-launch-options"
        for child, new in zip(expected["children"], RENAMES.values()):
            child["content"]["mod"] = new
        expected["floating"][0]["content"]["mod"] = "orca-floating-workspace"
        expected["content"]["pane"]["header"]["content"]["mod"] = "orca-bottom-status-bar"
        migrated = self.migrate("layout", original)
        self.assertEqual(migrated, expected)
        self.assertEqual(self.migrate("layout", migrated), migrated)

    def test_claude_statusline_install_path_and_other_settings(self) -> None:
        old = "sh ~/.config/herdr-app/mods/orca-bottom-status-bar/claude-statusline.sh"
        new = "sh ~/.config/herdr-app/mods/orca-bottom-status-bar/claude-statusline.sh"
        original = {"statusLine": {"type": "command", "command": old, "padding": 1}, "env": {"CUSTOM": old}}
        expected = {"statusLine": {"type": "command", "command": new, "padding": 1}, "env": {"CUSTOM": old}}
        migrated = self.migrate("claude-settings", original)
        self.assertEqual(migrated, expected)
        self.assertEqual(self.migrate("claude-settings", migrated), migrated)

    def test_custom_claude_statusline_command_is_preserved(self) -> None:
        original = {"statusLine": {"type": "command", "command": "sh ~/custom.sh && echo orca-status-bar"}}
        self.assertEqual(self.migrate("claude-settings", original), original)

    def test_statusline_refresh_compatibility(self) -> None:
        canonical = "orca-bottom-status-bar.refresh"
        legacy = "orca-status-bar.refresh"
        scenarios = (
            (False, legacy, [legacy]),
            (True, canonical, [canonical]),
            (True, legacy, [canonical, legacy]),
        )
        for installed, accepted, expected in scenarios:
            with self.subTest(installed=installed, accepted=accepted), TemporaryDirectory() as root:
                home = Path(root)
                binary = home / "herdr-app"
                binary.write_text('#!/bin/sh\nprintf "%s\\n" "$2" >> "$TEST_COMMAND_LOG"\n[ "$1" = do ] && [ "$2" = "$TEST_ACCEPTED_COMMAND" ]\n')
                binary.chmod(0o700)
                manifest = home / "mods/orca-bottom-status-bar/mod.json"
                if installed:
                    manifest.parent.mkdir(parents=True)
                    manifest.write_text("{}")
                log = home / "commands.log"
                cache = home / "cache"
                env = {**os.environ, "PATH": str(home) + os.pathsep + os.environ["PATH"], "HERDR_APP_HOME": root, "HERDR_USAGE_CACHE": str(cache), "HERDR_STATUSLINE": "echo DRAWN", "TEST_COMMAND_LOG": str(log), "TEST_ACCEPTED_COMMAND": accepted}
                payload = json.dumps({"session_id": "migration-test", "rate_limits": {"five_hour": {"used_percentage": 42, "resets_at": 1794802200}}})
                first = subprocess.run(["sh", str(STATUSLINE)], input=payload, text=True, capture_output=True, env=env)
                self.assertEqual(first.returncode, 0, first.stderr)
                self.assertEqual(first.stdout.strip(), "DRAWN")
                self.assertEqual(log.read_text().splitlines(), expected)
                self.assertEqual(json.loads((cache / "claude-statusline.json").read_text())["five_hour"]["used_percentage"], 42)
                again = subprocess.run(["sh", str(STATUSLINE)], input=payload, text=True, capture_output=True, env=env)
                self.assertEqual(again.returncode, 0, again.stderr)
                self.assertEqual(again.stdout.strip(), "DRAWN")
                self.assertEqual(log.read_text().splitlines(), expected)

    def test_live_sync_refuses_mod_removal_or_rename_before_copying(self) -> None:
        for rename in (False, True):
            with self.subTest(rename=rename), TemporaryDirectory() as root:
                home = Path(root)
                checkout = home / "repo"
                live = home / "live"
                checkout.mkdir()
                live.mkdir()

                def git(*args: str) -> str:
                    return subprocess.check_output(["git", *args], cwd=checkout, text=True).strip()

                git("init", "-q")
                git("config", "user.email", "test@example.invalid")
                git("config", "user.name", "Migration test")
                sync_path = checkout / "src/vite-plus/tasks/deploy/sync-refactor-live.py"
                sync_path.parent.mkdir(parents=True)
                shutil.copyfile(LIVE_SYNC, sync_path)
                legacy = "mods/orca-status-bar/mod.json"
                canonical = "mods/orca-bottom-status-bar/mod.json"
                independent = "mods/other/main.js"
                for relative, content in ((legacy, '{"place":"none"}'), (independent, "old")):
                    for directory in (checkout, live):
                        path = directory / relative
                        path.parent.mkdir(parents=True, exist_ok=True)
                        path.write_text(content)
                git("add", ".")
                git("commit", "-qm", "base")
                base = git("rev-parse", "HEAD")
                if rename:
                    (checkout / canonical).parent.mkdir()
                    git("mv", legacy, canonical)
                else:
                    git("rm", legacy)
                (checkout / independent).write_text("new")
                git("add", ".")
                git("commit", "-qm", "candidate")
                result = subprocess.run([sys.executable, str(sync_path), "--base", base, "--live", str(live), "--apply"], text=True, capture_output=True)
                self.assertEqual(result.returncode, 1)
                self.assertIn("requires a coordinated upgrade", result.stderr)
                self.assertEqual((live / legacy).read_text(), '{"place":"none"}')
                self.assertEqual((live / independent).read_text(), "old")
                self.assertFalse((live / canonical).exists())

    def test_invalid_input_refused_without_output(self) -> None:
        for payload in ('{"global":{"a":"old","a":"new"}}', '[]', '{"x":NaN}', '{"x":1e400}', '{'):
            with self.subTest(payload=payload):
                result = run("keymap", payload)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, "")


if __name__ == "__main__":
    unittest.main()
