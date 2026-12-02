import type { Review } from "../../../services/projects/git-identity.js";
import type { Color, Context, Entity } from "gpui-kit";
import type { AgentInfo, PaneInfo, SpaceInfo } from "herdr";
import type { GitInfo, PlanRow, Workspace } from "../../../services/worktrees/worktree-plan.js";

export type SidebarTheme = {
  accent: Color;
  ansi: Color;
  ansi2: Color;
  blocked: Color;
  border: Color;
  chrome: Color;
  dim: Color;
  done: Color;
  foreground: Color;
  hover: Color;
  muted: Color;
  raised: Color;
  ring: Color;
  surface: Color;
};

export type { Review };
export type SidebarRowData = {
  r: PlanRow & { pos: number; count: number };
  t: SidebarTheme;
  ps: PaneInfo[];
  mine: AgentInfo[];
  groupBy?: string;
  sortBy?: string;
  signature: string;
};
export type SidebarHeldRow = { signature: string; entity: Entity };
export type SidebarStatusSnapshot = { spaces: string; agents: string };
export type SidebarCardOwner = {
  fs: import("./focus.js").FocusState;
  expandedAgents: Set<string | undefined>;
  statusIndicatorColumnHot: string | null;
  unread: Set<string | undefined>;
  pressedWorkspaceId: string | null;
  dropTargetWorkspaceId: string | null;
  rowIndex: Map<string, number>;
  hoveredTipId: string | null;
  toggleAgents(id: string | undefined, cx: Context): void;
  toggleUnread(id: string | undefined, cx: Context): void;
  notify(cx: Context): void;
  menu(w: Workspace, g: GitInfo | null | undefined): void;
  reviewOf(g: GitInfo | null | undefined): Review | null;
  pullRequestStatusBadge(
    pr: Review | null,
    t: SidebarTheme,
    id: string,
    info: GitInfo | null | undefined,
  ): import("gpui-kit").NativeElement;
};
export type SidebarWorkspace = SpaceInfo & Workspace;
