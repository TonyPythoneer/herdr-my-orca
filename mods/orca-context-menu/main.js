import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, exec, hc, home, keys, openOverlay, panes, props, run, setShared, spaces, terminals, theme } from "herdr";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__BELL_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/bell--context-menu.svg`;
const PRODUCT_ASSET__GIT_BRANCH_PLUS_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/git-branch-plus--context-menu.svg`;
const PRODUCT_ASSET__MINIMIZE_2_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/minimize-2--context-menu.svg`;
const PRODUCT_ASSET__PANEL_RIGHT_CLOSE_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/panel-right-close--context-menu.svg`;
const PRODUCT_ASSET__PENCIL_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/pencil--context-menu.svg`;
const PRODUCT_ASSET__PIN_SVG = `mods/${APP_PREFIX}-assets/pin.svg`;
const PRODUCT_ASSET__PLUS_AGENT_FLYOUT_SVG = `mods/${APP_PREFIX}-assets/plus--agent-flyout.svg`;
const PRODUCT_ASSET__ROTATE_CCW_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/rotate-ccw--context-menu.svg`;
const PRODUCT_ASSET__WORKFLOW_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/workflow--context-menu.svg`;
const PRODUCT_ASSET__X_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/x--context-menu.svg`;
const PRODUCT_ASSET_SOURCE__CONTEXT_MENU__BELL_SVG = `mods/${APP_PREFIX}-context-menu/bell.svg`;
const PRODUCT_ASSET_SOURCE__CONTEXT_MENU__GIT_BRANCH_PLUS_SVG = `mods/${APP_PREFIX}-context-menu/git-branch-plus.svg`;
const PRODUCT_ASSET_SOURCE__CONTEXT_MENU__MINIMIZE_2_SVG = `mods/${APP_PREFIX}-context-menu/minimize-2.svg`;
const PRODUCT_ASSET_SOURCE__CONTEXT_MENU__PANEL_RIGHT_CLOSE_SVG = `mods/${APP_PREFIX}-context-menu/panel-right-close.svg`;
const PRODUCT_ASSET_SOURCE__CONTEXT_MENU__PENCIL_SVG = `mods/${APP_PREFIX}-context-menu/pencil.svg`;
const PRODUCT_ASSET_SOURCE__CONTEXT_MENU__PLUS_SVG = `mods/${APP_PREFIX}-context-menu/plus.svg`;
const PRODUCT_ASSET_SOURCE__CONTEXT_MENU__ROTATE_CCW_SVG = `mods/${APP_PREFIX}-context-menu/rotate-ccw.svg`;
const PRODUCT_ASSET_SOURCE__CONTEXT_MENU__WORKFLOW_SVG = `mods/${APP_PREFIX}-context-menu/workflow.svg`;
const PRODUCT_ASSET_SOURCE__CONTEXT_MENU__X_SVG = `mods/${APP_PREFIX}-context-menu/x.svg`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_ASSET_PREFIX__CONTEXT_MENU = `mods/${APP_PREFIX}-context-menu/`;

// src/config/definitions/context-menu-assets.ts
const CONTEXT_MENU__SHARED_ASSET_PATHS = Object.freeze({
	[PRODUCT_ASSET_SOURCE__CONTEXT_MENU__BELL_SVG]: PRODUCT_ASSET__BELL_CONTEXT_MENU_SVG,
	[PRODUCT_ASSET_SOURCE__CONTEXT_MENU__GIT_BRANCH_PLUS_SVG]: PRODUCT_ASSET__GIT_BRANCH_PLUS_CONTEXT_MENU_SVG,
	[PRODUCT_ASSET_SOURCE__CONTEXT_MENU__MINIMIZE_2_SVG]: PRODUCT_ASSET__MINIMIZE_2_CONTEXT_MENU_SVG,
	[PRODUCT_ASSET_SOURCE__CONTEXT_MENU__PANEL_RIGHT_CLOSE_SVG]: PRODUCT_ASSET__PANEL_RIGHT_CLOSE_CONTEXT_MENU_SVG,
	[PRODUCT_ASSET_SOURCE__CONTEXT_MENU__PENCIL_SVG]: PRODUCT_ASSET__PENCIL_CONTEXT_MENU_SVG,
	[PRODUCT_ASSET_SOURCE__CONTEXT_MENU__PLUS_SVG]: PRODUCT_ASSET__PLUS_AGENT_FLYOUT_SVG,
	[PRODUCT_ASSET_SOURCE__CONTEXT_MENU__ROTATE_CCW_SVG]: PRODUCT_ASSET__ROTATE_CCW_CONTEXT_MENU_SVG,
	[PRODUCT_ASSET_SOURCE__CONTEXT_MENU__WORKFLOW_SVG]: PRODUCT_ASSET__WORKFLOW_CONTEXT_MENU_SVG,
	[PRODUCT_ASSET_SOURCE__CONTEXT_MENU__X_SVG]: PRODUCT_ASSET__X_CONTEXT_MENU_SVG
});

// src/config/definitions/mod-ids.ts
const MOD__CONTEXT_MENU_ID = `${APP_PREFIX}-context-menu`;
const MOD__HANDOFF_ID = `${APP_PREFIX}-handoff`;
const MOD__HEADER_ID = `${APP_PREFIX}-header`;
const MOD__SIDEBAR_PROJECTS_ID = `${APP_PREFIX}-sidebar-projects`;
const MOD__SPLIT_MENU_ID = `${APP_PREFIX}-split-menu`;
const MOD__WORKTREE_ID = `${APP_PREFIX}-worktree`;

// src/config/system-settings/keyboard.ts
const KEYBOARD__ENTER_KEY = "enter";
const KEYBOARD__ESCAPE_KEY = "escape";

// src/config/definitions/ui-ids/context-menu-ids.ts
const CONTEXT_MENU__ROOT_ID = "context-menu--root";
const CONTEXT_MENU__COMMAND_ID_PREFIX = "context-menu--command-";

// src/services/desktop/clip.ts
const SHELL = "sh";
const SHELL_SCRIPT_FLAG = "-c";
const COPY_LABEL = "copy";
const COPY_SCRIPT = "if command -v wl-copy >/dev/null 2>&1; then printf %s \"$1\" | wl-copy -n >/dev/null 2>&1; elif command -v xclip >/dev/null 2>&1; then printf %s \"$1\" | xclip -selection clipboard >/dev/null 2>&1; elif command -v pbcopy >/dev/null 2>&1; then printf %s \"$1\" | pbcopy >/dev/null 2>&1; elif command -v powershell.exe >/dev/null 2>&1; then printf %s \"$1\" | powershell.exe -NoProfile -Command \"$input | Set-Clipboard\" >/dev/null 2>&1; fi";
function copyText(value, cx) {
	const text = typeof value === "string" ? value : String(value ?? "");
	if (!text) return;
	try {
		if (typeof cx?.write_to_clipboard === "function") {
			cx.write_to_clipboard(text);
			return;
		}
	} catch {}
	try {
		const writer = Reflect.get(globalThis, "__clipboard_write_text");
		if (typeof writer === "function") {
			writer.call(globalThis, text);
			return;
		}
	} catch {}
	exec(SHELL, [
		SHELL_SCRIPT_FLAG,
		COPY_SCRIPT,
		COPY_LABEL,
		text
	]).catch(() => {});
}

// src/services/source-control/checkout-kind.ts
async function classifyCheckout(folder, on) {
	const top = await exec("git", ["rev-parse", "--show-toplevel"], {
		cwd: folder,
		on
	});
	const common = await exec("git", [
		"rev-parse",
		"--path-format=absolute",
		"--git-common-dir"
	], {
		cwd: folder,
		on
	});
	if (top.code !== 0 || common.code !== 0) return null;
	return common.stdout.trim() === `${top.stdout.trim()}/.git` ? "main" : "linked";
}

// src/services/tabs/close-sides.ts
function closeSideTabs(owner, id, side) {
	const list = owner?.tabs ?? [];
	const at = list.findIndex((x) => x.id === id);
	if (at < 0) return [];
	const range = side === "left" ? [0, at] : [at + 1];
	return list.slice(...range).filter((x) => !x.settled).map((x) => x.id);
}

// src/config/definitions/agent-status.ts
const AGENT_STATUS = {
	blocked: "blocked",
	working: "working",
	done: "done",
	idle: "idle"
};
const AGENT_STATUS_ORDER = [
	AGENT_STATUS.blocked,
	AGENT_STATUS.working,
	AGENT_STATUS.done,
	AGENT_STATUS.idle
];

// src/config/definitions/pane-commands.ts
const PANE__COMMAND_ID = {
	focus: "pane.focus",
	split: "pane.split",
	close: "pane.close",
	closeTab: "tab.close",
	zoom: "pane.zoom",
	swap: "pane.swap"
};

