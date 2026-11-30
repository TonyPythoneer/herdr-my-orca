import { MOD__ORCA_HANDOFF_ID, MOD__ORCA_HEADER_ID, MOD__ORCA_SPLIT_MENU_ID, MOD__ORCA_WORKTREE_ID } from "./mod-ids.js";
import { CONTEXT_MENU__COMMAND_ID_PREFIX, CONTEXT_MENU__ROOT_ID } from "./context-menu-ids.js";
import { copyText } from "./clip.js";
import { classifyCheckout } from "./checkout-kind.js";
import { closeSideTabs } from "./close-sides.js";
import { itemIdentity, section } from "./context-menu.js";
import { closeOthersTabIds, closeTab as closeTab$1, deleteTabsConfirmation, moveTabToSplit, owningSpace, panesOfTab, tabsOf, unpinnedTabs, unsplitToTab } from "./tab-context-menu-actions.js";
import { items } from "./context-menu-items.js";
import { themeColor } from "./theme-color.js";
import { CONTEXT_MENU__ACTION_LABEL, CONTEXT_MENU__COMMAND_ID, CONTEXT_MENU__CONFIRM_DIALOG_SIZE_PX, CONTEXT_MENU__CONFIRM_KIND, CONTEXT_MENU__DESTRUCTIVE_COLOR, CONTEXT_MENU__FORK_DIALOG_SIZE_PX, CONTEXT_MENU__HANDOFF_DIALOG_SIZE_PX, CONTEXT_MENU__ICON_SIZE_PX, CONTEXT_MENU__OVERLAY_KIND, CONTEXT_MENU__ROOT_PADDING_PX, CONTEXT_MENU__ROOT_TEXT_SIZE_PX, CONTEXT_MENU__ROW_GAP_PX, CONTEXT_MENU__ROW_HEIGHT_PX, CONTEXT_MENU__ROW_HORIZONTAL_PADDING_PX, CONTEXT_MENU__ROW_INSET_LEFT_PX, CONTEXT_MENU__ROW_RADIUS_PX, CONTEXT_MENU__SECTION_LABEL_PADDING_PX, CONTEXT_MENU__SECTION_LABEL_TEXT_SIZE_PX, CONTEXT_MENU__SEPARATOR_MARGIN_Y_PX, CONTEXT_MENU__SHORTCUT_PADDING_LEFT_PX, CONTEXT_MENU__TAB_HEADER_GAP_PX, CONTEXT_MENU__TAB_HEADER_PADDING_PX, CONTEXT_MENU__TAB_HEADER_PIN_ICON_SIZE_PX, CONTEXT_MENU__TAB_HEADER_PIN_PADDING_PX, CONTEXT_MENU__TAB_HEADER_PIN_RADIUS_PX, CONTEXT_MENU__TAB_HEADER_TITLE_GAP_PX, CONTEXT_MENU__TAB_HEADER_TITLE_TEXT_SIZE_PX, CONTEXT_MENU__TAB_HEADER_WHERE_TEXT_SIZE_PX, CONTEXT_MENU__TAB_ROW_HEIGHT_PX, CONTEXT_MENU__TARGET_KIND, CONTEXT_MENU__WORKTREE_CONFIRM_DIALOG_SIZE_PX, CONTEXT_MENU__WORKTREE_PICKER_DIALOG_SIZE_PX } from "./constants.js";
import { closeGroup, copyName as copyName$1, copyPath as copyPath$1, forgetProject, openTerminalInSpace, toggleUnread, workspaceFolder } from "./workspace-context-menu-actions.js";
import { closeSplitPanes as closeSplitPanes$1, copyContext as copyContext$1, focusPane, readTerminalBuffer, runPaneCommand, splitPane as splitPane$1, splitThenSwap as splitThenSwap$1, swapPane, writeTerminalInput, zoomPane } from "./terminal-context-menu-actions.js";
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, keys, openOverlay, panes, props, run, spaces, theme } from "herdr";

                                                     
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
	return sharedAsset(`mods/orca-context-menu/${name}.svg`);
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
	[CONTEXT_MENU__COMMAND_ID.modOpen, (_label, args) => args?.name === "orca-split-menu" ? "panel-right-close" : void 0],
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
const MODIFIER_GLYPHS = [
	["ctrl", "⌃"],
	["alt", "⌥"],
	["shift", "⇧"],
	["cmd", "⌘"]
];
function keyHint(chord) {
	let rest = String(chord ?? "");
	const held =                 new Set();
	let m = /^(cmd|ctrl|alt|shift)-/.exec(rest);
	while (m) {
		held.add(m[1]);
		rest = rest.slice(m[0].length);
		m = /^(cmd|ctrl|alt|shift)-/.exec(rest);
	}
	if (held.size === 0) return rest;
	return MODIFIER_GLYPHS.filter(([name]) => held.has(name)).map(([, glyph]) => glyph).join("") + rest.toUpperCase();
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
	return v_flex().px(CONTEXT_MENU__TAB_HEADER_PADDING_PX.x).pt(CONTEXT_MENU__TAB_HEADER_PADDING_PX.top).pb(CONTEXT_MENU__TAB_HEADER_PADDING_PX.bottom).gap(3).child(h_flex().items_center().gap(7).child(div().flex_1().min_w(0).truncate().text_size(13).font_semibold().text_color(t.foreground).child(label)).when(Boolean(tab.settled), (el) => el.child(h_flex().flex_none().items_center().justify_center().p(4).rounded(5).border_1().border_color(t.border).child(svg("mods/orca-assets/pin.svg").size(10).text_color(t.muted))))).when(Boolean(where), (el) => el.child(div().truncate().text_size(10).text_color(t.muted).child(where)));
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
const INSET_COMMANDS = [
	CONTEXT_MENU__COMMAND_ID.copyTabId,
	CONTEXT_MENU__COMMAND_ID.closeOthers,
	CONTEXT_MENU__COMMAND_ID.closeRight,
	CONTEXT_MENU__COMMAND_ID.closeLeft
];
const ORCA_PREFIX = "orca-context-menu.";
function openConfirmClose(confirmClose, size = CONTEXT_MENU__CONFIRM_DIALOG_SIZE_PX) {
	openOverlay({
		mod: MOD__ORCA_HEADER_ID,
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
			mod: MOD__ORCA_HANDOFF_ID,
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
const ORCA_ACTIONS =                 new Map([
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
		mod: MOD__ORCA_WORKTREE_ID,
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
const HOST_ACTIONS =                 new Map([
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
	handle = { focus: () => {} };
	init(_props, cx) {
		this.at = 0;
		this.git = null;
		this.handle = cx.focus_handle();
		this.handle.focus();
		const p = menuProps();
		const tg = p?.target ?? {};
		const space = p?.tab === CONTEXT_MENU__TARGET_KIND.space ? spaces().find((s) => s.id === tg.id) : void 0;
		const folder = space ? workspaceFolder(space) : tg.folder ?? tg.top ?? null;
		if (p?.tab === CONTEXT_MENU__TARGET_KIND.space && folder && typeof tg.linked !== "boolean") cx.spawn(async (taskCx) => {
			this.git = await classifyCheckout(folder, tg.machine ?? space?.machine ?? null).catch(() => null);
			taskCx.notify();
		});
	}
	choose(it, cx) {
		const p = menuProps();
		if (!it || it[2]?.disabled) return;
		const [, command, args] = it;
		const isOrca = command.startsWith(ORCA_PREFIX);
		const action = (isOrca ? ORCA_ACTIONS : HOST_ACTIONS).get(command);
		if (action) action(args, {
			p,
			cx,
			command
		});
		else if (!isOrca) run(command, args);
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
		const inset = INSET_COMMANDS.includes(it[1]);
		const accent = red || warn;
		return v_flex().when(section(p, list, i), (el) => el.child(div().mx(10).my(5).h(1).bg(t.border))).child(h_flex().id(`${CONTEXT_MENU__COMMAND_ID_PREFIX}${itemIdentity(it[1], it[2], p?.target)}`).h(p?.tab === CONTEXT_MENU__TARGET_KIND.tab ? 30 : 24).px(10).when(inset, (el) => el.pl(32)).gap(8).rounded(6).items_center().justify_between().line_height("16px").whitespace_nowrap().text_color(rowColor(accent, off, look)).when(current, (el) => el.bg(accent ? `${bad}1a` : t.selected)).on_hover((hovered, cx) => {
			if (hovered && !off && this.at !== i) {
				this.at = i;
				cx.notify();
			}
		}).on_click((_e, cx) => this.choose(it, cx)).when(!inset, (el) => el.child(svg(menuIcon(it, zoomed)).size(14).flex_none().text_color(accent ? bad : t.muted))).child(div().flex_1().min_w(0).truncate().child(it[0])).child(shortcutElement(p, it, t.muted)));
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
const SHARED_ASSET_PATHS = Object.freeze({
	"mods/orca-context-menu/bell.svg": "mods/orca-assets/bell--orca-context-menu.svg",
	"mods/orca-context-menu/git-branch-plus.svg": "mods/orca-assets/git-branch-plus--orca-context-menu.svg",
	"mods/orca-context-menu/minimize-2.svg": "mods/orca-assets/minimize-2--orca-context-menu.svg",
	"mods/orca-context-menu/panel-right-close.svg": "mods/orca-assets/panel-right-close--orca-context-menu.svg",
	"mods/orca-context-menu/pencil.svg": "mods/orca-assets/pencil--orca-context-menu.svg",
	"mods/orca-context-menu/plus.svg": "mods/orca-assets/plus--orca-agent-flyout.svg",
	"mods/orca-context-menu/rotate-ccw.svg": "mods/orca-assets/rotate-ccw--orca-context-menu.svg",
	"mods/orca-context-menu/workflow.svg": "mods/orca-assets/workflow--orca-context-menu.svg",
	"mods/orca-context-menu/x.svg": "mods/orca-assets/x--orca-context-menu.svg"
});
function sharedAsset(path) {
	return SHARED_ASSET_PATHS[path] ?? `mods/orca-assets/${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { closeRow, Menu as default, isDestructive, keyHint, menuIcon, shortcut };
