import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  ROOT,
  tilde,
  slug,
  ago,
  place,
  inside,
  spaceOf,
  branchRows,
  switchBlocker,
  BRANCH_REF_ARGS,
  addWorktree,
  branchNameError,
  loadBranchState,
  switchBlockerFor,
  switchToBranch,
  worktreeAddArgs,
} from "@/app/services/worktrees/helpers";
import { GIT_OPTIONS } from "@/app/apis/system/git/options";
import { WORKTREE__ADD_TIMEOUT_MS } from "@/settings/system-settings/worktree-policy";

const git = vi.hoisted(() => ({
  replies: new Map<string, { code: number; stdout?: string; stderr?: string }>(),
  calls: [] as { cwd: string; args: string[]; timeout: number | undefined }[],
}));

vi.mock("@/test/stubs/herdr.ts", () => ({
  exec: async (_command: string, args: string[], options: { cwd: string; timeout?: number }) => {
    git.calls.push({ cwd: options.cwd, args, timeout: options.timeout });
    const reply = git.replies.get(args.join(" ")) ??
      git.replies.get(args.slice(GIT_OPTIONS.length).join(" ")) ?? { code: 0 };
    return { code: reply.code, stdout: reply.stdout ?? "", stderr: reply.stderr ?? "" };
  },
}));

test("ROOT, tilde, slug keep their display semantics", () => {
  assert.equal(ROOT("/home/u"), "/home/u/.herdr/worktrees");
  assert.equal(tilde("/home/u/repo", "/home/u"), "~/repo");
  assert.equal(tilde("C:\\Users\\u\\repo", "C:\\Users\\u"), "~/repo");
  assert.equal(tilde("/elsewhere", "/home/u"), "/elsewhere");
  assert.equal(slug("feat/a b/c!"), "feat-a-b-c");
  assert.equal(slug(""), "");
});

test("ago buckets minutes, hours, days, months", () => {
  const now = 1_000_000_000_000;
  assert.equal(ago(now / 1000 - 60, now), "1m");
  assert.equal(ago(now / 1000 - 3600, now), "1h");
  assert.equal(ago(now / 1000 - 86400, now), "1d");
  assert.equal(ago(now / 1000 - 86400 * 60, now), "2mo");
});

test("place prefers a live matching pane over the saved folder", () => {
  const panes = [
    { tab: "t1", cwd: "/live" },
    { tab: "t2", cwd: "/other" },
  ];
  assert.equal(place({ tabs: [{ id: "t1" }], folder: "/saved" }, panes), "/live");
  assert.equal(place({ tabs: [], folder: "/saved" }, panes), "/saved");
  assert.equal(place(null, panes), null);
});

test("spaceOf picks the deepest matching checkout and respects host", () => {
  const all = [{ path: "/repo" }, { path: "/repo/nested" }];
  const spaces = [
    { id: "a", machine: null, tabs: [], folder: "/repo" },
    { id: "b", machine: null, tabs: [{ id: "t" }], folder: "/ignored" },
    { id: "c", machine: "host-x", tabs: [], folder: "/repo/nested" },
  ];
  const paneList = [{ tab: "t", cwd: "/repo/nested/deep" }];
  assert.equal(spaceOf("/repo", all, null, spaces, paneList)!.id, "a");
  assert.equal(spaceOf("/repo/nested", all, null, spaces, paneList)!.id, "b");
  assert.equal(spaceOf("/repo/nested", all, "host-x", spaces, paneList)!.id, "c");
  assert.equal(inside("/repo/nested", "/repo"), true);
  assert.equal(inside("/repository", "/repo"), false);
});

test("branch rows put the current branch first, then newest commit, and name the worktree holding one", () => {
  const rows = branchRows(
    [
      { branch: "main", at: 10 },
      { branch: "feat", at: 30 },
      { branch: "old", at: 1 },
    ],
    [
      { path: "/w/old", branch: "old" },
      { path: "/w/feat", branch: "feat" },
    ],
    "feat",
  );
  assert.deepEqual(
    rows.map((r) => r.branch),
    ["feat", "main", "old"],
  );
  assert.equal(rows[0].current, true);
  assert.equal(rows[0].held, null);
  assert.equal(rows.find((r) => r.branch === "old")!.held, "/w/old");
  assert.equal(rows.find((r) => r.branch === "main")!.held, null);
});

