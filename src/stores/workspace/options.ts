import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import { exec, machines, setShared, shared, spaces } from "herdr";
import { run } from "@/apis/native/herdr/core-routing";
import { FILES__LIST_ENTRIES_PER_FOLDER_COUNT } from "@/config/system-settings/files-policy";
import {
  PROJECTS__NESTED_REPO_GIT_PROBE_TIMEOUT_MS,
  PROJECTS__NESTED_REPO_SCAN_MAX_DEPTH_COUNT,
  PROJECTS__NESTED_REPO_SCAN_MAX_REPOS_COUNT,
  PROJECTS__NESTED_REPO_SCAN_TIMEOUT_MS,
} from "@/config/system-settings/projects-policy";
import { listDirectories, type FileEntry } from "@/apis/system/files/directory-listing";
import {
  initializeSharedProjectCatalog,
  readProjectGitScope,
  readUserProjects,
  registerUserProjects,
} from "@/stores/workspace/project-catalog";
import { BUILD_PROFILE } from "@/observability/profile";
import { observeStoreAction } from "@/observability/recorder";

export type Options = {
  groupBy: string;
  sortBy: string;
  projectOrderBy: string;
  filterRepoIds: string[];
  visibleWorkspaceHostIds: Array<string | null> | null;
  hideSleepingWorkspaces: boolean;
  alwaysShowDefaultBranchWorkspace: boolean;
  hideDefaultBranchWorkspace: boolean;
  hideAutomationGeneratedWorkspaces: boolean;
  hideCliCreatedWorkspaces: boolean;
  hideWorkspacesFromOtherDevices: boolean;
  hideDetachedHeadWorkspaces: boolean;
};
export type OptionKey = keyof Options;
export const SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY = "sidebar-projects.allCollapsed";
export const SIDEBAR_PROJECTS_ACTIVITY_KEY = "sidebar-projects.activity";
export const SIDEBAR_PROJECTS_SECTION_COLLAPSED_KEY = "sidebar-projects.sectionCollapsed";
export const SIDEBAR_PROJECTS_COUNT_KEY = "sidebar-projects.count";
const OPTIONS_KEY = "workspace.options.v1";
const OPTIONS_DEFAULT_GROUP = "repo";
const OPTIONS_DEFAULT_SORT = "manual";
const OPTIONS_DEFAULTS: Options = {
  groupBy: OPTIONS_DEFAULT_GROUP,
  sortBy: OPTIONS_DEFAULT_SORT,
  projectOrderBy: OPTIONS_DEFAULT_SORT,
  filterRepoIds: [],
  visibleWorkspaceHostIds: null,
  hideSleepingWorkspaces: false,
  alwaysShowDefaultBranchWorkspace: true,
  hideDefaultBranchWorkspace: false,
  hideAutomationGeneratedWorkspaces: false,
  hideCliCreatedWorkspaces: false,
  hideWorkspacesFromOtherDevices: false,
  hideDetachedHeadWorkspaces: false,
};

function isOptions(value: unknown): value is Partial<Options> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function storedOptions(): unknown {
  try {
    return JSON.parse(localStorage.getItem(OPTIONS_KEY) ?? "null");
  } catch {
    return null;
  }
}

export function readOptions(): Options {
  let saved: unknown = shared(OPTIONS_KEY);
  if (!isOptions(saved)) saved = storedOptions();
  return isOptions(saved) ? { ...OPTIONS_DEFAULTS, ...saved } : { ...OPTIONS_DEFAULTS };
}

export function writeOptions(patch: Partial<Options>): Options {
  const write = () => {
    const next = { ...readOptions(), ...patch };
    localStorage.setItem(OPTIONS_KEY, JSON.stringify(next));
    setShared(OPTIONS_KEY, next);
    return next;
  };
  return BUILD_PROFILE === "production"
    ? write()
    : observeStoreAction("src/stores/workspace/options.ts#writeOptions", write);
}

export function migrateLegacyProjectsShared(): void {
  if (
    shared(SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY) === undefined &&
    shared("projects.allCollapsed") !== undefined
  )
    setShared(SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY, shared("projects.allCollapsed"));
  if (shared(SIDEBAR_PROJECTS_COUNT_KEY) === undefined && shared("projects.count") !== undefined)
    setShared(SIDEBAR_PROJECTS_COUNT_KEY, shared("projects.count"));
}

