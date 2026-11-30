#!/usr/bin/env python3
import json
from pathlib import Path
import subprocess
import sys
import unittest
from typing import Any

SCRIPT = Path(__file__).with_name("migrate-mod-id-config.py")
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

    def test_invalid_input_refused_without_output(self) -> None:
        for payload in ('{"global":{"a":"old","a":"new"}}', '[]', '{"x":NaN}', '{"x":1e400}', '{'):
            with self.subTest(payload=payload):
                result = run("keymap", payload)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, "")


if __name__ == "__main__":
    unittest.main()
