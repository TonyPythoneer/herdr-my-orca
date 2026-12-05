import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS,
  PRODUCT_ASSET__ELLIPSIS_PANE_HEADER_SVG,
  PRODUCT_ASSET__FOLDER_SIDEBAR_PROJECTS_SVG,
  PRODUCT_ASSET__LOADER_CIRCLE_SVG,
  PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG,
  PRODUCT_ASSET__TRASH_SVG,
} from "../../../config/definitions/product-assets.js";
// Modified for herdr-orca; see LICENSE and NOTICE.

import { SIDEBAR_PROJECTS__SHARED_ASSET_PATHS } from "../../../config/definitions/sidebar-projects-assets.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import {
  MOD__CONTEXT_MENU_ID,
  MOD__SIDEBAR_PROJECTS_ID,
} from "../../../config/definitions/mod-ids.js";
import {
  LAYOUT__MAIN_CONTENT_ID,
  LAYOUT__TERMINAL_PAGE_ID,
} from "../../../config/definitions/layout-ids.js";
import {
  SIDEBAR_PROJECTS__ACTIVITY_AGE_REFRESH_INTERVAL_MS,
  SIDEBAR_PROJECTS__MAX_RETAINED_OPERATIONS_COUNT,
  SIDEBAR_PROJECTS__NEW_CHECK_INTERVAL_MS,
  SIDEBAR_PROJECTS__SAVED_CHECK_INTERVAL_MS,
  SIDEBAR_PROJECTS__STALE_CHECK_TTL_MS,
  SIDEBAR_PROJECTS__WORKSPACE_REFRESH_INTERVAL_MS,
} from "../../../config/system-settings/sidebar-projects-policy.js";
import {
  // Derived from Herdr App's defaults/mods/spaces/main.js (Apache-2.0, Copyright Herdr App authors).
  View,
  div,
  svg,
  type AsyncContext,
  type Context,
  type Element,
  type Entity,
  type NativeElement,
  type Task,
} from "gpui-kit";
import { v_flex, h_flex, Scrollbar } from "gpui-base";
import {
  spaces,
  machines,
  panes,
  agents,
  hc,
  notify,
  theme,
  shared,
  setShared,
  watchFolder,
  window,
  layout,
  type PaneInfo,
  type AgentInfo,
  type SpaceInfo,
} from "herdr";
import { run, openOverlay, nextCommand } from "../../../apis/native/herdr/core-routing.js";
import { tint } from "../../../models/project.js";
import { ensureAvatar, avatarFile } from "../../../services/workspace/project-avatar.js";
import { repositoryLogoIcon } from "./repository-logo-icon.js";
import {
  isFolderMissing,
  listPullRequests,
  listRepositoryWorktrees,
  openUrl,
  readBranchStatus,
  readGitInfo,
  reviewFromPullRequests,
  readPullRequestChecks,
} from "../../../services/workspace/git-identity.js";

import { getProjectGroupHeaderPaddingLeft } from "./indentation.js";
import { tip, tipIcon } from "./tip.js";
import {
  stopsInit,
  stop,
  focusRoot,
  enter,
  within,
  focusedStopId,
  type FocusState,
} from "./focus.js";
import {
  parseWorktreeList,
  place,
  where,
  readPair as readRawPair,
  foldKey,
  projectWorktreePlan,
  pruneGitCache,
  forgetProject as forgetProjectCache,
  agentsByRow,
  activeReviewKeys,
  planRenderRows,
  groupSpaceIds,
  workspaceActivityAge,
  isDiscoveredWorktree,
  type GitInfo,
  type PlanRow,
  type Workspace,
  type RowDescriptor,
} from "../../../services/worktrees/worktree-plan.js";
import { discoveredWorktreesNotice } from "./discovered-worktrees-notice.js";
import {
  discoveredVisibility,
  setDiscoveredVisibility,
} from "../../../stores/workspace/discovered-visibility.js";
import { lastScannedPorts } from "../../../services/workspace/ports.js";
import {
  WORKSPACE_CARD__LIST_HORIZONTAL_PADDING_PX,
  WORKSPACE_CARD__PROJECT_HEADER_HEIGHT_PX,
  WORKSPACE_CARD__PROJECT_HEADER_GAP_PX,
  WORKSPACE_CARD__PROJECT_HEADER_LOGO_SIZE_PX,
} from "../../../config/ui-settings/left-sidebar-workspace-card.js";
import { workspaceCard } from "./workspace-card.js";
import { agentSettingsOpen, agentListOwner, leftSidebarAgentList } from "./agent-list-host.js";
import { AGENT_STATUS, AGENT_STATUS_RANK } from "../../../config/definitions/agent-status.js";
import {
  SIDEBAR_PROJECTS_ACTIVITY_KEY,
  SIDEBAR_PROJECTS_SECTION_COLLAPSED_KEY,
  readSavedProjectFolders,
} from "../../../stores/workspace/options.js";
import {
  initializeSharedProjectCatalog,
  projectRuntimeSnapshot,
  readUserProjects,
  removeUserProject,
  sameProjectFolder,
  type ProjectRuntimeSnapshot,
  type UserProject,
} from "../../../stores/workspace/project-catalog.js";
import { PROJECTS__GIT_SCOPE_KEY } from "../../../config/system-settings/projects-policy.js";
import { stored, workspaceOptions } from "../../../stores/workspace/persistence.js";
import {
  loadReviewCache,
  reviewKey,
  saveReviewCache,
  isReviewFresh,
  MAX_INFLIGHT_PR_LOOKUPS,
  BRANCH_PR_LOOKUP_PAGE_SIZE,
  type ReviewCache,
} from "../../../stores/workspace/review-store.js";
import type { AgentListOwner } from "./agent-list-view.js";
import { fadeColor, themeColor } from "../../runtime/theme-color.js";
import { SIDEBAR_PROJECTS__CONTROL_HOVER_ALPHA } from "../../../config/ui-settings/sidebar-projects-layout.js";
import type {
  Review,
  SidebarCardOwner,
  SidebarHeldRow,
  SidebarRowData,
  SidebarStatusSnapshot,
  SidebarTheme,
} from "./sidebar-projects-types.js";
import {
  SIDEBAR_PROJECTS__MACHINE_ADD_ID_PREFIX,
  SIDEBAR_PROJECTS__MACHINE_CONNECT_ID_PREFIX,
  SIDEBAR_PROJECTS__MACHINE_FOLD_ID_PREFIX,
  SIDEBAR_PROJECTS__MACHINE_ID_PREFIX,
  SIDEBAR_PROJECTS__MACHINE_STATE_ID_PREFIX,
  SIDEBAR_PROJECTS__NEW_WORKSPACE_ID_PREFIX,
  SIDEBAR_PROJECTS__SAVED_PROJECT_ID_PREFIX,
  SIDEBAR_PROJECTS__SAVED_PROJECT_REMOVE_ID_PREFIX,
  SIDEBAR_PROJECTS__SPACE_HEAD_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_CONTENT_ID,
  SIDEBAR_PROJECTS__WORKSPACE_GROUP_COLLAPSE_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_GROUP_MENU_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_LIST_ID,
} from "../../../config/definitions/ui-ids/sidebar-projects-ids.js";
import { SIDEBAR_ANIMATION__CONTENT_TRANSLATE_X_PX } from "../../../config/ui-settings/sidebar-animation.js";

type RetainedData = SidebarRowData;
type RetainedRow = SidebarHeldRow;
type RemoteMachine = {
  name: string;
  target: string;
  via?: boolean;
  session?: string;
  temporary?: boolean;
  state?: string;
  why?: string;
};
type MachineRuntimeState = {
  machine: RemoteMachine;
  busy?: boolean;
  removed?: boolean;
  error?: string | null;
};
type RefreshInputs = {
  sp: SpaceInfo[];
  ps: PaneInfo[];
  at: Record<string, string>;
  keys: Set<string>;
};
type WorktreeCheck = {
  key: string;
  cwd: string;
  on: string | null;
  cx: AsyncContext;
  stillCurrent: () => boolean;
};
type SidebarLayoutNode = { id?: string; size?: { px?: number }; children?: SidebarLayoutNode[] };
type StatusSnapshot = SidebarStatusSnapshot;
type ReconnectingStates = Record<string, MachineRuntimeState>;

function readSidebarTheme(): SidebarTheme {
  const colors = theme();
  return {
    accent: themeColor(colors.accent),
    ansi2: themeColor(colors.ansi2),
    ansi3: themeColor(colors.ansi3),
    blocked: themeColor(colors.blocked),
    border: themeColor(colors.border),
    chrome: themeColor(colors.chrome),
    dim: themeColor(colors.dim),
    done: themeColor(colors.done),
    foreground: themeColor(colors.foreground),
    hover: themeColor(colors.hover),
    muted: themeColor(colors.muted),
    raised: themeColor(colors.raised),
    ring: themeColor(colors.ring),
    surface: themeColor(colors.surface),
  };
}

