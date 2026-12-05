import {
  appHome,
  readTextFile,
  setShared,
  shared,
  type AgentInfo,
  type PaneInfo,
  type SpaceInfo,
} from "herdr";
import { APP_PREFIX } from "../../config/definitions/app.js";
import {
  MOD__SIDEBAR_PROJECTS_ID,
  MOD__WORKSPACE_SETTINGS_ID,
} from "../../config/definitions/mod-ids.js";
import {
  PROJECTS__CATALOG_SHARED_KEY,
  PROJECTS__GIT_SCOPE_KEY,
} from "../../config/system-settings/projects-policy.js";
import { listDirectories } from "../../apis/system/files/directory-listing.js";

const PROJECTS__SAVED_STORAGE_KEY = "projects.saved.v1";
const HERDR_LOCAL_STORAGE_FILE = /^store(?:-[a-f0-9]{16})?\.json$/;
const LEGACY_PROJECT_STORAGE_MODS = [
  `${APP_PREFIX}-sidebar-top`,
  MOD__WORKSPACE_SETTINGS_ID,
  MOD__SIDEBAR_PROJECTS_ID,
];

export type UserProject = { folder: string; machine: string | null };
export type ProjectRuntimeSnapshot = {
  spaces: SpaceInfo[];
  panes: PaneInfo[];
  agents: AgentInfo[];
  repoIds: Set<string>;
};

type GitCacheEntry = { repo?: unknown; worktrees?: unknown } | null | undefined;
type ProjectGitScope = Record<
  string,
  { repo: string; name: string; top: string | null; worktrees: Array<{ path: string }> }
>;

export function readProjectGitScope(): ProjectGitScope | null {
  const value = parseJson(shared(PROJECTS__GIT_SCOPE_KEY));
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as ProjectGitScope)
    : null;
}

function folderFromGitCacheKey(key: string): [string | null, string] | null {
  try {
    const value: unknown = JSON.parse(key);
    return Array.isArray(value) &&
      (value[0] === null || typeof value[0] === "string") &&
      typeof value[1] === "string"
      ? [value[0], value[1]]
      : null;
  } catch {
    return null;
  }
}

function isUserProject(value: unknown): value is UserProject {
  return (
    typeof value === "object" &&
    value !== null &&
    "folder" in value &&
    typeof value.folder === "string" &&
    value.folder.length > 0 &&
    "machine" in value &&
    (value.machine === null || (typeof value.machine === "string" && value.machine.length > 0))
  );
}

