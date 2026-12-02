import { git, type WorktreeRepo } from "./helpers.js";

export type WorktreeRemoval = { changed: string[]; ignored: string[] };

export const parseRemovalStatus = (status: string): WorktreeRemoval => {
  const lines = status.split("\n").filter(Boolean);
  const pathOf = (line: string): string => line.slice(3);
  return {
    changed: lines.filter((line) => !line.startsWith("!! ")).map(pathOf),
    ignored: lines
      .filter((line) => line.startsWith("!! "))
      .map(pathOf)
      .sort(),
  };
};

export async function inspectRemoval(
  repo: WorktreeRepo,
  on: string | null,
): Promise<WorktreeRemoval | string> {
  if (!repo.linked) return "Only linked worktrees can be removed.";
  const status = await git(
    repo.top,
    ["status", "--porcelain", "--ignored", "--untracked-files=all"],
    on,
  );
  if (!status.ok)
    return "Couldn't read this checkout's changes, so Git can't promise a safe removal.";
  return parseRemovalStatus(status.out);
}

export const removalBlocker = (removal: WorktreeRemoval): string => {
  const count = removal.changed.length;
  if (count === 0) return "";
  return count === 1
    ? "Commit or discard 1 changed file before removing this worktree."
    : `Commit or discard ${count} changed files before removing this worktree.`;
};

export async function removeWorktree(
  repo: WorktreeRepo,
  on: string | null,
  confirmedIgnoredPaths: readonly string[],
): Promise<WorktreeRemoval | string> {
  const removal = await inspectRemoval(repo, on);
  if (typeof removal === "string") return removal;
  const blocker = removalBlocker(removal);
  if (blocker) return blocker;
  if (
    removal.ignored.length !== confirmedIgnoredPaths.length ||
    removal.ignored.some((path, index) => path !== confirmedIgnoredPaths[index])
  )
    return removal;
  const result = await git(repo.main, ["worktree", "remove", "--", repo.top], on);
  return result.ok ? "" : result.err || "Git could not remove this worktree.";
}
