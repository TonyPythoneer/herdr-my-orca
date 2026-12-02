import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  RELEASE_METADATA,
  SHA,
  checkReleaseManifest,
  checkRuntimePaths,
  unpackDelivery,
} from "./ci-delivery.ts";
import { MANIFEST_NAME } from "./write-manifest.ts";

type Release = { artifact: string; destination: string; source: string } | { rollback: string };

function git(repository: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd: repository, encoding: "utf8" }).trimEnd();
}

function checkReleaseTree(repository: string, tree: string): void {
  const paths = git(repository, "ls-tree", "-rz", tree)
    .split("\0")
    .filter(Boolean)
    .map((entry) => {
      const match = /^100(?:644|755) blob [a-f0-9]+\t(.+)$/.exec(entry);
      assert.ok(match, `non-regular distribution entry: ${entry}`);
      return match[1];
    });
  checkRuntimePaths(paths, true);
}

export function prepareRelease(repository: string, release: Release, runNumber: number): string {
  assert.ok(Number.isSafeInteger(runNumber) && runNumber > 0, "invalid distribution run number");
  const parent = git(repository, "rev-parse", "HEAD");
  const latestRun = Number(
    git(repository, "log", "-1", "--format=%(trailers:key=Distribution-Run,valueonly)", parent),
  );
  assert.ok(runNumber >= latestRun, "a newer distribution run has already published");
  let tree: string;
  let message: string;
  if ("rollback" in release) {
    const { rollback } = release;
    assert.ok(SHA.test(rollback), "expected a full published commit SHA");
    const history = git(repository, "rev-list", "--first-parent", parent).split("\n");
    assert.ok(
      history.includes(rollback),
      "rollback must name a commit on the distribution release history",
    );
    checkReleaseManifest(JSON.parse(git(repository, "show", `${rollback}:${RELEASE_METADATA}`)));
    tree = git(repository, "rev-parse", `${rollback}^{tree}`);
    message = `Restore verified Herdr distribution ${rollback}`;
  } else {
    const { artifact, destination, source } = release;
    unpackDelivery(artifact, destination, source);
    copyFileSync(join(artifact, MANIFEST_NAME), join(destination, RELEASE_METADATA));
    const gitDir = git(repository, "rev-parse", "--absolute-git-dir");
    git(repository, "read-tree", "--empty");
    git(
      destination,
      `--git-dir=${gitDir}`,
      `--work-tree=${resolve(destination)}`,
      "-c",
      "core.autocrlf=false",
      "add",
      "--all",
      "--force",
      "--",
      ".",
    );
    tree = git(repository, "write-tree");
    message = `Publish verified Herdr distribution from ${source}`;
  }
  checkReleaseTree(repository, tree);
  if (runNumber === latestRun && tree === git(repository, "rev-parse", `${parent}^{tree}`))
    return parent;
  return git(
    repository,
    "-c",
    "user.name=Herdr Distribution CI",
    "-c",
    "user.email=herdr-distribution-ci@users.noreply.github.com",
    "commit-tree",
    tree,
    "-p",
    parent,
    "-m",
    message,
    "-m",
    `Distribution-Run: ${runNumber}`,
  );
}

if (import.meta.main) {
  const [mode, repository, artifactOrCommit, destination, source] = process.argv.slice(2);
  assert.ok(repository && artifactOrCommit, "expected a distribution checkout and a delivery");
  const runNumber = Number(process.env.GITHUB_RUN_NUMBER);
  if (mode === "rollback" && !destination)
    console.log(prepareRelease(repository, { rollback: artifactOrCommit }, runNumber));
  else if (mode === "publish" && source && destination)
    console.log(
      prepareRelease(repository, { artifact: artifactOrCommit, destination, source }, runNumber),
    );
  else
    throw new Error(
      "usage: ci-prepare-distribution.ts publish <distribution repo> <artifact> <new directory> <source SHA> | rollback <distribution repo> <published SHA>",
    );
}
