import { APP_PREFIX } from "@/settings/definitions/app";
import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import {
  cleanupGitTemplates,
  copyGitTemplateRoot,
  gitTemplate,
  runGitSync,
  runGitSyncStdin,
} from "@/test/support/git-fixture";
import {
  forcePushConfirmed,
  forcePushTarget,
  type PushGit,
} from "@/app/models/source-control/push-target";

test.afterAll(() => cleanupGitTemplates());

let templateBase = "";
let templateAdvanced = "";

const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";

const forceTemplate = gitTemplate(`${APP_PREFIX}-force-template-`, (repo) => {
  runGitSync(repo, "init", "-q", "-b", "main");
  runGitSync(repo, "init", "--bare", "-q", join(repo, "..", "remote.git"));
  runGitSync(repo, "remote", "add", "origin", "../remote.git");
  templateBase = runGitSync(repo, "commit-tree", EMPTY_TREE, "-m", "base");
  templateAdvanced = runGitSync(
    repo,
    "commit-tree",
    "-p",
    templateBase,
    EMPTY_TREE,
    "-m",
    "remote update",
  );
  const local = runGitSync(
    repo,
    "commit-tree",
    "-p",
    templateBase,
    EMPTY_TREE,
    "-m",
    "local update",
  );
  runGitSyncStdin(
    repo,
    `update refs/heads/main ${templateBase}\nupdate refs/heads/other ${templateAdvanced}\n`,
    "update-ref",
    "--stdin",
  );
  runGitSync(repo, "push", "-qu", "origin", "HEAD");
  runGitSync(repo, "push", "-q", "origin", "other");
  runGitSync(repo, "update-ref", "refs/heads/main", local);
});

test("confirmed force push uses an exact lease and cannot overwrite an advanced remote", async () => {
  const { root: temp, repo: root } = copyGitTemplateRoot(forceTemplate(), `${APP_PREFIX}-force-`);
  const remote = join(temp, "remote.git");
  const base = templateBase,
    advanced = templateAdvanced;
  const run = (args: string[]) => spawnSync("git", args, { cwd: root, encoding: "utf8" });
  const git: PushGit = async (args) => {
    const r = run(args);
    return { code: r.status as number, stdout: r.stdout, stderr: r.stderr };
  };
  const must = (...args: string[]) => {
    const r = run(args);
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  };
  try {
    const target = await forcePushTarget(git);
    assert.equal(target.expected, base);
    must("--git-dir", remote, "update-ref", target.ref, advanced);
    const rejected = await forcePushConfirmed(git, target, () => true);
    assert.notEqual(rejected.code, 0);
    assert.equal(must("--git-dir", remote, "rev-parse", target.ref), advanced);
    await assert.rejects(
      forcePushConfirmed(git, target, () => false),
      /cancelled/,
    );
    must("update-ref", target.leaseTracking as string, advanced);
    await assert.rejects(
      forcePushConfirmed(git, target, () => true),
      /changed/,
    );
    assert.equal(must("--git-dir", remote, "rev-parse", target.ref), advanced);
    must("update-ref", target.leaseTracking as string, base);
    must("--git-dir", remote, "update-ref", target.ref, base);
    assert.equal((await forcePushConfirmed(git, target, () => true)).code, 0);
    assert.deepEqual(
      must("--git-dir", remote, "rev-parse", target.ref, "refs/heads/other").split("\n"),
      [target.oid, advanced],
    );
    runGitSync(root, "commit", "--allow-empty", "-qm", "changed after confirmation");
    await assert.rejects(
      forcePushConfirmed(git, target, () => true),
      /changed/,
    );
    assert.equal(must("--git-dir", remote, "rev-parse", target.ref), target.oid);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
