import assert from "node:assert/strict";
import { afterEach, it } from "vite-plus/test";
import { closePaneOrTab, focusPane, splitPane } from "../../../../src/services/panes/pane-actions";

type Host = typeof globalThis & { __herdrRun?: (...args: unknown[]) => void };
const host: Host = globalThis;
const calls: unknown[][] = [];
host.__herdrRun = (...args) => void calls.push(args);
afterEach(() => calls.splice(0));

it("focuses and splits the named pane", () => {
  focusPane("p1");
  splitPane("p1", "down");
  assert.deepEqual(calls, [
    ["pane.focus", { pane: "p1" }],
    ["pane.split", { direction: "down", pane: "p1" }],
  ]);
});

it("closes the pane when the tab has several and the tab when it has one", () => {
  closePaneOrTab("p1", "t1", 2);
  closePaneOrTab("p1", "t1", 1);
  assert.deepEqual(calls, [
    ["pane.close", { pane: "p1" }],
    ["tab.close", { id: "t1" }],
  ]);
});
