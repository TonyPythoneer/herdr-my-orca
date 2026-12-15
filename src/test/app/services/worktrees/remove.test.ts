import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import { join } from "node:path";
import {
  cleanupGitTemplates,
  copyGitTemplate,
  gitTemplate,
  runGitSync,
} from "@/test/support/git-fixture";
import {
  inspectRemoval,
  parseRemovalStatus,
  removalBlocker,
  removeWorktree,
} from "@/app/services/worktrees/remove";
import { repoOf } from "@/app/services/worktrees/helpers";

vi.mock("@/test/stubs/herdr.ts", () => ({
  agents: () => [
    { space: "agent-space", status: "blocked" },
    { space: "windows-agent-space", status: "working" },
    { space: "terminal-space", status: "idle" },
    { space: "parent-space", pane: "parent-agent-pane", status: "working" },
  ],
  panes: () => [
    { pane: "terminal-pane", tab: "terminal-tab", terminal: "terminal", cwd: null },
    {
      pane: "parent-terminal-pane",
      tab: "parent-tab",
      terminal: "terminal",
      cwd: "/workspace/.worktrees/feature/src",
    },
    {
      pane: "parent-agent-pane",
      tab: "agent-tab",
      terminal: null,
      cwd: "/agent-checkout/.worktrees/feature/src",
    },
  ],
  spaces: () => [
    {
      id: "active-space",
      folder: "/repo/active",
      machine: "active-host",
      active: true,
      tabs: [],
    },
    {
      id: "agent-space",
      folder: "/repo/agent/nested",
      machine: "agent-host",
      active: false,
      tabs: [],
    },
    {
      id: "windows-agent-space",
      folder: "c:\\repo\\agent\\nested",
      machine: "windows-host",
      active: false,
      tabs: [],
    },
    {
      id: "terminal-space",
      folder: "/repo/terminal/nested",
      machine: "terminal-host",
      active: false,
      tabs: [{ id: "terminal-tab" }],
    },
  ],
  exec: async (cmd: string, args: string[], opts?: { cwd?: string; on?: string | null }) => {
    if (
      opts?.cwd?.includes("/.worktrees/feature") &&
      (args.includes("status") || args.includes("worktree"))
    )
      return { code: 0, stdout: "", stderr: "" };
    if (
      ["active-host", "agent-host", "terminal-host", "windows-host"].includes(opts?.on ?? "") &&
      args.includes("status")
    )
      return { code: 0, stdout: "", stderr: "" };
    if (
      ["active-host", "agent-host", "terminal-host", "windows-host"].includes(opts?.on ?? "") &&
      args.includes("worktree")
    )
      return { code: 0, stdout: "", stderr: "" };
    const { execFile } = await import("node:child_process");
    return new Promise((resolve) => {
      execFile(cmd, args, { cwd: opts?.cwd }, (error, stdout, stderr) => {
        const code = (error as { code?: unknown } | null)?.code;
        resolve({
          code: error ? (typeof code === "number" ? code : 1) : 0,
          stdout: String(stdout),
          stderr: String(stderr),
        });
      });
    });
  },
}));

const run = promisify(execFile);
const git = async (cwd: string, ...args: string[]) =>
  (await run("git", args, { cwd, encoding: "utf8" })).stdout.trim();

test.afterAll(() => cleanupGitTemplates());

const mainTemplate = gitTemplate("wt-remove-template-", (repo) => {
  runGitSync(repo, "init", "-b", "main");
  writeFileSync(join(repo, ".gitignore"), ".env\ncache/\n");
  writeFileSync(join(repo, "a.txt"), "one\n");
  runGitSync(repo, "add", "-A");
  runGitSync(repo, "commit", "-m", "one");
});

async function linkedWorktree(onTestFinished: (cleanup: () => void) => void) {
  const { root, repo: main } = copyGitTemplate(mainTemplate(), "wt-remove-");
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const path = join(root, "linked");
  await git(main, "worktree", "add", "-b", "linked", path);
  const repo = await repoOf(path, null);
  return { main, path, repo: repo! };
}

test("status lines split into changed and ignored paths", () => {
  assert.deepEqual(parseRemovalStatus(" M a\n?? b\n!! .env\n!! cache/"), {
    changed: ["a", "b"],
    ignored: [".env", "cache/"],
  });
  assert.deepEqual(parseRemovalStatus(""), { changed: [], ignored: [] });
});