// src/config/ui-settings/context-menu.ts
const CONTEXT_MENU__COMMAND_ID = {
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
	copyTabId: `${MOD__CONTEXT_MENU_ID}.copy-tab-id`,
	copyTerminal: `${MOD__CONTEXT_MENU_ID}.copy-terminal`,
	deleteAllTabs: `${MOD__CONTEXT_MENU_ID}.delete-all-tabs`,
	forgetProject: `${MOD__CONTEXT_MENU_ID}.forget-project`,
	fork: `${MOD__CONTEXT_MENU_ID}.fork`,
	handoff: `${MOD__CONTEXT_MENU_ID}.handoff`,
	layoutSelect: "layout.select",
	modOpen: "mod.open",
	moveTabSplit: `${MOD__CONTEXT_MENU_ID}.move-tab-split`,
	paneClose: PANE__COMMAND_ID.close,
	paneFocus: PANE__COMMAND_ID.focus,
	paneSplit: PANE__COMMAND_ID.split,
	paneSwap: "pane.swap",
	paneZoom: "pane.zoom",
	projectsForgetProject: `${MOD__SIDEBAR_PROJECTS_ID}.forget-project`,
	resetTerminal: `${MOD__CONTEXT_MENU_ID}.reset-terminal`,
	selectAll: `${MOD__CONTEXT_MENU_ID}.select-all`,
	spaceClose: "space.close",
	spaceNew: "space.new",
	spaceRename: "space.rename",
	spaceSelect: "space.select",
	splitLeft: `${MOD__CONTEXT_MENU_ID}.split-left`,
	splitUp: `${MOD__CONTEXT_MENU_ID}.split-up`,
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
	toggleUnread: `${MOD__CONTEXT_MENU_ID}.toggle-unread`,
	unsplitToTab: `${MOD__CONTEXT_MENU_ID}.unsplit-to-tab`,
	worktree: "worktree"
};
const CONTEXT_MENU__EXTERNAL_KEY = {
	confirmClosePinnedTab: "orca.confirmClosePinnedTab",
	headerAction: `${MOD__HEADER_ID}.action`,
	projectsForget: `${MOD__SIDEBAR_PROJECTS_ID}.forget`,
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
const CONTEXT_MENU__TAB_HEADER_PADDING_PX = {
	x: 8,
	top: 6,
	bottom: 8
};
const CONTEXT_MENU__SECTION_LABEL_PADDING_PX = {
	x: 10,
	top: 5,
	bottom: 3
};
const CONTEXT_MENU__DESTRUCTIVE_COLOR = {
	dark: "#ff6568",
	light: "#e40014"
};

// src/declarative-ui/definitions/context-menu/context-menu.ts
function worktreeRows(args, repo, linked) {
	return [...repo ? [
		[
			"New worktree",
			CONTEXT_MENU__COMMAND_ID.worktree,
			{
				...args,
				action: "new"
			}
		],
		[
			"Open worktree",
			CONTEXT_MENU__COMMAND_ID.worktree,
			{
				...args,
				action: "open"
			}
		],
		[
			"Checkout branch",
			CONTEXT_MENU__COMMAND_ID.worktree,
			{
				...args,
				action: "switch"
			}
		]
	] : [], ...linked ? [[
		"Remove worktree",
		CONTEXT_MENU__COMMAND_ID.worktree,
		{
			...args,
			action: "remove"
		}
	]] : []];
}
function moveTabRows(tg) {
	return [
		"right",
		"left",
		"down",
		"up"
	].map((direction) => [
		`Move Tab to Split ${direction[0].toUpperCase()}${direction.slice(1)}`,
		CONTEXT_MENU__COMMAND_ID.moveTabSplit,
		{
			id: tg.id,
			direction
		}
	]);
}
function itemIdentity(command, args, target) {
	return encodeURIComponent(JSON.stringify([
		command,
		argsTargetId(args) || menuTargetId(target),
		args?.machine ?? target?.machine ?? "",
		itemVariant(command, args)
	]));
}
function argsTargetId(args) {
	return [
		args?.id,
		args?.pane,
		args?.terminal,
		args?.space,
		args?.repo
	].find((value) => Boolean(value)) ?? "";
}
function menuTargetId(target) {
	return [
		target?.id,
		target?.pane,
		target?.terminal,
		target?.space,
		target?.repo
	].find((value) => Boolean(value)) ?? "";
}
const ITEM_VARIANTS = /* @__PURE__ */ new Map([
	[CONTEXT_MENU__COMMAND_ID.worktree, (args) => args?.action],
	[CONTEXT_MENU__COMMAND_ID.paneSplit, (args) => args?.direction],
	[CONTEXT_MENU__COMMAND_ID.moveTabSplit, (args) => args?.direction],
	[CONTEXT_MENU__COMMAND_ID.paneSwap, (args) => args?.direction],
	[CONTEXT_MENU__COMMAND_ID.terminalRightClick, (args) => args?.to],
	[CONTEXT_MENU__COMMAND_ID.appTheme, (args) => args?.name ?? void 0],
	[CONTEXT_MENU__COMMAND_ID.tabRename, (args) => args?.name === "" ? "clear" : void 0]
]);
function itemVariant(command, args) {
	return ITEM_VARIANTS.get(command)?.(args);
}
const SPLIT_COMMANDS = [
	CONTEXT_MENU__COMMAND_ID.paneSplit,
	CONTEXT_MENU__COMMAND_ID.splitLeft,
	CONTEXT_MENU__COMMAND_ID.splitUp,
	CONTEXT_MENU__COMMAND_ID.unsplitToTab
];
function isSplitRow(x) {
	return Boolean(x && SPLIT_COMMANDS.includes(x[1]));
}
const TITLE_BLOCK_COMMANDS = [
	CONTEXT_MENU__COMMAND_ID.tabRename,
	CONTEXT_MENU__COMMAND_ID.terminalRightClick,
	CONTEXT_MENU__COMMAND_ID.terminalPark,
	CONTEXT_MENU__COMMAND_ID.copyTerminal,
	CONTEXT_MENU__COMMAND_ID.copyPaneId
];
function isTitleRow(x) {
	return Boolean(x && (x[0] === CONTEXT_MENU__ACTION_LABEL.setTitle || TITLE_BLOCK_COMMANDS.includes(x[1])));
}
function paneBreak(it, prev) {
	if (isSplitRow(it) && !isSplitRow(prev)) return true;
	if (it[1] === CONTEXT_MENU__COMMAND_ID.paneSwap && prev[1] !== CONTEXT_MENU__COMMAND_ID.paneSwap) return true;
	if (it[1] === CONTEXT_MENU__COMMAND_ID.paneZoom && prev[1] !== CONTEXT_MENU__COMMAND_ID.paneZoom) return true;
	if (isTitleRow(it) && !isTitleRow(prev)) return true;
	return it[1] === CONTEXT_MENU__COMMAND_ID.clearScreen;
}
const TAB_BREAK_COMMANDS = [
	CONTEXT_MENU__COMMAND_ID.tabSettle,
	CONTEXT_MENU__COMMAND_ID.tabUnsettle,
	CONTEXT_MENU__COMMAND_ID.closeSplitPanes
];
function tabBreak(it) {
	return TAB_BREAK_COMMANDS.includes(it[1]) || it[0] === CONTEXT_MENU__ACTION_LABEL.changeTitle;
}
const SPACE_BREAK_COMMANDS = [
	CONTEXT_MENU__COMMAND_ID.terminalOpen,
	CONTEXT_MENU__COMMAND_ID.toggleUnread,
	CONTEXT_MENU__COMMAND_ID.forgetProject
];
function spaceBreak(it, prev) {
	if (it[1] === CONTEXT_MENU__COMMAND_ID.worktree) return prev[1] !== CONTEXT_MENU__COMMAND_ID.worktree;
	return SPACE_BREAK_COMMANDS.includes(it[1]);
}
const GROUP_BREAK_COMMANDS = [
	CONTEXT_MENU__COMMAND_ID.copyPath,
	CONTEXT_MENU__COMMAND_ID.spaceRename,
	CONTEXT_MENU__COMMAND_ID.forgetProject
];
function groupBreak(it) {
	return GROUP_BREAK_COMMANDS.includes(it[1]);
}
function globalBreak(it, prev) {
	return it[1] === CONTEXT_MENU__COMMAND_ID.appHelp || it[1] === CONTEXT_MENU__COMMAND_ID.appTheme && prev[1] !== CONTEXT_MENU__COMMAND_ID.appTheme;
}
const BREAK_BY_MENU = {
	pane: paneBreak,
	tab: tabBreak,
	space: spaceBreak,
	group: groupBreak,
	global: globalBreak
};
function section(p, list, i) {
	const it = list[i], prev = list[i - 1];
	if (!prev) return false;
	if (it[1] === CONTEXT_MENU__COMMAND_ID.deleteAllTabs) return true;
	if (it[1].endsWith(".close") || it[1] === CONTEXT_MENU__COMMAND_ID.closeGroup) return prev[1] !== CONTEXT_MENU__COMMAND_ID.deleteAllTabs;
	const menu = p?.tab || CONTEXT_MENU__TARGET_KIND.global;
	return Object.hasOwn(BREAK_BY_MENU, menu) ? BREAK_BY_MENU[menu](it, prev) : false;
}

// src/services/tabs/tab-context-menu-actions.ts
function tabsOf(space) {
	return space?.tabs ?? [];
}
function owningSpace(tabId) {
	return spaces().find((space) => tabsOf(space).some((tab) => tab.id === tabId));
}
function panesOfTab(tabId) {
	return panes().filter((pane) => pane.tab === tabId);
}
function unpinnedTabs(ids) {
	const all = spaces();
	const out = [];
	const seen = /* @__PURE__ */ new Set();
	let list;
	if (Array.isArray(ids)) list = ids;
	else if (ids == null) list = [];
	else list = [ids];
	for (const id of list) {
		const owner = all.find((space) => space.id === id);
		if (!owner) continue;
		const sameCheckout = all.filter((space) => space.machine === owner.machine && (space.folder ?? null) === (owner.folder ?? null));
		for (const tab of sameCheckout.flatMap(tabsOf)) {
			if (tab.settled || seen.has(tab.id)) continue;
			seen.add(tab.id);
			out.push(tab.id);
		}
	}
	return out;
}
function tabMenuFacts(id) {
	const owner = owningSpace(id);
	const tabs = tabsOf(owner);
	const selected = tabs.find((tab) => tab.id === id);
	const ownPanes = panesOfTab(id);
	return {
		owner,
		tabs,
		selected,
		panes: ownPanes,
		pane: (ownPanes.find((pane) => pane.focused) ?? ownPanes[0])?.pane
	};
}
function closeOthersTabIds(tabs, targetId) {
	return tabs.filter((tab) => tab.id !== targetId && !tab.settled).map((tab) => tab.id);
}
function moveTabToSplit(tab, direction) {
	setShared(CONTEXT_MENU__EXTERNAL_KEY.headerAction, {
		kind: "move-tab-split",
		tab,
		direction
	});
}
function unsplitToTab(terminal, pane) {
	setShared(CONTEXT_MENU__EXTERNAL_KEY.headerAction, {
		kind: "unsplit-to-tab",
		terminal,
		pane
	});
}
function deleteTabsConfirmation(ids, spaceList) {
	const wanted = new Set(ids);
	const owners = new Set(spaceList.filter((space) => space.tabs?.some((tab) => wanted.has(tab.id))).map((space) => `${space.machine ?? ""}\u0000${space.folder ?? null}`));
	return {
		tabIds: ids,
		...owners.size > 1 ? { detail: `${ids.length} tabs in ${owners.size} worktrees` } : {}
	};
}
function closeTab$1(tab, paneList, label, tabId) {
	if (!tab) {
		run(CONTEXT_MENU__COMMAND_ID.tabClose, { id: tabId });
		return;
	}
	if (tab.settled && !storageFlag(CONTEXT_MENU__EXTERNAL_KEY.confirmClosePinnedTab, "false")) return {
		kind: CONTEXT_MENU__CONFIRM_KIND.pinned,
		tabId: tab.id,
		tabLabel: label,
		size: CONTEXT_MENU__PINNED_CLOSE_DIALOG_SIZE_PX
	};
	const isAgent = paneList.some((pane) => pane.program?.agent || pane.status === CONTEXT_MENU__AGENT_STATUS.working || pane.status === CONTEXT_MENU__AGENT_STATUS.blocked) || tab.status === CONTEXT_MENU__AGENT_STATUS.working || tab.status === CONTEXT_MENU__AGENT_STATUS.blocked;
	const isRunningCommand = paneList.some((pane) => pane.program && !pane.program.shell && !pane.program.agent);
	if (!storageFlag(CONTEXT_MENU__EXTERNAL_KEY.skipCloseRunningProcess, "true") && (isAgent || isRunningCommand)) return {
		kind: isAgent ? CONTEXT_MENU__CONFIRM_KIND.agent : CONTEXT_MENU__CONFIRM_KIND.command,
		tabId: tab.id,
		tabLabel: label,
		size: isAgent ? CONTEXT_MENU__AGENT_CLOSE_DIALOG_SIZE_PX : CONTEXT_MENU__COMMAND_CLOSE_DIALOG_SIZE_PX
	};
	run(CONTEXT_MENU__COMMAND_ID.tabClose, { id: tab.id });
}
function storageFlag(key, value) {
	try {
		return globalThis.localStorage.getItem(key) === value;
	} catch {
		return false;
	}
}

// src/services/tabs/close-space.ts
function closeRows(ids, label = "Close workspace") {
	const list = [...new Set((ids ?? []).filter((id) => Boolean(id)))];
	if (list.length === 0) return [];
	if (list.length === 1) return [[
		label,
		"space.close",
		{
			id: list[0],
			confirmed: true
		}
	]];
	return [[
		label,
		`${MOD__CONTEXT_MENU_ID}.close-group`,
		{ ids: list }
	]];
}

// src/config/definitions/layout-ids.ts
const LAYOUT__MAIN_CONTENT_ID = "main-content";
const LAYOUT__TERMINAL_PAGE_ID = "terminal-page";

// src/services/workspaces/workspace-context-menu-actions.ts
const LAYOUT_CHILD = {
	stack: LAYOUT__MAIN_CONTENT_ID,
	child: LAYOUT__TERMINAL_PAGE_ID
};
const storedCache = /* @__PURE__ */ new Map();
function stored(key, defaultValue) {
	try {
		const raw = globalThis.localStorage.getItem(key);
		const cached = storedCache.get(key);
		if (cached && cached.raw === raw) return cached.value;
		const parsed = JSON.parse(raw ?? "null");
		const value = parsed && typeof parsed === "object" ? parsed : defaultValue;
		storedCache.set(key, {
			raw,
			value
		});
		return value;
	} catch {
		return defaultValue;
	}
}
function workspaceArgs(space, folder, machine) {
	return {
		...space ? { space } : {},
		...folder ? { folder } : {},
		...machine ? { machine } : {}
	};
}
function workspaceFolder(space) {
	return space?.folder ?? null;
}
function workspaceIsOpen(id) {
	return spaces().some((space) => space.id === id);
}
function groupMenuFacts(target) {
	const all = spaces();
	const open = all.some((space) => space.id === target.id);
	const inGroup = (space) => space.id === target.id || Boolean(target.path && (space.folder === target.path || space.folder?.startsWith(target.path + "/")));
	const groupSpaces = all.filter(inGroup);
	const groupIds = (target.spaces?.length ? target.spaces : groupSpaces.map((space) => space.id)).filter((id) => all.some((space) => space.id === id));
	const openSpace = groupSpaces[0];
	const folder = target.path ?? (openSpace ? workspaceFolder(openSpace) : null);
	return {
		open,
		openSpace,
		folder,
		groupIds,
		worktreeArgs: workspaceArgs(open ? target.id : openSpace?.id, folder, target.machine)
	};
}
function copyPath$1(args, props) {
	const target = props?.target ?? {};
	const space = spaces().find((item) => item.id === (target.id ?? ""));
	const folder = space?.folder ?? "";
	return args?.path || target.path || target.folder || target.top || folder || (space ? home() : "");
}
function namedSpaceNames(space, target) {
	if (!space?.named && !target.named) return [];
	return [space?.name ?? "", target.name ?? ""];
}
function copyName$1(args, props) {
	const target = props?.target ?? {};
	const space = spaces().find((item) => item.id === (target.id ?? ""));
	const folder = String(args?.folder ?? target.folder ?? target.path ?? space?.folder ?? "");
	return [
		...namedSpaceNames(space, target),
		args?.name,
		target.branch,
		folder.replace(/\/+$/, "").split("/").pop(),
		space?.name
	].find((value) => Boolean(value)) ?? "";
}
function openTerminalInSpace(args, props, command) {
	if (props?.tab !== CONTEXT_MENU__TARGET_KIND.space) {
		run(command, args);
		return;
	}
	const target = props.target ?? {};
	if (spaces().some((space) => space.id === target.id)) {
		run(CONTEXT_MENU__COMMAND_ID.spaceSelect, { id: target.id });
		run(CONTEXT_MENU__COMMAND_ID.terminalOpen, args);
	} else {
		const folder = args?.folder || target.folder || target.top || target.path;
		run(CONTEXT_MENU__COMMAND_ID.spaceNew, workspaceArgs(null, folder, target.machine));
	}
	run(CONTEXT_MENU__COMMAND_ID.layoutSelect, { ...LAYOUT_CHILD });
}
function forgetProject(repo) {
	if (!repo) return;
	setShared(CONTEXT_MENU__EXTERNAL_KEY.projectsForget, {
		repo,
		at: Date.now()
	});
	run(CONTEXT_MENU__COMMAND_ID.projectsForgetProject);
}
function toggleUnread(id) {
	try {
		const list = stored(CONTEXT_MENU__EXTERNAL_KEY.unreadStorage, []);
		const unread = new Set(Array.isArray(list) ? list : []);
		if (!unread.delete(id)) unread.add(id);
		const updated = [...unread];
		globalThis.localStorage.setItem(CONTEXT_MENU__EXTERNAL_KEY.unreadStorage, JSON.stringify(updated));
		setShared(CONTEXT_MENU__EXTERNAL_KEY.unreadStorage, updated);
	} catch {}
}
function closeGroup(ids) {
	for (const id of ids ?? []) run(CONTEXT_MENU__COMMAND_ID.spaceClose, {
		id,
		confirmed: true
	});
}

// src/services/worktrees/worktree-context-menu.ts
function worktreeFacts(target, git) {
	const known = typeof target.linked === "boolean";
	return {
		linked: known ? Boolean(target.linked) : git === "linked",
		repo: known || git !== null
	};
}

// src/config/system-settings/context-menu-policy.ts
const CONTEXT_MENU__COPIED_CONTEXT_LINE_COUNT = 1e3;
const CONTEXT_MENU__TERMINAL_BUFFER_LINE_COUNT = 1e4;

// src/config/system-settings/context-handoff.ts
const CONTEXT_HANDOFF__FORK_CONTEXT_LENGTH = 36e3;

// src/services/agent-handoff/transcript.ts
const MAX_FORK_CONTEXT_CHARS = CONTEXT_HANDOFF__FORK_CONTEXT_LENGTH;
const MAX_FORK_CAPTURE_SANITIZE_CHARS = MAX_FORK_CONTEXT_CHARS * 4;
const ESCAPE_CODE = 27;
const BELL_CODE = 7;
const CARRIAGE_RETURN_CODE = 13;
const LINE_FEED_CODE = 10;
const RIGHT_BRACKET_CODE = 93;
const LEFT_BRACKET_CODE = 91;
const LETTER_C_CODE = 99;
const BACKSPACE_CODE = 8;
const VERTICAL_TAB_CODE = 11;
const FORM_FEED_CODE = 12;
const SHIFT_OUT_CODE = 14;
const UNIT_SEPARATOR_CODE = 31;
const DELETE_CODE = 127;
const CSI_PARAMETER_MIN = 48;
const CSI_PARAMETER_MAX = 63;
const CSI_INTERMEDIATE_MIN = 32;
const CSI_INTERMEDIATE_MAX = 47;
const CSI_FINAL_MIN = 64;
const CSI_FINAL_MAX = 126;
const C1_FINAL_UPPER_MIN = 64;
const C1_FINAL_UPPER_MAX = 90;
const C1_FINAL_LOWER_MIN = 92;
const C1_FINAL_LOWER_MAX = 95;
const MAX_NEWLINE_RUN = 3;
const CHARSET_SELECTORS = "()*+-./";
function inRange(code, min, max) {
	return code >= min && code <= max;
}
function tailBoundForkCapture(value) {
	if (value.length <= MAX_FORK_CAPTURE_SANITIZE_CHARS) return value;
	return value.slice(-MAX_FORK_CAPTURE_SANITIZE_CHARS);
}
function findOscSequenceEnd(value, index) {
	for (let cursor = index; cursor < value.length; cursor++) {
		const code = value.charCodeAt(cursor);
		if (code === BELL_CODE) return cursor;
		if (code === ESCAPE_CODE && value[cursor + 1] === "\\") return cursor + 1;
	}
	return null;
}
function findCsiSequenceEnd(value, index) {
	let cursor = index;
	while (cursor < value.length && inRange(value.charCodeAt(cursor), CSI_PARAMETER_MIN, CSI_PARAMETER_MAX)) cursor++;
	while (cursor < value.length && inRange(value.charCodeAt(cursor), CSI_INTERMEDIATE_MIN, CSI_INTERMEDIATE_MAX)) cursor++;
	return cursor < value.length && inRange(value.charCodeAt(cursor), CSI_FINAL_MIN, CSI_FINAL_MAX) ? cursor : null;
}
function isC1FinalCode(code) {
	return inRange(code, C1_FINAL_UPPER_MIN, C1_FINAL_UPPER_MAX) || inRange(code, C1_FINAL_LOWER_MIN, C1_FINAL_LOWER_MAX) || code === LETTER_C_CODE;
}
function findTerminalEscapeEnd(value, escapeIndex) {
	const nextCode = value.charCodeAt(escapeIndex + 1);
	if (nextCode === RIGHT_BRACKET_CODE) return findOscSequenceEnd(value, escapeIndex + 2) ?? escapeIndex + 1;
	if (nextCode === LEFT_BRACKET_CODE) return findCsiSequenceEnd(value, escapeIndex + 2);
	if (isC1FinalCode(nextCode)) return escapeIndex + 1;
	if (CHARSET_SELECTORS.includes(value[escapeIndex + 1] ?? "") && escapeIndex + 2 < value.length) return escapeIndex + 2;
	return null;
}
function isUnsupportedTranscriptControl(code) {
	return code <= BACKSPACE_CODE || code === VERTICAL_TAB_CODE || code === FORM_FEED_CODE || inRange(code, SHIFT_OUT_CODE, UNIT_SEPARATOR_CODE) || code === DELETE_CODE;
}
function cleanAgentSessionForkTranscript(value) {
	if (!value || typeof value !== "string") return "";
	let result = "";
	let newlineRun = 0;
	for (let index = 0; index < value.length; index++) {
		const code = value.charCodeAt(index);
		if (code === ESCAPE_CODE) {
			const skippedIndex = findTerminalEscapeEnd(value, index);
			if (skippedIndex !== null) {
				index = skippedIndex;
				continue;
			}
		}
		if (code === CARRIAGE_RETURN_CODE || code === LINE_FEED_CODE) {
			if (code === CARRIAGE_RETURN_CODE && value.charCodeAt(index + 1) === LINE_FEED_CODE) index++;
			if (newlineRun < MAX_NEWLINE_RUN) result += "\n";
			newlineRun++;
			continue;
		}
		if (isUnsupportedTranscriptControl(code)) continue;
		result += value[index];
		newlineRun = 0;
	}
	return result.trim();
}
function buildBoundedSessionTranscript(capturedText) {
	if (!capturedText) return null;
	const cleaned = cleanAgentSessionForkTranscript(tailBoundForkCapture(capturedText));
	if (!cleaned) return null;
	return cleaned.length <= MAX_FORK_CONTEXT_CHARS ? cleaned : cleaned.slice(-MAX_FORK_CONTEXT_CHARS);
}

// src/services/terminals/terminal-context-menu-actions.ts
function parentTerminal(terminal, all) {
	return terminal?.parent ? all.find((item) => item.address === terminal.parent) : void 0;
}
function paneTab(tabId) {
	return spaces().flatMap((space) => space.tabs ?? []).find((item) => item.id === tabId);
}
function terminalFacts(id) {
	const all = terminals();
	const terminal = all.find((item) => item.address === id);
	return {
		terminal,
		parent: parentTerminal(terminal, all)
	};
}
function paneFacts(id) {
	const pane = panes().find((item) => item.pane === id);
	const paneCount = pane ? panes().filter((item) => item.tab === pane.tab).length : 0;
	return {
		pane,
		paneCount,
		alone: Boolean(pane) && paneCount < 2
	};
}
function activeStatus(status) {
	return status === "working" || status === "blocked";
}
function isAgent(pane, tab, terminal) {
	return Boolean(pane?.program?.agent) || activeStatus(pane?.status) || activeStatus(tab?.status) || Boolean(terminal?.agent);
}
function paneMenuFacts(target) {
	const { terminal, parent } = terminalFacts(target.terminal);
	const { pane, paneCount, alone } = paneFacts(target.pane);
	const tab = paneTab(pane?.tab);
	return {
		terminal,
		parent,
		toProgram: terminal?.labels?.[CONTEXT_MENU__EXTERNAL_KEY.rightClickLabel] === "program",
		pane,
		paneCount,
		alone,
		tab,
		isAgent: isAgent(pane, tab, terminal)
	};
}
function focusPane(pane) {
	if (pane) run(CONTEXT_MENU__COMMAND_ID.paneFocus, { pane });
}
function closeSplitPanes$1(tabId) {
	const own = panes().filter((pane) => pane.tab === tabId);
	const keep = own.find((pane) => pane.focused) ?? own[0];
	for (const pane of own) if (pane !== keep) run(CONTEXT_MENU__COMMAND_ID.paneClose, { pane: pane.pane });
}
function splitThenSwap$1(direction, pane) {
	const target = pane ?? panes().find((item) => item.focused)?.pane;
	if (!target) return;
	focusPane(target);
	run(CONTEXT_MENU__COMMAND_ID.paneSplit, {
		direction,
		pane: target
	});
	run(CONTEXT_MENU__COMMAND_ID.paneSwap, {
		direction,
		pane: target
	});
}
async function copyContext$1(terminal) {
	try {
		const result = await hc([
			"read",
			"--lines",
			String(CONTEXT_MENU__COPIED_CONTEXT_LINE_COUNT),
			terminal
		]);
		if (!result?.stdout) return null;
		return buildBoundedSessionTranscript(result.stdout) || null;
	} catch {
		return null;
	}
}
async function readTerminalBuffer(terminal) {
	try {
		const result = await hc([
			"read",
			"--lines",
			String(CONTEXT_MENU__TERMINAL_BUFFER_LINE_COUNT),
			terminal
		]);
		return result?.code === 0 && result.stdout.trim() ? result.stdout : null;
	} catch {
		return null;
	}
}
function writeTerminalInput(terminal, action) {
	hc(action === "clear" ? [
		"keys",
		terminal,
		"ctrl+l"
	] : [
		"send",
		terminal,
		"reset"
	]);
}
function runPaneCommand(command, args, pane, terminal) {
	if (pane || terminal) run(CONTEXT_MENU__COMMAND_ID.paneFocus, pane ? { pane } : { terminal });
	run(command, args);
}
function splitPane$1(tabId, pane, args) {
	if (tabId) run(CONTEXT_MENU__COMMAND_ID.tabSelect, { id: tabId });
	focusPane(pane);
	run(CONTEXT_MENU__COMMAND_ID.paneSplit, args);
}
function swapPane(direction, pane) {
	focusPane(pane);
	run(CONTEXT_MENU__COMMAND_ID.paneSwap, {
		direction,
		...pane ? { pane } : {}
	});
}
function zoomPane(args, pane) {
	focusPane(pane);
	run(CONTEXT_MENU__COMMAND_ID.paneZoom, args);
}

// src/declarative-ui/definitions/context-menu/context-menu-items.ts
function terminalRow(label, command, term, tg) {
	return [
		label,
		command,
		{
			terminal: term.address,
			pane: tg.pane
		}
	];
}
function paneClipboardRows(tg, term, isAgent) {
	return [
		[
			"Copy",
			CONTEXT_MENU__COMMAND_ID.terminalCopy,
			{}
		],
		...term ? [terminalRow("Copy Terminal Buffer", CONTEXT_MENU__COMMAND_ID.selectAll, term, tg)] : [],
		[
			"Paste",
			CONTEXT_MENU__COMMAND_ID.terminalPaste,
			{}
		],
		[
			"Quick Commands",
			CONTEXT_MENU__COMMAND_ID.appPalette,
			{}
		],
		...term ? [
			...isAgent ? [terminalRow("Hand off to agent", CONTEXT_MENU__COMMAND_ID.handoff, term, tg)] : [],
			terminalRow("Fork Agent Session…", CONTEXT_MENU__COMMAND_ID.fork, term, tg),
			terminalRow("Copy Context", CONTEXT_MENU__COMMAND_ID.copyContext, term, tg)
		] : []
	];
}
function paneSplitRows(tg, term, hasSiblings) {
	return [
		[
			"Split Terminal Right",
			CONTEXT_MENU__COMMAND_ID.paneSplit,
			{
				direction: "right",
				pane: tg.pane
			}
		],
		[
			"Split Terminal Left",
			CONTEXT_MENU__COMMAND_ID.splitLeft,
			{ pane: tg.pane }
		],
		[
			"Split Terminal Down",
			CONTEXT_MENU__COMMAND_ID.paneSplit,
			{
				direction: "down",
				pane: tg.pane
			}
		],
		[
			"Split Terminal Up",
			CONTEXT_MENU__COMMAND_ID.splitUp,
			{ pane: tg.pane }
		],
		...hasSiblings ? [
			[
				"Move to New Tab",
				CONTEXT_MENU__COMMAND_ID.unsplitToTab,
				{
					pane: tg.pane,
					terminal: term?.address
				}
			],
			[
				"Swap with Left",
				CONTEXT_MENU__COMMAND_ID.paneSwap,
				{
					pane: tg.pane,
					direction: "left"
				}
			],
			[
				"Swap with Right",
				CONTEXT_MENU__COMMAND_ID.paneSwap,
				{
					pane: tg.pane,
					direction: "right"
				}
			],
			[
				"Swap with Above",
				CONTEXT_MENU__COMMAND_ID.paneSwap,
				{
					pane: tg.pane,
					direction: "up"
				}
			],
			[
				"Swap with Below",
				CONTEXT_MENU__COMMAND_ID.paneSwap,
				{
					pane: tg.pane,
					direction: "down"
				}
			]
		] : []
	];
}
function paneTitleRows(own, curTab) {
	if (!own?.tab) return [];
	return [[
		CONTEXT_MENU__ACTION_LABEL.setTitle,
		CONTEXT_MENU__COMMAND_ID.tabRename,
		{ id: own.tab }
	], ...curTab?.named ? [[
		CONTEXT_MENU__ACTION_LABEL.clearPaneTitle,
		CONTEXT_MENU__COMMAND_ID.tabRename,
		{
			id: own.tab,
			name: ""
		}
	]] : []];
}
function paneIdentityRows(term, parent, toProgram) {
	if (!term) return [];
	return [
		toProgram ? [
			"Use Herdr right-click menu",
			CONTEXT_MENU__COMMAND_ID.terminalRightClick,
			{
				terminal: term.address,
				to: "menu"
			}
		] : [
			"Send right-clicks to pane",
			CONTEXT_MENU__COMMAND_ID.terminalRightClick,
			{
				terminal: term.address,
				to: "program"
			}
		],
		...parent ? [[
			`Send back to ${parent.name || parent.address}`,
			CONTEXT_MENU__COMMAND_ID.terminalPark,
			{ terminal: term.address }
		]] : [],
		[
			"Copy Terminal ID",
			CONTEXT_MENU__COMMAND_ID.copyTerminal,
			{ id: term.address }
		]
	];
}
function paneCloseRows(tg, own, alone, curTab) {
	if (alone && curTab?.settled) return [];
	return alone ? [[
		"Close tab",
		CONTEXT_MENU__COMMAND_ID.tabClose,
		{ id: own?.tab }
	]] : [[
		"Close Pane",
		CONTEXT_MENU__COMMAND_ID.paneClose,
		{ pane: tg.pane }
	]];
}
function paneItems(tg) {
	const { terminal: term, parent, toProgram, pane: own, paneCount, alone, tab, isAgent } = paneMenuFacts(tg);
	return [
		...paneClipboardRows(tg, term, isAgent),
		...paneSplitRows(tg, term, Boolean(own) && paneCount > 1),
		[
			own?.zoomed ? "Collapse Pane" : "Expand Pane",
			CONTEXT_MENU__COMMAND_ID.paneZoom,
			{ pane: tg.pane }
		],
		...paneTitleRows(own, tab),
		...paneIdentityRows(term, parent, toProgram),
		[
			"Copy Pane ID",
			CONTEXT_MENU__COMMAND_ID.copyPaneId,
			{ id: tg.pane ?? "" }
		],
		...paneCloseRows(tg, own, alone, tab),
		...term ? [terminalRow("Clear Screen", CONTEXT_MENU__COMMAND_ID.clearScreen, term, tg), terminalRow("Reset Terminal", CONTEXT_MENU__COMMAND_ID.resetTerminal, term, tg)] : []
	];
}
function closeSideRows(owner, tg) {
	return [...closeSideTabs(owner, tg.id, "right").length ? [[
		"Close Tabs to the Right",
		CONTEXT_MENU__COMMAND_ID.closeRight,
		{ id: tg.id }
	]] : [], ...closeSideTabs(owner, tg.id, "left").length ? [[
		"Close Tabs to the Left",
		CONTEXT_MENU__COMMAND_ID.closeLeft,
		{ id: tg.id }
	]] : []];
}
function tabItems(tg) {
	const { owner, tabs, selected: tab, panes: mine, pane } = tabMenuFacts(tg.id);
	const several = tabs.length > 1;
	return [
		...several ? moveTabRows(tg) : [],
		...pane ? [[
			"Split terminal right",
			CONTEXT_MENU__COMMAND_ID.paneSplit,
			{
				direction: "right",
				pane
			}
		], [
			"Split terminal down",
			CONTEXT_MENU__COMMAND_ID.paneSplit,
			{
				direction: "down",
				pane
			}
		]] : [],
		tab?.settled ? [
			"Unpin Tab",
			CONTEXT_MENU__COMMAND_ID.tabUnsettle,
			{ id: tg.id }
		] : [
			"Pin Tab",
			CONTEXT_MENU__COMMAND_ID.tabSettle,
			{ id: tg.id }
		],
		[
			"Copy Tab ID",
			CONTEXT_MENU__COMMAND_ID.copyTabId,
			{ id: tg.id }
		],
		[
			"Close",
			CONTEXT_MENU__COMMAND_ID.tabClose,
			{ id: tg.id }
		],
		...several ? [[
			"Close Others",
			CONTEXT_MENU__COMMAND_ID.closeOthers,
			{ id: tg.id }
		]] : [],
		...closeSideRows(owner, tg),
		...mine.length > 1 ? [[
			"Close split pane",
			CONTEXT_MENU__COMMAND_ID.closeSplitPanes,
			{ id: tg.id }
		]] : [],
		[
			CONTEXT_MENU__ACTION_LABEL.changeTitle,
			CONTEXT_MENU__COMMAND_ID.tabRename,
			{ id: tg.id }
		]
	];
}
function groupItems(tg) {
	const { openSpace, folder, groupIds, worktreeArgs: args } = groupMenuFacts(tg);
	return [
		[
			"New worktree",
			CONTEXT_MENU__COMMAND_ID.worktree,
			{
				...args,
				action: "new"
			}
		],
		[
			"Open worktree",
			CONTEXT_MENU__COMMAND_ID.worktree,
			{
				...args,
				action: "open"
			}
		],
		[
			"Copy Path",
			CONTEXT_MENU__COMMAND_ID.copyPath,
			{
				path: folder,
				id: tg.id
			}
		],
		...openSpace ? [[
			"Rename workspace",
			CONTEXT_MENU__COMMAND_ID.spaceRename,
			{ id: openSpace.id }
		]] : [],
		[
			"Delete all tabs",
			CONTEXT_MENU__COMMAND_ID.deleteAllTabs,
			{
				ids: tg.spaces ?? [],
				disabled: !unpinnedTabs(tg.spaces ?? []).length
			}
		],
		...closeRows(groupIds),
		...tg.repo && groupIds.length === 0 ? [[
			"Remove Project from Sidebar",
			CONTEXT_MENU__COMMAND_ID.forgetProject,
			{ repo: tg.repo }
		]] : []
	];
}
function spaceItems(tg, git) {
	const open = workspaceIsOpen(tg.id);
	const { linked, repo } = worktreeFacts(tg, git);
	const folder = tg.top || tg.folder || tg.path || null;
	const args = workspaceArgs(open ? tg.id : null, folder, tg.machine);
	return [
		...open ? [[
			"Update",
			CONTEXT_MENU__COMMAND_ID.spaceRename,
			{ id: tg.id }
		]] : [],
		[
			"Open in Terminal",
			CONTEXT_MENU__COMMAND_ID.terminalOpen,
			folder ? { folder } : {}
		],
		[
			"Copy Path",
			CONTEXT_MENU__COMMAND_ID.copyPath,
			{
				path: folder,
				id: tg.id
			}
		],
		[
			"Copy Worktree Name",
			CONTEXT_MENU__COMMAND_ID.copyName,
			{
				id: tg.id,
				name: tg.branch ?? null,
				folder
			}
		],
		[
			"Mark " + (tg.unread ? "Read" : "Unread"),
			CONTEXT_MENU__COMMAND_ID.toggleUnread,
			{ id: tg.id }
		],
		...worktreeRows(args, repo, linked),
		[
			"Delete all tabs",
			CONTEXT_MENU__COMMAND_ID.deleteAllTabs,
			{
				ids: [tg.id],
				disabled: !unpinnedTabs([tg.id]).length
			}
		],
		...open ? closeRows([tg.id], "Close") : [],
		...!open && tg.repo ? [[
			"Remove Project from Sidebar",
			CONTEXT_MENU__COMMAND_ID.forgetProject,
			{ repo: tg.repo }
		]] : []
	];
}
function globalItems() {
	return [
		[
			"New space",
			CONTEXT_MENU__COMMAND_ID.spaceNew,
			{}
		],
		[
			"Keybinds",
			CONTEXT_MENU__COMMAND_ID.appHelp,
			{}
		],
		[
			"Theme: graphite",
			CONTEXT_MENU__COMMAND_ID.appTheme,
			{ name: "graphite" }
		],
		[
			"Theme: ink",
			CONTEXT_MENU__COMMAND_ID.appTheme,
			{ name: "ink" }
		],
		[
			"Theme: moss",
			CONTEXT_MENU__COMMAND_ID.appTheme,
			{ name: "moss" }
		],
		[
			"Theme: atom one dark",
			CONTEXT_MENU__COMMAND_ID.appTheme,
			{ name: "atom-one-dark" }
		]
	];
}
function items(p, git) {
	const menu = p ?? {};
	const tg = menu.target ?? {};
	switch (menu.tab) {
		case CONTEXT_MENU__TARGET_KIND.pane: return paneItems(tg);
		case CONTEXT_MENU__TARGET_KIND.tab: return tabItems(tg);
		case CONTEXT_MENU__TARGET_KIND.group: return groupItems(tg);
		case CONTEXT_MENU__TARGET_KIND.space: return spaceItems(tg, git);
		default: return globalItems();
	}
}

// src/declarative-ui/extensions/theme-color.ts
function themeColor(token) {
	return token;
}

// src/declarative-ui/definitions/context-menu/native-context-menu.ts
function menuProps() {
	return props();
}
function menuTheme() {
	const raw = theme();
	return {
		foreground: themeColor(raw.foreground),
		popover: themeColor(raw.popover),
		selected: themeColor(raw.selected),
		muted: themeColor(raw.muted),
		border: themeColor(raw.border)
	};
}
function iconPath(name) {
	return sharedAsset(`${PRODUCT_ASSET_PREFIX__CONTEXT_MENU}${name}.svg`);
}
function arrowIcon(args) {
	return `arrow-${args?.direction ?? "right"}`;
}
const WORKTREE_ICONS = {
	new: "git-branch-plus",
	open: "workflow",
	switch: "git-fork"
};
const ICON_BY_COMMAND = new Map([
	[CONTEXT_MENU__COMMAND_ID.forgetProject, () => "trash"],
	[CONTEXT_MENU__COMMAND_ID.modOpen, (_label, args) => args?.name === MOD__SPLIT_MENU_ID ? "panel-right-close" : void 0],
	[CONTEXT_MENU__COMMAND_ID.paneSplit, (_label, args) => args?.direction === "down" ? "panel-bottom-close" : "panel-right-close"],
	[CONTEXT_MENU__COMMAND_ID.splitLeft, () => "arrow-left"],
	[CONTEXT_MENU__COMMAND_ID.splitUp, () => "arrow-up"],
	[CONTEXT_MENU__COMMAND_ID.moveTabSplit, (_label, args) => arrowIcon(args)],
	[CONTEXT_MENU__COMMAND_ID.unsplitToTab, () => "plus"],
	[CONTEXT_MENU__COMMAND_ID.paneSwap, (_label, args) => arrowIcon(args)],
	[CONTEXT_MENU__COMMAND_ID.paneZoom, (_label, _args, zoomed) => zoomed ? "minimize-2" : "maximize-2"],
	[CONTEXT_MENU__COMMAND_ID.worktree, (_label, args) => (args?.action ? WORKTREE_ICONS[args.action] : void 0) ?? "unlink"],
	[CONTEXT_MENU__COMMAND_ID.tabMove, (label) => label === CONTEXT_MENU__ACTION_LABEL.moveLeft ? "arrow-left" : "arrow-right"],
	[CONTEXT_MENU__COMMAND_ID.closeOthers, () => "x"],
	[CONTEXT_MENU__COMMAND_ID.deleteAllTabs, () => "x"],
	[CONTEXT_MENU__COMMAND_ID.closeSplitPanes, () => "x"],
	[CONTEXT_MENU__COMMAND_ID.tabSettle, () => "pin"],
	[CONTEXT_MENU__COMMAND_ID.tabUnsettle, () => "pin-off"],
	[CONTEXT_MENU__COMMAND_ID.handoff, () => "message-square-plus"],
	[CONTEXT_MENU__COMMAND_ID.fork, () => "git-fork"],
	[CONTEXT_MENU__COMMAND_ID.copyContext, () => "copy"],
	[CONTEXT_MENU__COMMAND_ID.selectAll, () => "text-select"],
	[CONTEXT_MENU__COMMAND_ID.clearScreen, () => "eraser"],
	[CONTEXT_MENU__COMMAND_ID.resetTerminal, () => "rotate-ccw"],
	[CONTEXT_MENU__COMMAND_ID.toggleUnread, (label) => label === CONTEXT_MENU__ACTION_LABEL.markRead ? "bell-off" : "bell"],
	...[
		CONTEXT_MENU__COMMAND_ID.copyPath,
		CONTEXT_MENU__COMMAND_ID.copyName,
		CONTEXT_MENU__COMMAND_ID.copyTerminal,
		CONTEXT_MENU__COMMAND_ID.copyPaneId,
		CONTEXT_MENU__COMMAND_ID.terminalCopy
	].map((command) => [command, () => "copy"]),
	[CONTEXT_MENU__COMMAND_ID.terminalPaste, () => "clipboard"],
	[CONTEXT_MENU__COMMAND_ID.terminalOpen, () => "folder-open"],
	[CONTEXT_MENU__COMMAND_ID.closeGroup, () => "x"],
	[CONTEXT_MENU__COMMAND_ID.appTheme, () => "settings"]
]);
const ICON_BY_SUFFIX = [
	[".close", "x"],
	[".rename", "pencil"],
	[".new", "plus"]
];
function menuIcon(it, zoomed) {
	const [label, command, args] = it;
	if (label === CONTEXT_MENU__ACTION_LABEL.clearPaneTitle) return iconPath("x");
	const named = ICON_BY_COMMAND.get(command)?.(label, args, zoomed);
	return iconPath(named ?? ICON_BY_SUFFIX.find(([suffix]) => command.endsWith(suffix))?.[1] ?? "terminal");
}
function destructive() {
	return CONTEXT_MENU__DESTRUCTIVE_COLOR[globalThis.window.appearance() === "dark" ? "dark" : "light"];
}
const ALWAYS_DESTRUCTIVE = [
	CONTEXT_MENU__COMMAND_ID.paneClose,
	CONTEXT_MENU__COMMAND_ID.closeSplitPanes,
	CONTEXT_MENU__COMMAND_ID.deleteAllTabs,
	CONTEXT_MENU__COMMAND_ID.forgetProject
];
function isDestructive(p, it) {
	if (ALWAYS_DESTRUCTIVE.includes(it[1])) return true;
	if (p?.tab === CONTEXT_MENU__TARGET_KIND.pane) return it[1] === CONTEXT_MENU__COMMAND_ID.tabClose;
	return (p?.tab === CONTEXT_MENU__TARGET_KIND.space || p?.tab === CONTEXT_MENU__TARGET_KIND.group) && (it[1] === CONTEXT_MENU__COMMAND_ID.spaceClose || it[1] === CONTEXT_MENU__COMMAND_ID.closeGroup);
}
function shortcut(name, args) {
	const value = args && Object.values(args)[0];
	const k = (keys() ?? []).find((b) => b.action === name || b.action === `${name}:${value}`);
	return k ? k.keys : "";
}
const MODIFIER_KEY_SYMBOLS = [
	["ctrl", "⌃"],
	["alt", "⌥"],
	["shift", "⇧"],
	["cmd", "⌘"]
];
function keyHint(chord) {
	let rest = String(chord ?? "");
	const held = /* @__PURE__ */ new Set();
	let m = /^(cmd|ctrl|alt|shift)-/.exec(rest);
	while (m) {
		held.add(m[1]);
		rest = rest.slice(m[0].length);
		m = /^(cmd|ctrl|alt|shift)-/.exec(rest);
	}
	if (held.size === 0) return rest;
	return MODIFIER_KEY_SYMBOLS.filter(([name]) => held.has(name)).map(([, symbol]) => symbol).join("") + rest.toUpperCase();
}
function tabLabel(tab, pane) {
	return tab.named ? tab.name ?? "Terminal" : pane?.title || pane?.program?.name || tab.name || "Terminal";
}
function leadPane(tabId) {
	const mine = panesOfTab(tabId);
	return mine.find((x) => x.program?.agent) ?? mine[0];
}
function contextHeader(p, t) {
	const tg = p?.target ?? {};
	const space = spaces().find((s) => s.id === tg.space) ?? owningSpace(tg.id);
	const tab = tabsOf(space).find((x) => x.id === tg.id);
	if (!tab) return div();
	const label = tabLabel(tab, leadPane(tab.id));
	const where = [space?.name, space?.branch].filter(Boolean).join(" · ");
	return v_flex().px(CONTEXT_MENU__TAB_HEADER_PADDING_PX.x).pt(CONTEXT_MENU__TAB_HEADER_PADDING_PX.top).pb(CONTEXT_MENU__TAB_HEADER_PADDING_PX.bottom).gap(3).child(h_flex().items_center().gap(7).child(div().flex_1().min_w(0).truncate().text_size(13).font_semibold().text_color(t.foreground).child(label)).when(Boolean(tab.settled), (el) => el.child(h_flex().flex_none().items_center().justify_center().p(4).rounded(5).border_1().border_color(t.border).child(svg(PRODUCT_ASSET__PIN_SVG).size(10).text_color(t.muted))))).when(Boolean(where), (el) => el.child(div().truncate().text_size(10).text_color(t.muted).child(where)));
}
const CLOSE_ROW_COMMANDS = [
	CONTEXT_MENU__COMMAND_ID.tabClose,
	CONTEXT_MENU__COMMAND_ID.closeOthers,
	CONTEXT_MENU__COMMAND_ID.closeRight,
	CONTEXT_MENU__COMMAND_ID.closeLeft
];
function closeRow(p, it) {
	return p?.tab === CONTEXT_MENU__TARGET_KIND.tab && CLOSE_ROW_COMMANDS.includes(it[1]);
}
const INDENTED_COMMANDS = [
	CONTEXT_MENU__COMMAND_ID.copyTabId,
	CONTEXT_MENU__COMMAND_ID.closeOthers,
	CONTEXT_MENU__COMMAND_ID.closeRight,
	CONTEXT_MENU__COMMAND_ID.closeLeft
];
const MOD_COMMAND_PREFIX = `${MOD__CONTEXT_MENU_ID}.`;
function openConfirmClose(confirmClose, size = CONTEXT_MENU__CONFIRM_DIALOG_SIZE_PX) {
	openOverlay({
		mod: MOD__HEADER_ID,
		kind: CONTEXT_MENU__OVERLAY_KIND.dialog,
		modal: true,
		...size,
		props: { confirmClose }
	});
}
function copyPath(args, { p, cx }) {
	copyText(copyPath$1(args, p), cx);
}
function copyName(args, { p, cx }) {
	copyText(copyName$1(args, p), cx);
}
function closeOthers(args) {
	const tabIds = closeOthersTabIds(tabsOf(owningSpace(args.id)), args.id);
	if (tabIds.length > 0) openConfirmClose({
		kind: CONTEXT_MENU__CONFIRM_KIND.bulk,
		scope: "others",
		tabIds
	});
}
function closeSide(side) {
	return (args) => {
		const tabIds = closeSideTabs(owningSpace(args.id), args.id, side);
		if (tabIds.length > 0) openConfirmClose({
			kind: CONTEXT_MENU__CONFIRM_KIND.bulk,
			scope: side,
			tabIds
		});
	};
}
function deleteAllTabs(args) {
	const ids = unpinnedTabs(args.ids ?? [args.id]);
	if (ids.length === 0) return;
	const confirmation = deleteTabsConfirmation(ids, spaces());
	openConfirmClose({
		kind: CONTEXT_MENU__CONFIRM_KIND.bulk,
		scope: "all",
		...confirmation
	});
}
function closeSplitPanes(args) {
	closeSplitPanes$1(args.id);
}
function splitThenSwap(direction) {
	return (args) => splitThenSwap$1(direction, args?.pane);
}
function copyContext(args, { cx }) {
	if (!args.terminal) return;
	focusPane(args?.pane);
	copyContext$1(args.terminal).then((text) => text && copyText(text, cx));
}
function selectAll(args, { cx }) {
	if (!args.terminal) return;
	focusPane(args?.pane);
	readTerminalBuffer(args.terminal).then((text) => text && copyText(text, cx));
}
function writeToTerminal(action) {
	return (args) => {
		if (!args.terminal) return;
		focusPane(args?.pane);
		writeTerminalInput(args.terminal, action);
	};
}
function terminalDialog(size, action) {
	return (args) => {
		focusPane(args?.pane);
		openOverlay({
			mod: MOD__HANDOFF_ID,
			kind: CONTEXT_MENU__OVERLAY_KIND.dialog,
			...size,
			props: {
				action,
				terminal: args.terminal,
				pane: args.pane
			}
		});
	};
}
function copyId(args, { cx }) {
	copyText(args.id, cx);
}
const MOD_ACTIONS = /* @__PURE__ */ new Map([
	[CONTEXT_MENU__COMMAND_ID.copyTabId, (args, { cx }) => copyText(`orcaTabId: ${args.id}`, cx)],
	[CONTEXT_MENU__COMMAND_ID.copyPath, copyPath],
	[CONTEXT_MENU__COMMAND_ID.copyName, copyName],
	[CONTEXT_MENU__COMMAND_ID.closeGroup, (args) => closeGroup(args?.ids)],
	[CONTEXT_MENU__COMMAND_ID.forgetProject, (args) => forgetProject(args?.repo)],
	[CONTEXT_MENU__COMMAND_ID.toggleUnread, (args) => toggleUnread(args?.id)],
	[CONTEXT_MENU__COMMAND_ID.closeOthers, closeOthers],
	[CONTEXT_MENU__COMMAND_ID.closeRight, closeSide("right")],
	[CONTEXT_MENU__COMMAND_ID.closeLeft, closeSide("left")],
	[CONTEXT_MENU__COMMAND_ID.deleteAllTabs, deleteAllTabs],
	[CONTEXT_MENU__COMMAND_ID.moveTabSplit, (args) => moveTabToSplit(args?.id, args?.direction)],
	[CONTEXT_MENU__COMMAND_ID.unsplitToTab, (args) => unsplitToTab(args?.terminal, args?.pane)],
	[CONTEXT_MENU__COMMAND_ID.closeSplitPanes, closeSplitPanes],
	[CONTEXT_MENU__COMMAND_ID.splitLeft, splitThenSwap("right")],
	[CONTEXT_MENU__COMMAND_ID.splitUp, splitThenSwap("down")],
	[CONTEXT_MENU__COMMAND_ID.copyTerminal, copyId],
	[CONTEXT_MENU__COMMAND_ID.copyPaneId, copyId],
	[CONTEXT_MENU__COMMAND_ID.copyContext, copyContext],
	[CONTEXT_MENU__COMMAND_ID.handoff, terminalDialog(CONTEXT_MENU__HANDOFF_DIALOG_SIZE_PX, "handoff")],
	[CONTEXT_MENU__COMMAND_ID.fork, terminalDialog(CONTEXT_MENU__FORK_DIALOG_SIZE_PX, "fork")],
	[CONTEXT_MENU__COMMAND_ID.selectAll, selectAll],
	[CONTEXT_MENU__COMMAND_ID.clearScreen, writeToTerminal("clear")],
	[CONTEXT_MENU__COMMAND_ID.resetTerminal, writeToTerminal("reset")]
]);
function copyOrPaste(args, { p, command }) {
	const tg = p?.target ?? {};
	runPaneCommand(command, args, tg.pane, tg.terminal);
}
function splitPane(args, { p }) {
	const tabId = p?.tab === CONTEXT_MENU__TARGET_KIND.tab ? p.target?.id : void 0;
	splitPane$1(tabId, args?.pane, args);
}
function openWorktreeDialog(args) {
	const picker = args.action === "open" || args.action === "switch";
	openOverlay({
		mod: MOD__WORKTREE_ID,
		kind: CONTEXT_MENU__OVERLAY_KIND.dialog,
		...picker ? CONTEXT_MENU__WORKTREE_PICKER_DIALOG_SIZE_PX : CONTEXT_MENU__WORKTREE_CONFIRM_DIALOG_SIZE_PX,
		props: args
	});
}
function closeTab(args) {
	const tab = tabsOf(owningSpace(args.id)).find((x) => x.id === args.id);
	const tabPanes = tab ? panesOfTab(tab.id) : [];
	const pane = tabPanes.find((x) => x.program?.agent) ?? tabPanes[0];
	const confirmation = closeTab$1(tab, tabPanes, tab ? tabLabel(tab, pane) : "", args.id);
	if (confirmation) openConfirmClose({
		kind: confirmation.kind,
		tabId: confirmation.tabId,
		tabLabel: confirmation.tabLabel
	}, confirmation.size);
}
const HOST_ACTIONS = /* @__PURE__ */ new Map([
	[CONTEXT_MENU__COMMAND_ID.terminalCopy, copyOrPaste],
	[CONTEXT_MENU__COMMAND_ID.terminalPaste, copyOrPaste],
	[CONTEXT_MENU__COMMAND_ID.paneSwap, (args) => swapPane(args.direction, args?.pane)],
	[CONTEXT_MENU__COMMAND_ID.paneZoom, (args) => zoomPane(args, args?.pane)],
	[CONTEXT_MENU__COMMAND_ID.paneSplit, splitPane],
	[CONTEXT_MENU__COMMAND_ID.terminalOpen, (args, { p, command }) => openTerminalInSpace(args, p, command)],
	[CONTEXT_MENU__COMMAND_ID.worktree, openWorktreeDialog],
	[CONTEXT_MENU__COMMAND_ID.tabClose, closeTab]
]);
function rowColor(accent, off, { t, bad }) {
	if (accent) return bad;
	return off ? t.muted : t.foreground;
}
function shortcutElement(p, it, muted) {
	const value = shortcut(it[1], it[2]);
	return div().pl(16).flex_none().whitespace_nowrap().text_color(muted).child(p?.tab === CONTEXT_MENU__TARGET_KIND.tab ? keyHint(value) : value);
}
function dismiss(p) {
	closeOverlay(p?.overlay);
}
var Menu = class extends View {
	at = 0;
	git = null;
	closed = false;
	handle = { focus: () => {} };
	close() {
		this.closed = true;
	}
	init(_props, cx) {
		this.closed = false;
		this.at = 0;
		this.git = null;
		this.handle = cx.focus_handle();
		this.handle.focus();
		const p = menuProps();
		const tg = p?.target ?? {};
		const space = p?.tab === CONTEXT_MENU__TARGET_KIND.space ? spaces().find((s) => s.id === tg.id) : void 0;
		const folder = space ? workspaceFolder(space) : tg.folder ?? tg.top ?? null;
		if (p?.tab === CONTEXT_MENU__TARGET_KIND.space && folder && typeof tg.linked !== "boolean") cx.spawn(async (taskCx) => {
			const git = await classifyCheckout(folder, tg.machine ?? space?.machine ?? null).catch(() => null);
			if (this.closed) return;
			this.git = git;
			taskCx.notify();
		});
	}
	choose(it, cx) {
		const p = menuProps();
		if (!it || it[2]?.disabled) return;
		const [, command, args] = it;
		const isModCommand = command.startsWith(MOD_COMMAND_PREFIX);
		const action = (isModCommand ? MOD_ACTIONS : HOST_ACTIONS).get(command);
		if (action) action(args, {
			p,
			cx,
			command
		});
		else if (!isModCommand) run(command, args);
		dismiss(p);
	}
	handleKeyDown(e, cx, list) {
		if (e.key === "down") this.at = (this.at + 1) % list.length;
		else if (e.key === "up") this.at = (this.at + list.length - 1) % list.length;
		else if (e.key === "home") this.at = 0;
		else if (e.key === "end") this.at = list.length - 1;
		else if (e.key === "enter" || e.key === "space") this.choose(list[this.at], cx);
		else if (e.key === "escape") dismiss(menuProps());
		else return;
		cx.notify();
	}
	row(p, list, i, look) {
		const { t, zoomed, bad } = look;
		const it = list[i];
		const off = Boolean(it[2]?.disabled);
		const red = !off && isDestructive(p, it);
		const current = i === this.at && !off;
		const warn = closeRow(p, it) && current;
		const indented = INDENTED_COMMANDS.includes(it[1]);
		const accent = red || warn;
		return v_flex().when(section(p, list, i), (el) => el.child(div().mx(10).my(5).h(1).bg(t.border))).child(h_flex().id(`${CONTEXT_MENU__COMMAND_ID_PREFIX}${itemIdentity(it[1], it[2], p?.target)}`).h(p?.tab === CONTEXT_MENU__TARGET_KIND.tab ? 30 : 24).px(10).when(indented, (el) => el.pl(32)).gap(8).rounded(6).items_center().justify_between().line_height("16px").whitespace_nowrap().text_color(rowColor(accent, off, look)).when(current, (el) => el.bg(accent ? `${bad}1a` : t.selected)).on_hover((hovered, cx) => {
			if (hovered && !off && this.at !== i) {
				this.at = i;
				cx.notify();
			}
		}).on_click((_e, cx) => this.choose(it, cx)).when(!indented, (el) => el.child(svg(menuIcon(it, zoomed)).size(14).flex_none().text_color(accent ? bad : t.muted))).child(div().flex_1().min_w(0).truncate().child(it[0])).child(shortcutElement(p, it, t.muted)));
	}
	render() {
		const t = menuTheme();
		const p = menuProps();
		const list = items(p, this.git);
		const look = {
			t,
			bad: destructive(),
			zoomed: panes().find((x) => x.pane === p?.target?.pane)?.zoomed
		};
		return v_flex().id(CONTEXT_MENU__ROOT_ID).track_focus(this.handle).w_full().min_h(0).p(4).bg(t.popover).text_size(13).on_key_down((e, cx) => this.handleKeyDown(e, cx, list)).children([
			...p?.tab === CONTEXT_MENU__TARGET_KIND.space && p?.multi ? [div().px(CONTEXT_MENU__SECTION_LABEL_PADDING_PX.x).pt(CONTEXT_MENU__SECTION_LABEL_PADDING_PX.top).pb(CONTEXT_MENU__SECTION_LABEL_PADDING_PX.bottom).text_size(11).font_semibold().text_color(t.muted).child("Workspace")] : [],
			...p?.tab === CONTEXT_MENU__TARGET_KIND.tab ? [contextHeader(p, t)] : [],
			...list.map((_it, i) => this.row(p, list, i, look))
		]);
	}
};
function sharedAsset(path) {
	return CONTEXT_MENU__SHARED_ASSET_PATHS[path] ?? `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { closeRow, Menu as default, isDestructive, keyHint, menuIcon, shortcut };