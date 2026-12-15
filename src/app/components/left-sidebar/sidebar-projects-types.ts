import type { Review } from "@/app/services/workspace/git-identity";
import type { AsyncContext, Color, Context, Entity, NativeElement } from "gpui-kit";
import type { AgentInfo, PaneInfo } from "herdr";
import type {
  GitInfo,
  PlanRow,
  Workspace,
  projectWorktreePlan,
} from "@/app/services/worktrees/worktree-plan";
import type { ProjectRuntimeSnapshot } from "@/app/stores/workspace/project-catalog";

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
  ps: PaneInfo[];
  mine: AgentInfo[];
  groupBy?: string;
  sortBy?: string;
  signature: string;
};
export type SidebarHeldRow = { signature: string; entity: Entity };
export type SidebarStatusSnapshot = { spaces: string; agents: string };
export type RemoteMachine = {
  name: string;
  target: string;
  via?: boolean;
  session?: string;
  temporary?: boolean;
  state?: string;
  why?: string;
};
export type MachineRuntimeState = {
  machine: RemoteMachine;
  busy?: boolean;
  removed?: boolean;
  error?: string | null;
};
export type MachineStatusInfo = {
  repair: MachineRuntimeState | undefined;
  machine: RemoteMachine | undefined;
  connected: boolean;
  rebuilt: boolean;
};
export type SidebarCardOwner = {
  fs: import("@/app/components/left-sidebar/focus").FocusState;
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
export type Spaces = SidebarCardOwner & {
  folded: Set<string | null>;
  foldedRepos: Set<string>;
  hoveredMachineId: string | null;
  hoveredRepo: string | null;
  listHover: boolean;
  loaded: boolean;
  menuKey: string | null;
  missingFolders: Set<string>;
  plan: ReturnType<typeof projectWorktreePlan> | undefined;
  refreshingAll: boolean;
  card(
    row: PlanRow & { pos: number; count: number; activity?: boolean },
    ps: PaneInfo[],
    mine: AgentInfo[],
  ): NativeElement;
  discoveredNotice(key: string): NativeElement[];
  glow(id: string): (on: boolean, cx: Context) => void;
  grouped(cx: Context, rows?: PlanRow[]): Array<NativeElement | Entity>;
  machineStatus(m: string | null): MachineStatusInfo;
  openGroupMenu(w: Workspace, g: GitInfo | null | undefined, groupSpaces: string[]): void;
  projectRuntime(): ProjectRuntimeSnapshot;
  refreshProject(repo: string, cx: Context): void;
  reconnect(machine: RemoteMachine | undefined, cx: AsyncContext): void;
  toggleRepo(repo: string, cx?: Context | null): void;
  workspaceHostState(machine: RemoteMachine | undefined): string;
};
