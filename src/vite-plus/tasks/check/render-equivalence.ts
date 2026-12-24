import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type TreeDiff = { role: string; path: string; base: unknown; head: unknown };

type Json = Record<string, unknown>;

function joinPath(path: string, key: string): string {
  return path === "" ? key : `${path}.${key}`;
}

function pushDiff(role: string, path: string, base: unknown, head: unknown, out: TreeDiff[]): void {
  out.push({ role, path, base, head });
}

function walkArray(
  role: string,
  path: string,
  base: unknown[],
  head: unknown[],
  out: TreeDiff[],
): void {
  const length = Math.max(base.length, head.length);
  for (let index = 0; index < length; index += 1)
    walk(role, `${path}[${index}]`, base[index], head[index], out);
}

function walkObject(role: string, path: string, base: Json, head: Json, out: TreeDiff[]): void {
  for (const key of new Set([...Object.keys(base), ...Object.keys(head)]))
    walk(role, joinPath(path, key), base[key], head[key], out);
}

function walk(role: string, path: string, base: unknown, head: unknown, out: TreeDiff[]): void {
  if (Object.is(base, head)) return;
  if (base === undefined || head === undefined || base === null || head === null)
    return pushDiff(role, path, base, head, out);
  if (Array.isArray(base)) {
    if (Array.isArray(head)) walkArray(role, path, base, head, out);
    else pushDiff(role, path, base, head, out);
    return;
  }
  if (Array.isArray(head)) return pushDiff(role, path, base, head, out);
  if (typeof base === "object" && typeof head === "object")
    return walkObject(role, path, base as Json, head as Json, out);
  pushDiff(role, path, base, head, out);
}

export function diffTrees(base: TreeJson, head: TreeJson): TreeDiff[] {
  const out: TreeDiff[] = [];
  const roles = new Set([...Object.keys(base), ...Object.keys(head)]);
  for (const role of [...roles].sort()) walk(role, "", base[role], head[role], out);
  return out;
}

export type TreeJson = Record<string, unknown>;

const TEST_FILE = "src/test/app/role-render-trees.test.ts";
const SHARED_FIXTURE_FILES = [TEST_FILE, "src/test/support/header-test-host.ts"];

function run(command: string, args: string[], cwd: string): void {
  const result = spawnSync(command, args, { cwd, encoding: "utf8" });
  if (result.status !== 0)
    throw new Error(
      `${command} ${args.join(" ")} failed in ${cwd}\n${result.stdout}\n${result.stderr}`,
    );
}

function renderTrees(root: string, cwd: string): TreeJson {
  const file = join(mkdtempSync(join(tmpdir(), "orca-render-")), "trees.json");
  try {
    const result = spawnSync(
      "bun",
      ["--bun", "vitest", "run", TEST_FILE, "--fsModuleCache=false"],
      {
        cwd,
        encoding: "utf8",
        env: { ...process.env, ORCA_RENDER_TREES_OUT: file },
      },
    );
    if (result.status !== 0)
      throw new Error(`render tree test failed in ${cwd}\n${result.stdout}\n${result.stderr}`);
    return JSON.parse(readFileSync(file, "utf8")) as TreeJson;
  } finally {
    rmSync(file, { force: true });
  }
}

export function hasBunLock(ref: string, cwd: string): boolean {
  return spawnSync("git", ["cat-file", "-e", `${ref}:bun.lock`], { cwd }).status === 0;
}

function argValue(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

function expectedRoles(): string[] {
  const roles: string[] = [];
  for (let index = 0; index < process.argv.length; index += 1)
    if (process.argv[index] === "--expect" && process.argv[index + 1])
      roles.push(process.argv[index + 1]);
  return roles.sort();
}

function main(): void {
  const baseRef = argValue("--base");
  if (!baseRef) {
    console.error("usage: render-equivalence --base <ref> [--expect <role>]...");
    process.exitCode = 2;
    return;
  }
  const root = process.cwd();
  if (!hasBunLock(baseRef, root)) {
    console.error(
      `render-equivalence: base ref ${baseRef} has no bun.lock (or does not exist). Only post-migration refs with the Bun toolchain can be compared; pre-migration refs cannot be installed with bun install --frozen-lockfile.`,
    );
    process.exitCode = 2;
    return;
  }
  const head = renderTrees(root, root);
  const worktree = mkdtempSync(join(tmpdir(), "orca-base-"));
  try {
    run("git", ["worktree", "add", "--detach", worktree, baseRef], root);
    for (const file of SHARED_FIXTURE_FILES) copyFileSync(join(root, file), join(worktree, file));
    run("bun", ["install", "--frozen-lockfile"], worktree);
    const base = renderTrees(root, worktree);
    const expected = new Set(expectedRoles());
    const unexpected = diffTrees(base, head).filter((diff) => !expected.has(diff.role));
    const uncovered = Object.keys(head).filter((role) => (head[role] as Json)?.uncovered);
    for (const role of uncovered) console.log(`uncovered: ${role}`);
    if (unexpected.length === 0) {
      console.log("render equivalence: 0 unexpected differences");
      return;
    }
    for (const diff of unexpected)
      console.log(
        `${diff.role} ${diff.path || "<root>"}\n  base: ${JSON.stringify(diff.base)}\n  head: ${JSON.stringify(diff.head)}`,
      );
    process.exitCode = 1;
  } finally {
    rmSync(worktree, { recursive: true, force: true });
  }
}

if (import.meta.main) main();
