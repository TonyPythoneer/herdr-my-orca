import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import { mutateFile } from "../../../apis/system/files/file-mutation.js";
import { deleteTarget } from "../../../apis/system/files/delete-target.js";
import {
  resolveTreeKey,
  parentIndex,
} from "../../../ui/regions/right-sidebar/file-explorer/tree-nav.js";
import { canEditPath, writeEditorFile } from "../../../apis/system/files/editor-path.js";

const SCRIPT = "<script>";

async function observe(
  fn: (
    exec: (
      cmd: string,
      args: string[],
      options: unknown,
    ) => Promise<{ code: number; stdout: string; stderr: string }>,
  ) => Promise<unknown>,
  reply: { code: number; stdout: string; stderr: string } | Error = {
    code: 0,
    stdout: "",
    stderr: "",
  },
) {
  const calls: unknown[][] = [];
  const exec = async (cmd: string, args: string[], options: unknown) => {
    calls.push([cmd, args.map((a, i) => (i === 1 && cmd === "sh" ? SCRIPT : a)), options]);
    if (reply instanceof Error) throw reply;
    return reply;
  };
  try {
    const value = await fn(exec);
    return { ok: true, value, calls };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e), calls };
  }
}

const cur = { cwd: "/repo", on: null, space: "s" };
const mut = (over: Record<string, unknown>, name = "new.txt", current = cur) =>
  observe((exec) =>
    mutateFile({ ...cur, mode: "touch", full: "/repo/src", ...over }, current, name, exec),
  );

test("mutateFile validates the workspace, the name, the mode and the paths before it runs anything", async () => {
  // null target
  const noTarget = await observe((exec) => mutateFile(null, cur, "x", exec));
  assert.equal(noTarget.ok, false);

  // missing cwd
  const noCwd = await mut({ cwd: "" });
  assert.equal(noCwd.ok, false);

  // missing space
  const noSpace = await mut({ space: "" });
  assert.equal(noSpace.ok, false);

  // different space
  const otherSpace = await mut({}, "x", { ...cur, space: "t" });
  assert.equal(otherSpace.ok, false);

  // different host
  const otherHost = await mut({ on: "m" });
  assert.equal(otherHost.ok, false);

  // same host
  const sameHost = await mut({ on: "m" }, "x", { ...cur, on: "m" });
  assert.deepEqual(sameHost.calls, [
    [
      "sh",
      ["-c", SCRIPT, "file-action", "/repo", "src", "touch", "x", "/repo/src", "x", ""],
      { on: "m" },
    ],
  ]);

  // invalid names
  for (const name of [null, "", "   ", ".", "..", "a/b", "a\\b", "a\0b"]) {
    const result = await mut({}, name);
    assert.equal(result.ok, false, `name ${JSON.stringify(name)} should fail`);
  }

  // bad mode
  const badMode = await mut({ mode: "rm" });
  assert.equal(badMode.ok, false);

  // touch/mkdir validation
  for (const mode of ["touch", "mkdir"]) {
    const root = await mut({ mode, full: "/repo" });
    assert.equal(root.ok, true, `${mode} in the workspace root`);

    const nested = await mut({ mode, full: "/repo/a/b" });
    assert.equal(nested.ok, true, `${mode} in a nested folder`);

    const outside = await mut({ mode, full: "/other" });
    assert.equal(outside.ok, false, `${mode} outside should fail`);

    const dot = await mut({ mode, full: "/repo/a/../b" });
    assert.equal(dot.ok, false, `${mode} dot should fail`);

    const dotdotEnd = await mut({ mode, full: "/repo/a/.." });
    assert.equal(dotdotEnd.ok, false, `${mode} dotdot end should fail`);

    const emptyPart = await mut({ mode, full: "/repo/a//b" });
    assert.equal(emptyPart.ok, false, `${mode} empty part should fail`);

    const singleDot = await mut({ mode, full: "/repo/./b" });
    assert.equal(singleDot.ok, false, `${mode} single dot should fail`);

    const prefixLookalike = await mut({ mode, full: "/repository" });
    assert.equal(prefixLookalike.ok, false, `${mode} prefix lookalike should fail`);
  }

  // root cwd
  const rootCwd = await mut({ cwd: "/", full: "/" }, "x", { ...cur, cwd: "/" });
  assert.equal(rootCwd.ok, true);

  const rootCwdNested = await mut({ cwd: "/", full: "/a" }, "x", { ...cur, cwd: "/" });
  assert.equal(rootCwdNested.ok, true);

  const trailingSlashCwd = await mut({ cwd: "/repo///", full: "/repo/a" }, "x", {
    ...cur,
    cwd: "/repo///",
  });
  assert.equal(trailingSlashCwd.ok, true);
});

