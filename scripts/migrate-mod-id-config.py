#!/usr/bin/env python3
import argparse
from copy import deepcopy
import json
import sys
from typing import Any

MOD_ID_MIGRATION = {
    "orca-agent-flyout": "orca-agent-launch-options",
    "orca-tab-dropdown": "orca-new-tab-menu",
    "orca-status-footer": "orca-bottom-navigation",
    "orca-status-bar": "orca-bottom-status-bar",
    "orca-float-workspace": "orca-floating-workspace",
    "orca-landing": "orca-welcome-page",
}


def migrate_command(command: str) -> str:
    owner, separator, action = command.partition(".")
    if separator and action and owner in MOD_ID_MIGRATION:
        return MOD_ID_MIGRATION[owner] + separator + action
    prefix = "mod.open:"
    if command.startswith(prefix):
        mod_id = command[len(prefix):]
        return prefix + MOD_ID_MIGRATION.get(mod_id, mod_id)
    return command


def migrate_keymap(keymap: dict[str, Any]) -> dict[str, Any]:
    result = deepcopy(keymap)
    for bindings in result.values():
        if isinstance(bindings, dict):
            for key, action in bindings.items():
                if isinstance(action, str):
                    bindings[key] = migrate_command(action)
    return result


def migrate_layout(layout: dict[str, Any]) -> dict[str, Any]:
    result = deepcopy(layout)

    def migrate_reference(node: dict[str, Any], key: str) -> None:
        value = node.get(key)
        if isinstance(value, str) and value in MOD_ID_MIGRATION:
            node[key] = MOD_ID_MIGRATION[value]

    def visit(node: Any) -> None:
        if not isinstance(node, dict):
            return
        migrate_reference(node, "terminal_menu")
        content = node.get("content")
        if isinstance(content, dict):
            migrate_reference(content, "mod")
            pane = content.get("pane")
            if isinstance(pane, dict):
                visit(pane.get("header"))
        for key in ("children", "floating"):
            children = node.get(key)
            if isinstance(children, list):
                for child in children:
                    visit(child)

    visit(result)
    return result


def migrate_claude_settings(settings: dict[str, Any]) -> dict[str, Any]:
    result = deepcopy(settings)
    status_line = result.get("statusLine")
    if not isinstance(status_line, dict):
        return result
    command = status_line.get("command")
    if not isinstance(command, str):
        return result
    old_path = "~/.config/herdr-app/mods/orca-status-bar/claude-statusline.sh"
    if command == f"sh {old_path}":
        status_line["command"] = f"sh {old_path.replace('orca-status-bar', MOD_ID_MIGRATION['orca-status-bar'])}"
    return result


def unique_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate JSON key: {key}")
        result[key] = value
    return result


def reject_constant(value: str) -> None:
    raise ValueError(f"invalid JSON constant: {value}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Stage Mod ID migration from JSON stdin to stdout; never modify installed files.")
    parser.add_argument("kind", choices=("keymap", "layout", "claude-settings"))
    args = parser.parse_args()
    try:
        data = json.load(sys.stdin, object_pairs_hook=unique_object, parse_constant=reject_constant)
        if not isinstance(data, dict):
            raise ValueError("expected a JSON object")
        migrations = {"keymap": migrate_keymap, "layout": migrate_layout, "claude-settings": migrate_claude_settings}
        migrated = migrations[args.kind](data)
        output = json.dumps(migrated, indent=2, ensure_ascii=False, allow_nan=False)
        sys.stdout.write(output + "\n")
        return 0
    except (ValueError, OSError) as error:
        print(f"migration refused: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
