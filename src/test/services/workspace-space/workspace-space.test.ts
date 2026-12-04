import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { resetHost, world } from "../../declarative-ui/definitions/bottom-status-bar/host.js";
import {
  removeSelectedWorktrees,
  WorkspaceSpaceScan,
  workspaceIdentity,
  workspaceReviewGroup,
  type SpaceMeasurement,
} from "../../../services/workspace-space/workspace-space.js";
import { WORKSPACE_CLEANUP__SNAPSHOT_KEY } from "../../../config/definitions/workspace-cleanup-state.js";

vi.mock("herdr", async () =>
  (await import("../../declarative-ui/definitions/bottom-status-bar/host.js")).herdr({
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
