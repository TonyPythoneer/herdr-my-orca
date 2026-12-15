import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { resetHost, world } from "@/test/app/components/footer/status-bar/host";
import {
  inspectWorkspaceRemoval,
  minimizeWorkspaceRemoval,
  removeSelectedWorktrees,
  scanWorkspaceSpace,
  WorkspaceSpaceScan,
  workspaceIdentity,
  workspaceRemovalInProgress,
  workspaceReviewGroup,
  type SpaceMeasurement,
} from "@/app/stores/workspace/workspace-space";
import { WORKSPACE_CLEANUP__SNAPSHOT_KEY } from "@/settings/definitions/workspace-cleanup-state";
import { GIT_OPTIONS } from "@/app/apis/system/git/options";
import { PROJECTS__CATALOG_SHARED_KEY } from "@/settings/system-settings/projects-policy";

vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).herdr({
    agents: () => [],
  }),
);

function item(
  path: string,
  changes: string[] | null,
  options: Partial<SpaceMeasurement> = {},
): SpaceMeasurement {
  return {
    path,
    on: null,
    repo: {
      top: path,
      main: "/repo/main",
      common: "/repo/.git",
      name: "repo",
      linked: path !== "/repo/main",
    },
    name: path.split("/").at(-1) ?? path,
    branch: "work",
    main: path === "/repo/main",
    sizeBytes: 1024,
    changedFiles: changes,
    ignoredPaths: [],
    active: false,
    agentCount: 0,
    terminalCount: 0,
    ...options,
  };
}

test("cancel drains the in-flight command and discards its late scan result", async () => {
  resetHost();
  let finish!: (rows: SpaceMeasurement[]) => void;
  let current!: () => boolean;
  const scan = new WorkspaceSpaceScan(
    (isCurrent) => {
      current = isCurrent;
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
    () => undefined,
  );
  const pending = scan.start();
  scan.cancel();
  assert.equal(scan.snapshot.state, "cancelling");
  assert.equal(current(), false);
  finish([item("/repo/late", [])]);
  await pending;
  assert.equal(scan.snapshot.state, "idle");
  assert.deepEqual(scan.snapshot.workspaces, []);
});

test("rechecks worktrees, confirms ignored paths, and removes only selected clean linked worktrees", async () => {
  resetHost();
  const calls: { args: string[]; options: unknown }[] = [];
  world.exec = async (command, args, options) => {
    if (command !== "git") return { code: 1, stdout: "", stderr: "unexpected command" };
    args = args.slice(GIT_OPTIONS.length);
    calls.push({ args, options });
    if (args[0] === "status") return { code: 0, stdout: "!! cache\n", stderr: "" };
    if (args[0] === "worktree" && args[1] === "remove") return { code: 0, stdout: "", stderr: "" };
    return { code: 1, stdout: "", stderr: "unexpected git command" };
  };
  const clean = item("/repo/clean", []);
  const dirty = item("/repo/dirty", ["tracked.txt"]);
  const busy = item("/repo/busy", [], { agentCount: 1 });
  const main = item("/repo/main", [], { main: true });
  const result = await removeSelectedWorktrees([main, dirty, busy, clean], {
    [workspaceIdentity(clean)]: { ignored: ["cache"], changed: [] },
  });
  assert.deepEqual(result.removed, [workspaceIdentity(clean)]);
  assert.equal(typeof result.blocked[workspaceIdentity(dirty)], "string");
  assert.equal(typeof result.blocked[workspaceIdentity(main)], "string");
  assert.equal(typeof result.blocked[workspaceIdentity(busy)], "string");
  const removals = calls.filter(({ args }) => args[0] === "worktree" && args[1] === "remove");
  assert.equal(removals.length, 1);
  assert.deepEqual(removals[0]?.args, ["worktree", "remove", "--", clean.path]);
  const progress = world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] as Record<string, unknown>;
  assert.equal(typeof progress.runId, "string");
  assert.equal(progress.done, 4);
  assert.equal(progress.total, 4);
  assert.equal(progress.failures, 3);
  assert.equal(progress.finished, true);
});

