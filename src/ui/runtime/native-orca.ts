import { View, type AsyncContext, type Context } from "gpui-kit";
import { props } from "herdr";
import { enableCoreRouting } from "@/apis/native/herdr/core-routing";
import { readCoreRole, type CoreRole } from "@/config/definitions/core-mod-roles";
import {
  MOD__AGENT_LAUNCH_OPTIONS_ID,
  MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID,
  MOD__SIDEBAR_PROJECTS_ID,
  MOD__STATUS_PORTS_ID,
  MOD__CONFIRM_ID,
  MOD__WELCOME_PAGE_ID,
  MOD__FLOATING_WORKSPACE_ID,
  MOD__SPLIT_MENU_ID,
  MOD__TASKS_ID,
  MOD__WORKSPACE_SETTINGS_ID,
  MOD__RIGHT_SIDEBAR_AGENTS_ID,
  MOD__RIGHT_SIDEBAR_HEADER_ID,
  MOD__DIFF_ID,
  MOD__WORKTREE_ID,
  MOD__CONTEXT_MENU_ID,
  MOD__NEW_TAB_MENU_ID,
  MOD__HANDOFF_ID,
  MOD__PANE_HEADER_ID,
  MOD__BOTTOM_NAVIGATION_ID,
  MOD__BOTTOM_ATTENTION_ID,
  MOD__BOTTOM_KEEP_AWAKE_ID,
  MOD__BOTTOM_RESOURCE_MANAGER_ID,
  MOD__BOTTOM_FLOATING_WORKSPACE_ID,
  MOD__BOTTOM_WORKSPACE_CLEANUP_ID,
  MOD__AGENT_SETTINGS_ID,
  MOD__FILES_ID,
  MOD__BOTTOM_STATUS_BAR_ID,
  MOD__CHANGES_ID,
  MOD__HEADER_ID,
  MOD__DEVTOOLS_ID,
} from "@/config/definitions/mod-ids";
import AgentLaunchOptions from "@/ui/overlays/agent-launch-options/native-agent-launch-options";
import RightSidebarPlaceholders from "@/ui/regions/right-sidebar/native-right-sidebar-placeholders";
import Spaces from "@/ui/regions/left-sidebar/native-sidebar-projects";
import Ports from "@/ui/regions/bottom-ports/native-bottom-ports";
import Confirm from "@/ui/overlays/dialogs/native-confirm";
import WelcomePage from "@/ui/pages/welcome/native-welcome-page";
import FloatingWorkspace from "@/ui/overlays/floating-workspace/native-floating-workspace";
import SplitMenu from "@/ui/overlays/split-menu/native-split-menu";
import Tasks from "@/ui/pages/tasks/native-tasks";
import Nav from "@/ui/pages/workspace-settings/native-workspace-settings";
import RightSidebarAgents from "@/ui/regions/right-sidebar/native-right-sidebar-agents";
import RightSidebarHeader from "@/ui/regions/right-sidebar/native-right-sidebar-header";
import Diff from "@/ui/pages/diff/native-diff";
import Worktree from "@/ui/overlays/worktree-dialog/native-worktree-dialog";
import Menu from "@/ui/overlays/context-menu/native-context-menu";
import NewTabMenu from "@/ui/overlays/new-tab-menu/native-new-tab-menu";
import HandoffDialog from "@/ui/overlays/agent-handoff/native-agent-handoff";
import Pane from "@/ui/regions/pane-header/native-pane-header";
import BottomNavigation from "@/ui/regions/bottom-navigation/native-bottom-navigation";
import BottomAttention from "@/ui/regions/bottom-attention/native-bottom-attention";
import BottomKeepAwake from "@/ui/regions/bottom-keep-awake/native-bottom-keep-awake";
import BottomResourceManager from "@/ui/regions/bottom-resource-manager/native-bottom-resource-manager";
import BottomFloatingWorkspace from "@/ui/regions/bottom-floating-workspace/native-bottom-floating-workspace";
import BottomWorkspaceCleanup from "@/ui/regions/bottom-workspace-cleanup/native-bottom-workspace-cleanup";
import AgentManager from "@/ui/pages/agent-settings/native-agent-settings";
import Files from "@/ui/regions/right-sidebar/file-explorer/native-file-explorer";
import BottomStatusBar from "@/ui/regions/bottom-status-bar/native-bottom-status-bar";
import Changes from "@/ui/regions/source-control/native-source-control";
import Tabs from "@/ui/regions/header/native-tab-bar";

