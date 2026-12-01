import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  inspectRemoval,
  parseRemovalStatus,
  removalBlocker,
  removeWorktree,
} from "../../../../src/services/worktrees/remove.js";
import { repoOf } from "../../../../src/services/worktrees/helpers.js";

vi.mock("herdr", () => ({
  exec: async (cmd: string, args: string[], opts?: { cwd?: string }) => {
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

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

async function linkedWorktree() {
  const root = mkdtempSync(join(tmpdir(), "wt-remove-"));
  const main = join(root, "main");
  mkdirSync(main);
  git(main, "init", "-b", "main");
  git(main, "config", "user.email", "test@example.com");
  git(main, "config", "user.name", "Test");
  writeFileSync(join(main, ".gitignore"), ".env\n");
  writeFileSync(join(main, "a.txt"), "one\n");
  git(main, "add", "-A");
  git(main, "commit", "-m", "one");
  const path = join(root, "linked");
  git(main, "worktree", "add", "-b", "linked", path);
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

test("a clean linked worktree is removed without force and its branch is kept", async () => {
  const { main, path, repo } = await linkedWorktree();
  assert.deepEqual(await inspectRemoval(repo, null), { changed: [], ignored: [] });
  assert.equal(await removeWorktree(repo, null), "");
  assert.equal(existsSync(path), false);
  assert.match(git(main, "branch", "--list", "linked"), /linked/);
});

test("ignored files are listed before removal and deleted with the checkout", async () => {
  const { path, repo } = await linkedWorktree();
  writeFileSync(join(path, ".env"), "secret\n");
  assert.deepEqual(await inspectRemoval(repo, null), { changed: [], ignored: [".env"] });
  assert.equal(await removeWorktree(repo, null), "");
  assert.equal(existsSync(path), false);
});

test("modified and untracked files block removal and nothing is deleted", async () => {
  const { path, repo } = await linkedWorktree();
  writeFileSync(join(path, "new.txt"), "x\n");
  writeFileSync(join(path, "a.txt"), "changed\n");
  const failure = await removeWorktree(repo, null);
  assert.match(failure, /2 changed files/);
  assert.equal(existsSync(join(path, "new.txt")), true);
});

test("the main checkout is never removed", async () => {
  const { main } = await linkedWorktree();
  const repo = (await repoOf(main, null))!;
  assert.equal(await removeWorktree(repo, null), "Only linked worktrees can be removed.");
  assert.equal(existsSync(main), true);
});

test("an unreadable status refuses to remove", async () => {
  const { path, repo } = await linkedWorktree();
  const missing = { ...repo, top: join(path, "gone") };
  assert.match(String(await removeWorktree(missing, null)), /safe removal/);
});
