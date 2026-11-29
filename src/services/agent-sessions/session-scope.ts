import { agents, type AgentInfo, type SpaceInfo } from "herdr";
import { AGENT } from "../../config/definitions/agent-catalog.js";
import type { Session } from "./omp-session-history.js";

export const SCOPE = { workspace: "workspace", project: "project", all: "all" } as const;
type GitEntry = { repo?: string; top?: string; worktrees?: Array<{ path?: string }> };
type GitCache = Record<string, GitEntry | null>;
const GIT_CACHE_KEY = "git.cache.v2";

function inFolder(root: string | null, path: string | null): boolean {
  return Boolean(
    root && path && (path === root || path.startsWith(root + "/") || root.startsWith(path + "/")),
  );
}

function gitCache(): GitCache {
  try {
    const cache: GitCache | null = JSON.parse(localStorage.getItem(GIT_CACHE_KEY) ?? "{}");
    return cache ?? {};
  } catch {
    return {};
  }
}

function addRepoPaths(paths: Set<string>, cache: GitCache, repo: string | null): void {
  if (!repo) return;
  for (const g of Object.values(cache)) {
    if (g?.repo !== repo) continue;
    if (g.top) paths.add(g.top);
    for (const wt of g.worktrees ?? []) {
      if (wt.path) paths.add(wt.path);
    }
  }
}

function findActiveGit(
  cache: GitCache,
  activeSpace: SpaceInfo,
  projectFolder: string | null,
): GitEntry | null {
  const activeKey = JSON.stringify([activeSpace.machine ?? null, projectFolder]);
  return (
    cache[activeKey] ??
    Object.values(cache).find(
      (g) =>
        g?.top === projectFolder || (g?.worktrees ?? []).some((wt) => wt.path === projectFolder),
    ) ??
    null
  );
}

export function resolveProjectScope(
  activeSpace: SpaceInfo | undefined,
  sp: SpaceInfo[],
): {
  projectFolder: string | null;
  projectPaths: Set<string>;
  isSameProject: (space: SpaceInfo | undefined) => boolean;
} {
  if (!activeSpace) {
    return { projectFolder: null, projectPaths: new Set(), isSameProject: () => false };
  }
  const projectFolder = activeSpace.folder ?? null;
  const cache = gitCache();
  const activeRepo = findActiveGit(cache, activeSpace, projectFolder)?.repo ?? null;
  const projectPaths = new Set<string>();
  if (projectFolder) projectPaths.add(projectFolder);
  addRepoPaths(projectPaths, cache, activeRepo);

  const sharesRepo = (space: SpaceInfo): boolean =>
    cache[JSON.stringify([space.machine ?? null, space.folder])]?.repo === activeRepo ||
    Boolean(space.folder && projectPaths.has(space.folder));

  const isSameProject = (space: SpaceInfo | undefined): boolean => {
    if (!space) return false;
    if (space.id === activeSpace.id) return true;
    if (activeRepo && sharesRepo(space)) return true;
    return Boolean(projectFolder && space.folder && inFolder(projectFolder, space.folder));
  };

  for (const s of sp) {
    if (s.folder && isSameProject(s)) {
      projectPaths.add(s.folder);
    }
  }

  return { projectFolder, projectPaths, isSameProject };
}

export function effectiveScopeOf(
  scope: string,
  workspaceAvailable: boolean,
  projectAvailable: boolean,
): string {
  if (scope === SCOPE.workspace && !workspaceAvailable) {
    return projectAvailable ? SCOPE.project : SCOPE.all;
  }
  if (scope === SCOPE.project && !projectAvailable) return SCOPE.all;
  return scope;
}

export function scopedHistory(
  history: Session[],
  scope: string,
  activeSpace: SpaceInfo | undefined,
  projectPaths: Set<string> | null,
): Session[] {
  if (scope === SCOPE.workspace && activeSpace?.folder) {
    return history.filter((s) => inFolder(activeSpace.folder, s.cwd));
  }
  if (scope === SCOPE.project && projectPaths) {
    const paths = [...projectPaths];
    return history.filter((s) => s.cwd && paths.some((p) => inFolder(p, s.cwd)));
  }
  return history;
}

export function searchedHistory(history: Session[], query: string): Session[] {
  if (!query) return history;
  return history.filter((s) =>
    [s.title, s.cwd || "", s.model || "", AGENT.omp].some((value) =>
      value.toLowerCase().includes(query),
    ),
  );
}

export function liveAgents(
  scope: string,
  activeSpace: SpaceInfo | undefined,
  sp: SpaceInfo[],
  projectAvailable: boolean,
  isSameProject: (space: SpaceInfo | undefined) => boolean,
): AgentInfo[] {
  const all = agents() ?? [];
  if (scope === SCOPE.workspace && activeSpace) {
    return all.filter((a) => a.space === activeSpace.id);
  }
  if (scope === SCOPE.project && projectAvailable) {
    return all.filter((a) => isSameProject(sp.find((x) => x.id === a.space)));
  }
  return all;
}
