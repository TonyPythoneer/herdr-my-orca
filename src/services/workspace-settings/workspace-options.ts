import { machines, run, setShared, shared, spaces } from "herdr";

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
  const next = { ...readOptions(), ...patch };
  localStorage.setItem(OPTIONS_KEY, JSON.stringify(next));
  setShared(OPTIONS_KEY, next);
  return next;
}

export function publishSidebarProjectState(count: number, allCollapsed: boolean): void {
  if (shared(SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY) !== allCollapsed)
    setShared(SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY, allCollapsed);
  if (shared(SIDEBAR_PROJECTS_COUNT_KEY) !== count)
    setShared(SIDEBAR_PROJECTS_COUNT_KEY, count);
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

const PROJECTS_SAVED_KEY = "projects.saved.v1";
const GIT_CACHE_KEY = "git.cache.v2";
type GitCacheEntry = { repo?: string; name?: string } | null;

export function readProjectChoices(): Array<{ id: string; label: string }> {
  try {
    const cache: Record<string, GitCacheEntry> =
      JSON.parse(localStorage.getItem(GIT_CACHE_KEY) ?? "{}") ?? {};
    const seen = new Map<string, string>();
    for (const g of Object.values(cache)) if (g?.repo) seen.set(g.repo, g.name ?? g.repo);
    return [...seen].map(([id, label]) => ({ id, label }));
  } catch {
    return [];
  }
}

export function rememberProjectFolder(folder: string): void {
  let existing: string[] = [];
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PROJECTS_SAVED_KEY) || "[]");
    if (Array.isArray(value)) existing = value;
  } catch {}
  if (!existing.includes(folder)) {
    existing.push(folder);
    localStorage.setItem(PROJECTS_SAVED_KEY, JSON.stringify(existing));
  }
}

export function openWorkspaceForProjectFolder(folder: string): void {
  rememberProjectFolder(folder);
  run("space.new", { folder });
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
  const current = visible === null ? allHostIds : visible;
  const next = current.includes(host) ? current.filter((id) => id !== host) : [...current, host];
  if (next.length === 0) return null;
  return { visibleWorkspaceHostIds: next.length === allHostIds.length ? null : next };
}
