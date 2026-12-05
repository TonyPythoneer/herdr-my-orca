import { agents, exec, panes, setShared, shared, spaces } from "herdr";
import { run } from "../../apis/native/herdr/core-routing.js";
import {
  WORKSPACE_SPACE__DISK_TIMEOUT_MS,
  WORKSPACE_SPACE__SCAN_CONCURRENCY,
} from "../../config/system-settings/workspace-space-policy.js";
import {
  WORKSPACE_CLEANUP__SCAN_READY_KEY,
  WORKSPACE_CLEANUP__SNAPSHOT_KEY,
  type WorkspaceCleanupSnapshot,
} from "../../config/definitions/workspace-cleanup-state.js";
import {
  checkouts,
  git,
  repoOf,
  spaceOf,
  type WorktreeCheckout,
  type WorktreeRepo,
} from "../../services/worktrees/helpers.js";
import { closeRows } from "../../services/tabs/close-space.js";
import {
  projectRuntimeSnapshot,
  readUserProjects,
  type ProjectRuntimeSnapshot,
} from "./project-catalog.js";
import {
  inspectRemoval,
  removeWorktree,
  type WorktreeRemoval,
} from "../../services/worktrees/remove.js";

export type SpaceMeasurement = {
  path: string;
  on: string | null;
  repo: WorktreeRepo;
  name: string;
  branch: string | null;
  main: boolean;
  sizeBytes: number | null;
  changedFiles: string[] | null;
  ignoredPaths: string[];
  active: boolean;
  agentCount: number;
  terminalCount: number;
  unpublishedCommits?: number | null;
  lastActivityAt?: number;
  workspaceId?: string;
  unavailable?: boolean;
};

export type WorkspaceSpaceSnapshot = {
  state: "idle" | "scanning" | "cancelling" | "failed";
  workspaces: SpaceMeasurement[];
  error: string | null;
  scannedAt: number | null;
};

export const WORKSPACE_SPACE__STATE_KEY = "bottom-resource-manager.workspace-space";
const initial: WorkspaceSpaceSnapshot = {
  state: "idle",
  workspaces: [],
  error: null,
  scannedAt: null,
};

export const WORKSPACE_REVIEW_GROUPS = ["nothing-local", "local-files", "cannot-delete"] as const;
export type WorkspaceReviewGroup = (typeof WORKSPACE_REVIEW_GROUPS)[number];

export function workspaceIdentity(row: Pick<SpaceMeasurement, "on" | "path">): string {
  return JSON.stringify([row.on, row.path]);
}

export function workspaceReviewGroup(row: SpaceMeasurement): WorkspaceReviewGroup {
  if (row.main || !row.repo.linked || row.unavailable) return "cannot-delete";
  const hasUnverifiedOrChangedFiles = row.changedFiles?.length !== 0;
  if (
    hasUnverifiedOrChangedFiles ||
    row.ignoredPaths.length > 0 ||
    row.unpublishedCommits === null ||
    (row.unpublishedCommits ?? 0) > 0
  )
    return "local-files";
  return "nothing-local";
}

async function countUnpublishedCommits(
  repo: WorktreeRepo,
  on: string | null,
): Promise<number | null> {
  const base = await git(repo.main, ["rev-parse", "--verify", "HEAD"], on).catch(() => null);
  if (!base?.ok || !/^[a-f0-9]{40,64}$/.test(base.out)) return null;
  const ahead = await git(
    repo.top,
    ["rev-list", "--count", "HEAD", "--not", "--remotes", base.out],
    on,
  ).catch(() => null);
  return ahead?.ok && /^\d+$/.test(ahead.out) ? Number(ahead.out) : null;
}

type ScanTarget = {
  checkout: WorktreeCheckout;
  on: string | null;
  repo: WorktreeRepo;
  workspace?: ReturnType<typeof spaces>[number];
  unavailable?: boolean;
  runtime: ProjectRuntimeSnapshot;
};

type ScanRoot = { folder: string; on: string | null; workspace: ScanTarget["workspace"] };

type ScanContext = {
  runtime: ProjectRuntimeSnapshot;
  spaces: ReturnType<typeof spaces>;
  panes: ReturnType<typeof panes>;
  targets: Map<string, ScanTarget>;
  checkoutsByRepo: Map<string, WorktreeCheckout[]>;
};

async function diskUsageBytes({
  checkout: { path },
  on,
  unavailable,
}: ScanTarget): Promise<number | null> {
  if (unavailable) return null;
  const result = await exec("du", ["-sk", path], {
    on,
    timeout: WORKSPACE_SPACE__DISK_TIMEOUT_MS,
  }).catch(() => null);
  const size = result?.stdout.match(/^\s*(\d+)\s/);
  return size ? Number(size[1]) * 1024 : null;
}