test("a switch is blocked by a working agent, then unreadable changes, then a dirty tree", () => {
  assert.match(switchBlocker({ agentWorking: true, dirtyCount: 3 }), /agent is working/);
  assert.match(switchBlocker({ statusKnown: false }), /couldn't read/i);
  assert.match(switchBlocker({ dirtyCount: 1 }), /1 changed file before/);
  assert.match(switchBlocker({ dirtyCount: 2 }), /2 changed files before/);
  assert.equal(switchBlocker({}), "");
});

test("the branch name rules match the dialog messages", () => {
  assert.equal(branchNameError(""), "Type a branch name.");
  assert.equal(branchNameError("-x"), "Branch names cannot start with -.");
  assert.equal(branchNameError("!!!"), "Branch name must contain a letter or number.");
  assert.equal(branchNameError("feat/x"), null);
});

test("worktree add uses an existing branch or creates one from HEAD", () => {
  assert.deepEqual(worktreeAddArgs(true, "feat", "/p"), ["worktree", "add", "/p", "feat"]);
  assert.deepEqual(worktreeAddArgs(false, "feat", "/p"), [
    "worktree",
    "add",
    "-b",
    "feat",
    "/p",
    "HEAD",
  ]);
});

test("adding a worktree checks the branch, runs in the repository top with the add timeout", async () => {
  git.replies.clear();
  git.calls.length = 0;
  git.replies.set("show-ref --verify --quiet refs/heads/feat", { code: 1 });
  assert.equal(await addWorktree("/top", "/main", "feat", "/p", null), "");
  assert.deepEqual(git.calls[1], {
    cwd: "/top",
    args: [...GIT_OPTIONS, "worktree", "add", "-b", "feat", "/p", "HEAD"],
    timeout: WORKTREE__ADD_TIMEOUT_MS,
  });
});

test("a failed worktree add reports git stderr or the fallback message", async () => {
  git.replies.clear();
  git.calls.length = 0;
  git.replies.set("show-ref --verify --quiet refs/heads/feat", { code: 1 });
  git.replies.set("worktree add -b feat /p HEAD", { code: 128, stderr: "fatal: exists" });
  assert.equal(await addWorktree("/top", "/main", "feat", "/p", null), "fatal: exists");
  git.replies.set("worktree add -b feat /p HEAD", { code: 1 });
  assert.equal(await addWorktree("/top", "/main", "feat", "/p", null), "git worktree add failed.");
});

test("branch state lists refs and reports the current branch", async () => {
  git.replies.clear();
  git.replies.set("symbolic-ref --quiet --short HEAD", { code: 0, stdout: "main\n" });
  git.replies.set(BRANCH_REF_ARGS.join(" "), { code: 0, stdout: "feat\t100\nmain\t200" });
  const state = await loadBranchState("/work", "/main", null, []);
  assert.equal(state.current, "main");
  assert.deepEqual(state.branches.map((row) => row.branch).sort(), ["feat", "main"]);
});

test("the switch blocker counts dirty files and stays empty for a clean tree", async () => {
  git.replies.clear();
  git.replies.set("status --porcelain", { code: 0, stdout: " M a\n?? b" });
  assert.match(await switchBlockerFor("/work", null, false), /2 changed files/);
  git.replies.set("status --porcelain", { code: 0, stdout: "" });
  assert.equal(await switchBlockerFor("/work", null, false), "");
});

test("switching reports git stderr and returns empty on success", async () => {
  git.replies.clear();
  git.replies.set("switch feat", { code: 1, stderr: "error: local changes" });
  assert.equal(await switchToBranch("/work", "feat", null), "error: local changes");
  git.replies.set("switch feat", { code: 0 });
  assert.equal(await switchToBranch("/work", "feat", null), "");
});
