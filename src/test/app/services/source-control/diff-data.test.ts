import { APP_PREFIX } from "@/settings/definitions/app";
import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { mkdirSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { execFile } from "node:child_process";
import {
  cleanupGitTemplates,
  copyGitTemplate,
  gitTemplate,
  runGitSync,
} from "@/test/support/git-fixture";
import { loadDiff, type Exec, type ExecOptions } from "@/app/apis/system/git/diff-data";
import { diffRows } from "@/app/models/source-control/diff-rows";

const gitExec: Exec = (cmd, args, opts: ExecOptions) =>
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

const emptyTemplate = gitTemplate(`${APP_PREFIX}-diff-empty-template-`, (repo) => {
  runGitSync(repo, "init", "-q");
});

const namesTemplate = gitTemplate(`${APP_PREFIX}-diff-names-template-`, (repo) => {
  runGitSync(repo, "init", "-q");
  mkdirSync(join(repo, "folder b"));
  for (const name of ["folder b/file.txt", "line\nbreak.txt", "中文.txt"])
    writeFileSync(join(repo, name), "before\n");
  runGitSync(repo, "add", "--", ".");
  runGitSync(repo, "commit", "-qm", "base");
});

const sectionTemplate = gitTemplate(`${APP_PREFIX}-diff-section-template-`, (repo) => {
  runGitSync(repo, "init", "-q");
  for (const path of [":(glob)*", "staged", "other"])
    writeFileSync(join(repo, path), `base ${path}\n`);
  runGitSync(repo, "add", "--", ".");
  runGitSync(repo, "commit", "-qm", "base");
});

test.concurrent("unborn and committed repositories show the requested staged, unstaged and untracked data", async () => {
  const { root: fixtureRoot, repo: root } = copyGitTemplate(emptyTemplate(), `${APP_PREFIX}-diff-`);
  const git = (...args: string[]) => {
    runGitSync(root, ...args);
  };
  try {
    const special = ":(glob)*",
      untracked = "-新 file.txt";
    writeFileSync(join(root, special), "staged content\n");
    writeFileSync(join(root, "other"), "other content\n");
    git("add", "--", ".");
    writeFileSync(join(root, special), "unstaged content\n");
    writeFileSync(join(root, untracked), "untracked content\n");
    const target = { root, on: null };
    const all = await loadDiff({ ...target, all: true }, gitExec);
    assert.ok(all.includes("No initial commit: staged and unstaged changes are shown separately"));
    assert.ok(all.includes("Staged changes") && all.includes("Unstaged changes"));
    assert.ok(
      all.includes("+staged content") &&
        all.includes("+unstaged content") &&
        all.includes("+untracked content"),
    );
    const staged = await loadDiff(
      { ...target, path: special, section: "staged", status: "A" },
      gitExec,
    );
    assert.ok(staged.includes("+staged content"));
    assert.ok(!staged.includes("+other content"));
    const unstaged = await loadDiff(
      { ...target, path: special, section: "changes", status: "M" },
      gitExec,
    );
    assert.ok(unstaged.includes("-staged content") && unstaged.includes("+unstaged content"));
    const fresh = await loadDiff(
      { ...target, path: untracked, section: "changes", status: "U" },
      gitExec,
    );
    assert.ok(fresh.includes("+untracked content"));
    git("commit", "-qm", "first");
    const committed = await loadDiff({ ...target, all: true }, gitExec);
    assert.ok(!committed.some((line) => line.startsWith("No initial commit")));
    assert.ok(committed.includes("+unstaged content") && committed.includes("+untracked content"));
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});

test.concurrent("all-changes preview explicitly reports omitted untracked files", async () => {
  const { root: fixtureRoot, repo: root } = copyGitTemplate(
    emptyTemplate(),
    `${APP_PREFIX}-diff-limit-`,
  );
  try {
    for (let i = 0; i < 22; i++) writeFileSync(join(root, `file-${i}`), `${i}\n`);
    const lines = await loadDiff({ root, on: null, all: true }, gitExec);
    assert.ok(lines.includes("… 2 untracked file(s) omitted from preview"));
    assert.equal(lines.filter((line) => line.startsWith("diff --git ")).length, 20);
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});

test.concurrent("empty untracked files and vanished files do not look like no changes", async () => {
  const { root: fixtureRoot, repo: root } = copyGitTemplate(
    emptyTemplate(),
    `${APP_PREFIX}-diff-empty-`,
  );
  try {
    const all = { root, on: null, all: true };
    assert.ok((await loadDiff(all, gitExec)).includes("No changes"));
    writeFileSync(join(root, "empty"), "");
    assert.ok((await loadDiff(all, gitExec)).includes("Untracked empty file: empty"));
    assert.deepEqual(
      await loadDiff({ root, on: null, path: "empty", status: "U", section: "changes" }, gitExec),
      ["Untracked empty file: empty"],
    );
    await assert.rejects(
      loadDiff({ root, on: null, path: "missing", status: "U", section: "changes" }, gitExec),
      /access|No such/i,
    );
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});

test.concurrent("binary and long untracked diffs show their limitations", async () => {
  const { root: fixtureRoot, repo: root } = copyGitTemplate(
    emptyTemplate(),
    `${APP_PREFIX}-diff-binary-`,
  );
  try {
    writeFileSync(join(root, "binary"), Buffer.from([0, 1, 2]));
    writeFileSync(
      join(root, "large"),
      `${Array.from({ length: 6000 }, (_, i) => `line-${i}`).join("\n")}\n`,
    );
    const binary = await loadDiff(
      { root, on: null, path: "binary", status: "U", section: "changes" },
      gitExec,
    );
    assert.ok(binary.includes("Binary file · no text diff"));
    const all = await loadDiff({ root, on: null, all: true }, gitExec);
    assert.ok(all.includes("Binary file · no text diff"));
    assert.equal(all.at(-1), "… diff cut at 5000 lines");
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});

test.concurrent("all-changes labels preserve ambiguous and Git-quoted real file names", async () => {
  const { root: fixtureRoot, repo: root } = copyGitTemplate(
    namesTemplate(),
    `${APP_PREFIX}-diff-names-`,
  );
  try {
    for (const name of ["folder b/file.txt", "line\nbreak.txt", "中文.txt"])
      writeFileSync(join(root, name), "after\n");
    const labels = diffRows(await loadDiff({ root, on: null, all: true }, gitExec))
      .filter((r) => r.kind === "F")
      .map((r) => r.text);
    assert.deepEqual(labels, ["folder b/file.txt", '"line\\nbreak.txt"', "中文.txt"]);
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});

test.concurrent("section previews contain only selected staged or unstaged plus untracked changes", async () => {
  const { root: fixtureRoot, repo: root } = copyGitTemplate(
    sectionTemplate(),
    `${APP_PREFIX}-section-`,
  );
  const git = (...args: string[]) => {
    runGitSync(root, ...args);
  };
  try {
    writeFileSync(join(root, ":(glob)*"), "index version\n");
    writeFileSync(join(root, "staged"), "staged only\n");
    git("--literal-pathspecs", "add", "--", ":(glob)*", "staged");
    writeFileSync(join(root, ":(glob)*"), "working version\n");
    writeFileSync(join(root, "other"), "unselected change\n");
    writeFileSync(join(root, "new"), "untracked content\n");
    const staged = await loadDiff(
      { root, on: null, sectionAll: true, section: "staged", paths: [":(glob)*", "staged"] },
      gitExec,
    );
    assert.ok(staged.includes("+index version") && staged.includes("+staged only"));
    assert.ok(
      !staged.includes("+working version") &&
        !staged.includes("+untracked content") &&
        !staged.includes("+unselected change"),
    );
    const changesTarget = {
      root,
      on: null,
      sectionAll: true,
      section: "changes",
      paths: [":(glob)*", "new"],
      limited: true,
    };
    const changes = await loadDiff(changesTarget, gitExec);
    assert.ok(
      changes.includes("-index version") &&
        changes.includes("+working version") &&
        changes.includes("+untracked content"),
    );
    assert.ok(!changes.includes("+staged only") && !changes.includes("+unselected change"));
    assert.ok(changes.includes("Only the files shown in Source Control are included"));
    git("add", "--", "new");
    const refreshed = await loadDiff(changesTarget, gitExec);
    assert.ok(!refreshed.includes("+untracked content"));
    unlinkSync(join(root, ":(glob)*"));
    mkdirSync(join(root, ":(glob)*"));
    writeFileSync(join(root, ":(glob)*", "child"), "new child outside selected file\n");
    await assert.rejects(loadDiff(changesTarget, gitExec), /became a directory/);
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});

test.concurrent("section preview shows untracked file limits in an unborn repository", async () => {
  const { root: fixtureRoot, repo: root } = copyGitTemplate(
    emptyTemplate(),
    `${APP_PREFIX}-section-limit-`,
  );
  try {
    const paths = Array.from({ length: 22 }, (_, i) => `file-${i}`);
    for (const path of paths) writeFileSync(join(root, path), `${path}\n`);
    const lines = await loadDiff(
      { root, on: null, sectionAll: true, section: "changes", paths },
      gitExec,
    );
    assert.ok(lines.includes("… 2 untracked file(s) omitted from preview"));
    assert.equal(lines.filter((line) => line.startsWith("diff --git ")).length, 20);
    assert.deepEqual(
      await loadDiff({ root, on: null, sectionAll: true, section: "staged", paths }, gitExec),
      ["No changes"],
    );
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});