function workspaceAgentCount(
  workspace: ScanTarget["workspace"],
  runtime: ProjectRuntimeSnapshot,
): number {
  return workspace
    ? runtime.agents.filter((agent) => agent.space === workspace.id && agent.status === "working")
        .length
    : 0;
}

function workspaceTerminalCount(
  workspace: ScanTarget["workspace"],
  runtime: ProjectRuntimeSnapshot,
): number {
  const tabs = new Set(workspace?.tabs.map((tab) => tab.id));
  return runtime.panes.filter((pane) => tabs.has(pane.tab ?? "") && Boolean(pane.terminal)).length;
}

function workspaceName(workspace: ScanTarget["workspace"], path: string): string {
  return workspace?.name || path.split(/[\\/]/).filter(Boolean).at(-1) || path;
}

function lastActivityAt(target: ScanTarget): number {
  return Math.max(
    target.checkout.at * 1000,
    ...(target.workspace?.tabs ?? []).map((tab) => tab.changed_at ?? 0),
  );
}

function changedFiles(removal: WorktreeRemoval | string | null): string[] | null {
  if (typeof removal === "string" || removal === null) return null;
  return removal.changed;
}

function ignoredPaths(removal: WorktreeRemoval | string | null): string[] {
  if (typeof removal === "string" || removal === null) return [];
  return removal.ignored;
}

function toMeasurement(
  target: ScanTarget,
  sizeBytes: number | null,
  removal: WorktreeRemoval | string | null,
  unpublishedCommits: number | null,
): SpaceMeasurement {
  const { checkout, on, repo, workspace, runtime, unavailable } = target;
  const { path, branch = null, main } = checkout;
  return {
    path,
    on,
    repo,
    branch,
    main,
    unavailable,
    unpublishedCommits,
    workspaceId: workspace?.id,
    name: workspaceName(workspace, path),
    sizeBytes,
    lastActivityAt: lastActivityAt(target),
    changedFiles: changedFiles(removal),
    ignoredPaths: ignoredPaths(removal),
    active: workspace?.active ?? false,
    agentCount: workspaceAgentCount(workspace, runtime),
    terminalCount: workspaceTerminalCount(workspace, runtime),
  };
}

async function measure(target: ScanTarget): Promise<SpaceMeasurement> {
  const { on, repo, unavailable } = target;
  const linked = repo.linked && !unavailable;
  const [disk, removal, unpublishedCommits] = await Promise.all([
    diskUsageBytes(target),
    linked ? inspectWorkspaceRemoval({ repo, on }) : null,
    linked ? countUnpublishedCommits(repo, on) : null,
  ]);
  return toMeasurement(target, disk, removal, unpublishedCommits);
}

function addUnavailableRoot(root: ScanRoot, runtime: ProjectRuntimeSnapshot): ScanTarget {
  const { folder, on, workspace } = root;
  return {
    checkout: { path: folder, branch: workspace?.branch ?? null, main: false, at: 0 },
    on,
    workspace,
    unavailable: true,
    runtime,
    repo: {
      top: folder,
      main: folder,
      common: "",
      name: workspace?.name || folder,
      linked: false,
    },
  };
}

function scanRoots(
  workspaces: ReturnType<typeof spaces>,
  projects: ReturnType<typeof readUserProjects>,
): ScanRoot[] {
  return [
    ...workspaces.map((workspace) => ({
      folder: workspace.folder,
      on: workspace.machine ?? null,
      workspace,
    })),
    ...projects.map(({ folder, machine: on }) => ({ folder, on, workspace: undefined })),
  ];
}

async function repoCheckouts(
  repo: WorktreeRepo,
  on: string | null,
  context: ScanContext,
): Promise<WorktreeCheckout[]> {
  const identity = workspaceIdentity({ path: repo.common, on });
  let checkoutList = context.checkoutsByRepo.get(identity);
  if (checkoutList === undefined) {
    checkoutList = await checkouts(repo, on).catch(() => []);
    context.checkoutsByRepo.set(identity, checkoutList);
  }
  return checkoutList;
}