test("mutateFile moves and duplicates only a real file under the workspace", async () => {
  for (const mode of ["mv", "duplicate"]) {
    const name = mode === "mv" ? "renamed.txt" : "a.txt";

    const ok = await mut({ mode, full: "/repo/src/a.txt" }, name);
    assert.equal(ok.ok, true, `${mode} ok`);

    const top = await mut({ mode, full: "/repo/a.txt" }, name);
    assert.equal(top.ok, true, `${mode} top`);

    const noExt = await mut({ mode, full: "/repo/src/a" }, mode === "mv" ? "b" : "a");
    assert.equal(noExt.ok, true, `${mode} no extension`);

    const dotfile = await mut({ mode, full: "/repo/src/.rc" }, mode === "mv" ? ".new" : ".rc");
    assert.equal(dotfile.ok, true, `${mode} dotfile`);

    const twoDots = await mut(
      { mode, full: "/repo/src/a.tar.gz" },
      mode === "mv" ? "b.tar.gz" : "a.tar.gz",
    );
    assert.equal(twoDots.ok, true, `${mode} two dots`);

    const trailingSlash = await mut({ mode, full: "/repo/src/" }, name);
    assert.equal(trailingSlash.ok, false, `${mode} trailing slash should fail`);

    const theRoot = await mut({ mode, full: "/repo" }, name);
    assert.equal(theRoot.ok, false, `${mode} the root should fail`);

    const outside = await mut({ mode, full: "/other/a.txt" }, name);
    assert.equal(outside.ok, false, `${mode} outside should fail`);

    const prefixLookalike = await mut({ mode, full: "/repository/a.txt" }, name);
    assert.equal(prefixLookalike.ok, false, `${mode} prefix lookalike should fail`);

    const dotParent = await mut({ mode, full: "/repo/../a.txt" }, name);
    assert.equal(dotParent.ok, false, `${mode} dot parent should fail`);
  }

  const duplicateWrongName = await mut({ mode: "duplicate", full: "/repo/src/a.txt" }, "b.txt");
  assert.equal(duplicateWrongName.ok, false);

  const failure = await observe(
    (exec) => mutateFile({ ...cur, mode: "touch", full: "/repo" }, cur, "n", exec),
    { code: 1, stdout: "", stderr: " exists \n" },
  );
  assert.equal(failure.ok, false);
  assert.ok(failure.error?.includes("exists"));

  const failureStdout = await observe(
    (exec) => mutateFile({ ...cur, mode: "touch", full: "/repo" }, cur, "n", exec),
    { code: 1, stdout: "out", stderr: "" },
  );
  assert.equal(failureStdout.ok, false);

  const failureEmpty = await observe(
    (exec) => mutateFile({ ...cur, mode: "touch", full: "/repo" }, cur, "n", exec),
    { code: 2, stdout: "", stderr: "" },
  );
  assert.equal(failureEmpty.ok, false);

  const onHost = await observe((exec) =>
    mutateFile({ ...cur, on: "m", mode: "mkdir", full: "/repo/a" }, { ...cur, on: "m" }, "n", exec),
  );
  assert.deepEqual(onHost.calls, [
    [
      "sh",
      ["-c", SCRIPT, "file-action", "/repo", "a", "mkdir", "n", "/repo/a", "n", ""],
      { on: "m" },
    ],
  ]);
});

test("deleteTarget validates the workspace and the path, then removes through one shell call", async () => {
  const del = (
    over: Record<string, unknown>,
    current = cur,
    reply?: { code: number; stdout: string; stderr: string },
  ) =>
    observe(
      (exec) => deleteTarget({ ...cur, path: "/repo/a/b.txt", ...over }, current, exec),
      reply,
    );

  const none = await observe((exec) => deleteTarget(null, cur, exec));
  assert.equal(none.ok, false);

  const noCwd = await del({ cwd: "" });
  assert.equal(noCwd.ok, false);

  const noSpace = await del({ space: "" });
  assert.equal(noSpace.ok, false);

  const noPath = await del({ path: "" });
  assert.equal(noPath.ok, false);

  const otherSpace = await del({}, { ...cur, space: "t" });
  assert.equal(otherSpace.ok, false);

  const otherHost = await del({ on: "m" });
  assert.equal(otherHost.ok, false);

  const ok = await del({});
  assert.deepEqual(ok.calls, [["sh", ["-c", SCRIPT, "delete", "/repo", "a/b.txt"], { on: null }]]);

  const top = await del({ path: "/repo/b.txt" });
  assert.deepEqual(top.calls, [["sh", ["-c", SCRIPT, "delete", "/repo", "b.txt"], { on: null }]]);

  const onHost = await observe((exec) =>
    deleteTarget({ ...cur, on: "m", path: "/repo/x" }, { ...cur, on: "m" }, exec),
  );
  assert.deepEqual(onHost.calls, [["sh", ["-c", SCRIPT, "delete", "/repo", "x"], { on: "m" }]]);

  const outside = await del({ path: "/other/b.txt" });
  assert.equal(outside.ok, false);

  const root = await del({ path: "/repo" });
  assert.equal(root.ok, false);

  const rootSlash = await del({ path: "/repo/" });
  assert.equal(rootSlash.ok, false);

  const dots = await del({ path: "/repo/a/../b" });
  assert.equal(dots.ok, false);

  const dot = await del({ path: "/repo/./b" });
  assert.equal(dot.ok, false);

  const empty = await del({ path: "/repo/a//b" });
  assert.equal(empty.ok, false);

  const slashRoot = await del({ cwd: "/", path: "/a" }, { ...cur, cwd: "/" });
  assert.equal(slashRoot.ok, true);

  const slashRootOutside = await del({ cwd: "/", path: "a" }, { ...cur, cwd: "/" });
  assert.equal(slashRootOutside.ok, false);

  const failed = await del({}, cur, { code: 1, stdout: "", stderr: " gone \n" });
  assert.equal(failed.ok, false);

  const failedStdout = await del({}, cur, { code: 1, stdout: "out", stderr: "" });
  assert.equal(failedStdout.ok, false);

  const failedEmpty = await del({}, cur, { code: 1, stdout: "", stderr: "" });
  assert.equal(failedEmpty.ok, false);
});

