import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { loadRepositoryStatus } from "../../../stores/workspace/repository-status.js";
import type { ExecResult } from "../../stubs/herdr.ts";

const result = (stdout = "", code = 0, stderr = ""): ExecResult => ({ stdout, code, stderr });

test("loads Git status and numstat into staged, unstaged, untracked and conflict rows", async () => {
  const calls: { args: string[]; cwd: string }[] = [];
  const exec = async (args: string[], { cwd }: { cwd: string; on: string | null }) => {
    calls.push({ args, cwd });
    if (args.includes("--show-toplevel")) return result("/repo\n");
    if (args.includes("status"))
      return result(" M work.txt\0A  staged.txt\0?? new.txt\0UU conflict.txt\0");
    if (args.includes("--numstat") && args.includes("--cached"))
      return result("2\t1\tstaged.txt\0");
    if (args.includes("--numstat")) return result("3\t4\twork.txt\0");
    throw new Error(`Unexpected Git command: ${args.join(" ")}`);
  };

  const status = await loadRepositoryStatus("/repo/subdir", "host", 10, exec, () => true);
  assert.deepEqual(status, {
    root: "/repo",
    limited: false,
    hiddenSections: new Set(),
    files: [
      {
        path: "work.txt",
        section: "changes",
        status: "M",
        fresh: false,
        add: 3,
        del: 4,
        binary: false,
      },
      {
        path: "staged.txt",
        section: "staged",
        status: "A",
        fresh: false,
        add: 2,
        del: 1,
        binary: false,
      },
      { path: "new.txt", section: "changes", status: "U", fresh: true, add: 0, del: 0 },
      {
        path: "conflict.txt",
        section: "conflicts",
        status: "!",
        xy: "UU",
        fresh: false,
        add: 0,
        del: 0,
      },
    ],
  });
  assert.deepEqual(
    calls.map(({ cwd }) => cwd),
    ["/repo/subdir", "/repo", "/repo", "/repo"],
  );
});

test("caps displayed Git entries and reports failed queries", async () => {
  const exec = async (args: string[]) => {
    if (args.includes("--show-toplevel")) return result("/repo\n");
    if (args.includes("status")) return result("?? one\0?? two\0");
    if (args.includes("--numstat")) return result("");
    return result("");
  };
  assert.deepEqual(await loadRepositoryStatus("/repo", null, 1, exec, () => true), {
    root: "/repo",
    files: [{ path: "one", section: "changes", status: "U", fresh: true, add: 0, del: 0 }],
    limited: true,
    hiddenSections: new Set(["changes"]),
  });

  await assert.rejects(
    loadRepositoryStatus(
      "/repo",
      null,
      1,
      async (args) =>
        args.includes("status") ? result("", 128, "status failed") : result("/repo\n"),
      () => true,
    ),
    /status failed/,
  );

  const calls: string[][] = [];
  assert.deepEqual(
    await loadRepositoryStatus(
      "/repo",
      null,
      1,
      async (args) => {
        calls.push(args);
        return result("/repo\n");
      },
      () => false,
    ),
    { root: null, files: [], limited: false, stale: true },
  );
  assert.equal(calls.length, 1);
});

test("switching workspace during status skips the remaining Git calls", async () => {
  const calls: string[] = [];
  let current = true;
  const snapshot = await loadRepositoryStatus(
    "/repo",
    null,
    1,
    async (args) => {
      calls.push(args[0]);
      if (args[0] === "status") {
        current = false;
        return result("?? old-host-file\0");
      }
      return result("/repo\n");
    },
    () => current,
  );
  assert.equal(snapshot.stale, true);
  assert.deepEqual(snapshot.files, []);
  assert.deepEqual(calls, ["rev-parse", "status"]);
});