export function activeFilterCount(o: Options): number {
  let n = 0;
  if (o.hideSleepingWorkspaces) n++;
  if (o.hideSleepingWorkspaces && o.alwaysShowDefaultBranchWorkspace === false) n++;
  if (o.hideDefaultBranchWorkspace) n++;
  if (o.hideAutomationGeneratedWorkspaces) n++;
  if (o.hideCliCreatedWorkspaces) n++;
  if (o.hideWorkspacesFromOtherDevices) n++;
  if (o.hideDetachedHeadWorkspaces) n++;
  if (o.visibleWorkspaceHostIds !== null) n++;
  n += o.filterRepoIds.length;
  return n;
}

export function readProjectChoices(): Array<{ id: string; label: string }> {
  try {
    const cache: Record<string, { repo?: string; name?: string } | null> =
      readProjectGitScope() ?? JSON.parse(localStorage.getItem("git.cache.v2") ?? "{}") ?? {};
    const seen = new Map<string, string>();
    for (const g of Object.values(cache)) if (g?.repo) seen.set(g.repo, g.name ?? g.repo);
    return [...seen].map(([id, label]) => ({ id, label }));
  } catch {
    return [];
  }
}

export function readSavedProjectFolders(): string[] {
  return readUserProjects()
    .filter((project) => project.machine === null)
    .map((project) => project.folder);
}

export function rememberProjectFolder(folder: string): void {
  rememberProjectFolders([folder]);
}

export function rememberProjectFolders(folders: readonly string[]): void {
  registerUserProjects(folders, null);
}

export function openWorkspaceForProjectFolder(folder: string): void {
  rememberProjectFolder(folder);
  run(HERDR__COMMAND_ID.spaceNew, { folder });
}

const THIS_COMPUTER_LABEL = "This computer";

export type HostChoice = { id: string | null; label: string };

export function hostChoicesOf(
  spaceList: ReadonlyArray<{ machine?: string | null }>,
  machineList: ReadonlyArray<{ name?: string | null }>,
): HostChoice[] {
  const seen = new Map<string | null, string>();
  for (const space of spaceList)
    seen.set(space.machine ?? null, space.machine ?? THIS_COMPUTER_LABEL);
  for (const machine of machineList) {
    const name = machine.name ?? null;
    if (!seen.has(name)) seen.set(name, name ?? THIS_COMPUTER_LABEL);
  }
  return [...seen].map(([id, label]) => ({ id, label }));
}

export function workspaceHostChoices(): HostChoice[] {
  return hostChoicesOf(spaces(), machines());
}

export function workspaceMachineCount(): number {
  return machines().length;
}

export function toggledVisibleHosts(
  host: string | null,
  allHostIds: Array<string | null>,
  visible: Array<string | null> | null,
): Partial<Options> | null {
  if (visible === null) return { visibleWorkspaceHostIds: [host] };
  const current = visible.filter((id) => allHostIds.includes(id));
  const next = current.includes(host) ? current.filter((id) => id !== host) : [...current, host];
  if (next.length === 0) return null;
  return { visibleWorkspaceHostIds: next.length === allHostIds.length ? null : next };
}

export type AddProjectAction = "browse" | "clone" | "create";

export type ProjectFolderRepository = { path: string; name: string; depth: number };
export type ProjectFolderScan =
  | { selectedPathKind: "git_repo"; repository: ProjectFolderRepository }
  | {
      selectedPathKind: "non_git_folder";
      repositories: ProjectFolderRepository[];
      truncated: boolean;
    };