test("resolveTreeKey maps every key for no selection, files, open and closed folders", async () => {
  const rows = [
    { path: "a", dir: true, depth: 0, open: true },
    { path: "a/b", dir: false, depth: 1, open: false },
    { path: "a/c", dir: true, depth: 1, open: false },
    { path: "d", dir: true, depth: 0, open: true },
    { path: "e", dir: false, depth: 0, open: false },
  ];
  const many = Array.from({ length: 35 }, (_, i) => ({
    path: `f${i}`,
    dir: false,
    depth: 0,
    open: false,
  }));
  const keys = [
    "arrowdown",
    "arrowup",
    "home",
    "end",
    "pagedown",
    "pageup",
    "arrowright",
    "arrowleft",
    "space",
    "enter",
    "x",
  ];
  for (const key of keys) {
    const none = [null, undefined, 0, 1, 2, 3, 4, 9].map((current) =>
      resolveTreeKey(key, current, rows),
    );
    assert.ok(Array.isArray(none));
    assert.equal(none.length, 8);

    const manyResult = [0, 10, 17, 34].map((current) => resolveTreeKey(key, current, many));
    assert.ok(Array.isArray(manyResult));
    assert.equal(manyResult.length, 4);

    assert.deepEqual(resolveTreeKey(key, null, []), { type: "none" });
    assert.deepEqual(resolveTreeKey(key, 0, []), { type: "none" });
  }
  const parents = [0, 1, 2, 3, 4].map((i) => parentIndex(rows, i)).concat([parentIndex([], 0)]);
  assert.ok(Array.isArray(parents));
  assert.equal(parents.length, 6);
});

test("canEditPath and writeEditorFile accept only a plain file under the workspace", async () => {
  const check = (
    root: string | null,
    full: string | number,
    reply?: { code: number; stdout: string; stderr: string } | Error,
  ) => observe((exec) => canEditPath(root, full, exec), reply);

  const validCases: [string | null, string][] = [
    ["/repo", "/repo/a.txt"],
    ["/repo/", "/repo/a/b.txt"],
    ["/", "/a.txt"],
  ];
  for (const [root, full] of validCases) {
    const result = await check(root, full);
    assert.equal(result.value, true, `${root} ${full} should be valid`);
    assert.equal(result.calls.length, 1);
  }

  const invalidCases: [string | null, string | number][] = [
    ["/repo", "/repo"],
    ["/repo", "/repo/"],
    ["/repo", "/other/a"],
    ["/repo", "/repo/../a"],
    ["/repo", "/repo/./a"],
    ["/repo", "/repo/a//b"],
    ["repo", "/repo/a"],
    ["/repo", "repo/a"],
    [null, "/a"],
    ["/a", 3],
    ["/repo", "/repository/x"],
  ];
  for (const [root, full] of invalidCases) {
    const result = await check(root, full);
    assert.equal(result.value, false, `${root} ${full} should be invalid`);
    assert.deepEqual(result.calls, []);
  }

  const refused = await check("/repo", "/repo/a", { code: 1, stdout: "", stderr: "" });
  assert.equal(refused.value, false);

  const throws = await check("/repo", "/repo/a", new Error("no sh"));
  assert.equal(throws.value, false);

  const calls: unknown[][] = [];
  const write = async (...args: unknown[]) => {
    calls.push(args);
    return "written";
  };
  const writeResult = await observe(async (exec) =>
    writeEditorFile({ root: "/repo", full: "/repo/a" }, "text", "disk", exec, write),
  );
  assert.equal(writeResult.value, "written");

  const writeRefused = await observe(async (exec) =>
    writeEditorFile({ root: "/repo", full: "/other/a" }, "text", "disk", exec, write),
  );
  assert.equal(
    writeRefused.error,
    "File path is outside the workspace, changed, or contains a symbolic link.",
  );
  assert.deepEqual(calls, [["/repo/a", "text", "disk"]]);
});