test("the blocker counts changed files and is empty for a clean checkout", () => {
  assert.equal(removalBlocker({ changed: [], ignored: ["x"] }), "");
  assert.match(removalBlocker({ changed: ["a"], ignored: [] }), /1 changed file before/);
  assert.match(removalBlocker({ changed: ["a", "b"], ignored: [] }), /2 changed files before/);
});

test.concurrent("a clean linked worktree is removed without force and its branch is kept", async ({
  onTestFinished,
}) => {
  const { main, path, repo } = await linkedWorktree(onTestFinished);
  assert.deepEqual(await inspectRemoval(repo, null), { changed: [], ignored: [] });
  assert.equal(await removeWorktree(repo, null, []), "");
  assert.equal(existsSync(path), false);
  assert.match(await git(main, "branch", "--list", "linked"), /linked/);
});

test.concurrent("ignored files are listed before removal and deleted with the checkout", async ({
  onTestFinished,
}) => {
  const { path, repo } = await linkedWorktree(onTestFinished);
  writeFileSync(join(path, ".env"), "secret\n");
  assert.deepEqual(await inspectRemoval(repo, null), { changed: [], ignored: [".env"] });
  assert.equal(await removeWorktree(repo, null, [".env"]), "");
  assert.equal(existsSync(path), false);
});

test.concurrent("ignored files created after inspection require fresh confirmation", async ({
  onTestFinished,
}) => {
  const { path, repo } = await linkedWorktree(onTestFinished);
  const cache = join(path, "cache");
  mkdirSync(cache);
  writeFileSync(join(cache, "before"), "confirmed\n");
  const inspected = await inspectRemoval(repo, null);
  assert.deepEqual(inspected, { changed: [], ignored: ["cache/before"] });
  writeFileSync(join(cache, "after"), "not confirmed\n");
  const refreshed = await removeWorktree(repo, null, ["cache/before"]);
  assert.deepEqual(refreshed, { changed: [], ignored: ["cache/after", "cache/before"] });
  assert.equal(existsSync(join(cache, "after")), true);
  assert.equal(await removeWorktree(repo, null, refreshed.ignored), "");
});

test.concurrent("modified and untracked files block removal and nothing is deleted", async ({
  onTestFinished,
}) => {
  const { path, repo } = await linkedWorktree(onTestFinished);
  writeFileSync(join(path, "new.txt"), "x\n");
  writeFileSync(join(path, "a.txt"), "changed\n");
  const failure = await removeWorktree(repo, null, []);
  assert.match(failure, /2 changed files/);
  assert.equal(existsSync(join(path, "new.txt")), true);
});

test.concurrent("reviewed local changes can be removed while keeping the branch", async ({
  onTestFinished,
}) => {
  const { main, path, repo } = await linkedWorktree(onTestFinished);
  writeFileSync(join(path, "local.txt"), "approved for deletion\n");
  const review = await inspectRemoval(repo, null);
  assert.deepEqual(review, { changed: ["local.txt"], ignored: [] });
  assert.equal(await removeWorktree(repo, null, [], ["local.txt"]), "");
  assert.equal(existsSync(path), false);
  assert.match(await git(main, "branch", "--list", "linked"), /linked/);
});

test.concurrent("the main checkout is never removed", async ({ onTestFinished }) => {
  const { main } = await linkedWorktree(onTestFinished);
  const repo = (await repoOf(main, null))!;
  assert.equal(await removeWorktree(repo, null, []), "Only linked worktrees can be removed.");
  assert.equal(existsSync(main), true);
});

test.each([
  ["active-host", "/repo/active", "This is the active workspace."],
  ["agent-host", "/repo/agent", "The workspace is in use."],
  ["windows-host", "C:\\repo\\agent", "The workspace is in use."],
  ["terminal-host", "/repo/terminal", "The workspace is in use."],
  [null, "/workspace/.worktrees/feature", "The workspace is in use."],
  [null, "/agent-checkout/.worktrees/feature", "The workspace is in use."],
] as const)("removal refuses an active or in-use workspace on %s", async (on, top, expected) => {
  const result = await removeWorktree(
    { top, main: "/repo", common: "/repo/.git", name: "repo", linked: true },
    on,
    [],
  );
  assert.equal(result, expected);
});

test.concurrent("an unreadable status refuses to remove", async ({ onTestFinished }) => {
  const { path, repo } = await linkedWorktree(onTestFinished);
  const missing = { ...repo, top: join(path, "gone") };
  assert.match(String(await removeWorktree(missing, null, [])), /safe removal/);
});
