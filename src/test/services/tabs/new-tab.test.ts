import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { newTabArgs, openNewTabInActiveSpace } from "../../../services/tabs/new-tab.js";

const herdr = vi.hoisted(() => ({ calls: [] as unknown[][], spaces: [] as unknown[] }));
vi.mock("../../stubs/herdr.ts", () => ({
  run: (...call: unknown[]) => herdr.calls.push(call),
  spaces: () => herdr.spaces,
}));

test("a space with a folder pins the tab to it", () => {
  assert.deepEqual(newTabArgs({ id: "s1", folder: "/repo/wt" }), {
    space: "s1",
    folder: "/repo/wt",
  });
});

test("a space with no folder keeps the host default", () => {
  assert.deepEqual(newTabArgs({ id: "s1", folder: "" }), { space: "s1" });
  assert.deepEqual(newTabArgs({ id: "s1" }), { space: "s1" });
});

test("no shown space gives no arguments", () => {
  assert.deepEqual(newTabArgs(undefined), {});
  assert.deepEqual(newTabArgs(null), {});
  assert.deepEqual(newTabArgs({ folder: "/repo/wt" }), {});
});

test.each([
  [
    "a shown space with two tabs",
    [{ id: "s1", active: true, folder: "/wt", tabs: [{}, {}] }],
    [
      ["tab.new", { space: "s1", folder: "/wt" }],
      ["tab.move", { index: 3 }],
    ],
  ],
  ["only an inactive space", [{ id: "s2", active: false, tabs: [{}] }], [["tab.new", {}]]],
])("a new terminal goes last in %s", (_name, spaces, expected) => {
  herdr.calls = [];
  herdr.spaces = spaces;
  openNewTabInActiveSpace();
  assert.deepEqual(herdr.calls, expected);
});
