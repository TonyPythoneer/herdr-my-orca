import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, readFile, stat } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import { join, basename } from "node:path";
import {
  cleanupGitTemplates,
  copyGitTemplate,
  gitTemplate,
  runGitSync,
} from "@/test/support/git-fixture";
import { ROOT } from "@/app/services/worktrees/helpers";

type ExecResult = { code: number; stdout: string; stderr: string };
type Run = { name: string; args?: Record<string, unknown> };
type ExecOptions = { cwd?: string; timeout?: number };

const host = vi.hoisted((): { home: string; runs: Run[] } => ({
  home: "/home/u",
  runs: [],
}));

const failureCode = (error: { code?: string | number | null }): number =>
  typeof error.code === "number" ? error.code : 1;

const exec = (cmd: string, args: string[], cwd?: string, timeout?: number): Promise<ExecResult> =>
  new Promise((resolve) => {
    execFile(cmd, args, { cwd, timeout, encoding: "utf8" }, (error, stdout, stderr) => {
      resolve({
        code: error ? failureCode(error) : 0,
        stdout: String(stdout),
        stderr: String(stderr),
      });
    });
  });

vi.mock("@/test/stubs/gpui-kit.ts", () => ({
  View: class View {},
  div: () => ({}),
  v_flex: () => ({}),
  h_flex: () => ({}),
}));
vi.mock("@/test/stubs/gpui-base.ts", () => ({
  InputState: {},
  Input: {},
  Scrollbar: {},
  v_flex: () => ({}),
  h_flex: () => ({}),
}));
vi.mock("@/test/stubs/herdr.ts", () => ({
  run: (name: string, args?: Record<string, unknown>) => host.runs.push({ name, args }),
  props: () => ({ action: "new" }),
  home: () => host.home,
  closeOverlay() {},
  theme: () => ({}),
  spaces: () => [],
  panes: () => [],
  agents: () => [],
  exec: (cmd: string, args: string[], opts?: ExecOptions) =>
    exec(cmd, args, opts?.cwd, opts?.timeout),
}));

import Worktree from "@/app/overlays/worktree-dialog/Worktree.herdr";

const git = async (cwd: string, ...args: string[]): Promise<string> => {
  const result = await exec("git", args, cwd);
  assert.equal(result.code, 0, result.stderr);
  return result.stdout.trim();
};

const exists = async (path: string): Promise<boolean> =>
  stat(path).then(
    () => true,
    () => false,
  );

test.afterAll(() => cleanupGitTemplates());

const repoTemplate = gitTemplate("wt-create-template-", (repo) => {
  runGitSync(repo, "init", "-b", "main");
  writeFileSync(join(repo, "a.txt"), "one\n");
  runGitSync(repo, "add", "a.txt");
  runGitSync(repo, "commit", "-m", "one");
});

function repo() {
  const copy = copyGitTemplate(repoTemplate(), "wt-create-");
  return { root: copy.root, dir: copy.repo };
}

function dialog(home: string, folder: string, text: string) {
  const view = new Worktree();
  Object.assign(view, {
    on: null,
    userHome: home,
    text,
    repo: {
      top: folder,
      main: folder,
      common: `${folder}/.git`,
      name: basename(folder),
      linked: false,
    },
  });
  return { view };
}

const runsFor = (folder: string): Run[] => host.runs.filter((run) => run.args?.folder === folder);

test.concurrent("a new branch creates a checkout under the Herdr worktree root and opens a space", async () => {
  const { root, dir } = await repo();
  const home = join(root, "home");
  await mkdir(home);
  const { view } = dialog(home, dir, "feat/login");
  assert.equal(await view.create(), "");
  const path = `${ROOT(home)}/repo/feat-login`;
  assert.equal(await exists(join(path, "a.txt")), true);
  assert.equal(await readFile(join(path, "a.txt"), "utf8"), "one\n");
  assert.equal((await git(dir, "rev-parse", "--verify", "refs/heads/feat/login")).length > 0, true);
  assert.equal(
    JSON.stringify(runsFor(path)),
    JSON.stringify([{ name: "space.new", args: { folder: path, machine: "" } }]),
  );
});

test.concurrent("an existing branch is checked out instead of recreated", async () => {
  const { root, dir } = await repo();
  const home = join(root, "home");
  await mkdir(home);
  await git(dir, "branch", "release");
  const { view } = dialog(home, dir, "release");
  assert.equal(await view.create(), "");
  assert.equal(await exists(join(ROOT(home), "repo", "release", "a.txt")), true);
  assert.equal((await git(dir, "rev-parse", "--verify", "refs/heads/release")).length > 0, true);
});

test.concurrent("invalid names are refused before Git runs", async () => {
  const { root, dir } = await repo();
  const home = join(root, "home");
  await mkdir(home);
  assert.equal(await dialog(home, dir, " ").view.create(), "Type a branch name.");
  assert.equal(await dialog(home, dir, "-x").view.create(), "Branch names cannot start with -.");
  assert.equal(
    await dialog(home, dir, "…").view.create(),
    "Branch name must contain a letter or number.",
  );
  assert.equal(await exists(join(ROOT(home), "repo")), false);
});

test.concurrent("a Git refusal is reported and no space is opened", async () => {
  const { root, dir } = await repo();
  const home = join(root, "home");
  await mkdir(home);
  const first = dialog(home, dir, "dup");
  assert.equal(await first.view.create(), "");
  const path = `${ROOT(home)}/repo/dup`;
  const opened = runsFor(path).length;
  const second = dialog(home, dir, "dup");
  const error = await second.view.create();
  assert.match(error, /already|used|exists/i);
  assert.equal(runsFor(path).length, opened);
});
