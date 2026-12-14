import { APP_PREFIX } from "@/settings/definitions/app";
import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
  symlinkSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { execFile } from "node:child_process";
import {
  cleanupGitTemplates,
  copyGitTemplate,
  gitTemplate,
  runGitSync,
} from "@/test/support/git-fixture";
import {
  assertDiscardUnchanged,
  discardSnapshot,
  type SnapshotExec,
} from "@/app/services/source-control/discard-snapshot";

const runExec: SnapshotExec = (cmd, args, opts) =>
  new Promise((resolve) =>
    execFile(cmd, args, { cwd: opts.cwd, encoding: "utf8" }, (error, stdout, stderr) =>
      resolve({
        code: error ? (typeof error.code === "number" ? error.code : -1) : 0,
        stdout,
        stderr,
      }),
    ),
  );

test.afterAll(() => cleanupGitTemplates());

const binaryName = ":(glob) file\n.bin";

const emptyTemplate = gitTemplate(`${APP_PREFIX}-snapshot-empty-template-`, (repo) => {
  runGitSync(repo, "init", "-q");
});

const binaryTemplate = gitTemplate(`${APP_PREFIX}-snapshot-binary-template-`, (repo) => {
  runGitSync(repo, "init", "-q");
  writeFileSync(join(repo, binaryName), Buffer.from([0, 1, 2]));
  runGitSync(repo, "add", "--", ".");
  runGitSync(repo, "commit", "-qm", "base");
});

const stagedTemplate = gitTemplate(`${APP_PREFIX}-snapshot-staged-template-`, (repo) => {
  runGitSync(repo, "init", "-q");
  writeFileSync(join(repo, "a"), "base a");
  writeFileSync(join(repo, "b"), "base b");
  runGitSync(repo, "add", "--", ".");
  runGitSync(repo, "commit", "-qm", "base");
});

test.concurrent("snapshot detects working content and index changes even when status stays modified", async () => {
  const { root: fixtureRoot, repo: root } = copyGitTemplate(
    binaryTemplate(),
    `${APP_PREFIX}-snapshot-`,
  );
  const git = (...args: string[]) => {
    runGitSync(root, ...args);
  };
  const exec = runExec;
  try {
    const name = binaryName,
      other = "untracked";
    writeFileSync(join(root, name), Buffer.from([0, 3, 4]));
    writeFileSync(join(root, other), "before");
    const target = { root, on: "host" },
      paths = [name, other];
    const before = await discardSnapshot(target, paths, exec);
    assert.equal(await discardSnapshot(target, paths, exec), before);
    await assertDiscardUnchanged(target, paths, before, exec);
    writeFileSync(join(root, name), Buffer.from([0, 5, 6]));
    assert.notEqual(await discardSnapshot(target, paths, exec), before);
    await assert.rejects(assertDiscardUnchanged(target, paths, before, exec), /changed/);
    assert.deepEqual(readFileSync(join(root, name)), Buffer.from([0, 5, 6]));
    writeFileSync(join(root, name), Buffer.from([0, 3, 4]));
    git("--literal-pathspecs", "add", "--", name);
    assert.notEqual(await discardSnapshot(target, paths, exec), before);
    writeFileSync(join(root, other), "after");
    assert.notEqual(await discardSnapshot(target, paths, exec), before);
    unlinkSync(join(root, other));
    symlinkSync("missing", join(root, other));
    await assert.rejects(discardSnapshot(target, paths, exec), /Symbolic link/);
    mkdirSync(join(root, "nested"));
    symlinkSync(root, join(root, "nested", "link"));
    await assert.rejects(discardSnapshot(target, ["nested/link/anything"], exec), /Unsafe/);
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});

test("cleaning a selected untracked file preserves ignored and unrelated files", () => {
  const { root: fixtureRoot, repo: root } = copyGitTemplate(
    emptyTemplate(),
    `${APP_PREFIX}-clean-`,
  );
  try {
    writeFileSync(join(root, ".gitignore"), "ignored\n");
    writeFileSync(join(root, "ignored"), "keep");
    writeFileSync(join(root, "other"), "keep");
    writeFileSync(join(root, "selected"), "delete");
    runGitSync(root, "--literal-pathspecs", "clean", "-f", "--", "selected");
    assert.equal(existsSync(join(root, "selected")), false);
    assert.equal(readFileSync(join(root, "ignored"), "utf8"), "keep");
    assert.equal(readFileSync(join(root, "other"), "utf8"), "keep");
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});

test.concurrent("discard snapshot rejects a symlink repository root", async () => {
  const { root: temp, repo: root } = copyGitTemplate(emptyTemplate(), `${APP_PREFIX}-repo-link-`);
  const link = join(temp, "link");
  try {
    writeFileSync(join(root, "file"), "content");
    symlinkSync(root, link);
    const exec = runExec;
    await assert.rejects(discardSnapshot({ root: link, on: null }, ["file"], exec), /Unsafe/);
    await assert.rejects(discardSnapshot({ root: `${link}/`, on: null }, ["file"], exec), /Unsafe/);
    assert.equal(readFileSync(join(root, "file"), "utf8"), "content");
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

test.concurrent("a changed index aborts a staged batch before reset", async () => {
  const { root: fixtureRoot, repo: root } = copyGitTemplate(
    stagedTemplate(),
    `${APP_PREFIX}-stage-`,
  );
  const git = (...args: string[]) => runGitSync(root, ...args);
  const exec = runExec;
  try {
    writeFileSync(join(root, "a"), "staged a");
    writeFileSync(join(root, "b"), "staged b");
    git("add", "--", ".");
    const target = { root, on: null },
      paths = ["a", "b"];
    const snapshot = await discardSnapshot(target, paths, exec);
    writeFileSync(join(root, "b"), "new staged b");
    git("add", "--", "b");
    const indexBefore = git("diff", "--cached", "--binary"),
      contentBefore = readFileSync(join(root, "a"), "utf8");
    await assert.rejects(
      (async () => {
        await assertDiscardUnchanged(target, paths, snapshot, exec);
        git("reset", "--quiet", "--", ...paths);
      })(),
      /changed/,
    );
    assert.equal(git("diff", "--cached", "--binary"), indexBefore);
    assert.equal(readFileSync(join(root, "a"), "utf8"), contentBefore);
    assert.equal(readFileSync(join(root, "b"), "utf8"), "new staged b");
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});
