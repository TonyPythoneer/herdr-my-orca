import { APP_PREFIX } from "../../../config/definitions/app.js";
import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import {
  forcePushConfirmed,
  forcePushTarget,
  type PushGit,
} from "../../../../src/services/source-control/push-target.js";

test("confirmed force push uses an exact lease and cannot overwrite an advanced remote", async () => {
  const temp = mkdtempSync(join(tmpdir(), `${APP_PREFIX}-force-`));
  const root = join(temp, "work"),
    remote = join(temp, "remote.git");
  mkdirSync(root);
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
    must("init", "-q");
    must("config", "user.name", "Test");
    must("config", "user.email", "test@example.invalid");
    must("commit", "--allow-empty", "-qm", "base");
    must("init", "--bare", "-q", remote);
    must("remote", "add", "origin", remote);
    must("push", "-qu", "origin", "HEAD");
    const branch = must("symbolic-ref", "--short", "HEAD"),
      base = must("rev-parse", "HEAD");
    must("branch", "other");
    must("checkout", "-q", "other");
    must("commit", "--allow-empty", "-qm", "remote update");
    must("push", "-q", "origin", "other");
    const advanced = must("rev-parse", "HEAD");
    must("checkout", "-q", branch);
    must("commit", "--allow-empty", "-qm", "local update");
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
    assert.equal(must("--git-dir", remote, "rev-parse", target.ref), target.oid);
    assert.equal(must("--git-dir", remote, "rev-parse", "refs/heads/other"), advanced);
    must("commit", "--allow-empty", "-qm", "changed after confirmation");
    await assert.rejects(
      forcePushConfirmed(git, target, () => true),
      /changed/,
    );
    assert.equal(must("--git-dir", remote, "rev-parse", target.ref), target.oid);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
