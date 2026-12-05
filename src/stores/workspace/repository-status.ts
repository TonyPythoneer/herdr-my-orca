import type { ExecResult } from "herdr";
import {
  parseNumstat,
  statusRows,
  statusSections,
  type Entry,
  type Section,
} from "../../models/source-control/change-status.js";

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
): Promise<{
  root: string | null;
  files: Entry[];
  limited: boolean;
  hiddenSections?: ReadonlySet<Section>;
  stale?: boolean;
}> {
  const stale = { root: null, files: [], limited: false, stale: true };
  const top = await git(["rev-parse", "--show-toplevel"], { cwd, on });
  if (!isCurrent()) return stale;
  if (top.code !== 0) return { root: null, files: [], limited: false };
  const root = top.stdout.trim();
  const run = (args: string[]) => git(args, { cwd: root, on });
  const status = await run([
    "status",
    "--porcelain=v1",
    "-z",
    "--no-renames",
    "--untracked-files=all",
  ]);
  if (!isCurrent()) return stale;
  if (status.code !== 0) throw new Error(status.stderr);
  const staged = await run(["diff", "--cached", "--numstat", "-z", "--no-renames"]);
  if (!isCurrent()) return stale;
  if (staged.code !== 0) throw new Error(staged.stderr);
  const unstaged = await run(["diff", "--numstat", "-z", "--no-renames"]);
  if (!isCurrent()) return stale;
  if (unstaged.code !== 0) throw new Error(unstaged.stderr);
  const stagedStats = parseNumstat(staged.stdout),
    unstagedStats = parseNumstat(unstaged.stdout),
    entries = status.stdout.split("\0").filter(Boolean);
  const hiddenSections = new Set<Section>();
  for (let index = limit; index < entries.length && hiddenSections.size < 3; index++) {
    for (const section of statusSections(entries[index].slice(0, 2))) hiddenSections.add(section);
  }
  return {
    root,
    files: entries
      .slice(0, limit)
      .flatMap((entry) => statusRows(entry, stagedStats, unstagedStats)),
    limited: entries.length > limit,
    hiddenSections,
  };
}