export type ProjectFolderReview = {
  folder: string;
  host: string | null;
  repositories: ProjectFolderRepository[];
  truncated: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isProjectFolderRepository(value: unknown): value is ProjectFolderRepository {
  if (!isRecord(value)) return false;
  const { path, name, depth } = value;
  return (
    typeof path === "string" &&
    path.length > 0 &&
    typeof name === "string" &&
    name.length > 0 &&
    typeof depth === "number" &&
    Number.isSafeInteger(depth) &&
    depth >= 0
  );
}

export function parseProjectFolderReview(value: unknown): ProjectFolderReview | null {
  if (!isRecord(value)) return null;
  const { folder, host, truncated, repositories } = value;
  if (
    typeof folder !== "string" ||
    folder.length === 0 ||
    (host !== null && typeof host !== "string") ||
    typeof truncated !== "boolean" ||
    !Array.isArray(repositories) ||
    !repositories.every(isProjectFolderRepository)
  )
    return null;
  return { folder, host, repositories, truncated };
}

type ProjectRequest = { action: "clone" | "create"; parent: string; name: string; url: string };
type ProjectScanFolder = { path: string; depth: number };
type NestedProjectScanState = {
  startedAt: number;
  queue: ProjectScanFolder[];
  repositories: Map<string, ProjectFolderRepository>;
  nextFolderIndex: number;
  truncated: boolean;
};

const SKIPPED_REPOSITORY_SCAN_DIRECTORIES = new Set([
  ".git",
  ".svn",
  ".hg",
  ".jj",
  ".sl",
  ".repo",
  "CVS",
  "node_modules",
  ".next",
  "dist",
  "build",
  ".cache",
  "vendor",
  "__pycache__",
  ".turbo",
  ".parcel-cache",
]);

function joinProjectPath(parent: string, name: string): string {
  const separator = parent.includes("\\") && !parent.includes("/") ? "\\" : "/";
  const trimmedParent = parent.replace(/[\\/]+$/, "");
  return trimmedParent ? `${trimmedParent}${separator}${name}` : `${separator}${name}`;
}

function projectPathName(path: string): string {
  return (
    path
      .replace(/[\\/]+$/, "")
      .split(/[\\/]/)
      .at(-1) || path
  );
}

function isAbsoluteProjectPath(path: string): boolean {
  return path.startsWith("/") || /^[A-Za-z]:[\\/]/.test(path) || /^(?:\\\\|\/\/)/.test(path);
}

async function gitTopLevel(
  path: string,
  on: string | null,
  timeout = PROJECTS__NESTED_REPO_GIT_PROBE_TIMEOUT_MS,
): Promise<string | null> {
  const result = await exec("git", ["rev-parse", "--show-toplevel"], {
    cwd: path,
    on,
    timeout,
  });
  return result.code === 0 ? (result.stdout ?? "").replace(/\r?\n$/, "").replace(/\r$/, "") : null;
}

async function readProjectDirectory(
  path: string,
  on: string | null,
  timeout: number,
): Promise<FileEntry[]> {
  for await (const entries of listDirectories([path], on, timeout)) {
    if (entries instanceof Error) throw entries;
    return entries;
  }
  throw new Error("Could not read the selected folder.");
}

function projectScanTimedOut(scan: NestedProjectScanState): boolean {
  return Date.now() - scan.startedAt >= PROJECTS__NESTED_REPO_SCAN_TIMEOUT_MS;
}

function projectScanRemainingTimeout(scan: NestedProjectScanState): number {
  return Math.max(1, PROJECTS__NESTED_REPO_SCAN_TIMEOUT_MS - (Date.now() - scan.startedAt));
}

function projectScanGitTimeout(scan: NestedProjectScanState): number {
  return Math.min(PROJECTS__NESTED_REPO_GIT_PROBE_TIMEOUT_MS, projectScanRemainingTimeout(scan));
}

async function scanProjectFolderChildren(
  current: ProjectScanFolder,
  entries: FileEntry[],
  on: string | null,
  scan: NestedProjectScanState,
): Promise<boolean> {
  for (const entry of entries
    .filter((item) => item.dir && !item.link)
    .sort((left, right) => left.name.localeCompare(right.name))) {
    if (projectScanTimedOut(scan)) {
      scan.truncated = true;
      return true;
    }

    if (
      SKIPPED_REPOSITORY_SCAN_DIRECTORIES.has(entry.name) ||
      (current.depth > 0 && entry.name.startsWith("."))
    )
      continue;
    if (scan.repositories.size >= PROJECTS__NESTED_REPO_SCAN_MAX_REPOS_COUNT) {
      scan.truncated = true;
      return true;
    }
    const path = joinProjectPath(current.path, entry.name);
    let repoRoot: string | null;
    try {
      repoRoot = await gitTopLevel(path, on, projectScanGitTimeout(scan));
    } catch {
      scan.truncated = true;
      continue;
    }
    if (repoRoot) {
      scan.repositories.set(repoRoot, {
        path: repoRoot,
        name: projectPathName(repoRoot),
        depth: current.depth + 1,
      });
    } else if (current.depth + 1 < PROJECTS__NESTED_REPO_SCAN_MAX_DEPTH_COUNT) {
      scan.queue.push({ path, depth: current.depth + 1 });
    }
  }
  return false;
}

async function scanNestedProjectFolders(
  folder: string,
  on: string | null,
  startedAt: number,
): Promise<ProjectFolderScan> {
  const scan: NestedProjectScanState = {
    startedAt,
    queue: [{ path: folder, depth: 0 }],
    repositories: new Map(),
    nextFolderIndex: 0,
    truncated: false,
  };
  while (scan.nextFolderIndex < scan.queue.length) {
    if (
      projectScanTimedOut(scan) ||
      scan.repositories.size >= PROJECTS__NESTED_REPO_SCAN_MAX_REPOS_COUNT
    ) {
      scan.truncated = true;
      break;
    }
    const current = scan.queue[scan.nextFolderIndex++]!;
    if (current.depth >= PROJECTS__NESTED_REPO_SCAN_MAX_DEPTH_COUNT) continue;
    let entries: FileEntry[];
    try {
      entries = await readProjectDirectory(current.path, on, projectScanRemainingTimeout(scan));
    } catch (error) {
      if (current.depth === 0) throw error;
      scan.truncated = true;
      continue;
    }
    if (entries.length > FILES__LIST_ENTRIES_PER_FOLDER_COUNT) {
      entries = entries.slice(0, FILES__LIST_ENTRIES_PER_FOLDER_COUNT);
      scan.truncated = true;
    }
    if (await scanProjectFolderChildren(current, entries, on, scan)) break;
  }
  return {
    selectedPathKind: "non_git_folder",
    repositories: [...scan.repositories.values()],
    truncated: scan.truncated,
  };
}

export async function scanProjectFolder(
  folder: string,
  on: string | null,
): Promise<ProjectFolderScan> {
  if (!folder || !isAbsoluteProjectPath(folder))
    throw new Error("Enter an absolute folder path on the selected host.");
  const startedAt = Date.now();
  const root = await gitTopLevel(folder, on, PROJECTS__NESTED_REPO_GIT_PROBE_TIMEOUT_MS);
  if (root)
    return {
      selectedPathKind: "git_repo",
      repository: { path: root, name: projectPathName(root), depth: 0 },
    };
  return scanNestedProjectFolders(folder, on, startedAt);
}

function newProjectFolder({ action, parent, name, url }: ProjectRequest): string | null {
  const leaf =
    action === "clone"
      ? url
          .replace(/\/+$/, "")
          .split(/[\\/:]/)
          .at(-1)
          ?.replace(/\.git$/, "")
      : name;
  if (!leaf || leaf === "." || leaf === ".." || /[\\/]/.test(leaf)) return null;
  return joinProjectPath(parent, leaf);
}

function projectCommands(
  action: ProjectRequest["action"],
  folder: string,
  url: string,
): Array<[string, string[]]> {
  switch (action) {
    case "clone":
      return [["git", ["clone", "--", url, folder]]];
    case "create":
      return [
        ["mkdir", ["--", folder]],
        ["git", ["init", "--", folder]],
      ];
    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}

export async function addProjectOnHost(
  request: ProjectRequest,
  host: string | null,
): Promise<string> {
  if (!request.parent || (host !== null && !isAbsoluteProjectPath(request.parent)))
    return "Enter an absolute folder path on the selected host.";
  const folder = newProjectFolder(request);
  if (!folder)
    return request.action === "clone"
      ? "Enter a Git URL with a repository name."
      : "Enter a single folder name.";
  try {
    for (const [command, args] of projectCommands(request.action, folder, request.url)) {
      const result = await exec(command, args, { on: host });
      if (result.code !== 0) return result.stderr.trim() || `${command} failed.`;
    }
    await initializeSharedProjectCatalog();
    if (host === null) openWorkspaceForProjectFolder(folder);
    else {
      registerUserProjects([folder], host);
      run(HERDR__COMMAND_ID.spaceNew, { folder, machine: host });
    }
    return "";
  } catch (error) {
    return String(error);
  }
}
