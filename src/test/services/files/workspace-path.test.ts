import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import { hasUnsafePart, sameWorkspace } from "../../../../src/services/files/workspace-path";

it("hasUnsafePart rejects empty, dot and parent segments", () => {
  assert.equal(hasUnsafePart("a/b/c.ts"), false);
  for (const bad of ["", "/a", "a//b", "a/./b", "../a", "a/.."])
    assert.equal(hasUnsafePart(bad), true, bad);
});

it("sameWorkspace compares cwd, host and space exactly", () => {
  const target = { cwd: "/repo", on: "host", space: "s1" };
  assert.equal(sameWorkspace(target, { cwd: "/repo", on: "host", space: "s1" }), true);
  assert.equal(sameWorkspace(target, { cwd: "/repo", on: "other", space: "s1" }), false);
  assert.equal(sameWorkspace(target, { cwd: "/repo", on: "host", space: "s2" }), false);
  assert.equal(sameWorkspace(target, undefined), false);
});
