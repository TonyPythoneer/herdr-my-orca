import { AGENT_STATUS } from "@/settings/definitions/agent-status";
import { APP_PREFIX } from "@/settings/definitions/app";
import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import { PANE__COMMAND_ID } from "@/settings/definitions/pane-commands";
import {
  MOD__CONTEXT_MENU_ID,
  MOD__HEADER_ID,
  MOD__SIDEBAR_PROJECTS_ID,
} from "@/settings/definitions/mod-ids";

export const CONTEXT_MENU__COMMAND_ID = {
  appHelp: "app.help",
  appPalette: "app.palette",
  appTheme: "app.theme",
  clearScreen: `${MOD__CONTEXT_MENU_ID}.clear-screen`,
  closeGroup: `${MOD__CONTEXT_MENU_ID}.close-group`,
  closeLeft: `${MOD__CONTEXT_MENU_ID}.close-left`,
  closeOthers: `${MOD__CONTEXT_MENU_ID}.close-others`,
  closeRight: `${MOD__CONTEXT_MENU_ID}.close-right`,
  closeSplitPanes: `${MOD__CONTEXT_MENU_ID}.close-split-panes`,
  copyContext: `${MOD__CONTEXT_MENU_ID}.copy-context`,
  copyName: `${MOD__CONTEXT_MENU_ID}.copy-name`,
  copyPaneId: `${MOD__CONTEXT_MENU_ID}.copy-pane-id`,
  copyPath: `${MOD__CONTEXT_MENU_ID}.copy-path`,
  copyHcSend: `${MOD__CONTEXT_MENU_ID}.copy-hc-send`,
  copyHcSendReply: `${MOD__CONTEXT_MENU_ID}.copy-hc-send-reply`,
  copyTerminal: `${MOD__CONTEXT_MENU_ID}.copy-terminal`,
  deleteAllTabs: `${MOD__CONTEXT_MENU_ID}.delete-all-tabs`,
  setDiscoveredWorktrees: `${MOD__CONTEXT_MENU_ID}.set-discovered-worktrees`,
  forgetProject: `${MOD__CONTEXT_MENU_ID}.forget-project`,
  fork: `${MOD__CONTEXT_MENU_ID}.fork`,
  handoff: `${MOD__CONTEXT_MENU_ID}.handoff`,
  layoutSelect: HERDR__COMMAND_ID.layoutSelect,
  modOpen: "mod.open",
  moveTabSplit: `${MOD__CONTEXT_MENU_ID}.move-tab-split`,
  moveTabSplitMenu: `${MOD__CONTEXT_MENU_ID}.move-tab-split-menu`,
  paneClose: PANE__COMMAND_ID.close,
  paneFocus: PANE__COMMAND_ID.focus,
  paneSplit: PANE__COMMAND_ID.split,
  paneSwap: "pane.swap",
  paneZoom: "pane.zoom",
  projectsForgetProject: `${MOD__SIDEBAR_PROJECTS_ID}.forget-project`,
  resetTerminal: `${MOD__CONTEXT_MENU_ID}.reset-terminal`,
  selectAll: `${MOD__CONTEXT_MENU_ID}.select-all`,
  spaceClose: "space.close",
  spaceNew: HERDR__COMMAND_ID.spaceNew,
  spaceRename: "space.rename",
  spaceSelect: "space.select",
  splitLeft: `${MOD__CONTEXT_MENU_ID}.split-left`,
  splitTerminalMenu: `${MOD__CONTEXT_MENU_ID}.split-terminal-menu`,
  splitUp: `${MOD__CONTEXT_MENU_ID}.split-up`,
  tabClose: PANE__COMMAND_ID.closeTab,
  tabMove: HERDR__COMMAND_ID.tabMove,
  tabRename: HERDR__COMMAND_ID.tabRename,
  tabSelect: "tab.select",
  tabSettle: "tab.settle",
  tabUnsettle: "tab.unsettle",
  terminalCopy: "terminal.copy",
  terminalOpen: "terminal.open",
  terminalPark: "terminal.park",
  terminalPaste: "terminal.paste",
  terminalRightClick: "terminal.right_click",
  toggleUnread: `${MOD__CONTEXT_MENU_ID}.toggle-unread`,
  unsplitToTab: `${MOD__CONTEXT_MENU_ID}.unsplit-to-tab`,
  worktree: "worktree",
} as const;

