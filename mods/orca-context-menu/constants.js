import { AGENT_STATUS } from "./agent-status.js";
import { PANE__COMMAND_ID } from "./pane-commands.js";

                                         
const CONTEXT_MENU__COMMAND_ID = {
	appHelp: "app.help",
	appPalette: "app.palette",
	appTheme: "app.theme",
	clearScreen: "orca-context-menu.clear-screen",
	closeGroup: "orca-context-menu.close-group",
	closeLeft: "orca-context-menu.close-left",
	closeOthers: "orca-context-menu.close-others",
	closeRight: "orca-context-menu.close-right",
	closeSplitPanes: "orca-context-menu.close-split-panes",
	copyContext: "orca-context-menu.copy-context",
	copyName: "orca-context-menu.copy-name",
	copyPaneId: "orca-context-menu.copy-pane-id",
	copyPath: "orca-context-menu.copy-path",
	copyTabId: "orca-context-menu.copy-tab-id",
	copyTerminal: "orca-context-menu.copy-terminal",
	deleteAllTabs: "orca-context-menu.delete-all-tabs",
	forgetProject: "orca-context-menu.forget-project",
	fork: "orca-context-menu.fork",
	handoff: "orca-context-menu.handoff",
	layoutSelect: "layout.select",
	modOpen: "mod.open",
	moveTabSplit: "orca-context-menu.move-tab-split",
	paneClose: PANE__COMMAND_ID.close,
	paneFocus: PANE__COMMAND_ID.focus,
	paneSplit: PANE__COMMAND_ID.split,
	paneSwap: "pane.swap",
	paneZoom: "pane.zoom",
	projectsForgetProject: "orca-sidebar-projects.forget-project",
	resetTerminal: "orca-context-menu.reset-terminal",
	selectAll: "orca-context-menu.select-all",
	spaceClose: "space.close",
	spaceNew: "space.new",
	spaceRename: "space.rename",
	spaceSelect: "space.select",
	splitLeft: "orca-context-menu.split-left",
	splitUp: "orca-context-menu.split-up",
	tabClose: PANE__COMMAND_ID.closeTab,
	tabMove: "tab.move",
	tabRename: "tab.rename",
	tabSelect: "tab.select",
	tabSettle: "tab.settle",
	tabUnsettle: "tab.unsettle",
	terminalCopy: "terminal.copy",
	terminalOpen: "terminal.open",
	terminalPark: "terminal.park",
	terminalPaste: "terminal.paste",
	terminalRightClick: "terminal.right_click",
	toggleUnread: "orca-context-menu.toggle-unread",
	unsplitToTab: "orca-context-menu.unsplit-to-tab",
	worktree: "worktree"
};
const CONTEXT_MENU__EXTERNAL_KEY = {
	confirmClosePinnedTab: "orca.confirmClosePinnedTab",
	headerAction: "orca-header.action",
	projectsForget: "orca-sidebar-projects.forget",
	rightClickLabel: "herdr.right-click",
	skipCloseRunningProcess: "orca.skipCloseTerminalWithRunningProcessConfirm",
	unreadStorage: "spaces.unread.v1"
};
const CONTEXT_MENU__TARGET_KIND = {
	pane: "pane",
	tab: "tab",
	group: "group",
	space: "space",
	global: "global"
};
const CONTEXT_MENU__AGENT_STATUS = {
	working: AGENT_STATUS.working,
	blocked: AGENT_STATUS.blocked
};
const CONTEXT_MENU__ACTION_LABEL = {
	changeTitle: "Change Title",
	clearPaneTitle: "Clear Pane Title",
	markRead: "Mark Read",
	moveLeft: "Move Left",
	setTitle: "Set Title…"
};
const CONTEXT_MENU__CONFIRM_KIND = {
	agent: "agent",
	bulk: "bulk",
	command: "command",
	pinned: "pinned"
};
const CONTEXT_MENU__OVERLAY_KIND = { dialog: "dialog" };
const CONTEXT_MENU__CONFIRM_DIALOG_SIZE_PX = {
	width: 384,
	height: 180
};
const CONTEXT_MENU__PINNED_CLOSE_DIALOG_SIZE_PX = {
	width: 384,
	height: 200
};
const CONTEXT_MENU__AGENT_CLOSE_DIALOG_SIZE_PX = {
	width: 384,
	height: 240
};
const CONTEXT_MENU__COMMAND_CLOSE_DIALOG_SIZE_PX = {
	width: 384,
	height: 208
};
const CONTEXT_MENU__WORKTREE_PICKER_DIALOG_SIZE_PX = {
	width: 560,
	height: 480
};
const CONTEXT_MENU__WORKTREE_CONFIRM_DIALOG_SIZE_PX = {
	width: 440,
	height: 260
};
const CONTEXT_MENU__HANDOFF_DIALOG_SIZE_PX = {
	width: 480,
	height: 380
};
const CONTEXT_MENU__FORK_DIALOG_SIZE_PX = {
	width: 480,
	height: 320
};
const CONTEXT_MENU__ROW_HEIGHT_PX = 24;
const CONTEXT_MENU__TAB_ROW_HEIGHT_PX = 30;
const CONTEXT_MENU__ROW_HORIZONTAL_PADDING_PX = 10;
const CONTEXT_MENU__INDENTED_ROW_PADDING_LEFT_PX = 32;
const CONTEXT_MENU__ROW_GAP_PX = 8;
const CONTEXT_MENU__ROW_RADIUS_PX = 6;
const CONTEXT_MENU__ICON_SIZE_PX = 14;
const CONTEXT_MENU__SHORTCUT_PADDING_LEFT_PX = 16;
const CONTEXT_MENU__SEPARATOR_MARGIN_Y_PX = 5;
const CONTEXT_MENU__ROOT_PADDING_PX = 4;
const CONTEXT_MENU__TAB_HEADER_PADDING_PX = {
	x: 8,
	top: 6,
	bottom: 8
};
const CONTEXT_MENU__TAB_HEADER_GAP_PX = 3;
const CONTEXT_MENU__TAB_HEADER_TITLE_GAP_PX = 7;
const CONTEXT_MENU__TAB_HEADER_TITLE_TEXT_SIZE_PX = 13;
const CONTEXT_MENU__TAB_HEADER_PIN_PADDING_PX = 4;
const CONTEXT_MENU__TAB_HEADER_PIN_RADIUS_PX = 5;
const CONTEXT_MENU__TAB_HEADER_PIN_ICON_SIZE_PX = 10;
const CONTEXT_MENU__TAB_HEADER_WHERE_TEXT_SIZE_PX = 10;
const CONTEXT_MENU__ROOT_TEXT_SIZE_PX = 13;
const CONTEXT_MENU__SECTION_LABEL_PADDING_PX = {
	x: 10,
	top: 5,
	bottom: 3
};
const CONTEXT_MENU__SECTION_LABEL_TEXT_SIZE_PX = 11;
const CONTEXT_MENU__DESTRUCTIVE_COLOR = {
	dark: "#ff6568",
	light: "#e40014"
};