test.each([
  ["clean", item("/repo/clean", []), "nothing-local"],
  ["changed", item("/repo/changed", ["modified.txt"]), "local-files"],
  ["ignored", item("/repo/ignored", [], { ignoredPaths: ["cache"] }), "local-files"],
  ["unverified", item("/repo/unverified", null), "local-files"],
  ["unpublished", item("/repo/ahead", [], { unpublishedCommits: 2 }), "local-files"],
  ["in use", item("/repo/busy", [], { active: true, agentCount: 1 }), "nothing-local"],
  ["main", item("/repo/main", ["modified.txt"]), "cannot-delete"],
  ["unreachable", item("/repo/unreachable", null, { unavailable: true }), "cannot-delete"],
] as const)("places %s workspaces in the appropriate group", (_label, row, expected) => {
  assert.equal(workspaceReviewGroup(row), expected);
});

test("destructive approval covers only the confirmed changes on the selected host", async () => {
  resetHost();
  const calls: { args: string[]; options: unknown }[] = [];
  const local = item("/repo/linked", ["notes.txt"]);
  const remote = item(local.path, ["notes.txt"], { on: "remote" });
  world.exec = async (_command, args, options) => {
    args = args.slice(GIT_OPTIONS.length);
    calls.push({ args, options });
    return { code: 0, stdout: args[0] === "status" ? "?? notes.txt" : "", stderr: "" };
  };
  const result = await removeSelectedWorktrees([local, remote], {
    [workspaceIdentity(remote)]: { changed: ["notes.txt"], ignored: [] },
  });
  assert.deepEqual(result.removed, [workspaceIdentity(remote)]);
  assert.match(String(result.blocked[workspaceIdentity(local)]), /Commit or discard/);
  assert.deepEqual(
    calls.filter(({ args }) => args[0] === "worktree"),
    [
      {
        args: ["worktree", "remove", "--force", "--", remote.path],
        options: { cwd: remote.repo.main, on: remote.on },
      },
    ],
  );
});

test("refuses deletion if a new local file appears after approval", async () => {
  resetHost();
  const dirty = item("/repo/dirty", ["notes.txt"]);
  world.exec = async (_command, args) => {
    args = args.slice(GIT_OPTIONS.length);
    assert.equal(args[0], "status");
    return { code: 0, stdout: "?? notes.txt\n?? new.txt", stderr: "" };
  };
  const result = await removeSelectedWorktrees([dirty], {
    [workspaceIdentity(dirty)]: { changed: ["notes.txt"], ignored: [] },
  });
  assert.deepEqual(result.removed, []);
  assert.deepEqual(result.blocked[workspaceIdentity(dirty)], {
    changed: ["notes.txt", "new.txt"],
    ignored: [],
  });
});

