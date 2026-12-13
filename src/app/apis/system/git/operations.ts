import type { ExecResult } from "herdr";
import { chunkPaths } from "@/app/apis/system/git/options";
import type { Resolution } from "@/app/models/source-control/change-status";

export type GitRunner = (args: string[]) => Promise<ExecResult>;

const WORKSPACE_CHANGED_MESSAGE = "Workspace or host changed; remaining actions were cancelled.";

const failureText = (result: ExecResult): string => (result.stderr || result.stdout).trim();

export async function runGitSequence(
  git: GitRunner,
  commands: string[][],
  isCurrent: () => boolean,
): Promise<void> {
  for (const args of commands) {
    if (!isCurrent()) throw new Error(WORKSPACE_CHANGED_MESSAGE);
    const result = await git(args);
    if (result.code !== 0) throw new Error(failureText(result));
  }
}

export async function rebaseOntoRemoteBase(git: GitRunner): Promise<void> {
  const symbolic = await git(["symbolic-ref", "refs/remotes/origin/HEAD"]);
  const full = symbolic.code === 0 ? symbolic.stdout.trim() : "";
  const prefix = "refs/remotes/origin/";
  const base = full.startsWith(prefix) ? full.slice(prefix.length) : "";
  if (!base) throw new Error("Choose a remote base branch to rebase from");
  await runGitSequence(
    git,
    [
      ["fetch", "--prune", "origin", base],
      ["rebase", `origin/${base}`],
    ],
    () => true,
  );
}

export async function resolveConflictFile(
  git: GitRunner,
  path: string,
  resolution: Resolution,
  isCurrent: () => boolean,
): Promise<void> {
  const keepsDeletion = resolution === "keep_deletion";
  const command = keepsDeletion ? ["rm", "--force", "--quiet", "--", path] : ["add", "--", path];
  const status = await git([
    "--literal-pathspecs",
    "status",
    "--porcelain=v2",
    "-z",
    "--untracked-files=no",
    "--",
    path,
  ]);
  if (status.code !== 0) throw new Error(failureText(status));
  const record = status.stdout.split("\0").find((line) => line.startsWith("u "));
  if (!record)
    throw new Error(`${path} is no longer in conflict. Refresh to see its current state.`);
  if (!keepsDeletion && record.split(" ")[6] === "000000")
    throw new Error(
      `${path} has changed since this list loaded. Refresh to see its current state.`,
    );
  if (!isCurrent()) throw new Error("Workspace changed; conflict resolution cancelled.");
  const result = await git(["--literal-pathspecs", ...command]);
  if (result.code !== 0) throw new Error(failureText(result));
}

export async function discardPathsInTree(
  git: GitRunner,
  paths: string[],
  area: string,
  isCurrent: () => boolean,
): Promise<void> {
  const read = async (args: string[]): Promise<string> => {
    if (!isCurrent()) throw new Error(WORKSPACE_CHANGED_MESSAGE);
    const result = await git(args);
    if (result.code !== 0) throw new Error(failureText(result));
    return result.stdout;
  };
  if (area === "staged")
    for (const chunk of chunkPaths(paths)) await read(["reset", "--quiet", "--", ...chunk]);
  const tracked = new Set<string>();
  for (const chunk of chunkPaths(paths))
    for (const path of (await read(["ls-files", "-z", "--", ...chunk])).split("\0"))
      if (path) tracked.add(path);
  for (const chunk of chunkPaths(paths.filter((path) => tracked.has(path))))
    await read(["restore", "--worktree", "--", ...chunk]);
  for (const chunk of chunkPaths(paths.filter((path) => !tracked.has(path))))
    await read(["clean", "-f", "--", ...chunk]);
}

export const stageCommands = (paths: string[]): string[][] =>
  chunkPaths(paths).map((chunk) => ["add", "--", ...chunk]);

export const unstageCommands = (paths: string[]): string[][] =>
  chunkPaths(paths).map((chunk) => ["reset", "--quiet", "--", ...chunk]);

export const stageAllCommands = (): string[][] => [["add", "--all", "--", "."]];

export const discardFileCommands = (path: string, untracked: boolean): string[][] => [
  untracked ? ["clean", "-f", "--", path] : ["restore", "--worktree", "--", path],
];

export const REMOTE_COMMANDS: Record<"fetch" | "pull" | "sync" | "publish", string[][]> = {
  fetch: [["fetch", "--prune"]],
  pull: [["pull"]],
  sync: [["pull", "--rebase"], ["push"]],
  publish: [["push", "--set-upstream", "origin", "HEAD"]],
};