function targetsForCheckouts(
  root: ScanRoot,
  repo: WorktreeRepo,
  checkoutList: WorktreeCheckout[],
  context: ScanContext,
): ScanTarget[] {
  const candidates: WorktreeCheckout[] = checkoutList.length
    ? checkoutList
    : [{ path: repo.top, branch: root.workspace?.branch ?? null, main: !repo.linked, at: 0 }];
  return candidates.map((checkout) => {
    const match = spaceOf(checkout.path, checkoutList, root.on, context.spaces, context.panes);
    return {
      checkout,
      on: root.on,
      repo: { ...repo, top: checkout.path, linked: !checkout.main },
      workspace:
        context.spaces.find((workspace) => workspace.id === match?.id) ??
        (root.workspace?.folder === checkout.path ? root.workspace : undefined),
      unavailable: checkoutList.length === 0,
      runtime: context.runtime,
    };
  });
}

async function collectRootTargets(root: ScanRoot, context: ScanContext): Promise<void> {
  const identity = workspaceIdentity({ path: root.folder, on: root.on });
  if (context.targets.has(identity)) return;
  const repo = await repoOf(root.folder, root.on).catch(() => null);
  if (!repo) {
    context.targets.set(identity, addUnavailableRoot(root, context.runtime));
    return;
  }
  const repoList = await repoCheckouts(repo, root.on, context);
  for (const target of targetsForCheckouts(root, repo, repoList, context)) {
    context.targets.set(workspaceIdentity({ path: target.checkout.path, on: target.on }), target);
  }
}

