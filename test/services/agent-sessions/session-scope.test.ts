import assert from "node:assert/strict";
import { test, vi } from "vite-plus/test";

const host = vi.hoisted(() => ({ agents: [] as Array<{ address: string; space: string }> }));
vi.mock("herdr", () => ({ agents: () => host.agents }));

import {
  SCOPE,
  effectiveScopeOf,
  liveAgents,
  scopedHistory,
  searchedHistory,
} from "../../../src/services/agent-sessions/session-scope.js";

const session = (path: string, cwd: string | null, title = "t") =>
  ({ id: path, path, cwd, title, model: null }) as never;

test("an unavailable scope falls back to project and then all", () => {
  assert.equal(effectiveScopeOf(SCOPE.workspace, false, true), SCOPE.project);
  assert.equal(effectiveScopeOf(SCOPE.workspace, false, false), SCOPE.all);
  assert.equal(effectiveScopeOf(SCOPE.project, true, false), SCOPE.all);
  assert.equal(effectiveScopeOf(SCOPE.workspace, true, true), SCOPE.workspace);
});

test("live agents are scoped by workspace address and history by working folder", () => {
  host.agents = [
    { address: "a", space: "s1" },
    { address: "b", space: "s2" },
  ];
  const space = { id: "s1", folder: "/repo" } as never;
  assert.deepEqual(
    liveAgents(SCOPE.workspace, space, [space], false, () => false).map((a) => a.address),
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
