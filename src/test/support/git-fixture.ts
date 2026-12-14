import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type GitFixture = { root: string; repo: string };

const templateRoots = new Set<string>();

export function runGitSync(cwd: string, ...args: string[]): string {
  const result = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.invalid",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.invalid",
    },
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

export function runGitSyncStdin(cwd: string, input: string, ...args: string[]): string {
  const result = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    input,
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.invalid",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.invalid",
    },
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}

export function gitTemplate(prefix: string, build: (repo: string) => void): () => GitFixture {
  let template: GitFixture | null = null;
  return () => {
    if (template === null) {
      const root = mkdtempSync(join(tmpdir(), prefix));
      const repo = join(root, "repo");
      mkdirSync(repo);
      build(repo);
      templateRoots.add(root);
      template = { root, repo };
    }
    return template;
  };
}

export function copyGitTemplate(template: GitFixture, prefix: string): GitFixture {
  const root = mkdtempSync(join(tmpdir(), prefix));
  const repo = join(root, "repo");
  cpSync(template.repo, repo, { recursive: true });
  return { root, repo };
}

export function copyGitTemplateRoot(template: GitFixture, prefix: string): GitFixture {
  const root = mkdtempSync(join(tmpdir(), prefix));
  cpSync(template.root, root, { recursive: true });
  return { root, repo: join(root, "repo") };
}

export function cleanupGitTemplates(): void {
  for (const root of templateRoots) rmSync(root, { recursive: true, force: true });
  templateRoots.clear();
}
