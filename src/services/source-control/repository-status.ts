import type { ExecResult } from "herdr";
import { parseNumstat, statusRows, type Entry } from "./change-status.js";

type GitRunner = (
  args: string[],
  location: { cwd: string; on: string | null },
) => Promise<ExecResult>;

export async function loadRepositoryStatus(
  cwd: string,
  on: string | null,
  limit: number,
  git: GitRunner,
  isCurrent: () => boolean,
): Promise<{ root: string | null; files: Entry[]; limited: boolean; stale?: boolean }> {
  const top = await git(["rev-parse", "--show-toplevel"], { cwd, on });
  if (top.code !== 0) return { root: null, files: [], limited: false };
  if (!isCurrent()) return { root: null, files: [], limited: false, stale: true };
  const root = top.stdout.trim();
  const run = (args: string[]) => git(args, { cwd: root, on });
  const status = await run([
    "status",
    "--porcelain=v1",
    "-z",
    "--no-renames",
    "--untracked-files=all",
  ]);
  if (status.code !== 0) throw new Error(status.stderr);
  const staged = await run(["diff", "--cached", "--numstat", "-z", "--no-renames"]);
  const unstaged = await run(["diff", "--numstat", "-z", "--no-renames"]);
  if (staged.code !== 0) throw new Error(staged.stderr);
  if (unstaged.code !== 0) throw new Error(unstaged.stderr);
  const stagedStats = parseNumstat(staged.stdout),
    unstagedStats = parseNumstat(unstaged.stdout),
    entries = status.stdout.split("\0").filter(Boolean);
  return {
    root,
    files: entries
      .slice(0, limit)
      .flatMap((entry) => statusRows(entry, stagedStats, unstagedStats)),
    limited: entries.length > limit,
  };
}
