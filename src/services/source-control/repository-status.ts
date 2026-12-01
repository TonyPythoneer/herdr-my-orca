import { SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT } from "../../config/system-settings/source-control.js";
import { readNumstat, statusRows, type Entry } from "./change-status.js";
import { gitIn } from "./git-commands.js";

export type RepositoryChanges =
  | { kind: "not-repository" }
  | { kind: "changes"; root: string; files: Entry[]; limited: boolean };

export async function readRepositoryChanges(
  cwd: string,
  on: string | null,
  isCurrent: () => boolean,
): Promise<RepositoryChanges | null> {
  const top = await gitIn({ root: cwd, on })(["rev-parse", "--show-toplevel"]);
  if (!isCurrent()) return null;
  if (top.code !== 0) return { kind: "not-repository" };
  const root = top.stdout.trim();
  const git = gitIn({ root, on });
  const status = await git([
    "status",
    "--porcelain=v1",
    "-z",
    "--no-renames",
    "--untracked-files=all",
  ]);
  if (status.code !== 0) throw new Error(status.stderr);
  const stagedStats = await readNumstat(git, [
    "diff",
    "--cached",
    "--numstat",
    "-z",
    "--no-renames",
  ]);
  const unstagedStats = await readNumstat(git, ["diff", "--numstat", "-z", "--no-renames"]);
  const rawEntries = status.stdout.split("\0").filter(Boolean);
  const files = rawEntries
    .slice(0, SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT)
    .flatMap((entry) => statusRows(entry, stagedStats, unstagedStats));
  return {
    kind: "changes",
    root,
    files,
    limited: rawEntries.length > SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT,
  };
}