test("a scan measures checkouts, disk usage and workspace activity", async () => {
  resetHost({
    spaces: [{ id: "space-a", folder: "/repo/main", name: "", active: true, tabs: [{ id: "t1" }] }],
    panes: [
      { terminal: "term", tab: "t1" },
      { terminal: null, tab: "t1" },
    ],
  });
  world.shared[PROJECTS__CATALOG_SHARED_KEY] = [{ folder: "/repo/main", machine: null }];
  world.exec = async (command, args, options) => {
    if (command === "du") return { code: 0, stdout: "12\t/repo\n", stderr: "" };
    if (command !== "git") return { code: 1, stdout: "", stderr: "" };
    args = args.slice(GIT_OPTIONS.length);
    const cwd = String((options as { cwd?: string } | undefined)?.cwd ?? "");
    if (args[0] === "rev-parse" && args.includes("--show-toplevel"))
      return { code: 0, stdout: cwd || "/repo/main", stderr: "" };
    if (args[0] === "rev-parse" && args.includes("--git-common-dir"))
      return { code: 0, stdout: "/repo/main/.git", stderr: "" };
    if (args[0] === "worktree")
      return {
        code: 0,
        stdout:
          "worktree /repo/main\nbranch refs/heads/main\n\nworktree /repo/wt\nbranch refs/heads/feature\n",
        stderr: "",
      };
    if (args[0] === "for-each-ref")
      return { code: 0, stdout: "main\t1000\nfeature\t2000\n", stderr: "" };
    if (args[0] === "status") return { code: 0, stdout: "", stderr: "" };
    if (args[0] === "rev-parse" && args.includes("--verify"))
      return { code: 0, stdout: "not-a-sha", stderr: "" };
    if (args[0] === "rev-list") return { code: 0, stdout: "3\n", stderr: "" };
    return { code: 1, stdout: "", stderr: "" };
  };
  const rows = await scanWorkspaceSpace();
  assert.deepEqual(
    rows.map((row) => [row.path, row.main, row.name]),
    [
      ["/repo/main", true, "main"],
      ["/repo/wt", false, "wt"],
    ],
  );
  assert.equal(rows[0].terminalCount, 1);
  assert.equal(rows[0].active, true);
  assert.equal(rows[0].sizeBytes, 12 * 1024);
  assert.equal(rows[1].unpublishedCommits, null);
  assert.deepEqual(rows[1].changedFiles, []);
});

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test("a held cleanup publishes minimized progress and refuses to start twice", async () => {
  resetHost();
  const gate = deferred<void>();
  const started = deferred<void>();
  world.exec = async (command, args) => {
    if (command !== "git") return { code: 1, stdout: "", stderr: "unexpected command" };
    args = args.slice(GIT_OPTIONS.length);
    if (args[0] === "status") return { code: 0, stdout: "", stderr: "" };
    if (args[0] === "worktree" && args[1] === "remove") {
      started.resolve();
      await gate.promise;
      return { code: 0, stdout: "", stderr: "" };
    }
    return { code: 1, stdout: "", stderr: "unexpected git command" };
  };
  const row = item("/repo/clean", []);
  const approval = { [workspaceIdentity(row)]: { changed: [], ignored: [] } };
  const first = removeSelectedWorktrees([row], approval);
  await started.promise;
  assert.equal(workspaceRemovalInProgress(), true);
  minimizeWorkspaceRemoval();
  assert.equal(
    (world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] as { minimized: boolean }).minimized,
    true,
  );
  const second = await removeSelectedWorktrees([row], approval);
  assert.match(String(second.blocked[workspaceIdentity(row)]), /Another workspace cleanup/);
  gate.resolve();
  assert.deepEqual((await first).removed, [workspaceIdentity(row)]);
  assert.equal(workspaceRemovalInProgress(), false);
  assert.equal(
    (world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] as { minimized: boolean }).minimized,
    true,
  );
});

test("a thrown git command is reported without leaving a cleanup running", async () => {
  resetHost();
  world.exec = async () => {
    throw new Error("git exploded");
  };
  const row = item("/repo/clean", []);
  const result = await removeSelectedWorktrees([row], {
    [workspaceIdentity(row)]: { changed: [], ignored: [] },
  });
  assert.deepEqual(result.removed, []);
  assert.match(String(result.blocked[workspaceIdentity(row)]), /git exploded/);
  assert.equal(workspaceRemovalInProgress(), false);
  const progress = world.shared[WORKSPACE_CLEANUP__SNAPSHOT_KEY] as {
    finished: boolean;
    failures: number;
  };
  assert.equal(progress.finished, true);
  assert.equal(progress.failures, 1);
});

test("removing an empty current workspace closes it", async () => {
  resetHost({
    spaces: [{ id: "space-a", folder: "/repo/clean", active: false, tabs: [] }],
  });
  world.exec = async (command, args) => {
    if (command !== "git") return { code: 1, stdout: "", stderr: "" };
    return { code: 0, stdout: "", stderr: "" };
  };
  const row = item("/repo/clean", [], { workspaceId: "space-a" });
  await removeSelectedWorktrees([row], {
    [workspaceIdentity(row)]: { changed: [], ignored: [] },
  });
  assert.deepEqual(world.runs, [["space.close", { id: "space-a", confirmed: true }]]);
});

