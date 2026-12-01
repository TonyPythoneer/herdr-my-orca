import { expect, it } from "vite-plus/test";
import type { ExecResult } from "herdr";
import {
  discardPathsInTree,
  rebaseOntoRemoteBase,
  resolveConflictFile,
  runGitSequence,
} from "../../../../src/services/source-control/git-operations.js";

const ok = (stdout = ""): ExecResult => ({ code: 0, stdout, stderr: "" });

function recorder(answer: (args: string[]) => ExecResult = () => ok()) {
  const calls: string[][] = [];
  return {
    calls,
    git: async (args: string[]) => {
      calls.push(args);
      return answer(args);
    },
  };
}

it("a sequence stops at the first failing command and reports its text", async () => {
  const { git, calls } = recorder((args) =>
    args[0] === "push" ? { code: 1, stdout: "", stderr: " rejected " } : ok(),
  );
  await expect(runGitSequence(git, [["pull"], ["push"], ["fetch"]], () => true)).rejects.toThrow(
    "rejected",
  );
  expect(calls).toEqual([["pull"], ["push"]]);
});

it("a sequence is cancelled before a command once the workspace changed", async () => {
  const { git, calls } = recorder();
  let current = true;
  const wrapped = async (args: string[]) => {
    current = false;
    return git(args);
  };
  await expect(runGitSequence(wrapped, [["add"], ["commit"]], () => current)).rejects.toThrow(
    "remaining actions were cancelled",
  );
  expect(calls).toEqual([["add"]]);
});

it("a rebase needs a remote base branch", async () => {
  const { git } = recorder(() => ({ code: 1, stdout: "", stderr: "" }));
  await expect(rebaseOntoRemoteBase(git)).rejects.toThrow("Choose a remote base branch");
  const found = recorder((args) =>
    args[0] === "symbolic-ref" ? ok("refs/remotes/origin/main\n") : ok(),
  );
  await rebaseOntoRemoteBase(found.git);
  expect(found.calls.slice(1)).toEqual([
    ["fetch", "--prune", "origin", "main"],
    ["rebase", "origin/main"],
  ]);
});

it("a conflict is only resolved while the file is still unmerged", async () => {
  const gone = recorder(() => ok(""));
  await expect(resolveConflictFile(gone.git, "a.ts", "mark_resolved", () => true)).rejects.toThrow(
    "no longer in conflict",
  );
  const record = "u UU N... 100644 100644 100644 000000 h1 h2 h3 a.ts";
  const removed = recorder((args) => (args.includes("status") ? ok(record + "\0") : ok()));
  await expect(
    resolveConflictFile(removed.git, "a.ts", "mark_resolved", () => true),
  ).rejects.toThrow("has changed since this list loaded");
  const live = "u UD N... 100644 100644 000000 100644 h1 h2 h3 a.ts";
  const kept = recorder((args) => (args.includes("status") ? ok(live + "\0") : ok()));
  await resolveConflictFile(kept.git, "a.ts", "keep_deletion", () => true);
  expect(kept.calls.at(-1)).toEqual([
    "--literal-pathspecs",
    "rm",
    "--force",
    "--quiet",
    "--",
    "a.ts",
  ]);
});

it("discarding restores tracked files and cleans untracked ones, unstaging first for staged", async () => {
  const { git, calls } = recorder((args) => (args[0] === "ls-files" ? ok("a.ts\0") : ok()));
  await discardPathsInTree(git, ["a.ts", "b.ts"], "staged", () => true);
  expect(calls.map((c) => c[0])).toEqual(["reset", "ls-files", "restore", "clean"]);
  expect(calls[2]).toEqual(["restore", "--worktree", "--", "a.ts"]);
  expect(calls[3]).toEqual(["clean", "-f", "--", "b.ts"]);
});