export const CONTEXT_MENU__EXTERNAL_KEY = {
  confirmClosePinnedTab: `${APP_PREFIX}.confirmClosePinnedTab`,
  headerAction: `${MOD__HEADER_ID}.action`,
  projectsForget: `${MOD__SIDEBAR_PROJECTS_ID}.forget`,
  rightClickLabel: "herdr.right-click",
  submenuOverlay: `${MOD__CONTEXT_MENU_ID}.submenu`,
  skipCloseRunningProcess: `${APP_PREFIX}.skipCloseTerminalWithRunningProcessConfirm`,
  unreadStorage: "spaces.unread.v1",
} as const;

export const CONTEXT_MENU__TARGET_KIND = {
  pane: "pane",
  tab: "tab",
  group: "group",
  space: "space",
  global: "global",
} as const;

export const CONTEXT_MENU__AGENT_STATUS = {
  working: AGENT_STATUS.working,
  blocked: AGENT_STATUS.blocked,
} as const;

export const CONTEXT_MENU__ACTION_LABEL = {
  clearPaneTitle: "Clear Pane Title",
  markRead: "Mark Read",
  moveLeft: "Move Left",
  setTitle: "Set Title…",
} as const;

export const CONTEXT_MENU__CONFIRM_KIND = {
  agent: "agent",
  bulk: "bulk",
  command: "command",
  pinned: "pinned",
} as const;

export const CONTEXT_MENU__OVERLAY_KIND = {
  dialog: "dialog",
} as const;
export const CONTEXT_MENU__CONFIRM_DIALOG_SIZE_PX = { width: 384, height: 180 };
export const CONTEXT_MENU__PINNED_CLOSE_DIALOG_SIZE_PX = { width: 384, height: 200 };
export const CONTEXT_MENU__AGENT_CLOSE_DIALOG_SIZE_PX = { width: 384, height: 240 };
export const CONTEXT_MENU__COMMAND_CLOSE_DIALOG_SIZE_PX = { width: 384, height: 208 };
export const CONTEXT_MENU__WORKTREE_PICKER_DIALOG_SIZE_PX = { width: 560, height: 480 };
export const CONTEXT_MENU__WORKTREE_CONFIRM_DIALOG_SIZE_PX = { width: 440, height: 260 };
export const CONTEXT_MENU__HANDOFF_DIALOG_SIZE_PX = { width: 480, height: 380 };
export const CONTEXT_MENU__FORK_DIALOG_SIZE_PX = { width: 480, height: 320 };
export const CONTEXT_MENU__SUBMENU_KIND = {
  move: "move",
  split: "split",
} as const;
export const CONTEXT_MENU__SUBMENU_WIDTH_PX = 224;
export const CONTEXT_MENU__SUBMENU_GAP_PX = 4;
export const CONTEXT_MENU__SUBMENU_VIEWPORT_MARGIN_PX = 8;
export const CONTEXT_MENU__ROW_HEIGHT_PX = 24;
export const CONTEXT_MENU__TAB_ROW_HEIGHT_PX = 30;
export const CONTEXT_MENU__ROW_HORIZONTAL_PADDING_PX = 10;
export const CONTEXT_MENU__INDENTED_ROW_PADDING_LEFT_PX = 32;
export const CONTEXT_MENU__ROW_GAP_PX = 8;
export const CONTEXT_MENU__ROW_RADIUS_PX = 6;
export const CONTEXT_MENU__ICON_SIZE_PX = 14;
export const CONTEXT_MENU__SHORTCUT_PADDING_LEFT_PX = 16;
export const CONTEXT_MENU__SEPARATOR_MARGIN_Y_PX = 5;
export const CONTEXT_MENU__ROOT_PADDING_PX = 4;
export const CONTEXT_MENU__TAB_HEADER_PADDING_PX = { x: 8, top: 6, bottom: 8 };
export const CONTEXT_MENU__TAB_HEADER_GAP_PX = 3;
export const CONTEXT_MENU__TAB_HEADER_TITLE_GAP_PX = 7;
export const CONTEXT_MENU__TAB_HEADER_TITLE_TEXT_SIZE_PX = 13;
export const CONTEXT_MENU__TAB_HEADER_PIN_PADDING_PX = 4;
export const CONTEXT_MENU__TAB_HEADER_PIN_RADIUS_PX = 5;
export const CONTEXT_MENU__TAB_HEADER_PIN_ICON_SIZE_PX = 10;
export const CONTEXT_MENU__TAB_HEADER_WHERE_TEXT_SIZE_PX = 10;
export const CONTEXT_MENU__ROOT_TEXT_SIZE_PX = 13;
export const CONTEXT_MENU__SECTION_LABEL_PADDING_PX = { x: 10, top: 5, bottom: 3 };
export const CONTEXT_MENU__SECTION_LABEL_TEXT_SIZE_PX = 11;
export const CONTEXT_MENU__DESTRUCTIVE_COLOR = { dark: "#ff6568", light: "#e40014" } as const;
