import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import Files from "@/ui/regions/right-sidebar/file-explorer/native-file-explorer";

const WORKSPACE_KEY = '{"cwd":"/repo","on":null,"space":"s1"}';
const OTHER = { cwd: "/other", on: null, key: "other" };
const WORKSPACE = { cwd: "/repo", on: null, key: WORKSPACE_KEY };

function context() {
  return { spawn() {}, notify() {} } as never;
}

function explorer(overrides: Partial<Files> = {}): Files {
  return Object.assign(new Files(), {
    saved: new Map(),
    drafts: new Map(),
    doc: null,
    folders: new Set<string>(),
    file: null,
    propFile: null,
    context: { key: WORKSPACE_KEY, cwd: "/repo", on: null },
    root: "/repo",
    on: null,
    watched: null,
    folderWatch: null,
    watchGeneration: 0,
    closed: false,
    ...overrides,
  });
}

test("switching away saves the outgoing folders and file for that workspace", () => {
  const view = explorer({ file: "a.ts", folders: new Set(["src"]) });
  view.switchWorkspace(OTHER, context());
  assert.deepEqual(view.saved.get(WORKSPACE_KEY), { folders: new Set(["src"]), file: "a.ts" });
  assert.equal(view.root, "/other");
  assert.equal(view.context?.key, "other");
  assert.equal(view.file, null);
  assert.equal(view.folders.size, 0);
});

test("switching back restores the saved folders and reopens the saved file", () => {
  const view = explorer({ file: "a.ts", folders: new Set(["src"]) });
  view.switchWorkspace(OTHER, context());
  view.switchWorkspace(WORKSPACE, context());
  assert.equal(view.root, "/repo");
  assert.equal(view.folders.has("src"), true);
  assert.equal(view.file, "a.ts");
});

test("a pending prop file wins over the saved file and is consumed", () => {
  const view = explorer({ file: "a.ts", folders: new Set(["src"]) });
  view.switchWorkspace(OTHER, context());
  view.switchWorkspace(WORKSPACE, context());
  view.propFile = "b.ts";
  view.switchWorkspace(WORKSPACE, context());
  assert.equal(view.file, "b.ts");
  assert.equal(view.propFile, null);
});
