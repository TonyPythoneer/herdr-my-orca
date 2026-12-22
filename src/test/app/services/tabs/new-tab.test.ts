import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { newTabArgs, openNewTabInActiveSpace } from "@/app/services/tabs/new-tab";

const herdr = vi.hoisted(() => ({
  calls: [] as unknown[][],
  spaces: [] as unknown[],
  focus: null as unknown,
}));
vi.mock("@/test/stubs/herdr.ts", () => ({
  run: (...call: unknown[]) => herdr.calls.push(call),
  spaces: () => herdr.spaces,
  focused: () => herdr.focus,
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
  herdr.focus = null;
  openNewTabInActiveSpace();
  assert.deepEqual(herdr.calls, expected);
});

test("a new terminal uses the active workspace path and ignores the focused pane's directory", () => {
  herdr.calls = [];
  herdr.spaces = [
    { id: "s1", active: true, folder: "/repo/worktree", tabs: [{}, {}] },
    { id: "s2", active: false, folder: "/other", tabs: [{}] },
  ];
  herdr.focus = { space: "s2", cwd: "/repo/worktree/src" };
  openNewTabInActiveSpace();
  assert.deepEqual(herdr.calls, [
    ["tab.new", { space: "s1", folder: "/repo/worktree" }],
    ["tab.move", { index: 3 }],
  ]);
});
