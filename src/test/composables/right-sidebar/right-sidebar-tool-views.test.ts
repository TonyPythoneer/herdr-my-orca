import { APP_PREFIX } from "../../../config/definitions/app.js";
import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  layoutChildForView,
  viewCommands,
  viewForLayoutChild,
} from "../../../../src/composables/right-sidebar/right-sidebar-tool-views.ts";

test("host panel values map to distinct canonical layout children and back", () => {
  const hostViews = [
    "files",
    "agents",
    "workspaces",
    "pr-checks-tab",
    "changes",
    "checks",
    "ports",
  ];
  const layoutChildren = [
    "right-sidebar-explorer",
    "right-sidebar-agent-sessions",
    "right-sidebar-attached-worktrees",
    "right-sidebar-pr-checks",
    "right-sidebar-source-control",
    "right-sidebar-checks",
    "right-sidebar-ports",
  ];
  for (const [index, view] of hostViews.entries()) {
    const child = layoutChildren[index];
    assert.equal(layoutChildForView(view), child);
    assert.equal(viewForLayoutChild(child), view);
  }
  assert.equal(new Set(layoutChildren).size, layoutChildren.length);
});

test("revealing each routed panel shows it and selects the canonical child", () => {
  for (const [view, child] of [
    ["files", "right-sidebar-explorer"],
    ["changes", "right-sidebar-source-control"],
    ["ports", "right-sidebar-ports"],
  ]) {
    assert.deepEqual(viewCommands(view), [
      { name: "layout.show", args: { id: "right-sidebar" } },
      { name: "layout.select", args: { stack: "right-sidebar-content", child } },
    ]);
  }
});

test("search reveals Explorer and forwards its search command", () => {
  assert.deepEqual(viewCommands("search"), [
    { name: "layout.show", args: { id: "right-sidebar" } },
    {
      name: "layout.select",
      args: { stack: "right-sidebar-content", child: "right-sidebar-explorer" },
    },
    { name: `${APP_PREFIX}-files.search` },
  ]);
});

test("unknown views produce no commands", () => {
  assert.equal(viewCommands("agents"), null);
  assert.equal(viewCommands(""), null);
  assert.equal(viewForLayoutChild("files"), null);
});
