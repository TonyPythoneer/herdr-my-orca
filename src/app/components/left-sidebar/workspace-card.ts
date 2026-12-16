import { type Context } from "gpui-kit";
import { spaces, type AgentInfo, type PaneInfo, type Status } from "herdr";
import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS,
} from "@/settings/definitions/product-assets";
import { WORKSPACE_CARD__AGENT_ICON_PATHS } from "@/settings/definitions/workspace-card-assets";
import { SIDEBAR_PROJECTS__SHARED_ASSET_PATHS } from "@/settings/definitions/sidebar-projects-assets";
import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import { AGENT_STATUS_RANK } from "@/settings/definitions/agent-status";
import { resolveAgentLogo, type AgentLogo } from "@/app/components/agent-logo";
import {
  LAYOUT__MAIN_CONTENT_ID,
  LAYOUT__TERMINAL_PAGE_ID,
} from "@/settings/definitions/layout-ids";
import { run } from "@/app/apis/native/herdr/core-routing";
import { getFolderWorkspaceRowGeometry } from "@/app/components/left-sidebar/indentation";
import {
  place,
  base,
  otherTabs,
  workspaceActivityAge,
  type GitInfo,
  type PlanRow,
  type Workspace,
} from "@/app/services/worktrees/worktree-plan";
import { lastScannedPorts, type Port } from "@/app/services/workspace/ports";
import type {
  Review,
  SidebarCardOwner,
} from "@/app/components/left-sidebar/sidebar-projects-types";
import { WORKSPACE_CARD__MAX_SUMMARY_GROUPS_COUNT } from "@/settings/ui-settings/left-sidebar-workspace-card";
import { sharedAsset as sharedAssetPath } from "@/app/runtime/assets";

export type OtherTab = { id: string };

export type WorkspaceCardRow = PlanRow & { pos: number; activity?: boolean };

export type WorkspaceCardData = {
  w: Workspace;
  g: GitInfo | null | undefined;
  unopened: boolean | undefined;
  branch: string | null;
  status: Status | null;
  title: string | undefined;
  age: string;
  sleeping: boolean;
  ports: Port[];
  metaText: string | null;
  metaMono: boolean;
  others: OtherTab[];
  mine: AgentInfo[];
  surfaceOffset: number;
  cardContentIndent: number;
  isActive: boolean;
  isPressed: boolean;
  isDrop: boolean;
};

export type SummaryGroup = { state: Status; count: number };

export const SUMMARY_ORDER: Status[] = ["blocked", "working", "done", "idle"];

export function workspaceAgentTitle(a: AgentInfo, w: Workspace): string {
  const label = a.title || a.app || a.program?.name || "agent";
  return label === w.name || label === `π: ${w.name}` ? a.app || a.program?.name || "agent" : label;
}

export function agentIconSource(a: AgentInfo): AgentLogo | null {
  return resolveAgentLogo({
    app: a.app,
    programIcon: a.program?.icon,
    programTinted: Boolean(a.program?.tint),
    catalog: WORKSPACE_CARD__AGENT_ICON_PATHS,
  });
}

export function summaryGroups(mine: AgentInfo[]): {
  visible: SummaryGroup[];
  hiddenCount: number;
} {
  const groups = SUMMARY_ORDER.map((state) => ({
    state,
    count: mine.reduce((n, a) => n + (a.status === state ? 1 : 0), 0),
  })).filter((entry) => entry.count > 0);
  return {
    visible: groups.slice(0, WORKSPACE_CARD__MAX_SUMMARY_GROUPS_COUNT),
    hiddenCount: groups
      .slice(WORKSPACE_CARD__MAX_SUMMARY_GROUPS_COUNT)
      .reduce((n, entry) => n + entry.count, 0),
  };
}

export const chevronAssetPath = (expanded: boolean) =>
  `${PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS}chevron-${expanded ? "down" : "right"}.svg`;

export function sharedAsset(path: string): string {
  return sharedAssetPath(PRODUCT_ASSET_PREFIX__ASSETS, SIDEBAR_PROJECTS__SHARED_ASSET_PATHS, path);
}

export function rolledUpStatus(group: Workspace[]): Status | null {
  const rank = (status: Status | null | undefined): number =>
    status ? (AGENT_STATUS_RANK[status] ?? 0) : 0;
  return group
    .map((s) => s.status)
    .reduce<Status | null>(
      (best, status) => (rank(status) > rank(best) ? (status ?? best) : best),
      null,
    );
}

export function cardTitle(
  w: Workspace,
  branch: string | null | undefined,
  review: Review | null,
): string | undefined {
  return w.named ? w.name : branch || review?.title || w.name;
}

