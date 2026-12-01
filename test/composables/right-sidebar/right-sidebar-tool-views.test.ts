import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { viewCommands } from "../../../src/composables/right-sidebar/right-sidebar-tool-views.ts";

test("revealing each panel view shows the panel and selects its child", () => {
  for (const [view, child] of [
    ["files", "files"],
    ["changes", "changes"],
    ["ports", "ports"],
  ]) {
    assert.deepEqual(viewCommands(view), [
      { name: "layout.show", args: { id: "right-sidebar" } },
      { name: "layout.select", args: { stack: "right-sidebar-body", child } },
    ]);
  }
});

test("search reveals Explorer and forwards its search command", () => {
  assert.deepEqual(viewCommands("search"), [
    { name: "layout.show", args: { id: "right-sidebar" } },
    { name: "layout.select", args: { stack: "right-sidebar-body", child: "files" } },
    { name: "orca-files.search" },
  ]);
});

test("unknown views produce no commands", () => {
  assert.equal(viewCommands("agents"), null);
  assert.equal(viewCommands(""), null);
});
