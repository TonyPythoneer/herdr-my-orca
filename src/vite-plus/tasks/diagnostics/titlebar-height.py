#!/usr/bin/env python3
"""The one place the titlebar row height is configured for the Orca layouts.

Herdr layouts have no variables, so edit TITLEBAR_HEIGHT and run this script: it writes the
nodes the layout builds its titlebar row from. `orca` has tabs (the one header
over the sidebar and the work column) and right-sidebar-header (right panel header). `orca-header` reads the
`tabs` node for its drop geometry, so nothing else holds the number.

Usage: vpx src/vite-plus/tasks/diagnostics/titlebar-height.py [--check] [--root DIR] [--write-live]
  --check       exits nonzero on a mismatch, writes nothing
  --root DIR    reads and writes the single layout in DIR/layouts/ (default: this repo's dist, from vp run deploy)
  --write-live  also writes ~/.config/herdr-app/layouts/ with the same file name (off by default: syncing a
                running app is a separate, per-file step; see the dev-sync skill)
"""
import glob, json, os, sys
from pathlib import Path

TITLEBAR_HEIGHT = 32
TRAFFIC_LIGHTS = [12, TITLEBAR_HEIGHT // 2 - 8]
# shortcut: measured on screen, right-sidebar-header's bottom border lands 1 unit below the tab strip's at
# equal px (32 and 40 both); cause unknown, re-measure after a Herdr update.
PANEL_HEAD_OFFSET = -1
ROW = {"header-tab-bar": 0, "right-sidebar-header": PANEL_HEAD_OFFSET}
# Header-like rows this script does not control, shown so a mismatch is easy to spot.
OTHER = {"bottom-navigation": "layout node", "terminals pane header": "layout `header.height`",
         "files toolbar": "orca-files h(32)", "bottom-bar": "layout node"}


def walk(n):
    yield n
    for c in n.get("children", []):
        yield from walk(c)


def targets(root):
    layouts = sorted(glob.glob(os.path.join(root, "layouts", "*.json")))
    if len(layouts) != 1:
        sys.exit(f"titlebar-height: expected exactly one layout in {root}/layouts, found {len(layouts)}")
    found = [layouts[0]]
    if "--write-live" in sys.argv:
        found.append(os.path.expanduser(f"~/.config/herdr-app/layouts/{os.path.basename(layouts[0])}"))
    return found


def check(f, row):
    d = json.load(open(f))
    nodes = [n for n in walk(d) if n.get("id") in row]
    assert len(nodes) == len(row), f"{f}: missing one of {list(row)}"
    expected = {n["id"]: TITLEBAR_HEIGHT + row[n["id"]] for n in nodes}
    actual = {n["id"]: n["size"]["px"] for n in nodes}
    mismatch = actual != expected or d.get("titlebar") != "none" or d.get("traffic_lights") != TRAFFIC_LIGHTS
    return d, nodes, actual, mismatch


def main():
    root = str(Path(__file__).resolve().parents[4] / "dist")
    if "--root" in sys.argv:
        if sys.argv.index("--root") + 1 >= len(sys.argv):
            sys.exit(__doc__)
        root = os.path.abspath(sys.argv[sys.argv.index("--root") + 1])
    if not os.path.isdir(os.path.join(root, "layouts")):
        sys.exit(f"titlebar-height: missing {root}/layouts; run vp run deploy first")
    bad = False
    for f in targets(root):
        d, nodes, actual, mismatch = check(f, ROW)
        bad |= mismatch
        if "--check" not in sys.argv:
            for n in nodes:
                n["size"] = {"px": TITLEBAR_HEIGHT + ROW[n["id"]]}
            d["titlebar"] = "none"
            d["traffic_lights"] = TRAFFIC_LIGHTS
            json.dump(d, open(f, "w"), indent=2, ensure_ascii=False)
            open(f, "a").write("\n")
        print(f, actual, "mismatch" if mismatch else "ok")
    print("not controlled:", ", ".join(f"{k} ({v})" for k, v in OTHER.items()))
    if "--check" in sys.argv and bad:
        sys.exit(1)


if __name__ == "__main__":
    main()