async function measureTargets(
  targets: ScanTarget[],
  isCurrent: () => boolean,
): Promise<SpaceMeasurement[]> {
  const rows: SpaceMeasurement[] = [];
  for (
    let index = 0;
    index < targets.length && isCurrent();
    index += WORKSPACE_SPACE__SCAN_CONCURRENCY
  ) {
    rows.push(
      ...(await Promise.all(
        targets.slice(index, index + WORKSPACE_SPACE__SCAN_CONCURRENCY).map(measure),
      )),
    );
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

export async function scanWorkspaceSpace(
  isCurrent: () => boolean = () => true,
): Promise<SpaceMeasurement[]> {
  const projects = readUserProjects();
  const runtime = projectRuntimeSnapshot(projects, spaces(), panes(), agents());
  const snapshot = runtime.spaces;
  const paneList = runtime.panes;
  const context: ScanContext = {
    runtime,
    spaces: snapshot,
    panes: paneList,
    targets: new Map(),
    checkoutsByRepo: new Map(),
  };
  for (const root of scanRoots(snapshot, projects)) {
    if (!isCurrent()) break;
    await collectRootTargets(root, context);
  }
  return measureTargets([...context.targets.values()], isCurrent);
}

export async function inspectWorkspaceRemoval(
  item: Pick<SpaceMeasurement, "repo" | "on">,
): Promise<WorktreeRemoval | string> {
  return inspectRemoval(item.repo, item.on).catch((error: unknown) => String(error));
}

let activeRunId: string | null = null;

export async function removeSelectedWorktrees(
  items: readonly SpaceMeasurement[],
  approvals: Readonly<Record<string, Pick<WorktreeRemoval, "ignored" | "changed">>>,
): Promise<{ removed: string[]; blocked: Record<string, WorktreeRemoval | string> }> {
  const runId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}`;
  const removed: string[] = [];
  const blocked: Record<string, WorktreeRemoval | string> = {};
  let done = 0;
  const publish = (finished: boolean): void => {
    const existing = shared(WORKSPACE_CLEANUP__SNAPSHOT_KEY);
    const progress: WorkspaceCleanupSnapshot = {
      runId,
      done,
      total: items.length,
      failures: Object.keys(blocked).length,
      finished,
      minimized:
        typeof existing === "object" &&
        existing !== null &&
        "runId" in existing &&
        existing.runId === runId &&
        "minimized" in existing &&
        existing.minimized === true,
    };
    setShared(WORKSPACE_CLEANUP__SNAPSHOT_KEY, progress);
  };
  if (workspaceRemovalInProgress()) {
    return {
      removed,
      blocked: Object.fromEntries(
        items.map((row) => [workspaceIdentity(row), "Another workspace cleanup is running."]),
      ),
    };
  }
  activeRunId = runId;
  try {
    publish(false);
    for (const item of items) {
      const identity = workspaceIdentity(item);
      try {
        const result = await removeWorkspace(item, approvals[identity]);
        if (result === "") removed.push(identity);
        else blocked[identity] = result;
      } catch (error) {
        blocked[identity] = String(error);
      }
      done++;
      publish(false);
    }
  } finally {
    activeRunId = null;
    publish(true);
  }
  return { removed, blocked };
}

export function workspaceRemovalInProgress(): boolean {
  return activeRunId !== null;
}

export function minimizeWorkspaceRemoval(): void {
  const progress = shared(WORKSPACE_CLEANUP__SNAPSHOT_KEY);
  if (
    activeRunId &&
    typeof progress === "object" &&
    progress !== null &&
    "runId" in progress &&
    progress.runId === activeRunId
  ) {
    setShared(WORKSPACE_CLEANUP__SNAPSHOT_KEY, { ...progress, minimized: true });
  }
}

async function removeWorkspace(
  item: SpaceMeasurement,
  approval: WorktreeRemoval | undefined,
): Promise<WorktreeRemoval | string> {
  const reviewBlocker = workspaceRemovalBlocker(item, approval);
  if (reviewBlocker) return reviewBlocker;
  const current = currentWorkspace(item);
  const usageBlocker = workspaceUsageBlocker(item, current);
  if (usageBlocker) return usageBlocker;
  const result = await removeWorktree(
    item.repo,
    item.on,
    approval?.ignored ?? [],
    approval?.changed ?? [],
  );
  if (result === "" && current) closeEmptyWorkspace(current.id);
  return result;
}

function workspaceRemovalBlocker(
  item: SpaceMeasurement,
  approval: WorktreeRemoval | undefined,
): string | null {
  if (workspaceReviewGroup(item) === "cannot-delete") return "This workspace cannot be deleted.";
  if (item.changedFiles === null) return "Git status could not be verified.";
  if (item.changedFiles.length > 0 && approval?.changed.length !== item.changedFiles.length) {
    return "Commit or discard changed files before removing this worktree.";
  }
  return null;
}

function currentWorkspace(item: SpaceMeasurement): ReturnType<typeof spaces>[number] | undefined {
  return spaces().find(
    (space) =>
      (space.id === item.workspaceId || space.folder === item.path) &&
      (space.machine ?? null) === item.on,
  );
}

function workspaceUsageBlocker(
  item: SpaceMeasurement,
  current: ReturnType<typeof spaces>[number] | undefined,
): string | null {
  if (item.active || current?.active) return "This is the active workspace.";
  if (item.agentCount || item.terminalCount || (current && workspaceIsInUse(current))) {
    return "The workspace is in use.";
  }
  return null;
}

function closeEmptyWorkspace(workspaceId: string): void {
  const remaining = spaces().find((space) => space.id === workspaceId);
  if (!remaining || remaining.active || remaining.tabs.length > 0) return;
  const close = closeRows([remaining.id])[0];
  if (close) run(close[1], close[2]);
}

function workspaceIsInUse(space: ReturnType<typeof spaces>[number]): boolean {
  const tabs = new Set(space.tabs.map((tab) => tab.id));
  return (
    agents().some((agent) => agent.space === space.id && agent.status === "working") ||
    panes().some((pane) => pane.tab && tabs.has(pane.tab) && Boolean(pane.terminal))
  );
}

export class WorkspaceSpaceScan {
  private value = initial;
  private generation = 0;
  private running: Promise<void> | null = null;

  constructor(
    private readonly scan = scanWorkspaceSpace,
    private readonly publish = (value: WorkspaceSpaceSnapshot) =>
      setShared(WORKSPACE_SPACE__STATE_KEY, value),
  ) {
    this.publish(this.value);
  }

  get snapshot(): WorkspaceSpaceSnapshot {
    return this.value;
  }

  start(): Promise<void> {
    if (this.running) return this.running;
    const generation = ++this.generation;
    this.value = { ...this.value, state: "scanning", error: null };
    setShared(WORKSPACE_CLEANUP__SCAN_READY_KEY, false);
    this.publish(this.value);
    const task = this.scan(() => generation === this.generation)
      .then((workspaces) => {
        if (generation !== this.generation) return;
        this.value = { state: "idle", workspaces, error: null, scannedAt: Date.now() };
        setShared(WORKSPACE_CLEANUP__SCAN_READY_KEY, true);
        this.publish(this.value);
      })
      .catch((error: unknown) => {
        if (generation !== this.generation) return;
        this.value = { ...this.value, state: "failed", error: String(error) };
        this.publish(this.value);
      })
      .finally(() => {
        this.running = null;
        if (this.value.state === "cancelling") {
          this.value = { ...this.value, state: "idle" };
          this.publish(this.value);
        }
      });
    this.running = task;
    return task;
  }

  cancel(): void {
    if (!this.running) return;
    this.generation++;
    this.value = { ...this.value, state: "cancelling" };
    this.publish(this.value);
  }
}

export const workspaceSpaceScan = new WorkspaceSpaceScan();
