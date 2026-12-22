import {
  appHome,
  readTextFile,
  setShared,
  shared,
  type AgentInfo,
  type PaneInfo,
  type SpaceInfo,
} from "herdr";
import { APP_PREFIX } from "@/settings/definitions/app";
import {
  MOD__SIDEBAR_PROJECTS_ID,
  MOD__WORKSPACE_SETTINGS_ID,
} from "@/settings/definitions/mod-ids";
import {
  PROJECTS__CATALOG_SHARED_KEY,
  PROJECTS__GIT_SCOPE_KEY,
} from "@/settings/system-settings/projects-policy";
import { listDirectories } from "@/app/apis/system/files/directory-listing";
import { defineState, type SharedState } from "@/app/stores/shared-state";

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
export type ProjectGitScope = Record<
  string,
  { repo: string; name: string; top: string | null; worktrees: Array<{ path: string }> }
>;

function parseProjectGitScope(raw: unknown): ProjectGitScope | null | undefined {
  if (raw === null) return null;
  const value = typeof raw === "string" ? parseJson(raw) : raw;
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as ProjectGitScope)
    : undefined;
}

export const projectsGitScopeState: SharedState<ProjectGitScope | null> = defineState(
  PROJECTS__GIT_SCOPE_KEY,
  {
    init: () => null,
    parse: parseProjectGitScope,
  },
);

export function readProjectGitScope(): ProjectGitScope | null {
  return projectsGitScopeState.get();
}

const gitCacheKeyPairs = new Map<string, [string | null, string] | null>();

function folderFromGitCacheKey(key: string): [string | null, string] | null {
  if (gitCacheKeyPairs.has(key)) return gitCacheKeyPairs.get(key) ?? null;
  let pair: [string | null, string] | null = null;
  try {
    const value: unknown = JSON.parse(key);
    if (
      Array.isArray(value) &&
      (value[0] === null || typeof value[0] === "string") &&
      typeof value[1] === "string"
    )
      pair = [value[0], value[1]];
  } catch {
    pair = null;
  }
  gitCacheKeyPairs.set(key, pair);
  return pair;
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
  if (!Array.isArray(shared(PROJECTS__CATALOG_SHARED_KEY))) {
    const stored = uniqueProjects(projects.flat());
    setShared(PROJECTS__CATALOG_SHARED_KEY, stored);
    catalogCache = { raw: stored, value: stored };
  }
}

let catalogCache: { raw: unknown; value: UserProject[] } | undefined;

export function readUserProjects(): UserProject[] {
  const raw = shared(PROJECTS__CATALOG_SHARED_KEY);
  if (catalogCache && Object.is(catalogCache.raw, raw)) return catalogCache.value;
  const value = Array.isArray(raw) ? raw.filter(isUserProject) : [];
  catalogCache = { raw, value };
  return value;
}

export function registerUserProjects(folders: readonly string[], machine: string | null): void {
  const additions = folders
    .filter((folder) => typeof folder === "string" && folder.length > 0)
    .map((folder) => ({ folder, machine }));
  const stored = uniqueProjects([...readUserProjects(), ...additions]);
  setShared(PROJECTS__CATALOG_SHARED_KEY, stored);
  catalogCache = { raw: stored, value: stored };
}

export function removeUserProject(folder: string, machine: string | null): void {
  const next = readUserProjects().filter(
    (project) => project.folder !== folder || project.machine !== machine,
  );
  setShared(PROJECTS__CATALOG_SHARED_KEY, next);
  catalogCache = { raw: next, value: next };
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

function folderIndexKey(folder: string): string {
  const windows = isWindowsPath(folder);
  return `${windows ? "w" : "p"}:${normalizedPath(folder, windows)}`;
}

type ProjectFolderIndex = Map<string | null, Set<string>>;

function projectFolderIndex(projects: readonly UserProject[]): ProjectFolderIndex {
  const index: ProjectFolderIndex = new Map();
  for (const project of projects) {
    const keys = index.get(project.machine) ?? new Set<string>();
    keys.add(folderIndexKey(project.folder));
    index.set(project.machine, keys);
  }
  return index;
}

function indexHasFolder(
  index: ProjectFolderIndex,
  machine: string | null,
  folder: string,
): boolean {
  return index.get(machine)?.has(folderIndexKey(folder)) ?? false;
}

type ProjectCacheOwnership = {
  repoIds: Set<string>;
  worktreeKeys: Map<string | null, Set<string>>;
};

function projectCacheOwnership(
  index: ProjectFolderIndex,
  gitCache: Record<string, GitCacheEntry>,
): ProjectCacheOwnership {
  const repoIds = new Set<string>();
  const worktreeKeys = new Map<string | null, Set<string>>();
  for (const [key, info] of Object.entries(gitCache))
    addProjectCacheOwnership(key, info, index, repoIds, worktreeKeys);
  return { repoIds, worktreeKeys };
}

function addProjectCacheOwnership(
  key: string,
  info: GitCacheEntry,
  index: ProjectFolderIndex,
  repoIds: Set<string>,
  worktreeKeys: Map<string | null, Set<string>>,
): void {
  if (!info) return;
  const pair = folderFromGitCacheKey(key);
  if (!pair || !indexHasFolder(index, pair[0], pair[1])) return;
  if (typeof info.repo === "string") repoIds.add(info.repo);
  if (!Array.isArray(info.worktrees)) return;
  const keys = worktreeKeys.get(pair[0]) ?? new Set<string>();
  for (const worktree of info.worktrees) {
    const path = cachedWorktreePath(worktree);
    if (path !== null) keys.add(folderIndexKey(path));
  }
  worktreeKeys.set(pair[0], keys);
}

let ownershipCache:
  | {
      gitScope: ProjectGitScope;
      projects: readonly UserProject[];
      ownership: ProjectCacheOwnership;
    }
  | undefined;

function ownershipFor(
  projects: readonly UserProject[],
  gitCache: Record<string, GitCacheEntry>,
  index: ProjectFolderIndex,
): ProjectCacheOwnership {
  const scope = readProjectGitScope();
  if (scope && gitCache === scope) {
    if (ownershipCache?.gitScope === scope && ownershipCache.projects === projects)
      return ownershipCache.ownership;
    const ownership = projectCacheOwnership(index, gitCache);
    ownershipCache = { gitScope: scope, projects, ownership };
    return ownership;
  }
  return projectCacheOwnership(index, gitCache);
}

function cachedWorktreePath(value: unknown): string | null {
  if (typeof value !== "object" || value === null || !("path" in value)) return null;
  return typeof value.path === "string" ? value.path : null;
}

function belongsToProject(
  space: SpaceInfo,
  index: ProjectFolderIndex,
  gitCache: Record<string, GitCacheEntry>,
  ownership: ProjectCacheOwnership,
): boolean {
  const machine = space.machine ?? null;
  const folder = typeof space.folder === "string" ? space.folder : null;
  if (!folder) return false;
  if (indexHasFolder(index, machine, folder)) return true;
  if (ownership.worktreeKeys.get(machine)?.has(folderIndexKey(folder))) return true;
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
  const index = projectFolderIndex(projects);
  const ownership = ownershipFor(projects, gitCache, index);
  const projectSpaces = spaces.filter((space) =>
    belongsToProject(space, index, gitCache, ownership),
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