function sidebarFrame(inner: Element): NativeElement {
  const find = (n: SidebarLayoutNode | null | undefined, id: string): SidebarLayoutNode | null => {
    if (n?.id === id) return n;
    for (const c of n?.children ?? []) {
      const r = find(c, id);
      if (r) return r;
    }
    return null;
  };
  const open = shared("left-sidebar.openPx") as number;
  const px = find(layout() as SidebarLayoutNode | null, "left-sidebar")?.size?.px as
    | number
    | undefined;
  if (!(open > 0) || !(px! > 0) || px! >= open - 0.5) return inner;
  const k = px! / open;

  const bg = theme().surface;
  const cover = Math.max(0, Math.min(1, 1 - (k - 0.15) / 0.85));
  const alpha = Math.round(cover * 255)
    .toString(16)
    .padStart(2, "0");
  return div()
    .size_full()
    .overflow_hidden()
    .relative()
    .child(
      div()
        .w(open)
        .h_full()
        .relative()
        .left(-(1 - k) * SIDEBAR_ANIMATION__CONTENT_TRANSLATE_X_PX)
        .child(inner),
    )
    .child(
      div()
        .absolute()
        .top(0)
        .left(0)
        .right(0)
        .bottom(0)
        .bg(themeColor(/^#[0-9a-f]{6}$/i.test(bg) ? `${bg}${alpha}` : bg)),
    );
}

function gitFacts(
  w: Workspace,
  g: GitInfo | null | undefined,
): { top: unknown; branch: string | null; machine: unknown; linked: boolean | null } {
  return {
    top: g?.top ?? w.folder ?? null,
    branch: g?.branch ?? w.branch ?? null,
    machine: w.machine ?? null,
    linked: g ? Boolean(g.linked) : null,
  };
}

function isBusy(pane: PaneInfo): boolean {
  return pane.status === "working" || !(pane.program?.shell || pane.program?.agent);
}

function newSpaceIn(w: Workspace, g: GitInfo | null | undefined): void {
  run(HERDR__COMMAND_ID.spaceNew, { folder: g?.top ?? w.folder, machine: w.machine ?? "" });
  run(HERDR__COMMAND_ID.layoutSelect, {
    stack: LAYOUT__MAIN_CONTENT_ID,
    child: LAYOUT__TERMINAL_PAGE_ID,
  });
}

function readPair(value: string): [string | null, string | undefined] {
  return readRawPair(value) as [string | null, string | undefined];
}

export default class Spaces implements SidebarCardOwner {
  fs!: FocusState;
  retainedRows!: Map<string, RetainedRow>;
  retainedPending!: Map<string, RetainedData>;
  retainedSynced!: Map<string, RetainedData> | null;
  ownerCx!: AsyncContext;
  agentList!: AgentListOwner;
  menuKey!: string | null;
  foldedRepos!: Set<string>;
  expandedDiscovered = new Set<string>();
  git!: Record<string, GitInfo | null>;
  prCache!: ReviewCache;
  lastSharedPrCache!: unknown;
  prAsking!: Set<string>;
  checked!: Record<string, number>;
  unsure!: Set<string>;
  pending!: Set<string>;
  busy!: Record<string, boolean>;
  ready!: Record<string, boolean>;
  at!: Record<string, string>;
  watching!: Map<string, ReturnType<typeof watchFolder>>;
  loaded!: boolean;
  refreshing!: boolean;
  refreshingAll!: boolean;
  missingFolders!: Set<string>;
  savedChecked!: Set<string>;
  pressedWorkspaceId!: string | null;
  dropTargetWorkspaceId!: string | null;
  listHover!: boolean;
  machines!: RemoteMachine[];
  reconnecting!: Record<string, MachineRuntimeState>;
  folded!: Set<string | null>;
  expandedAgents!: Set<string | undefined>;
  unread!: Set<string | undefined>;
  statusIndicatorColumnHot!: string | null;
  hoveredTipId!: string | null;
  hoveredRepo!: string | null;
  retainedKeyboardMode!: boolean;
  retainedFocus!: string | null;
  rowIndex!: Map<string, number>;
  statusSeen!: StatusSnapshot | null;
  closed!: boolean;
  refreshTimers!: Task[];
  refreshTimer!: Task | null;
  plan!: ReturnType<typeof projectWorktreePlan>;
  hoveredMachineId!: string | null;
  activeReviewSignature!: string;
  renderPlan!: RowDescriptor[];
  renderPlanSignature!: string;

  init(_props: Record<string, unknown> | undefined, cx: AsyncContext): void {
    this.closed = false;
    this.refreshTimers = [];
    this.refreshTimer = null;
    this.initRetainedRows(cx);
    this.listenForCommands(cx);
    this.restoreWorkspaceState();
    this.startWorkspaceRefresh(cx);
    cx.spawn(async () => {
      try {
        await initializeSharedProjectCatalog();
      } catch (error) {
        notify({ title: "Could not load saved projects", body: String(error), level: "error" });
      }
    });
  }

  initRetainedRows(cx: AsyncContext): void {
    stopsInit(this, cx, "entry");
    this.retainedRows = new Map();
    this.retainedPending = new Map();
    this.ownerCx = cx;
    this.agentList = agentListOwner();
  }

  listenForCommands(cx: AsyncContext): void {
    cx.spawn(async (taskCx) => {
      while (!this.closed) {
        const cmd = await nextCommand();
        if (this.closed) return;

        if (cmd === "focus") {
          this.menuKey = null;

          const first = this.ordered().find((r) => r.head);
          if (first)
            enter(this, taskCx, `${SIDEBAR_PROJECTS__NEW_WORKSPACE_ID_PREFIX}${first.w.id}`);
        } else if (cmd === "collapse-all" || cmd === "expand-all") {
          if (cmd === "collapse-all") {
            for (const k of this.projectKeys(taskCx)) this.foldedRepos.add(k);
          } else {
            this.foldedRepos.clear();
          }
          localStorage.setItem("repos.folded", JSON.stringify([...this.foldedRepos]));
          this.notify(taskCx);
        } else if (cmd === "options-changed") this.notify(taskCx);
        else if (cmd === "refresh") this.refreshAll(taskCx);
        else if (cmd === "forget-project") this.forgetProject(taskCx);
      }
    });
  }

  restoreWorkspaceState(): void {
    this.git = { ...stored("git.cache.v2", {}) };

    this.prCache = loadReviewCache();
    this.lastSharedPrCache = null;
    this.prAsking = new Set();
    this.checked = {};
    this.unsure = new Set();
    this.pending = new Set();
    this.busy = {};
    this.ready = {};
    this.at = {};
    this.watching = new Map();

    this.loaded = Object.keys(this.git).length > 0;

    this.missingFolders = new Set();
    this.savedChecked = new Set();
    this.pressedWorkspaceId = null;

    this.menuKey = null;
    this.dropTargetWorkspaceId = null;

    this.listHover = false;
    this.machines = [];
    this.reconnecting = Object.fromEntries(
      Object.entries(stored<ReconnectingStates>("machines.reconnecting", {})).map(
        ([key, value]) => [key, value && typeof value === "object" ? { ...value } : value],
      ),
    );
    for (const state of Object.values(this.reconnecting))
      if (state && typeof state === "object") state.busy = false;
    this.folded = new Set(stored("machines.folded", []));
    this.foldedRepos = new Set(stored("repos.folded", []));

    this.expandedAgents = new Set(stored("agents.expanded", []));

    this.unread = new Set(stored("spaces.unread.v1", []));
    this.statusIndicatorColumnHot = null;
  }

  startWorkspaceRefresh(cx: AsyncContext): void {
    this.refreshMachines(cx);
    this.refreshTimers.push(
      cx.timer.every(SIDEBAR_PROJECTS__WORKSPACE_REFRESH_INTERVAL_MS, (timerCx) =>
        this.refreshMachines(timerCx),
      ),
    );
    this.refreshTimers.push(
      cx.timer.every(SIDEBAR_PROJECTS__SAVED_CHECK_INTERVAL_MS, (timerCx) => {
        void this.checkSaved(timerCx);
      }),
    );

    this.refreshTimers.push(
      cx.timer.every(SIDEBAR_PROJECTS__ACTIVITY_AGE_REFRESH_INTERVAL_MS, (timerCx) => {
        this.notify(timerCx);
      }),
    );

    this.refreshTimer = cx.timer.every(SIDEBAR_PROJECTS__NEW_CHECK_INTERVAL_MS, (timerCx) =>
      this.checkNew(timerCx),
    );
  }

  notify(_cx: Context | null): void {
    this.refreshRetained();
    this.syncRetained(this.ownerCx);
    this.ownerCx.notify();
  }

  syncRetained(cx: AsyncContext): boolean {
    if (this.retainedSynced === this.retainedPending) return false;
    let operations = 0;
    let changed = false;
    for (const [key, held] of this.retainedRows) {
      if (!this.retainedPending.has(key)) {
        if (++operations > SIDEBAR_PROJECTS__MAX_RETAINED_OPERATIONS_COUNT) return changed;
        held.entity.release();
        this.retainedRows.delete(key);
        changed = true;
      }
    }
    for (const [key, data] of this.retainedPending) {
      const held = this.retainedRows.get(key);
      if (!held) {
        if (++operations > SIDEBAR_PROJECTS__MAX_RETAINED_OPERATIONS_COUNT) return changed;
        this.retainedRows.set(key, {
          signature: data.signature,
          entity: newWorkspaceRow(cx, { owner: this, key }),
        });
        changed = true;
      } else if (held.signature !== data.signature) {
        if (++operations > SIDEBAR_PROJECTS__MAX_RETAINED_OPERATIONS_COUNT) return changed;
        held.entity.set_props({ owner: this, key });
        held.signature = data.signature;
        changed = true;
      }
    }
    this.retainedSynced = this.retainedPending;
    return changed;
  }

  rowElements({ r, t, ps, mine, groupBy }: RetainedData): Array<NativeElement | Entity> {
    if (groupBy === "repo") return this.row(r, t, ps, mine);
    return this.workspaceRowVisible(r) ? [this.card(r, t, ps, mine)] : [];
  }

  refreshRetained(): void {
    const focused = focusedStopId(this);
    const keyboardMode = (this.retainedKeyboardMode = Boolean(shared("t3-focus")));
    for (const data of this.retainedPending.values())
      data.signature = this.rowSignature(data, focused, keyboardMode);
    this.retainedSynced = null;
  }

  rowSignature(
    data: RetainedData,
    focused = focusedStopId(this),
    keyboardMode = Boolean(shared("t3-focus")),
  ): string {
    return JSON.stringify([
      ...this.rowSignatureBase(data),
      ...this.rowSignatureRepository(data),
      ...this.rowSignatureActivity(data),
      ...this.rowSignatureInteraction(data),
      keyboardMode,
      this.fs.keyboard,
      focused?.endsWith(data.r.w.id) ? focused : null,
    ]);
  }

  private rowSignatureBase({ r, t, mine, groupBy, sortBy }: RetainedData): unknown[] {
    const git = { ...r.g };
    delete git.worktrees;
    return [
      r.w,
      Boolean(r.g),
      git,
      r.also?.map((row) => row.w),
      r.head,
      r.count,
      r.unopened,
      r.pos,
      t,
      mine,
      groupBy,
      sortBy,
    ];
  }

  private rowSignatureRepository({ r }: RetainedData): unknown[] {
    const fold = foldKey(r);
    return [
      this.reviewOf(r.g),
      avatarFile(r.g?.owner),
      this.foldedRepos.has(fold),
      r.g && discoveredVisibility(r.g.repo),
      r.head && this.expandedDiscovered.has(fold),
      r.head && r.g?.worktrees,
    ];
  }

  private rowSignatureActivity({ r }: RetainedData): unknown[] {
    const groupIds = [r.w.id, ...(r.also ?? []).map(({ w }) => w.id)];
    return [
      workspaceActivityAge([r.w, ...(r.also ?? []).map((row) => row.w)], Date.now()),
      lastScannedPorts().filter((port) => groupIds.includes(port.owner?.spaceId ?? "")),
    ];
  }

  private rowSignatureInteraction({ r }: RetainedData): unknown[] {
    const key = r.w.id;
    const fold = foldKey(r);
    const dropped = this.dropTargetWorkspaceId === key;
    return [
      this.expandedAgents.has(key),
      this.unread.has(key),
      this.hoveredTipId?.endsWith(key) ? this.hoveredTipId : null,
      this.hoveredRepo === fold,
      this.menuKey === fold,
      this.statusIndicatorColumnHot === key,
      this.pressedWorkspaceId === key,
      dropped,
      dropped
        ? [
            this.pressedWorkspaceId,
            this.pressedWorkspaceId ? this.rowIndex?.get(this.pressedWorkspaceId) : undefined,
          ]
        : null,
    ];
  }

  retainedRow(
    r: PlanRow & { pos: number; count: number },
    t: SidebarTheme,
    ps: PaneInfo[],
    mine: AgentInfo[],
    { groupBy, sortBy }: { groupBy?: string; sortBy?: string } = {},
  ): Array<NativeElement | Entity> {
    const key = r.w.id;
    const data: RetainedData = { r, t, ps, mine, groupBy, sortBy, signature: "" };
    const keyboardMode = this.retainedKeyboardMode ?? Boolean(shared("t3-focus"));
    const signature = (data.signature = this.rowSignature(data, this.retainedFocus, keyboardMode));
    this.retainedPending.set(key, data);
    const held = this.retainedRows.get(key);

    return !keyboardMode && held?.signature === signature ? [held.entity] : this.rowElements(data);
  }

  close(): void {
    for (const timer of this.refreshTimers) timer.cancel();
    this.refreshTimers = [];
    this.refreshTimer?.cancel();
    this.refreshTimer = null;
    for (const { entity } of this.retainedRows.values()) entity.release();
    this.retainedRows.clear();
    this.closed = true;
    this.pending?.clear();
    for (const repo of this.watching?.keys() ?? []) this.stopWatch(repo);
  }

  async checkSaved(cx: AsyncContext): Promise<void> {
    if (this.closed) return;
    const saved = readSavedProjectFolders();
    const unseen = saved.filter((folder) => !this.savedChecked.has(folder));
    if (!unseen.length) return;
    let changed = false;
    for (const folder of unseen) {
      this.savedChecked.add(folder);
      const missing = await isFolderMissing(folder);
      if (this.closed) return;
      if (missing !== this.missingFolders.has(folder)) {
        if (missing) this.missingFolders.add(folder);
        else this.missingFolders.delete(folder);
        changed = true;
      }
    }
    if (changed) this.notify(cx);
  }

  checkNew(cx: AsyncContext): void {
    if (this.closed) return;
    const now = Date.now();
    const runtime = this.projectRuntime();
    for (const repo of this.watching.keys())
      if (!runtime.repoIds.has(JSON.stringify([null, repo]))) this.stopWatch(repo);
    const due = this.due(now, runtime.spaces, runtime.panes);
    if (due.size) this.refreshGit(due, cx);
    else if (!this.loaded && !this.refreshing) {
      this.loaded = true;
      this.notify(cx);
    }

    this.stabilizeRows(cx);

    if (this.runtimeStatusChanged(runtime) && !this.refreshing) this.notify(cx);

    if (this.syncRetained(cx)) cx.notify();
  }

  private runtimeStatusChanged(runtime: ProjectRuntimeSnapshot): boolean {
    const current = {
      spaces: runtime.spaces.map((space) => `${space.id}:${space.status}`).join(","),
      agents: runtime.agents.map((agent) => `${agent.address}:${agent.status}`).join(","),
    };
    const changed =
      current.spaces !== this.statusSeen?.spaces || current.agents !== this.statusSeen?.agents;
    this.statusSeen = current;
    return changed;
  }

  projectRuntime(): ProjectRuntimeSnapshot {
    return projectRuntimeSnapshot(readUserProjects(), spaces(), panes(), agents(), this.git ?? {});
  }

  trackedGitState(runtime = this.projectRuntime()): Record<string, GitInfo | null> {
    const liveKeys = new Set(runtime.spaces.map((space) => where(space)));
    return Object.fromEntries(
      Object.entries(this.git ?? {}).filter(
        ([key, info]) => liveKeys.has(key) || Boolean(info?.repo && runtime.repoIds.has(info.repo)),
      ),
    );
  }

  projectRootKeys(): string[] {
    return readUserProjects().map((project) => where(project));
  }

  isTrackedGitKey(key: string): boolean {
    const runtime = this.projectRuntime();
    const repo = this.git?.[key]?.repo;
    return (
      this.projectRootKeys().includes(key) ||
      runtime.spaces.some((space) => where(space) === key) ||
      Boolean(repo && runtime.repoIds.has(repo))
    );
  }

  due(now: number, sp: SpaceInfo[], ps: PaneInfo[]): Set<string> {
    const at: Record<string, string> = {};
    for (const s of sp) at[s.id] = where(s, ps);
    const keys = new Set(
      Object.values(at).filter(
        (key): key is string => typeof key === "string" && Boolean(readPair(key)[1]),
      ),
    );
    for (const key of this.projectRootKeys()) keys.add(key);
    const due = new Set([...keys].filter((k) => this.needsFirstLook(k)));
    for (const [id, k] of Object.entries(at))
      if (this.at[id] && this.at[id] !== k && keys.has(k)) due.add(k);
    this.at = at;
    this.addFinishedCommands(due, { sp, ps, at, keys });
    this.addReturningHosts(due, keys);
    if (window()?.active) this.addStaleRechecks(due, keys, now);
    return due;
  }

  needsFirstLook(key: string): boolean {
    return !(key in this.git) || (this.git[key] !== null && this.git[key]?.owner === undefined);
  }

  addFinishedCommands(due: Set<string>, { sp, ps, at, keys }: RefreshInputs): void {
    const spaceOf: Record<string, SpaceInfo> = {};
    for (const s of sp) for (const tab of s.tabs ?? []) spaceOf[tab.id] = s;
    const busy: Record<string, boolean> = {};
    for (const p of ps) {
      if (!p.terminal || !spaceOf[p.tab]) continue;
      busy[p.pane] = isBusy(p);
      if (this.busy[p.pane] && !busy[p.pane])
        this.sameRepo(at[spaceOf[p.tab].id], keys).forEach((k) => due.add(k));
    }
    this.busy = busy;
  }

  addReturningHosts(due: Set<string>, keys: Set<string>): void {
    for (const m of machines()) {
      const ready = m.layout === "ready";
      const name = String(m.name);
      if (ready && this.ready[name] === false)
        for (const k of keys) if (readPair(k)[0] === m.name) due.add(k);
      this.ready[name] = ready;
    }
  }

  addStaleRechecks(due: Set<string>, keys: Set<string>, now: number): void {
    for (const k of keys) {
      const asks = k in this.git || this.unsure.has(k);
      if (
        asks &&
        !this.folded.has(readPair(k)[0]) &&
        now - (this.checked[k] ?? 0) > SIDEBAR_PROJECTS__STALE_CHECK_TTL_MS
      )
        due.add(k);
    }
  }

  sameRepo(key: string, keys: Set<string>): string[] {
    const repo = this.git[key]?.repo;
    return [
      ...(key ? [key] : []),
      ...(repo ? [...keys].filter((k) => this.git[k]?.repo === repo) : []),
    ];
  }

  refreshMachines(cx: AsyncContext): void {
    if (this.closed) return;
    cx.spawn(async (taskCx) => {
      try {
        const r = await hc(["machine", "ls", "--json"]);
        if (this.closed) return;
        if (r.code === 0)
          this.machines = (
            (JSON.parse(r.stdout) as { machines?: RemoteMachine[] }).machines ?? []
          ).filter((machine) => !machine.temporary);
      } catch {}
      if (!this.closed) this.notify(taskCx);
    });
  }

  rebuilt(machine: RemoteMachine | undefined): boolean {
    return (
      machine?.state === "unreachable" &&
      /^a different core answers there \("[^"]+"\)$/.test(machine.why ?? "")
    );
  }

  reconnect(machine: RemoteMachine | undefined, cx: AsyncContext): void {
    if (!machine) return;
    const name = machine.name;
    if (this.reconnecting[name]?.busy) return;
    const state = (this.reconnecting[name] ??= { machine, removed: false });
    state.busy = true;
    state.error = null;
    localStorage.setItem("machines.reconnecting", JSON.stringify(this.reconnecting));
    this.notify(cx);
    cx.spawn(async (taskCx) => {
      try {
        const ask = async (args: string[]): Promise<void> => {
          const r = await hc([...args, "--json"]);
          if (r.code !== 0) {
            let error;
            try {
              error = JSON.parse(r.stdout || r.stderr).error?.message;
            } catch {}
            throw new Error(error || r.stderr || r.stdout || "Couldn't connect.");
          }
        };
        if (!state.removed) {
          await ask(["machine", "rm", name]);
          state.removed = true;
          localStorage.setItem("machines.reconnecting", JSON.stringify(this.reconnecting));
        }
        const args = ["machine", "add"];
        if (machine.via) args.push("--via", machine.target);
        else args.push(machine.target);
        args.push("--name", name);
        if (machine.session) args.push("--session", machine.session);
        if (machine.temporary) args.push("--temp");
        await ask(args);
        this.folded.delete(name);
        localStorage.setItem("machines.folded", JSON.stringify([...this.folded]));
        delete this.reconnecting[name];
      } catch (e) {
        state.error = e instanceof Error ? e.message : String(e);
        state.busy = false;
      }
      localStorage.setItem("machines.reconnecting", JSON.stringify(this.reconnecting));
      this.refreshMachines(taskCx);
      this.notify(taskCx);
    });
  }

  refreshAll(cx: AsyncContext): void {
    if (this.closed) return;
    this.refreshingAll = true;
    const runtime = this.projectRuntime();
    this.refreshGit(
      new Set([
        ...runtime.spaces.map((space) => where(space, runtime.panes)),
        ...this.projectRootKeys(),
        ...Object.keys(this.trackedGitState(runtime)),
      ]),
      cx,
    );
    this.notify(cx);
  }

  refreshGit(keys: Set<string>, cx: AsyncContext): void {
    if (this.closed) return;
    for (const k of keys) this.pending.add(k);
    if (this.refreshing) return;
    this.refreshing = true;
    cx.spawn(async (taskCx) => {
      while (this.pending.size) {
        const batch = [...this.pending];
        this.pending.clear();
        await Promise.all(batch.map((key) => this.check(key, taskCx)));
      }
      if (this.closed) return;
      const runtime = this.projectRuntime();
      pruneGitCache(this.git, [...runtime.spaces, ...readUserProjects()], this.checked);
      this.refreshing = false;
      this.refreshingAll = false;
      this.loaded = true;

      localStorage.setItem("git.cache.v2", JSON.stringify(this.git));
      this.notify(taskCx);
    });
  }

  async check(key: string, cx: AsyncContext): Promise<void> {
    const [on, cwd] = readPair(key);
    const cached = this.git[key];
    if (this.closed) return;
    const started = (this.checked[key] = Date.now());

    const stillCurrent = () =>
      !this.closed && this.checked[key] === started && this.isTrackedGitKey(key);
    if (!this.isTrackedGitKey(key)) return;
    this.unsure.delete(key);
    try {
      const r = await readBranchStatus(cwd, on);
      if (!stillCurrent()) return;
      if (r.code !== 0) return await this.checkFailed(key, cached, on, stillCurrent, r.stderr);
      if (!cwd) return;
      await this.checkSucceeded(r.stdout, { key, cwd, on, cx, stillCurrent });
    } catch {
      await this.checkFailed(key, cached, on, stillCurrent);
    }
  }

  async checkSucceeded(
    stdout: string,
    { key, cwd, on, cx, stillCurrent }: WorktreeCheck,
  ): Promise<void> {
    const { info, commonDir } = await readGitInfo(stdout, cwd, on);
    if (!stillCurrent()) return;
    for (const entry of Object.values(this.git)) {
      if (entry?.repo === info.repo) entry.worktrees = info.worktrees;
    }
    this.git[key] = info;
    if (!on && info.branch) this.lookupPRByBranch(`${commonDir}::${info.branch}`, info, cwd, cx);
    if (!on) this.watch(commonDir, cx);
  }

  async checkFailed(
    key: string,
    cached: GitInfo | null | undefined,
    on: string | null,
    stillCurrent: () => boolean,
    stderr = "",
  ): Promise<void> {
    if (!stillCurrent()) return;
    await this.refreshCatalog(cached, on, stillCurrent);
    if (!stillCurrent()) return;

    if (/not a git repository/i.test(stderr)) this.git[key] = null;
    else {
      this.git[key] ??= null;
      this.unsure.add(key);
    }
  }

  async refreshCatalog(
    cached: GitInfo | null | undefined,
    on: string | null,
    stillCurrent: () => boolean = () => true,
  ): Promise<void> {
    if (!cached?.linked) return;
    try {
      const repoDirectory = readPair(cached.repo)[1];
      const wt = await listRepositoryWorktrees(repoDirectory ?? "", on);
      if (wt.code === 0 && stillCurrent()) {
        const worktrees = parseWorktreeList(wt.stdout);
        for (const entry of Object.values(this.git))
          if (entry?.repo === cached.repo) entry.worktrees = worktrees;
      }
    } catch {}
  }

  stopWatch(repo: string): void {
    const pending = this.watching.get(repo);
    this.watching.delete(repo);
    pending?.cancel?.();
  }

  watch(repo: string, cx: AsyncContext): void {
    if (this.closed || this.watching.has(repo)) return;
    const pending = watchFolder(repo);
    this.watching.set(repo, pending);
    cx.spawn(async (taskCx) => {
      let current = pending;
      try {
        for (;;) {
          await current;
          if (this.watching.get(repo) !== current) return;
          const mine = JSON.stringify([null, repo]);
          const keys = new Set(
            Object.entries(this.trackedGitState()).flatMap(([key, info]) =>
              info?.repo === mine ? [key] : [],
            ),
          );
          if (keys.size === 0) break;
          this.refreshGit(keys, taskCx);
          if (this.watching.get(repo) !== current) return;
          current = watchFolder(repo);
          this.watching.set(repo, current);
        }
      } catch {}
      if (this.watching.get(repo) === current) this.stopWatch(repo);
    });
  }

  reviewCache(): ReviewCache {
    const sh = shared("pr.cache.v2");
    if (sh && typeof sh === "object" && sh !== this.lastSharedPrCache) {
      this.lastSharedPrCache = sh;
      this.prCache = { ...sh };
    }
    return this.prCache;
  }

  reviewOf(info: GitInfo | null | undefined): Review | null {
    if (!info?.branch || !info.repo) return null;
    const entry = this.reviewCache()[`${readPair(info.repo)[1]}::${info.branch}`];

    return (entry?.data as Review | null | undefined) ?? null;
  }

  lookupPRByBranch(
    key: string,
    { base: baseRepo, head, branch }: Pick<GitInfo, "base" | "head" | "branch">,
    cwd: string | undefined,
    cx: AsyncContext,
  ): void {
    const entry = this.reviewCache()[key];

    if (this.prAsking.has(key) || isReviewFresh(entry)) return;
    if (this.prAsking.size >= MAX_INFLIGHT_PR_LOOKUPS) return;

    if (!baseRepo || !head || !branch) {
      this.setPr(key, null);
      return;
    }
    this.prAsking.add(key);
    cx.spawn(async (taskCx) => {
      try {
        const [owner, repo] = baseRepo.split("/");
        const q =
          `repos/${owner}/${repo}/pulls?head=${encodeURIComponent(`${head}:${branch}`)}` +
          `&state=all&per_page=${BRANCH_PR_LOOKUP_PAGE_SIZE}`;
        const list = await listPullRequests(q, cwd);
        const review = reviewFromPullRequests(list, head);
        if (review) review.checksStatus = await readPullRequestChecks(baseRepo, review.number, cwd);
        this.setPr(key, review);
      } catch {
        this.setPr(key, null);
      } finally {
        this.prAsking.delete(key);
        this.notify(taskCx);
      }
    });
  }

  setPr(key: string, data: Review | null): void {
    this.reviewCache()[key] = { data, at: Date.now() };
    saveReviewCache(this.prCache);
  }

  menu(w: Workspace, g: GitInfo | null | undefined): void {
    const runtime = this.projectRuntime();
    const s = runtime.spaces.find((x) => x.id === w.id);
    const path = s ? place(s, runtime.panes) : (g?.top ?? w.folder ?? null);

    openOverlay({
      mod: MOD__CONTEXT_MENU_ID,
      kind: "popup",
      width: 208,
      height: 320,
      props: { tab: "space", target: this.menuTarget(w, g, path) },
    });
  }

  menuTarget(w: Workspace, g: GitInfo | null | undefined, path: unknown): Record<string, unknown> {
    return {
      id: w.id,
      path,
      ...gitFacts(w, g),
      folder: w.folder ?? g?.top ?? path,
      unread: this.unread.has(w.id),
      named: Boolean(w.named),
      name: w.name ?? null,

      repo: g?.repo ?? null,
    };
  }

  ordered(): PlanRow[] {
    const cache = this.reviewCache();
    const runtime = this.projectRuntime();
    const plan = projectWorktreePlan({
      spaces: runtime.spaces,
      panes: runtime.panes,
      gitState: Object.fromEntries(
        Object.entries(this.trackedGitState(runtime)).map(([key, info]) => [
          key,
          info?.branch ? { ...info, pr: cache[reviewKey(info.repo, info.branch)]?.data } : info,
        ]),
      ),
      foldedRepos: this.foldedRepos,
      loaded: this.loaded,
      whereFn: where,
      options: workspaceOptions(),
    });
    this.plan = plan;
    this.rowIndex = plan.rowIndex;
    return plan.visibleRows;
  }

  stabilizeRows(cx: AsyncContext): void {
    const out = this.ordered();
    const keys = activeReviewKeys(out);
    const signature = JSON.stringify(keys);
    if (signature !== this.activeReviewSignature) {
      this.activeReviewSignature = signature;
      setShared("pr.active.v1", keys);
    }

    for (const r of out) {
      if (this.prAsking.size >= MAX_INFLIGHT_PR_LOOKUPS) break;
      if (r.w.machine || !r.g?.branch) continue;
      const key = `${readPair(r.g.repo)[1]}::${r.g.branch}`;
      if (this.prAsking.has(key)) continue;
      const entry = this.reviewCache()[key];
      if (isReviewFresh(entry)) continue;
      this.lookupPRByBranch(key, r.g, r.g.top, cx);
    }
  }

  toggleAgents(id: string | undefined, cx: Context): void {
    this.expandedAgents.has(id) ? this.expandedAgents.delete(id) : this.expandedAgents.add(id);
    localStorage.setItem("agents.expanded", JSON.stringify([...this.expandedAgents]));
    this.notify(cx);
  }

  toggleUnread(id: string | undefined, cx: Context): void {
    this.unread.has(id) ? this.unread.delete(id) : this.unread.add(id);
    const updated = [...this.unread];
    localStorage.setItem("spaces.unread.v1", JSON.stringify(updated));
    setShared("spaces.unread.v1", updated);
    this.notify(cx);
  }

  toggleRepo(repo: string, cx: Context | null = null): void {
    this.foldedRepos.has(repo) ? this.foldedRepos.delete(repo) : this.foldedRepos.add(repo);
    localStorage.setItem("repos.folded", JSON.stringify([...this.foldedRepos]));

    this.notify(cx);
  }

  forgetProject(cx: Context): void {
    const ask = shared(`${MOD__SIDEBAR_PROJECTS_ID}.forget`);
    setShared(`${MOD__SIDEBAR_PROJECTS_ID}.forget`, null);
    const repo = (ask as { repo?: string } | null)?.repo;
    if (!repo) return;
    const live = this.projectRuntime().spaces.map((s) => where(s));
    const candidates = Object.keys(this.git).filter((key) => this.git[key]?.repo === repo);
    if (!forgetProjectCache(this.git, repo, live)) return;
    const [on, commonDir] = readPair(repo);
    if (!on && commonDir && !Object.values(this.git).some((entry) => entry?.repo === repo))
      this.stopWatch(commonDir);
    for (const key of candidates)
      if (!(key in this.git)) {
        delete this.checked[key];
        this.pending.delete(key);
        this.unsure.delete(key);
      }
    localStorage.setItem("git.cache.v2", JSON.stringify(this.git));
    this.notify(cx);
  }

  glow(id: string): (on: boolean, cx: Context) => void {
    return (on, cx) => {
      if (on) this.hoveredTipId = id;
      else if (this.hoveredTipId === id) this.hoveredTipId = null;
      this.notify(cx);
    };
  }

  grouped(
    t: SidebarTheme,
    cx: Context,
    rows: PlanRow[] = this.ordered(),
  ): Array<NativeElement | Entity> {
    const runtime = this.projectRuntime();
    const ps = runtime.panes;
    const rowAgents = agentsByRow(rows, runtime.agents);

    const counts = new Map((this.plan?.groups ?? []).map((g) => [g.key, g.rows.length]));

    const groupBy = workspaceOptions().groupBy;
    const sortBy = workspaceOptions().sortBy;
    const draw = (r: PlanRow, i: number): Array<NativeElement | Entity> => {
      const pos = this.rowIndex?.get(r.w.id) ?? i;
      return this.retainedRow(
        { ...r, count: counts.get(foldKey(r)) ?? 0, pos },
        t,
        ps,
        rowAgents.get(r) ?? [],
        { groupBy, sortBy },
      );
    };

    const repairing = new Set([
      ...Object.keys(this.reconnecting),
      ...this.machines.filter((m) => this.rebuilt(m)).map((m) => m.name),
    ]);
    const hidden = new Set(
      [...repairing].filter((m) => {
        const repair = this.reconnecting[String(m)];
        return this.rebuilt(this.machines.find((k) => k.name === m) ?? repair?.machine) || !!repair;
      }),
    );
    const signature = JSON.stringify([
      groupBy,
      rows.map((r) => [r.w.machine ?? null, r.w.status]),
      [...repairing],
      [...this.folded],
      [...hidden],
    ]);
    if (signature !== this.renderPlanSignature) {
      this.renderPlanSignature = signature;
      this.renderPlan = planRenderRows(rows, groupBy, repairing, this.folded, hidden);
    }
    return this.renderPlan.flatMap((item) => {
      if (item.kind === "row") return draw(rows[item.index], item.position);
      if (item.kind === "status")
        return [this.workspaceStatusGroupHeader(item.label, item.count, t)];
      return [this.workspaceHostGroupHeader(item, t)];
    });
  }

  machineStatus(m: string | null): {
    repair: MachineRuntimeState | undefined;
    machine: RemoteMachine | undefined;
    connected: boolean;
    rebuilt: boolean;
  } {
    const repair = this.reconnecting[String(m)];
    const machine = this.machines.find((k) => k.name === m) ?? repair?.machine;
    return {
      repair,
      machine,
      connected: !m || machine?.state === "connected",
      rebuilt: this.rebuilt(machine) || !!repair,
    };
  }

  workspaceHostGroupHeader(
    item: Extract<RowDescriptor, { kind: "host" }>,
    t: SidebarTheme,
  ): NativeElement {
    const m = item.machine;
    const slug = m ?? "local";
    const status = this.machineStatus(m);
    const folded = this.folded.has(m);
    const machineId = `${SIDEBAR_PROJECTS__MACHINE_ID_PREFIX}${slug}`;

    const head = h_flex()
      .id(machineId)
      .pt(8)
      .h(30)
      .flex_none()
      .pl(8)
      .pr(2)
      .gap(4)
      .items_center()

      .text_size(12)
      .font_medium()
      .text_color(t.muted)
      .role("button")
      .accessibility_label(`${folded ? "Expand" : "Collapse"} ${m ?? "This computer"}`)
      .on_hover((on, cx) => {
        if (on) this.hoveredMachineId = machineId;
        else if (this.hoveredMachineId === machineId) this.hoveredMachineId = null;
        this.notify(cx);
      })
      .on_click((_e, cx) => {
        folded ? this.folded.delete(m) : this.folded.add(m);
        localStorage.setItem("machines.folded", JSON.stringify([...this.folded]));
        this.notify(cx);
      })
      .child(this.workspaceHostIcon(m))
      .child(this.workspaceHostDetails(m, status, t, slug))
      .child(this.workspaceHostCount(item.count, t))
      .when(!status.connected && !status.rebuilt, (el) =>
        el.child(div().flex_none().child(this.workspaceHostState(status.machine))),
      )
      .when(status.rebuilt, (el) =>
        el.child(this.connectWorkspaceHostButton(m, status.machine, status.repair, t)),
      )
      .child(this.workspaceHostActions(item, status, t, slug, folded));

    return stop(this, t, machineId, head, { radius: 8 });
  }

  workspaceHostIcon(m: string | null): NativeElement {
    return svg(
      sharedAsset(`${PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS}${m ? "server" : "monitor"}.svg`),
    )
      .size(14)
      .ml(-1)
      .flex_none();
  }

  workspaceHostDetails(
    m: string | null,
    status: ReturnType<Spaces["machineStatus"]>,
    t: SidebarTheme,
    slug: string,
  ): NativeElement {
    const { machine, connected } = status;
    return h_flex()
      .flex_1()
      .min_w(0)
      .gap(6)
      .items_center()
      .child(
        div()
          .min_w(0)
          .truncate()
          .child(m ?? "This computer"),
      )
      .child(
        tipIcon(this, t, {
          id: `machine-state-${slug}`,
          triggerId: `${SIDEBAR_PROJECTS__MACHINE_STATE_ID_PREFIX}${slug}`,
          label: connected
            ? "Connected"
            : this.workspaceHostState(machine).replace(/^./, (c) => c.toUpperCase()),
          statusIcon: div()
            .size(6)
            .rounded_full()
            .flex_none()
            .bg(connected ? t.ansi2 : t.dim),
        }),
      );
  }

  workspaceHostState(machine: RemoteMachine | undefined): string {
    return (machine?.state ?? "asleep").replace(/_/g, " ");
  }

  workspaceHostCount(count: number, t: SidebarTheme): NativeElement {
    return div()
      .flex_none()
      .h(16)
      .px(6)
      .flex()
      .items_center()
      .justify_center()
      .rounded_full()
      .border_1()
      .border_color(t.border)
      .bg(t.hover)
      .text_size(9)
      .line_height("9px")
      .text_color(t.muted)
      .child(String(count));
  }

  workspaceHostActions(
    item: Extract<RowDescriptor, { kind: "host" }>,
    status: ReturnType<Spaces["machineStatus"]>,
    t: SidebarTheme,
    slug: string,
    folded: boolean,
  ): NativeElement {
    const { connected } = status;
    const machineId = `${SIDEBAR_PROJECTS__MACHINE_ID_PREFIX}${slug}`;
    return h_flex()
      .flex_none()
      .gap(2)
      .items_center()
      .when(connected, (el) => el.child(this.newWorkspaceOnHostButton(item.machine, t)))
      .when(item.count > 0, (el) =>
        el.child(
          div()
            .id(`${SIDEBAR_PROJECTS__MACHINE_FOLD_ID_PREFIX}${slug}`)
            .w(26)
            .flex_none()
            .flex()
            .items_center()
            .justify_center()
            .opacity(this.hoveredMachineId === machineId ? 1 : 0)
            .child(
              svg(
                sharedAsset(
                  `${PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS}chevron-${folded ? "right" : "down"}.svg`,
                ),
              )
                .size(12)
                .flex_none(),
            ),
        ),
      );
  }

  connectWorkspaceHostButton(
    m: string | null,
    machine: RemoteMachine | undefined,
    repair: MachineRuntimeState | undefined,
    t: SidebarTheme,
  ): NativeElement {
    const id = `machine-connect-${m}`;
    const triggerId = `${SIDEBAR_PROJECTS__MACHINE_CONNECT_ID_PREFIX}${m}`;
    return h_flex()
      .flex_none()
      .gap(3)
      .items_center()
      .child(
        div()
          .max_w(140)
          .truncate()
          .child(repair?.error || "rebuilt ·"),
      )
      .child(
        tip({
          hoveredTipId: this.hoveredTipId,
          t,
          id,
          label: `Connect ${m}`,
          trigger: stop(
            this,
            t,
            triggerId,
            div()
              .id(triggerId)
              .text_color(repair?.error ? t.blocked : t.muted)
              .hover((s) => s.text_color(t.foreground))
              .on_hover(this.glow(id))
              .role("button")
              .accessibility_label(`Connect ${m}`)
              .on_click((_e, cx) => {
                cx.stop_propagation();
                this.reconnect(machine, cx);
              })
              .child(repair?.busy ? "Connecting…" : "Connect"),
            { radius: 4 },
          ),
        }),
      );
  }

  newWorkspaceOnHostButton(m: string | null, t: SidebarTheme): NativeElement {
    const id = `machine-add-${m ?? "local"}`;
    const triggerId = `${SIDEBAR_PROJECTS__MACHINE_ADD_ID_PREFIX}${m ?? "local"}`;
    return tip({
      hoveredTipId: this.hoveredTipId,
      t,
      id,
      label: "New space here",
      trigger: stop(
        this,
        t,
        triggerId,
        div()
          .id(triggerId)
          .w(26)
          .h(20)
          .flex_none()
          .flex()
          .items_center()
          .justify_center()
          .rounded(4)
          .text_color(this.hoveredTipId === id ? t.foreground : t.dim)
          .on_hover(this.glow(id))
          .role("button")
          .accessibility_label("New space here")
          .on_click((_e, cx) => {
            cx.stop_propagation();
            run(HERDR__COMMAND_ID.spaceNew, { machine: m ?? "" });
            run(HERDR__COMMAND_ID.layoutSelect, {
              stack: LAYOUT__MAIN_CONTENT_ID,
              child: LAYOUT__TERMINAL_PAGE_ID,
            });
          })
          .child(svg(PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG).size(12)),
        { radius: 4 },
      ),

      action:
        (spaces().find((s) => s.active)?.machine ?? null) === m ? HERDR__COMMAND_ID.spaceNew : null,
    });
  }

  workspaceStatusGroupHeader(label: string, count: number, t: SidebarTheme): NativeElement {
    return h_flex()
      .h(28)
      .pl(8)
      .pr(2)
      .gap(6)
      .items_center()
      .text_size(12)
      .font_semibold()
      .text_color(t.muted)
      .child(div().child(label))
      .child(
        div()
          .h(16)
          .px(6)
          .flex()
          .items_center()
          .justify_center()
          .rounded_full()
          .border_1()
          .border_color(t.border)
          .bg(t.hover)
          .text_size(9)
          .line_height("9px")
          .child(String(count)),
      );
  }

  prURL(pr: Review | null, info: GitInfo | null | undefined): string | null {
    if (pr?.url) return pr.url;
    return pr?.number && info?.base ? `https://github.com/${info.base}/pull/${pr.number}` : null;
  }

  openPR(pr: Review, info: GitInfo | null | undefined): void {
    const url = this.prURL(pr, info);
    if (!url) return;
    openUrl(url, window()?.platform).catch((error) =>
      notify({
        title: `Failed to open PR #${pr.number}`,
        body: String(error?.message ?? error),
        level: "error",
      }),
    );
  }

  projectKeys(_cx?: Context): string[] {
    return this.plan?.projectKeys ?? [];
  }

  openGroupMenu(w: Workspace, g: GitInfo | null | undefined, groupSpaces: string[]): void {
    openOverlay({
      mod: MOD__CONTEXT_MENU_ID,
      kind: "popup",
      width: 176,
      height: 248,
      props: {
        tab: "group",
        target: {
          id: w.id,
          path: g?.top ?? w.folder,
          machine: w.machine ?? null,
          spaces: groupSpaces,
          repo: g?.repo ?? null,
          discoveredWorktrees: g ? this.discoveredFor(g.repo).length : 0,
          discoveredWorktreesShown: g ? discoveredVisibility(g.repo) === "shown" : false,
        },
      },
    });
  }

  header({ w, g, count }: PlanRow, t: SidebarTheme, ps: PaneInfo[]): NativeElement {
    const key = foldKey({ w, g });
    const folded = this.foldedRepos.has(key);
    const id = `${SIDEBAR_PROJECTS__SPACE_HEAD_ID_PREFIX}${w.id}`;

    const groupSpaces = groupSpaceIds(
      (this.plan?.groups ?? []).find((x) => x.key === key),
      this.projectRuntime().spaces.flatMap((s) => (typeof s.id === "string" ? [s.id] : [])),
    );
    return stop(
      this,
      t,
      id,
      h_flex()
        .id(id)
        .h(WORKSPACE_CARD__PROJECT_HEADER_HEIGHT_PX)
        .flex_none()
        .w_full()
        .pl(getProjectGroupHeaderPaddingLeft(0))
        .pr(8)
        .gap(WORKSPACE_CARD__PROJECT_HEADER_GAP_PX)
        .items_center()
        .mt(4)
        .role("button")
        .accessibility_label(g?.name ?? w.name ?? "Workspace")

        .on_mouse_down("right", () => this.openGroupMenu(w, g, groupSpaces))
        .on_click((_e, cx) => this.toggleRepo(key, cx))
        .on_hover((on, cx) => {
          if (on) this.hoveredRepo = key;
          else if (this.hoveredRepo === key) this.hoveredRepo = null;
          this.notify(cx);
        })

        .child(repositoryLogoIcon(WORKSPACE_CARD__PROJECT_HEADER_LOGO_SIZE_PX, g?.owner, g?.name))
        .child(
          div()
            .min_w(0)
            .flex_1()
            .truncate()
            .text_size(13)
            .font_semibold()
            .line_height("16px")
            .text_color(t.foreground)
            .child(g?.name ?? w.name ?? ""),
        )
        .child(this.headerActions(w, g, { id, key, folded, count, groupSpaces }, t)),
      { radius: 6, enter: () => this.toggleRepo(key) },
    );
  }

  headerActions(
    w: Workspace,
    g: GitInfo | null | undefined,
    {
      id,
      key,
      folded,
      count = 0,
      groupSpaces,
    }: { id: string; key: string; folded: boolean; count?: number; groupSpaces: string[] },
    t: SidebarTheme,
  ): NativeElement {
    const visible =
      this.hoveredRepo === key ||
      this.menuKey === key ||
      within(this, [
        id,
        `${SIDEBAR_PROJECTS__WORKSPACE_GROUP_COLLAPSE_ID_PREFIX}${w.id}`,
        `${SIDEBAR_PROJECTS__WORKSPACE_GROUP_MENU_ID_PREFIX}${w.id}`,
        `${SIDEBAR_PROJECTS__NEW_WORKSPACE_ID_PREFIX}${w.id}`,
      ]);

    return h_flex()
      .absolute()
      .right(4)
      .top(4)
      .flex_none()
      .items_center()
      .gap(2)
      .rounded(6)
      .bg(t.surface)
      .pl(4)
      .opacity(visible ? 1 : 0)
      .when(count > 0, (el) => el.child(this.workspaceGroupCollapseAction(w, key, folded, t)))
      .child(this.workspaceGroupMenuAction(w, g, key, groupSpaces, t))
      .child(this.newWorkspaceAction(w, g, t));
  }

  workspaceGroupCollapseAction(
    w: Workspace,
    key: string,
    folded: boolean,
    t: SidebarTheme,
  ): NativeElement {
    return stop(
      this,
      t,
      `${SIDEBAR_PROJECTS__WORKSPACE_GROUP_COLLAPSE_ID_PREFIX}${w.id}`,
      div()
        .size(20)
        .flex_none()
        .flex()
        .items_center()
        .justify_center()
        .rounded(6)
        .role("button")
        .accessibility_label(folded ? "Expand group" : "Collapse group")
        .text_color(t.muted)
        .hover((s) =>
          s.bg(fadeColor(t.hover, SIDEBAR_PROJECTS__CONTROL_HOVER_ALPHA)).text_color(t.foreground),
        )
        .on_click((_e, cx) => {
          cx.stop_propagation();
          this.toggleRepo(key, cx);
        })
        .child(
          svg(
            sharedAsset(
              `${PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS}chevron-${folded ? "right" : "down"}.svg`,
            ),
          )
            .size(14)
            .flex_none(),
        ),
      { radius: 6, enter: () => this.toggleRepo(key, null) },
    );
  }

  workspaceGroupMenuAction(
    w: Workspace,
    g: GitInfo | null | undefined,
    key: string,
    groupSpaces: string[],
    t: SidebarTheme,
  ): NativeElement {
    return stop(
      this,
      t,
      `${SIDEBAR_PROJECTS__WORKSPACE_GROUP_MENU_ID_PREFIX}${w.id}`,
      div()
        .size(20)
        .flex_none()
        .flex()
        .items_center()
        .justify_center()
        .rounded(6)
        .role("button")
        .accessibility_label("Group menu")
        .text_color(t.muted)
        .hover((s) =>
          s.bg(fadeColor(t.hover, SIDEBAR_PROJECTS__CONTROL_HOVER_ALPHA)).text_color(t.foreground),
        )
        .on_click((_e, cx) => {
          cx.stop_propagation();
          this.menuKey = key;
          this.openGroupMenu(w, g, groupSpaces);
          this.notify(cx);
        })
        .child(svg(PRODUCT_ASSET__ELLIPSIS_PANE_HEADER_SVG).size(14).flex_none()),
      {
        radius: 6,
        enter: () => {
          this.menuKey = key;
          this.openGroupMenu(w, g, groupSpaces);
        },
      },
    );
  }

  newWorkspaceAction(w: Workspace, g: GitInfo | null | undefined, t: SidebarTheme): NativeElement {
    return stop(
      this,
      t,
      `${SIDEBAR_PROJECTS__NEW_WORKSPACE_ID_PREFIX}${w.id}`,
      div()
        .size(20)
        .flex_none()
        .flex()
        .items_center()
        .justify_center()
        .rounded(6)
        .role("button")
        .accessibility_label("New space")
        .text_color(t.muted)
        .hover((s) =>
          s.bg(fadeColor(t.hover, SIDEBAR_PROJECTS__CONTROL_HOVER_ALPHA)).text_color(t.foreground),
        )
        .on_click((_e, cx) => {
          cx.stop_propagation();
          newSpaceIn(w, g);
        })
        .child(svg(PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG).size(12).flex_none()),
      {
        radius: 6,
        enter: () => {
          newSpaceIn(w, g);
        },
      },
    );
  }

  card(
    row: PlanRow & { pos: number; count: number; activity?: boolean },
    t: SidebarTheme,
    ps: PaneInfo[],
    mine: AgentInfo[],
  ): NativeElement {
    return workspaceCard(this, row, t, ps, mine);
  }

  workspaceRowVisible(row: PlanRow): boolean {
    return !isDiscoveredWorktree(row) || discoveredVisibility(foldKey(row)) === "shown";
  }

  discoveredFor(key: string): PlanRow[] {
    return (
      this.plan?.groups.find((group) => group.key === key)?.rows.filter(isDiscoveredWorktree) ?? []
    );
  }

  discoveredNotice(key: string, t: SidebarTheme): NativeElement[] {
    if (discoveredVisibility(key)) return [];
    const rows = this.discoveredFor(key);
    if (!rows.length) return [];
    return [
      discoveredWorktreesNotice(
        {
          repo: key,
          rows,
          expanded: this.expandedDiscovered.has(key),
          toggle: (cx) => {
            if (this.expandedDiscovered.has(key)) this.expandedDiscovered.delete(key);
            else this.expandedDiscovered.add(key);
            this.notify(cx);
          },
          keepHidden: (cx) => this.changeDiscoveredVisibility(key, "dismissed", cx),
          show: (cx) => this.changeDiscoveredVisibility(key, "shown", cx),
        },
        t,
      ),
    ];
  }

  changeDiscoveredVisibility(key: string, visibility: "dismissed" | "shown", cx: Context): void {
    setDiscoveredVisibility(key, visibility);
    this.expandedDiscovered.delete(key);
    this.notify(cx);
  }

  row(
    r: PlanRow & { pos: number; count: number },
    t: SidebarTheme,
    ps: PaneInfo[],
    mine: AgentInfo[],
  ): NativeElement[] {
    const key = foldKey(r);
    const result = r.head ? [this.header(r, t, ps)] : [];
    if (this.foldedRepos.has(key)) return result;
    if (r.head && r.g) result.push(...this.discoveredNotice(key, t));
    if (this.workspaceRowVisible(r)) result.push(this.card(r, t, ps, mine));
    return result;
  }

  publishProjectState(cx: Context, savedCount: number): void {
    const keys = this.projectKeys(cx);
    const allCollapsed = keys.length > 0 && keys.every((k) => this.foldedRepos.has(k));
    if (allCollapsed !== Boolean(shared("projects.allCollapsed")))
      setShared("projects.allCollapsed", allCollapsed);

    const count = keys.length + savedCount;
    if (count !== shared("projects.count")) setShared("projects.count", count);
  }

  publishProjectGitScope(runtime: ProjectRuntimeSnapshot): void {
    const scope = Object.fromEntries(
      Object.entries(this.trackedGitState(runtime)).flatMap(([key, info]) =>
        info
          ? [
              [
                key,
                {
                  repo: info.repo,
                  name: info.name ?? info.repo,
                  top: info.top ?? null,
                  worktrees: (info.worktrees ?? []).map(({ path }) => ({ path })),
                },
              ],
            ]
          : [],
      ),
    );
    const json = JSON.stringify(scope);
    if (json !== (shared(PROJECTS__GIT_SCOPE_KEY) ?? "{}"))
      setShared(PROJECTS__GIT_SCOPE_KEY, json);
  }

  savedProjectRow({ folder, machine }: UserProject, t: SidebarTheme): NativeElement {
    const basename = folder.split(/[\\/]/).filter(Boolean).at(-1) || folder;
    const label = machine ? `${basename} (${machine})` : basename;
    const id = machine ? encodeURIComponent(JSON.stringify([machine, folder])) : folder;
    const missing = machine === null && this.missingFolders.has(folder);

    return div()
      .id(`${SIDEBAR_PROJECTS__SAVED_PROJECT_ID_PREFIX}${id}`)
      .h(24)
      .w_full()
      .flex()
      .items_center()
      .gap(6)
      .px(8)
      .rounded(4)
      .text_color(missing ? t.dim : t.muted)
      .hover((s) => s.bg(t.hover).text_color(missing ? t.dim : t.foreground))
      .cursor_pointer()
      .role("button")
      .accessibility_label(
        missing ? `Saved project ${label} (folder missing)` : `Open saved project ${label}`,
      )
      .on_click((_e, clickCx) => {
        clickCx.spawn(async () => {
          run(HERDR__COMMAND_ID.spaceNew, machine ? { folder, machine } : { folder });
          run(HERDR__COMMAND_ID.layoutSelect, {
            stack: LAYOUT__MAIN_CONTENT_ID,
            child: LAYOUT__TERMINAL_PAGE_ID,
          });
        });
      })
      .child(svg(PRODUCT_ASSET__FOLDER_SIDEBAR_PROJECTS_SVG).size(14).flex_none())
      .child(div().flex_1().truncate().text_size(13).child(label))
      .when(missing, (el) =>
        el.child(div().flex_none().text_size(11).text_color(t.dim).child("missing")),
      )
      .child(this.savedProjectRemoveControl(folder, machine, label, id, t));
  }

  private savedProjectRemoveControl(
    folder: string,
    machine: string | null,
    label: string,
    id: string,
    t: SidebarTheme,
  ): NativeElement {
    return div()
      .id(`${SIDEBAR_PROJECTS__SAVED_PROJECT_REMOVE_ID_PREFIX}${id}`)
      .size(20)
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .rounded(4)
      .text_color(t.dim)
      .hover((style) =>
        style
          .bg(fadeColor(t.hover, SIDEBAR_PROJECTS__CONTROL_HOVER_ALPHA))
          .text_color(t.foreground),
      )
      .cursor_pointer()
      .role("button")
      .accessibility_label(`Remove saved project ${label}`)
      .on_click((_event, clickCx) => {
        clickCx.stop_propagation();
        removeUserProject(folder, machine);
        this.notify(clickCx);
      })
      .child(svg(PRODUCT_ASSET__TRASH_SVG).size(10));
  }

  render(cx: Context): Element {
    return agentSettingsOpen() ? this.agentListBody() : sidebarFrame(this.renderBody(cx));
  }

  agentListBody(): NativeElement {
    const t = readSidebarTheme();
    return v_flex()
      .size_full()
      .min_h(0)
      .bg(t.surface)
      .text_size(13)
      .child(leftSidebarAgentList(this, t));
  }

  renderBody(cx: Context): NativeElement {
    const t = readSidebarTheme();
    const runtime = this.projectRuntime();
    const sp = runtime.spaces;

    const shUnread = shared("spaces.unread.v1");
    if (Array.isArray(shUnread)) {
      this.unread = new Set(shUnread);
    }

    const rows = this.ordered();
    this.retainedPending = new Map();
    this.retainedFocus = focusedStopId(this);
    this.retainedKeyboardMode = Boolean(shared("t3-focus"));

    const colors = Object.fromEntries(
      sp.filter((p) => p.name !== "~").map((p) => [p.id, tint(p.name, false)]),
    );
    if (JSON.stringify(colors) !== JSON.stringify(shared("space.colors") ?? {}))
      setShared("space.colors", colors);
    const savedRows = this.savedProjectRows(rows, t);
    this.publishProjectState(cx, savedRows.length);
    this.publishProjectGitScope(runtime);

    for (const g of Object.values(this.trackedGitState(runtime)))
      if (g?.owner) ensureAvatar(g.owner, cx);

    if (shared(SIDEBAR_PROJECTS_ACTIVITY_KEY))
      return focusRoot(this, this.activityList(t, rows, runtime));
    if (shared(SIDEBAR_PROJECTS_SECTION_COLLAPSED_KEY)) return v_flex().size_full().bg(t.surface);
    return focusRoot(this, this.workspaceList(t, cx, rows, savedRows));
  }

  activityList(t: SidebarTheme, rows: PlanRow[], runtime = this.projectRuntime()): NativeElement {
    const isActive = ({ w }: PlanRow) =>
      this.unread.has(w.id) || Boolean(w.status && w.status !== AGENT_STATUS.idle);
    const active = rows
      .filter((row) => !row.unopened && [row, ...(row.also ?? [])].some(isActive))
      .sort(
        (a, b) =>
          (AGENT_STATUS_RANK[b.w.status ?? ""] ?? 0) - (AGENT_STATUS_RANK[a.w.status ?? ""] ?? 0),
      );
    const rowAgents = agentsByRow(active, runtime.agents);
    const ps = runtime.panes;
    return v_flex()
      .size_full()
      .min_h(0)
      .overflow_y_scroll()
      .bg(t.surface)
      .pr(12)
      .children(
        active.map((row, pos) =>
          this.card({ ...row, pos, count: 0, activity: true }, t, ps, rowAgents.get(row) ?? []),
        ),
      )
      .when(active.length === 0, (el) =>
        el.child(div().p(12).text_size(11).text_color(t.muted).child("No workspace activity")),
      );
  }

  savedProjectRows(rows: PlanRow[], t: SidebarTheme): NativeElement[] {
    return readUserProjects()
      .filter((project) => {
        const repo = this.git?.[where(project)]?.repo;
        return !rows.some(
          ({ w, g }) =>
            (w.machine ?? null) === project.machine &&
            ((typeof w.folder === "string" && sameProjectFolder(project.folder, w.folder)) ||
              (repo && g?.repo === repo)),
        );
      })
      .map((project) => this.savedProjectRow(project, t));
  }

  workspaceList(
    t: SidebarTheme,
    cx: Context,
    rows: PlanRow[],
    savedRows: NativeElement[],
  ): NativeElement {
    return v_flex()
      .size_full()
      .min_h(0)
      .bg(t.surface)
      .text_size(13)
      .child(this.workspaceListViewport(t, cx, rows, savedRows));
  }

  workspaceListViewport(
    t: SidebarTheme,
    cx: Context,
    rows: PlanRow[],
    savedRows: NativeElement[],
  ): NativeElement {
    return div()
      .w_full()
      .flex_1()
      .min_h(0)
      .relative()
      .child(
        v_flex()
          .id(SIDEBAR_PROJECTS__WORKSPACE_LIST_ID)
          .absolute()
          .inset_0()
          .overflow_y_scroll()
          .on_mouse_up("left", (_e, upCx) => {
            this.pressedWorkspaceId = this.dropTargetWorkspaceId = null;
            this.notify(upCx);
          })
          .on_hover((on, hoverCx) => {
            if (this.listHover !== on) {
              this.listHover = on;
              this.notify(hoverCx);
            }
            if (on || this.pressedWorkspaceId === null) return;
            this.pressedWorkspaceId = this.dropTargetWorkspaceId = null;
            this.notify(hoverCx);
          })
          .child(this.workspaceListContent(t, cx, rows, savedRows)),
      )
      .child(
        Scrollbar.vertical(SIDEBAR_PROJECTS__WORKSPACE_LIST_ID)
          .mode(this.listHover ? "always" : "hover")
          .absolute()
          .inset_0(),
      );
  }

  workspaceListContent(
    t: SidebarTheme,
    cx: Context,
    rows: PlanRow[],
    savedRows: NativeElement[],
  ): NativeElement {
    return v_flex()
      .id(SIDEBAR_PROJECTS__WORKSPACE_CONTENT_ID)
      .w_full()
      .flex_none()
      .px(WORKSPACE_CARD__LIST_HORIZONTAL_PADDING_PX)
      .pb(8)
      .when(!this.loaded || this.refreshingAll, (el) => el.child(this.workspaceLoadingRow(t)))
      .when(this.loaded && rows.length === 0 && savedRows.length === 0, (el) =>
        el.child(this.workspaceEmptyState(t)),
      )
      .when(workspaceOptions().groupBy !== "repo", (el) =>
        el.children(
          (this.plan?.groups ?? []).flatMap((group) => this.discoveredNotice(group.key, t)),
        ),
      )
      .children(rows.length ? this.grouped(t, cx, rows) : [])
      .when(savedRows.length > 0, (el) => el.child(this.savedProjectsSection(savedRows)));
  }

  workspaceLoadingRow(t: SidebarTheme): NativeElement {
    return h_flex()
      .flex_none()
      .mx(12)
      .mb(8)
      .gap(8)
      .items_center()
      .text_size(12)
      .text_color(t.muted)
      .child(svg(PRODUCT_ASSET__LOADER_CIRCLE_SVG).size(16).flex_none().spin(1000))
      .child(div().child(this.loaded ? "Refreshing workspaces\u2026" : "Loading workspaces\u2026"));
  }

  workspaceEmptyState(t: SidebarTheme): NativeElement {
    return div()
      .flex()
      .flex_col()
      .items_center()
      .gap(8)
      .px(16)
      .py(24)
      .w_full()
      .text_size(11)
      .text_center()
      .text_color(t.muted)
      .child(div().child("No workspaces found"));
  }

  savedProjectsSection(rows: NativeElement[]): NativeElement {
    return v_flex()
      .flex_none()
      .w_full()
      .mt(8)
      .gap(4)
      .child(div().text_size(11).text_color("#6a6a6a").child("Saved Projects"))
      .children(rows);
  }
}

type WorkspaceRowProps = { owner: Spaces; key: string };

class WorkspaceRow extends View {
  owner!: Spaces;
  key!: string;
  init(rowProps: WorkspaceRowProps): void {
    this.update(rowProps);
  }
  update(rowProps: WorkspaceRowProps): void {
    this.owner = rowProps.owner;
    this.key = rowProps.key;
  }
  render(): Element {
    const data = this.owner.retainedPending.get(this.key);
    return data ? v_flex().w_full().flex_none().children(this.owner.rowElements(data)) : div();
  }
}

function isEntity(value: unknown): value is Entity {
  return (
    typeof value === "object" &&
    value !== null &&
    "release" in value &&
    typeof value.release === "function" &&
    "set_props" in value &&
    typeof value.set_props === "function"
  );
}

function newWorkspaceRow(cx: AsyncContext, props: WorkspaceRowProps): Entity {
  const factory: unknown = Reflect.get(cx, "new");
  if (typeof factory !== "function") throw new Error("View context cannot create an entity");
  const entity: unknown = Reflect.apply(factory, cx, [WorkspaceRow, props]);
  if (!isEntity(entity)) throw new Error("View context returned an invalid entity");
  return entity;
}

function sharedAsset(path: string): string {
  return (
    SIDEBAR_PROJECTS__SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}
