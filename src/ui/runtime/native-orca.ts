import { View, type AsyncContext, type Context } from "gpui-kit";
import { props } from "herdr";
import { enableCoreRouting } from "../../apis/native/herdr/core-routing.js";
import { readCoreRole, type CoreRole } from "../../config/definitions/core-mod-roles.js";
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
} from "../../config/definitions/mod-ids.js";
import AgentLaunchOptions from "../overlays/agent-launch-options/native-agent-launch-options.js";
import RightSidebarPlaceholders from "../regions/right-sidebar/native-right-sidebar-placeholders.js";
import Spaces from "../regions/left-sidebar/native-sidebar-projects.js";
import Ports from "../regions/bottom-ports/native-bottom-ports.js";
import Confirm from "../overlays/dialogs/native-confirm.js";
import WelcomePage from "../pages/welcome/native-welcome-page.js";
import FloatingWorkspace from "../overlays/floating-workspace/native-floating-workspace.js";
import SplitMenu from "../overlays/split-menu/native-split-menu.js";
import Tasks from "../pages/tasks/native-tasks.js";
import Nav from "../pages/workspace-settings/native-workspace-settings.js";
import RightSidebarAgents from "../regions/right-sidebar/native-right-sidebar-agents.js";
import RightSidebarHeader from "../regions/right-sidebar/native-right-sidebar-header.js";
import Diff from "../pages/diff/native-diff.js";
import Worktree from "../overlays/worktree-dialog/native-worktree-dialog.js";
import Menu from "../overlays/context-menu/native-context-menu.js";
import NewTabMenu from "../overlays/new-tab-menu/native-new-tab-menu.js";
import HandoffDialog from "../overlays/agent-handoff/native-agent-handoff.js";
import Pane from "../regions/pane-header/native-pane-header.js";
import BottomNavigation from "../regions/bottom-navigation/native-bottom-navigation.js";
import BottomAttention from "../regions/bottom-attention/native-bottom-attention.js";
import BottomKeepAwake from "../regions/bottom-keep-awake/native-bottom-keep-awake.js";
import BottomResourceManager from "../regions/bottom-resource-manager/native-bottom-resource-manager.js";
import BottomFloatingWorkspace from "../regions/bottom-floating-workspace/native-bottom-floating-workspace.js";
import BottomWorkspaceCleanup from "../regions/bottom-workspace-cleanup/native-bottom-workspace-cleanup.js";
import AgentManager from "../pages/agent-settings/native-agent-settings.js";
import Files from "../regions/right-sidebar/file-explorer/native-file-explorer.js";
import BottomStatusBar from "../regions/bottom-status-bar/native-bottom-status-bar.js";
import Changes from "../regions/source-control/native-source-control.js";
import Tabs from "../regions/header/native-tab-bar.js";

type RoleView = Pick<View, "init" | "render" | "close">;

const roles: Record<CoreRole, new () => RoleView> = {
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
  private role?: RoleView;

  init(input: Parameters<NonNullable<View["init"]>>[0], cx: AsyncContext): void {
    const role = mountRole(input ?? props());
    if (!role) return;
    enableCoreRouting();
    this.role = new roles[role]();
    this.role.init?.(input, cx);
  }

  render(cx: Context): ReturnType<View["render"]> {
    return this.role?.render(cx) ?? "Orca: missing or unknown View role";
  }

  close(cx: AsyncContext): void | Promise<void> {
    const role = this.role;
    this.role = undefined;
    return role?.close?.(cx);
  }
}
