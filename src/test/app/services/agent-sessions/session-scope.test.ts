import assert from "node:assert/strict";
import { test } from "vite-plus/test";

import {
  SCOPE,
  effectiveScopeOf,
  resolveProjectScope,
  scopedHistory,
  searchedHistory,
} from "@/app/services/agent/session-scope";
import { liveAgents } from "@/app/services/agent/live-agent-discovery";

const globals = globalThis as typeof globalThis & {
  __herdrShared?: (key: string) => unknown;
};

const session = (path: string, cwd: string | null, title = "t") =>
  ({ id: path, path, cwd, title, model: null }) as never;

test("an unavailable scope falls back to project and then all", () => {
  assert.equal(effectiveScopeOf(SCOPE.workspace, false, true), SCOPE.project);
  assert.equal(effectiveScopeOf(SCOPE.workspace, false, false), SCOPE.all);
  assert.equal(effectiveScopeOf(SCOPE.project, true, false), SCOPE.all);
  assert.equal(effectiveScopeOf(SCOPE.workspace, true, true), SCOPE.workspace);
});

test("live agents are scoped by workspace address and history by working folder", () => {
  const agents = [
    { address: "a", space: "s1" },
    { address: "b", space: "s2" },
  ] as never;
  const space = { id: "s1", folder: "/repo" } as never;
  assert.deepEqual(
    liveAgents(agents, SCOPE.workspace, space, [space], () => false).map((a) => a.address),
    ["a"],
  );
  const history = [session("p1", "/repo/x"), session("p2", "/other")];
  assert.deepEqual(
    scopedHistory(history, SCOPE.workspace, space, null).map((s) => s.path),
    ["p1"],
  );
  assert.equal(scopedHistory(history, SCOPE.all, space, null).length, 2);
});

test("history search matches title, folder and model case-insensitively on a lowered query", () => {
  const history = [session("p1", "/repo", "Fix Bug"), session("p2", "/other", "Docs")];
  assert.deepEqual(
    searchedHistory(history, "bug").map((s) => s.path),
    ["p1"],
  );
  assert.equal(searchedHistory(history, "").length, 2);
});

test("a missing active space has no project scope", () => {
  const scope = resolveProjectScope(undefined, []);
  assert.equal(scope.projectFolder, null);
  assert.deepEqual([...scope.projectPaths], []);
  assert.equal(scope.isSameProject({ id: "s1", folder: "/repo" } as never), false);
});

test("a project scope groups worktrees of the same repository", () => {
  const cache = {
    '["m1","/repo"]': { repo: "github.com/o/r", top: "/repo", worktrees: [{ path: "/repo/wt1" }] },
    '["m1","/repo/wt1"]': { repo: "github.com/o/r", top: "/repo", worktrees: [] },
    '["m2","/elsewhere"]': null,
  };
  globals.__herdrShared = (key: string) => (key === "projects.git-scope.v1" ? cache : undefined);
  try {
    const space = { id: "s1", machine: "m1", folder: "/repo" } as never;
    const sibling = { id: "s2", machine: "m1", folder: "/repo/wt1" } as never;
    const foreign = { id: "s3", machine: "m2", folder: "/elsewhere" } as never;
    const scope = resolveProjectScope(space, [space, sibling, foreign]);
    assert.equal(scope.projectFolder, "/repo");
    assert.deepEqual([...scope.projectPaths].sort(), ["/repo", "/repo/wt1"]);
    assert.equal(scope.isSameProject(sibling), true);
    assert.equal(scope.isSameProject(foreign), false);

    const history = [session("p1", "/repo/wt1/x"), session("p2", "/other"), session("p3", null)];
    assert.deepEqual(
      scopedHistory(history, SCOPE.project, space, scope.projectPaths).map((s) => s.path),
      ["p1"],
    );
    assert.equal(scopedHistory(history, SCOPE.project, space, null).length, 3);
  } finally {
    delete globals.__herdrShared;
  }
});