function parseJson(text: unknown): unknown {
  try {
    return typeof text === "string" ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

function projectsInStore(text: string | null): UserProject[] {
  const store = parseJson(text);
  if (typeof store !== "object" || store === null) return [];
  const catalog =
    PROJECTS__CATALOG_SHARED_KEY in store ? parseJson(store[PROJECTS__CATALOG_SHARED_KEY]) : null;
  const saved =
    PROJECTS__SAVED_STORAGE_KEY in store ? parseJson(store[PROJECTS__SAVED_STORAGE_KEY]) : null;
  return [
    ...(Array.isArray(catalog) ? catalog.filter(isUserProject) : []),
    ...(Array.isArray(saved) ? saved : []).flatMap((folder: unknown) =>
      typeof folder === "string" && folder.length > 0 ? [{ folder, machine: null }] : [],
    ),
  ];
}

function uniqueProjects(projects: readonly UserProject[]): UserProject[] {
  const seen = new Set<string>();
  return projects.filter((project) => {
    const key = JSON.stringify([project.machine, project.folder]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function readProjectsFromModStorage(path: string): Promise<UserProject[]> {
  for await (const entries of listDirectories([path], null)) {
    if (entries instanceof Error) throw entries;
    const stores = entries.filter(
      ({ name, dir, link }) => !dir && !link && HERDR_LOCAL_STORAGE_FILE.test(name),
    );
    return (
      await Promise.all(
        stores.map(async ({ name }) => projectsInStore(await readTextFile(`${path}/${name}`))),
      )
    ).flat();
  }
  return [];
}

export async function initializeSharedProjectCatalog(): Promise<void> {
  if (Array.isArray(shared(PROJECTS__CATALOG_SHARED_KEY))) return;
  const dataPath = `${appHome()}/data`;
  let legacyMods: string[] = [];
  for await (const entries of listDirectories([dataPath], null)) {
    if (entries instanceof Error) {
      if (entries.code !== "ENOENT") throw entries;
      break;
    }
    legacyMods = entries
      .filter(({ name, dir }) => dir && LEGACY_PROJECT_STORAGE_MODS.includes(name))
      .map(({ name }) => name);
    break;
  }
  const projects = await Promise.all(
    legacyMods.map((mod) => readProjectsFromModStorage(`${dataPath}/${mod}`)),
  );
  if (!Array.isArray(shared(PROJECTS__CATALOG_SHARED_KEY)))
    setShared(PROJECTS__CATALOG_SHARED_KEY, uniqueProjects(projects.flat()));
}

export function readUserProjects(): UserProject[] {
  const projects = shared(PROJECTS__CATALOG_SHARED_KEY);
  return Array.isArray(projects) ? projects.filter(isUserProject) : [];
}

export function registerUserProjects(folders: readonly string[], machine: string | null): void {
  const projects = readUserProjects();
  projects.push(
    ...folders
      .filter((folder) => typeof folder === "string" && folder.length > 0)
      .map((folder) => ({ folder, machine })),
  );
  setShared(PROJECTS__CATALOG_SHARED_KEY, uniqueProjects(projects));
}

export function removeUserProject(folder: string, machine: string | null): void {
  const next = readUserProjects().filter(
    (project) => project.folder !== folder || project.machine !== machine,
  );
  setShared(PROJECTS__CATALOG_SHARED_KEY, next);
}

function isWindowsPath(path: string): boolean {
  return /^[A-Za-z]:[\\/]/.test(path) || path.startsWith("\\\\") || path.startsWith("//");
}

function normalizedPath(path: string, windows: boolean): string {
  const normalized = windows ? path.replaceAll("\\", "/").toLowerCase() : path;
  return normalized.length > 1 ? normalized.replace(/\/+$/, "") : normalized;
}

export function projectContainsFolder(projectFolder: string, folder: string): boolean {
  const windows = isWindowsPath(projectFolder);
  if (windows !== isWindowsPath(folder)) return false;
  const root = normalizedPath(projectFolder, windows);
  const path = normalizedPath(folder, windows);
  return path === root || (root === "/" ? path.startsWith("/") : path.startsWith(`${root}/`));
}

export function sameProjectFolder(left: string, right: string): boolean {
  return projectContainsFolder(left, right) && projectContainsFolder(right, left);
}

function matchesProject(
  projects: readonly UserProject[],
  machine: string | null,
  folder: string,
): boolean {
  return projects.some(
    (project) => project.machine === machine && sameProjectFolder(project.folder, folder),
  );
}

function projectCacheOwnership(
  projects: readonly UserProject[],
  gitCache: Record<string, GitCacheEntry>,
): { repoIds: Set<string>; worktreeFolders: Map<string | null, Set<string>> } {
  const repoIds = new Set<string>();
  const worktreeFolders = new Map<string | null, Set<string>>();
  for (const [key, info] of Object.entries(gitCache))
    addProjectCacheOwnership(key, info, projects, repoIds, worktreeFolders);
  return { repoIds, worktreeFolders };
}

function addProjectCacheOwnership(
  key: string,
  info: GitCacheEntry,
  projects: readonly UserProject[],
  repoIds: Set<string>,
  worktreeFolders: Map<string | null, Set<string>>,
): void {
  if (!info) return;
  const pair = folderFromGitCacheKey(key);
  if (!pair || !matchesProject(projects, pair[0], pair[1])) return;
  if (typeof info.repo === "string") repoIds.add(info.repo);
  if (!Array.isArray(info.worktrees)) return;
  const folders = worktreeFolders.get(pair[0]) ?? new Set<string>();
  for (const worktree of info.worktrees) {
    const path = cachedWorktreePath(worktree);
    if (path !== null) folders.add(path);
  }
  worktreeFolders.set(pair[0], folders);
}

function cachedWorktreePath(value: unknown): string | null {
  if (typeof value !== "object" || value === null || !("path" in value)) return null;
  return typeof value.path === "string" ? value.path : null;
}

function belongsToProject(
  space: SpaceInfo,
  projects: readonly UserProject[],
  gitCache: Record<string, GitCacheEntry>,
  ownership: ReturnType<typeof projectCacheOwnership>,
): boolean {
  const machine = space.machine ?? null;
  const folder = typeof space.folder === "string" ? space.folder : null;
  if (!folder) return false;
  if (matchesProject(projects, machine, folder)) return true;
  if (
    [...(ownership.worktreeFolders.get(machine) ?? [])].some((path) =>
      sameProjectFolder(path, folder),
    )
  )
    return true;
  const cachedRepo = gitCache[JSON.stringify([machine, folder])]?.repo;
  return typeof cachedRepo === "string" && ownership.repoIds.has(cachedRepo);
}

export function projectRuntimeSnapshot(
  projects: readonly UserProject[],
  spaces: readonly SpaceInfo[],
  panes: readonly PaneInfo[] = [],
  agents: readonly AgentInfo[] = [],
  gitCache: Record<string, GitCacheEntry> = readProjectGitScope() ?? {},
): ProjectRuntimeSnapshot {
  const ownership = projectCacheOwnership(projects, gitCache);
  const projectSpaces = spaces.filter((space) =>
    belongsToProject(space, projects, gitCache, ownership),
  );
  const projectIds = new Set(projectSpaces.map((space) => space.id));
  const projectTabs = new Set(
    projectSpaces.flatMap((space) => (space.tabs ?? []).map((tab) => tab.id)),
  );
  return {
    spaces: projectSpaces,
    panes: panes.filter((pane) => projectTabs.has(pane.tab)),
    agents: agents.filter((agent) => projectIds.has(agent.space)),
    repoIds: ownership.repoIds,
  };
}