export function workspacePathLabel(
  folder: string | null | undefined,
  userHome: string,
): string | null {
  if (!folder) return null;
  const path = folder.replace(/\\/g, "/").replace(/\/+$/, "") || "/";
  const home = userHome.replace(/\\/g, "/").replace(/\/+$/, "") || "/";
  if (home === "/") return path;
  if (path === home) return "~";
  if (path.startsWith(`${home}/`)) return `~/${path.slice(home.length + 1)}`;
  return path;
}

export function cardGeometry(g: GitInfo | null | undefined): {
  surfaceOffset: number;
  cardContentIndent: number;
} {
  return getFolderWorkspaceRowGeometry({
    experimentalNewWorktreeCardStyle: false,
    isFolderBackedWorkspaceChild: !g,
    isGrouped: Boolean(g),
    groupDepth: g ? 0 : 1,
    worktreeHierarchyDepth: 0,
  });
}

export function workspaceCardData(
  owner: SidebarCardOwner,
  row: WorkspaceCardRow,
  ps: PaneInfo[],
  mine: AgentInfo[],
): WorkspaceCardData {
  const { w, g, also, unopened } = row;
  const group = [w, ...(also ?? []).map((item) => item.w)];
  const branch = g?.branch ?? w.branch ?? null;
  const tabs = new Set(group.flatMap((space) => (space.tabs ?? []).map((tab) => tab.id)));
  const sleeping =
    Boolean(unopened) ||
    (tabs.size > 0 &&
      mine.length === 0 &&
      !ps.some((pane) => tabs.has(pane.tab) && pane.terminal !== null));
  const pressed = owner.pressedWorkspaceId;
  const geometry = cardGeometry(g);
  return {
    w,
    g,
    unopened,
    branch,
    status: rolledUpStatus(group),
    title: cardTitle(w, branch, owner.reviewOf(g)),
    age: workspaceActivityAge(group, Date.now()),
    sleeping,
    ports: lastScannedPorts().filter((port) =>
      group.some((space) => space.id === port.owner?.spaceId),
    ),
    metaText: g ? null : base(place(w, ps)),
    metaMono: !g,
    others: otherTabs({ w, also }, mine),
    mine,
    surfaceOffset: geometry.surfaceOffset,
    cardContentIndent: geometry.cardContentIndent,
    isActive: group.some((space) => space.active),
    isPressed: pressed === w.id && owner.dropTargetWorkspaceId !== w.id,
    isDrop: pressed !== null && owner.dropTargetWorkspaceId === w.id && pressed !== w.id,
  };
}

export function activateCard(w: Workspace, g: GitInfo | null | undefined, unopened = false): void {
  if (unopened)
    run(HERDR__COMMAND_ID.spaceNew, { folder: g?.top ?? w.folder, machine: w.machine ?? "" });
  else run(HERDR__COMMAND_ID.spaceSelect, { id: w.id });
  run(HERDR__COMMAND_ID.layoutSelect, {
    stack: LAYOUT__MAIN_CONTENT_ID,
    child: LAYOUT__TERMINAL_PAGE_ID,
  });
}

export function pressCard(owner: SidebarCardOwner, w: Workspace, unopened = false): void {
  if (unopened) return;
  owner.pressedWorkspaceId = w.id;
  owner.dropTargetWorkspaceId = w.id;
}

export function dragOverCard(owner: SidebarCardOwner, w: Workspace, cx: Context): void {
  const source = spaces().find((s) => s.id === owner.pressedWorkspaceId);
  const over = source && (source.machine ?? null) === (w.machine ?? null) ? w.id : null;
  if (owner.pressedWorkspaceId !== null && owner.dropTargetWorkspaceId !== over) {
    owner.dropTargetWorkspaceId = over;
    owner.notify(cx);
  }
}

export function releaseCard(
  owner: SidebarCardOwner,
  { w, g, unopened }: PlanRow,
  e: { click_count: number },
  cx: Context,
): void {
  if (unopened) {
    activateCard(w, g, true);
    owner.notify(cx);
    return;
  }

  if (e.click_count === 2) {
    owner.pressedWorkspaceId = null;
    owner.dropTargetWorkspaceId = null;
    run("space.rename", { id: w.id });
    owner.notify(cx);
    return;
  }
  const from = owner.pressedWorkspaceId;
  const over = owner.dropTargetWorkspaceId;
  owner.pressedWorkspaceId = null;
  owner.dropTargetWorkspaceId = null;
  if (from !== null && over === w.id && from !== w.id) {
    const index = spaces().findIndex((s) => s.id === w.id);
    if (index !== -1) run("space.move", { id: from, index: index + 1 });
  } else if (from === w.id) activateCard(w, g, false);
  owner.notify(cx);
}
