import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  defaultVisibleTool,
  visibleTools,
} from "../../../../src/composables/right-sidebar/right-sidebar-tool-gating.ts";

const ITEMS = [
  { id: "files" },
  { id: "agents" },
  { id: "workspaces", gating: "folderOnly" },
  { id: "pr-checks-tab", gating: "folderOnly" },
  { id: "changes", gating: "gitOnly" },
  { id: "checks", gating: "gitOnly" },
  { id: "ports", gating: "sshOnly" },
];

test("git workspace shows source-control items only", () => {
  assert.deepEqual(
    visibleTools(ITEMS, { isFolder: false, onSshHost: false }).map(({ id }) => id),
    ["files", "agents", "changes", "checks"],
  );
});

test("folder workspace shows attached-worktrees and PR checks only", () => {
  assert.deepEqual(
    visibleTools(ITEMS, { isFolder: true, onSshHost: false }).map(({ id }) => id),
    ["files", "agents", "workspaces", "pr-checks-tab"],
  );
});

test("SSH host adds ports on top of the git set", () => {
  assert.deepEqual(
    visibleTools(ITEMS, { isFolder: false, onSshHost: true }).map(({ id }) => id),
    ["files", "agents", "changes", "checks", "ports"],
  );
});

test("default keeps visible selection, resets hidden selection, and handles no tools", () => {
  const visible = visibleTools(ITEMS, { isFolder: false, onSshHost: false });
  assert.equal(defaultVisibleTool(visible, "changes"), "changes");
  assert.equal(defaultVisibleTool(visible, "workspaces"), "files");
  assert.equal(defaultVisibleTool([], "changes"), null);
});

test("unknown gates remain visible", () => {
  assert.deepEqual(
    visibleTools([{ id: "a" }, { id: "b", gating: "toString" }], {
      isFolder: true,
      onSshHost: false,
    }).map(({ id }) => id),
    ["a", "b"],
  );
});
