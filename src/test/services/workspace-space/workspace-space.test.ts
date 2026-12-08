import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { resetHost, world } from "@/test/ui/regions/bottom-status-bar/host";
import {
  removeSelectedWorktrees,
  scanWorkspaceSpace,
  WorkspaceSpaceScan,
  workspaceIdentity,
  workspaceReviewGroup,
  type SpaceMeasurement,
} from "@/stores/workspace/workspace-space";
import { WORKSPACE_CLEANUP__SNAPSHOT_KEY } from "@/config/definitions/workspace-cleanup-state";
import { PROJECTS__CATALOG_SHARED_KEY } from "@/config/system-settings/projects-policy";

vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/ui/regions/bottom-status-bar/host")).herdr({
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