test("a current workspace with a live terminal blocks removal", async () => {
  resetHost({
    spaces: [{ id: "space-a", folder: "/repo/clean", active: false, tabs: [{ id: "t1" }] }],
    panes: [{ terminal: "term", tab: "t1" }],
  });
  world.exec = async () => ({ code: 0, stdout: "", stderr: "" });
  const row = item("/repo/clean", [], { workspaceId: "space-a" });
  const result = await removeSelectedWorktrees([row], {
    [workspaceIdentity(row)]: { changed: [], ignored: [] },
  });
  assert.deepEqual(result.removed, []);
  assert.match(String(result.blocked[workspaceIdentity(row)]), /in use/);
  assert.deepEqual(world.runs, []);
});

test("a scan keeps a missing repository as an unavailable row", async () => {
  resetHost();
  world.shared[PROJECTS__CATALOG_SHARED_KEY] = [{ folder: "/missing", machine: null }];
  world.exec = async () => ({ code: 1, stdout: "", stderr: "no repository" });
  const rows = await scanWorkspaceSpace();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].path, "/missing");
  assert.equal(rows[0].name, "missing");
  assert.equal(rows[0].unavailable, true);
  assert.equal(rows[0].sizeBytes, null);
  assert.equal(rows[0].changedFiles, null);
  assert.deepEqual(rows[0].ignoredPaths, []);
});

test("a cancelled scan stops before collecting and measuring roots", async () => {
  resetHost();
  world.shared[PROJECTS__CATALOG_SHARED_KEY] = [
    { folder: "/repo/a", machine: null },
    { folder: "/repo/b", machine: null },
  ];
  world.exec = async () => ({ code: 0, stdout: "", stderr: "" });
  assert.deepEqual(await scanWorkspaceSpace(() => false), []);
});

test("a scan controller shares a running scan and records failures", async () => {
  resetHost();
  const gate = deferred<SpaceMeasurement[]>();
  let calls = 0;
  const scan = new WorkspaceSpaceScan(
    () => {
      calls++;
      return gate.promise;
    },
    () => undefined,
  );
  const first = scan.start();
  const second = scan.start();
  assert.equal(first, second);
  assert.equal(calls, 1);
  assert.equal(scan.snapshot.state, "scanning");
  gate.resolve([item("/repo/clean", [])]);
  await first;
  assert.equal(scan.snapshot.state, "idle");
  assert.equal(scan.snapshot.workspaces.length, 1);

  const failed = new WorkspaceSpaceScan(async () => {
    throw new Error("scan failed");
  });
  await failed.start();
  assert.equal(failed.snapshot.state, "failed");
  assert.match(failed.snapshot.error ?? "", /scan failed/);
  failed.cancel();
  assert.equal(failed.snapshot.state, "failed");
});

test("a clean checkout is removed without an approval record", async () => {
  resetHost();
  world.exec = async () => ({ code: 0, stdout: "", stderr: "" });
  const row = item("/repo/clean", []);
  const result = await removeSelectedWorktrees([row], {});
  assert.deepEqual(result.removed, [workspaceIdentity(row)]);
});

test("an unverified checkout is refused before git runs", async () => {
  resetHost();
  let calls = 0;
  world.exec = async () => {
    calls++;
    return { code: 0, stdout: "", stderr: "" };
  };
  const row = item("/repo/unverified", null);
  const result = await removeSelectedWorktrees([row], {});
  assert.match(String(result.blocked[workspaceIdentity(row)]), /could not be verified/);
  assert.equal(calls, 0);
});

test("a workspace is found by folder and active workspaces are refused", async () => {
  resetHost({
    spaces: [{ id: "space-folder", folder: "/repo/clean", active: false, tabs: [] }],
  });
  world.exec = async () => ({ code: 0, stdout: "", stderr: "" });
  const row = item("/repo/clean", []);
  const result = await removeSelectedWorktrees([row], {});
  assert.deepEqual(result.removed, [workspaceIdentity(row)]);
  const active = item("/repo/active", [], { active: true });
  const blocked = await removeSelectedWorktrees([active], {});
  assert.match(String(blocked.blocked[workspaceIdentity(active)]), /active workspace/);
});

test("inspection failures are returned as text", async () => {
  resetHost();
  world.exec = async () => {
    throw new Error("status failed");
  };
  assert.match(await inspectWorkspaceRemoval(item("/repo/clean", [])), /status failed/);
});

