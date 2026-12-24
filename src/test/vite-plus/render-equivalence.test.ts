import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { diffTrees, hasBunLock } from "@/vite-plus/tasks/check/render-equivalence";

const node = (n: string, a: unknown[] = [], c: [string, unknown[]][] = []) => ({ n, a, c });

function repoWith(files: string[]): string {
  const dir = mkdtempSync(join(tmpdir(), "orca-lock-test-"));
  const git = (args: string[]) => execFileSync("git", args, { cwd: dir, stdio: "ignore" });
  git(["init", "-q"]);
  for (const file of files) writeFileSync(join(dir, file), "");
  git(["add", "."]);
  git([
    "-c",
    "user.name=render-test",
    "-c",
    "user.email=render-test@example.invalid",
    "-c",
    "commit.gpgsign=false",
    "commit",
    "-q",
    "-m",
    "init",
  ]);
  return dir;
}

describe("hasBunLock", () => {
  test.concurrent.each([
    { name: "ref with bun.lock", files: ["bun.lock"], ref: "HEAD", expected: true },
    { name: "ref without bun.lock", files: ["pnpm-lock.yaml"], ref: "HEAD", expected: false },
    { name: "unknown ref", files: ["bun.lock"], ref: "no-such-ref", expected: false },
  ])("$name -> $expected", ({ files, ref, expected }) => {
    const dir = repoWith(files);
    try {
      expect(hasBunLock(ref, dir)).toBe(expected);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("diffTrees", () => {
  test("returns no differences for identical trees", () => {
    const base = { a: node("div", [1], [["child", [node("span")]]]) };
    const head = { a: node("div", [1], [["child", [node("span")]]]) };
    expect(diffTrees(base, head)).toEqual([]);
  });

  test("reports an extra builder call with its path", () => {
    const base = { a: node("div", [], [["bg", ["#fff"]]]) };
    const head = {
      a: node(
        "div",
        [],
        [
          ["bg", ["#fff"]],
          ["px", [4]],
        ],
      ),
    };
    expect(diffTrees(base, head)).toEqual([
      { role: "a", path: "c[1]", base: undefined, head: ["px", [4]] },
    ]);
  });

  test("reports a role missing from the base", () => {
    const head = { a: node("div") };
    expect(diffTrees({}, head)).toEqual([{ role: "a", path: "", base: undefined, head: head.a }]);
  });
});
