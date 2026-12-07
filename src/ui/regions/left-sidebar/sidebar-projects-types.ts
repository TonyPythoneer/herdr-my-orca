import type { Review } from "@/services/workspace/git-identity";
import type { Color, Context, Entity } from "gpui-kit";
import type { AgentInfo, PaneInfo, SpaceInfo } from "herdr";
import type { GitInfo, PlanRow, Workspace } from "@/services/worktrees/worktree-plan";

export type SidebarTheme = {
  accent: Color;
  ansi2: Color;
  ansi3: Color;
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
  fs: import("@/ui/regions/left-sidebar/focus").FocusState;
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
  openPR(pr: Review, info: GitInfo | null | undefined): void;
  reviewOf(g: GitInfo | null | undefined): Review | null;
};
export type SidebarWorkspace = SpaceInfo & Workspace;