test("a scan survives unreadable worktree commands", async () => {
  resetHost({ spaces: [{ id: "space-a", folder: "/repo/root", tabs: [] }] });
  world.shared[PROJECTS__CATALOG_SHARED_KEY] = [{ folder: "/repo/root", machine: null }];
  world.exec = async (command, args, options) => {
    if (command === "du") return { code: 0, stdout: "", stderr: "" };
    if (command !== "git") return { code: 1, stdout: "", stderr: "" };
    args = args.slice(GIT_OPTIONS.length);
    const cwd = String((options as { cwd?: string } | undefined)?.cwd ?? "");
    if (args[0] === "rev-parse" && args.includes("--show-toplevel"))
      return { code: 0, stdout: cwd, stderr: "" };
    if (args[0] === "rev-parse" && args.includes("--git-common-dir"))
      return { code: 0, stdout: `${cwd}/.git`, stderr: "" };
    if (args[0] === "worktree" || args[0] === "for-each-ref")
      throw new Error("worktree listing failed");
    return { code: 0, stdout: "", stderr: "" };
  };
  const rows = await scanWorkspaceSpace();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].path, "/repo/root");
  assert.equal(rows[0].unavailable, true);
  assert.equal(rows[0].sizeBytes, null);
});

test("a scan handles unreadable disk usage and commit counts", async () => {
  resetHost({ spaces: [{ id: "space-a", folder: "/repo/root", tabs: [] }] });
  world.shared[PROJECTS__CATALOG_SHARED_KEY] = [{ folder: "/repo/root", machine: null }];
  let verifies = 0;
  world.exec = async (command, args, options) => {
    if (command === "du") {
      if (args[1] === "/repo/a") throw new Error("disk failed");
      return { code: 0, stdout: "", stderr: "" };
    }
    if (command !== "git") return { code: 1, stdout: "", stderr: "" };
    args = args.slice(GIT_OPTIONS.length);
    const cwd = String((options as { cwd?: string } | undefined)?.cwd ?? "");
    if (args[0] === "rev-parse" && args.includes("--show-toplevel"))
      return { code: 0, stdout: cwd, stderr: "" };
    if (args[0] === "rev-parse" && args.includes("--git-common-dir"))
      return { code: 0, stdout: `${cwd}/.git`, stderr: "" };
    if (args[0] === "worktree" && args[1] === "list")
      return {
        code: 0,
        stdout:
          "worktree /repo/root\nbranch refs/heads/main\n\nworktree /repo/a\nbranch refs/heads/a\n\nworktree /repo/b\nbranch refs/heads/b\n",
        stderr: "",
      };
    if (args[0] === "for-each-ref")
      return { code: 0, stdout: "main\t1000\na\t2000\nb\t3000\n", stderr: "" };
    if (args[0] === "status") return { code: 0, stdout: "", stderr: "" };
    if (args[0] === "rev-parse" && args.includes("--verify")) {
      verifies++;
      if (verifies === 1) throw new Error("base failed");
      return { code: 0, stdout: "a".repeat(40), stderr: "" };
    }
    if (args[0] === "rev-list") throw new Error("ahead failed");
    return { code: 1, stdout: "", stderr: "" };
  };
  const rows = await scanWorkspaceSpace();
  assert.deepEqual(
    rows.map((row) => row.path),
    ["/repo/a", "/repo/b", "/repo/root"],
  );
  assert.equal(rows.find((row) => row.path === "/repo/a")?.sizeBytes, null);
  assert.equal(rows.find((row) => row.path === "/repo/a")?.unpublishedCommits, null);
  assert.equal(rows.find((row) => row.path === "/repo/b")?.unpublishedCommits, null);
});

test("a cancelled scan controller discards a late failure", async () => {
  resetHost();
  let reject!: (error: Error) => void;
  const scan = new WorkspaceSpaceScan(
    () =>
      new Promise((_resolve, fail) => {
        reject = fail;
      }),
  );
  const running = scan.start();
  scan.cancel();
  reject(new Error("late failure"));
  await running;
  assert.equal(scan.snapshot.state, "idle");
  assert.equal(scan.snapshot.error, null);
});