export type CoreRoleView = Pick<View, "init" | "render" | "close">;

const roles: Record<Exclude<CoreRole, typeof MOD__DEVTOOLS_ID>, new () => CoreRoleView> = {
  [MOD__AGENT_LAUNCH_OPTIONS_ID]: AgentLaunchOptions,
  [MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID]: RightSidebarPlaceholders,
  [MOD__SIDEBAR_PROJECTS_ID]: Spaces,
  [MOD__STATUS_PORTS_ID]: Ports,
  [MOD__CONFIRM_ID]: Confirm,
  [MOD__WELCOME_PAGE_ID]: WelcomePage,
  [MOD__FLOATING_WORKSPACE_ID]: FloatingWorkspace,
  [MOD__SPLIT_MENU_ID]: SplitMenu,
  [MOD__TASKS_ID]: Tasks,
  [MOD__WORKSPACE_SETTINGS_ID]: Nav,
  [MOD__RIGHT_SIDEBAR_AGENTS_ID]: RightSidebarAgents,
  [MOD__RIGHT_SIDEBAR_HEADER_ID]: RightSidebarHeader,
  [MOD__DIFF_ID]: Diff,
  [MOD__WORKTREE_ID]: Worktree,
  [MOD__CONTEXT_MENU_ID]: Menu,
  [MOD__NEW_TAB_MENU_ID]: NewTabMenu,
  [MOD__HANDOFF_ID]: HandoffDialog,
  [MOD__PANE_HEADER_ID]: Pane,
  [MOD__BOTTOM_NAVIGATION_ID]: BottomNavigation,
  [MOD__BOTTOM_ATTENTION_ID]: BottomAttention,
  [MOD__BOTTOM_KEEP_AWAKE_ID]: BottomKeepAwake,
  [MOD__BOTTOM_RESOURCE_MANAGER_ID]: BottomResourceManager,
  [MOD__BOTTOM_FLOATING_WORKSPACE_ID]: BottomFloatingWorkspace,
  [MOD__BOTTOM_WORKSPACE_CLEANUP_ID]: BottomWorkspaceCleanup,
  [MOD__AGENT_SETTINGS_ID]: AgentManager,
  [MOD__FILES_ID]: Files,
  [MOD__BOTTOM_STATUS_BAR_ID]: BottomStatusBar,
  [MOD__CHANGES_ID]: Changes,
  [MOD__HEADER_ID]: Tabs,
};

function mountRole(input: unknown): CoreRole | undefined {
  if (typeof input !== "object" || input === null) return;
  if ("role" in input) return readCoreRole(input);
  if ("target" in input && "tab" in input && "overlay" in input) return MOD__CONTEXT_MENU_ID;
  if ("pane" in input && "terminal" in input) return MOD__PANE_HEADER_ID;
}

export default class Orca extends View {
  protected role?: CoreRoleView;

  protected createRole(role: CoreRole): CoreRoleView | undefined {
    if (role === MOD__DEVTOOLS_ID) return;
    return new roles[role]();
  }

  protected resolveRole(input: unknown): CoreRole | undefined {
    return mountRole(input ?? props());
  }

  protected initRole(
    role: CoreRole,
    input: Parameters<NonNullable<View["init"]>>[0],
    cx: AsyncContext,
  ): void {
    enableCoreRouting();
    this.role = this.createRole(role);
    this.role?.init?.(input, cx);
  }

  init(input: Parameters<NonNullable<View["init"]>>[0], cx: AsyncContext): void {
    const role = this.resolveRole(input);
    if (role) this.initRole(role, input, cx);
  }

  render(cx: Context): ReturnType<View["render"]> {
    return this.role?.render(cx) ?? "Orca: missing or unknown View role";
  }

  protected closeRole(cx: AsyncContext): void | Promise<void> {
    const role = this.role;
    this.role = undefined;
    return role?.close?.(cx);
  }

  close(cx: AsyncContext): void | Promise<void> {
    return this.closeRole(cx);
  }
}