export { CONTEXT_MENU__ACTION_LABEL, CONTEXT_MENU__AGENT_CLOSE_DIALOG_SIZE_PX, CONTEXT_MENU__AGENT_STATUS, CONTEXT_MENU__COMMAND_CLOSE_DIALOG_SIZE_PX, CONTEXT_MENU__COMMAND_ID, CONTEXT_MENU__CONFIRM_DIALOG_SIZE_PX, CONTEXT_MENU__CONFIRM_KIND, CONTEXT_MENU__DESTRUCTIVE_COLOR, CONTEXT_MENU__EXTERNAL_KEY, CONTEXT_MENU__FORK_DIALOG_SIZE_PX, CONTEXT_MENU__HANDOFF_DIALOG_SIZE_PX, CONTEXT_MENU__ICON_SIZE_PX, CONTEXT_MENU__INDENTED_ROW_PADDING_LEFT_PX, CONTEXT_MENU__OVERLAY_KIND, CONTEXT_MENU__PINNED_CLOSE_DIALOG_SIZE_PX, CONTEXT_MENU__ROOT_PADDING_PX, CONTEXT_MENU__ROOT_TEXT_SIZE_PX, CONTEXT_MENU__ROW_GAP_PX, CONTEXT_MENU__ROW_HEIGHT_PX, CONTEXT_MENU__ROW_HORIZONTAL_PADDING_PX, CONTEXT_MENU__ROW_RADIUS_PX, CONTEXT_MENU__SECTION_LABEL_PADDING_PX, CONTEXT_MENU__SECTION_LABEL_TEXT_SIZE_PX, CONTEXT_MENU__SEPARATOR_MARGIN_Y_PX, CONTEXT_MENU__SHORTCUT_PADDING_LEFT_PX, CONTEXT_MENU__TAB_HEADER_GAP_PX, CONTEXT_MENU__TAB_HEADER_PADDING_PX, CONTEXT_MENU__TAB_HEADER_PIN_ICON_SIZE_PX, CONTEXT_MENU__TAB_HEADER_PIN_PADDING_PX, CONTEXT_MENU__TAB_HEADER_PIN_RADIUS_PX, CONTEXT_MENU__TAB_HEADER_TITLE_GAP_PX, CONTEXT_MENU__TAB_HEADER_TITLE_TEXT_SIZE_PX, CONTEXT_MENU__TAB_HEADER_WHERE_TEXT_SIZE_PX, CONTEXT_MENU__TAB_ROW_HEIGHT_PX, CONTEXT_MENU__TARGET_KIND, CONTEXT_MENU__WORKTREE_CONFIRM_DIALOG_SIZE_PX, CONTEXT_MENU__WORKTREE_PICKER_DIALOG_SIZE_PX };
