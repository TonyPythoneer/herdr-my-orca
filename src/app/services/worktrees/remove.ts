import { agents, panes, spaces } from "herdr";
import { git, inside, type WorktreeRepo } from "@/app/services/worktrees/helpers";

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
    ["status", "--porcelain", "--ignored", "--untracked-files=all", "--ignore-submodules=none"],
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

function workspaceUsageBlocker(repo: WorktreeRepo, on: string | null): string {
  const root = repo.top.replace(/\\/g, "/");
  const insensitive = /^[a-z]:\//i.test(root) || root.startsWith("//");
  const normalize = (path: string): string => {
    const normalized = path.replace(/\\/g, "/");
    return insensitive ? normalized.toLowerCase() : normalized;
  };
  const normalizedRoot = normalize(root);
  const workspaces = spaces().filter(
    (space) => (space.machine ?? null) === on && inside(normalize(space.folder), normalizedRoot),
  );
  if (workspaces.some((space) => space.active)) return "This is the active workspace.";

  const workspaceIds = new Set(workspaces.map((space) => space.id));
  const tabs = new Set(workspaces.flatMap((space) => space.tabs.map((tab) => tab.id)));
  const currentAgents = agents();
  const agentInUse = currentAgents.some(
    (agent) =>
      workspaceIds.has(agent.space) && (agent.status === "working" || agent.status === "blocked"),
  );
  const activeAgentPanes = new Set(
    currentAgents
      .filter((agent) => agent.status === "working" || agent.status === "blocked")
      .map((agent) => agent.pane),
  );
  const terminalInUse = panes().some((pane) => {
    const inWorkspace = pane.tab && tabs.has(pane.tab);
    const inWorktree = pane.cwd && inside(normalize(pane.cwd), normalizedRoot);
    return (inWorkspace || inWorktree) && (pane.terminal || activeAgentPanes.has(pane.pane));
  });
  return agentInUse || terminalInUse ? "The workspace is in use." : "";
}

function matchesConfirmation(
  removal: WorktreeRemoval,
  ignored: readonly string[],
  changed: readonly string[],
): boolean {
  return (
    removal.changed.length === changed.length &&
    removal.changed.every((path, index) => path === changed[index]) &&
    removal.ignored.length === ignored.length &&
    removal.ignored.every((path, index) => path === ignored[index])
  );
}

export async function removeWorktree(
  repo: WorktreeRepo,
  on: string | null,
  confirmedIgnoredPaths: readonly string[],
  confirmedChangedPaths: readonly string[] = [],
): Promise<WorktreeRemoval | string> {
  const removal = await inspectRemoval(repo, on);
  if (typeof removal === "string") return removal;
  const blocker = removalBlocker(removal);
  if (blocker && confirmedChangedPaths.length === 0) return blocker;
  if (!matchesConfirmation(removal, confirmedIgnoredPaths, confirmedChangedPaths)) return removal;
  const usageBlocker = workspaceUsageBlocker(repo, on);
  if (usageBlocker) return usageBlocker;
  const result = await git(
    repo.main,
    ["worktree", "remove", ...(removal.changed.length ? ["--force"] : []), "--", repo.top],
    on,
  );
  return result.ok ? "" : result.err || "Git could not remove this worktree.";
}
