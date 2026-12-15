import { setShared, shared } from "herdr";

const _storedCache = new Map<string, { raw: string | null; value: unknown }>();

export function stored<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    const cached = _storedCache.get(key);
    if (cached && cached.raw === raw) return cached.value as T;
    const v: unknown = JSON.parse(raw ?? "null");
    const value = (
      Array.isArray(defaultValue) === Array.isArray(v) && v !== null && typeof v === "object"
        ? v
        : defaultValue
    ) as T;
    _storedCache.set(key, { raw, value });
    return value;
  } catch {
    return defaultValue;
  }
}

export type WorkspaceOptions = {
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

const WORKSPACE_OPTIONS_KEY = "workspace.options.v1";
const WORKSPACE_OPTIONS_DEFAULTS: WorkspaceOptions = {
  groupBy: "repo",
  sortBy: "manual",
  projectOrderBy: "manual",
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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function localOptionsRaw(): string | null {
  try {
    return localStorage.getItem(WORKSPACE_OPTIONS_KEY);
  } catch {
    return null;
  }
}

function parseLocalOptions(raw: string | null): unknown {
  try {
    return JSON.parse(raw ?? "null");
  } catch {
    return null;
  }
}

let optionsCache:
  | { published: unknown; localRaw: string | null; value: WorkspaceOptions }
  | undefined;

export function readOptions(): WorkspaceOptions {
  const published = shared(WORKSPACE_OPTIONS_KEY);
  const localRaw = localOptionsRaw();
  if (optionsCache && optionsCache.published === published && optionsCache.localRaw === localRaw)
    return optionsCache.value;
  const saved: unknown = isRecord(published) ? published : parseLocalOptions(localRaw);
  const value: WorkspaceOptions = isRecord(saved)
    ? { ...WORKSPACE_OPTIONS_DEFAULTS, ...saved }
    : { ...WORKSPACE_OPTIONS_DEFAULTS };
  optionsCache = { published, localRaw, value };
  return value;
}

export function writeOptions(patch: Partial<WorkspaceOptions>): WorkspaceOptions {
  const next: WorkspaceOptions = { ...readOptions(), ...patch };
  const raw = JSON.stringify(next);
  localStorage.setItem(WORKSPACE_OPTIONS_KEY, raw);
  setShared(WORKSPACE_OPTIONS_KEY, next);
  optionsCache = { published: next, localRaw: raw, value: next };
  return next;
}

export function workspaceOptions(): WorkspaceOptions {
  return readOptions();
}
