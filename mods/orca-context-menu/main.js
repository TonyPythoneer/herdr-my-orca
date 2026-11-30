import { CONTEXT_MENU__COMMAND_ID_PREFIX, CONTEXT_MENU__ROOT_ID } from "./context-menu-ids.js";
import { LAYOUT__CENTER_STACK_ID, LAYOUT__TERMINALS_PAGE_ID } from "./layout-ids.js";
import { copyText } from "./clip.js";
import { buildBoundedSessionTranscript } from "./transcript.js";
import { classifyCheckout } from "./checkout-kind.js";
import { closeSideTabs } from "./close-sides.js";
import { section } from "./context-menu.js";
import { items, owningSpace, panesOfTab, place, tabsOf, unpinnedTabs, worktreeArgs } from "./context-menu-items.js";
import { themeColor } from "./theme-color.js";
import { COMMAND, CONFIRM_KIND, CONTEXT_MENU__AGENT_CLOSE_DIALOG_SIZE_PX, CONTEXT_MENU__COMMAND_CLOSE_DIALOG_SIZE_PX, CONTEXT_MENU__CONFIRM_DIALOG_SIZE_PX, CONTEXT_MENU__FORK_DIALOG_SIZE_PX, CONTEXT_MENU__HANDOFF_DIALOG_SIZE_PX, CONTEXT_MENU__PINNED_CLOSE_DIALOG_SIZE_PX, CONTEXT_MENU__WORKTREE_CONFIRM_DIALOG_SIZE_PX, CONTEXT_MENU__WORKTREE_PICKER_DIALOG_SIZE_PX, KEY, LABEL, MENU, OVERLAY_KIND, STATUS } from "./constants.js";
import { CONTEXT_MENU__COPIED_CONTEXT_LINE_COUNT, CONTEXT_MENU__TERMINAL_BUFFER_LINE_COUNT } from "./context-menu-policy.js";
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, hc, home, keys, openOverlay, panes, props, run, setShared, spaces, theme } from "herdr";

                                                     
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
const _storedCache =                 new Map();
function stored(key, fallback) {
	try {
		const raw = globalThis.localStorage.getItem(key);
		const cached = _storedCache.get(key);
		if (cached && cached.raw === raw) return cached.value;
		const v = JSON.parse(raw ?? "null");
		const value = v && typeof v === "object" ? v : fallback;
		_storedCache.set(key, {
			raw,
			value
		});
		return value;
	} catch {
		return fallback;
	}
}
const LAYOUT_CHILD = {
	stack: LAYOUT__CENTER_STACK_ID,
	child: LAYOUT__TERMINALS_PAGE_ID
};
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
	[COMMAND.forgetProject, () => "trash"],
	[COMMAND.modOpen, (_label, args) => args?.name === "orca-split-menu" ? "panel-right-close" : void 0],
	[COMMAND.paneSplit, (_label, args) => args?.direction === "down" ? "panel-bottom-close" : "panel-right-close"],
	[COMMAND.splitLeft, () => "arrow-left"],
	[COMMAND.splitUp, () => "arrow-up"],
	[COMMAND.moveTabSplit, (_label, args) => arrowIcon(args)],
	[COMMAND.unsplitToTab, () => "plus"],
	[COMMAND.paneSwap, (_label, args) => arrowIcon(args)],
	[COMMAND.paneZoom, (_label, _args, zoomed) => zoomed ? "minimize-2" : "maximize-2"],
	[COMMAND.worktree, (_label, args) => (args?.action ? WORKTREE_ICONS[args.action] : void 0) ?? "unlink"],
	[COMMAND.tabMove, (label) => label === LABEL.moveLeft ? "arrow-left" : "arrow-right"],
	[COMMAND.closeOthers, () => "x"],
	[COMMAND.deleteAllTabs, () => "x"],
	[COMMAND.closeSplitPanes, () => "x"],
	[COMMAND.tabSettle, () => "pin"],
	[COMMAND.tabUnsettle, () => "pin-off"],
	[COMMAND.handoff, () => "message-square-plus"],
	[COMMAND.fork, () => "git-fork"],
	[COMMAND.copyContext, () => "copy"],
	[COMMAND.selectAll, () => "text-select"],
	[COMMAND.clearScreen, () => "eraser"],
	[COMMAND.resetTerminal, () => "rotate-ccw"],
	[COMMAND.toggleUnread, (label) => label === LABEL.markRead ? "bell-off" : "bell"],
	...[
		COMMAND.copyPath,
		COMMAND.copyName,
		COMMAND.copyTerminal,
		COMMAND.copyPaneId,
		COMMAND.terminalCopy
	].map((command) => [command, () => "copy"]),
	[COMMAND.terminalPaste, () => "clipboard"],
	[COMMAND.terminalOpen, () => "folder-open"],
	[COMMAND.closeGroup, () => "x"],
	[COMMAND.appTheme, () => "settings"]
]);
const ICON_BY_SUFFIX = [
	[".close", "x"],
	[".rename", "pencil"],
	[".new", "plus"]
];
function menuIcon(it, zoomed) {
	const [label, command, args] = it;
	if (label === LABEL.clearPaneTitle) return iconPath("x");
	const named = ICON_BY_COMMAND.get(command)?.(label, args, zoomed);
	return iconPath(named ?? ICON_BY_SUFFIX.find(([suffix]) => command.endsWith(suffix))?.[1] ?? "terminal");
}
function destructive() {
	return globalThis.window.appearance() === "dark" ? "#ff6568" : "#e40014";
}
const ALWAYS_DESTRUCTIVE = [
	COMMAND.paneClose,
	COMMAND.closeSplitPanes,
	COMMAND.deleteAllTabs,
	COMMAND.forgetProject
];
function isDestructive(p, it) {
	if (ALWAYS_DESTRUCTIVE.includes(it[1])) return true;
	if (p?.tab === MENU.pane) return it[1] === COMMAND.tabClose;
	return (p?.tab === MENU.space || p?.tab === MENU.group) && (it[1] === COMMAND.spaceClose || it[1] === COMMAND.closeGroup);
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
	return v_flex().px(8).pt(6).pb(8).gap(3).child(h_flex().items_center().gap(7).child(div().flex_1().min_w(0).truncate().text_size(13).font_semibold().text_color(t.foreground).child(label)).when(Boolean(tab.settled), (el) => el.child(h_flex().flex_none().items_center().justify_center().p(4).rounded(5).border_1().border_color(t.border).child(svg("mods/orca-assets/pin.svg").size(10).text_color(t.muted))))).when(Boolean(where), (el) => el.child(div().truncate().text_size(10).text_color(t.muted).child(where)));
}
const CLOSE_ROW_COMMANDS = [
	COMMAND.tabClose,
	COMMAND.closeOthers,
	COMMAND.closeRight,
	COMMAND.closeLeft
];
function closeRow(p, it) {
	return p?.tab === MENU.tab && CLOSE_ROW_COMMANDS.includes(it[1]);
}
const INSET_COMMANDS = [
	COMMAND.copyTabId,
	COMMAND.closeOthers,
	COMMAND.closeRight,
	COMMAND.closeLeft
];
const ORCA_PREFIX = "orca-context-menu.";
function openConfirmClose(confirmClose, size = CONTEXT_MENU__CONFIRM_DIALOG_SIZE_PX) {
	openOverlay({
		mod: "orca-header",
		kind: OVERLAY_KIND.dialog,
		modal: true,
		...size,
		props: { confirmClose }
	});
}
function focusPane(args) {
	if (args?.pane) run(COMMAND.paneFocus, { pane: args.pane });
}
function paneArg(args) {
	return args?.pane ? { pane: args.pane } : {};
}
function targetSpace(p) {
	const target = p?.target ?? {};
	const space = spaces().find((s) => s.id === (target.id ?? ""));
	return {
		target,
		space,
		folder: space ? place(space) : ""
	};
}
function copyPath(args, { p, cx }) {
	const { target, space, folder } = targetSpace(p);
	copyText(args?.path || target.path || target.folder || target.top || folder || (space ? home() : ""), cx);
}
function customName({ target, space }) {
	return space?.named || target.named ? space?.name || target.name || null : null;
}
function folderName(args, { target, space, folder }) {
	return String(args?.folder ?? target.folder ?? target.path ?? folder ?? "").replace(/\/+$/, "").split("/").pop() || space?.name || "";
}
function displayName(args, at) {
	return customName(at) || args?.name || at.target.branch || folderName(args, at);
}
function copyName(args, { p, cx }) {
	copyText(displayName(args, targetSpace(p)), cx);
}
function forgetProject(args) {
	if (!args?.repo) return;
	setShared(KEY.projectsForget, {
		repo: args.repo,
		at: Date.now()
	});
	run(COMMAND.projectsForgetProject);
}
function toggleUnread(args) {
	try {
		const list = stored(KEY.unreadStorage, []);
		const set = new Set(Array.isArray(list) ? list : []);
		if (!set.delete(args.id)) set.add(args.id);
		const updated = [...set];
		globalThis.localStorage.setItem(KEY.unreadStorage, JSON.stringify(updated));
		setShared(KEY.unreadStorage, updated);
	} catch {}
}
function closeOthers(args) {
	const tabIds = tabsOf(owningSpace(args.id)).filter((x) => x.id !== args.id && !x.settled).map((x) => x.id);
	if (tabIds.length > 0) openConfirmClose({
		kind: CONFIRM_KIND.bulk,
		scope: "others",
		tabIds
	});
}
function closeSide(side) {
	return (args) => {
		const tabIds = closeSideTabs(owningSpace(args.id), args.id, side);
		if (tabIds.length > 0) openConfirmClose({
			kind: CONFIRM_KIND.bulk,
			scope: side,
			tabIds
		});
	};
}
function deleteAllTabs(args) {
	const ids = unpinnedTabs(args.ids ?? [args.id]);
	if (ids.length === 0) return;
	const wanted = new Set(ids);
	const owners = new Set(spaces().filter((s) => tabsOf(s).some((t) => wanted.has(t.id))).map((s) => `${s.machine ?? ""}\u0000${place(s)}`));
	const detail = owners.size > 1 ? `${ids.length} tabs in ${owners.size} worktrees` : void 0;
	openConfirmClose({
		kind: CONFIRM_KIND.bulk,
		scope: "all",
		tabIds: ids,
		...detail ? { detail } : {}
	});
}
function closeSplitPanes(args) {
	const mine = panesOfTab(args.id);
	const keep = mine.find((x) => x.focused) ?? mine[0];
	for (const x of mine) if (x !== keep) run(COMMAND.paneClose, { pane: x.pane });
}
function splitThenSwap(direction) {
	return (args) => {
		const pane = args?.pane ?? panes().find((p) => p.focused)?.pane;
		if (!pane) return;
		focusPane({ pane });
		run(COMMAND.paneSplit, {
			direction,
			pane
		});
		run(COMMAND.paneSwap, {
			direction,
			pane
		});
	};
}
function copyContext(args, { cx }) {
	if (!args.terminal) return;
	focusPane(args);
	hc([
		"read",
		"--lines",
		String(CONTEXT_MENU__COPIED_CONTEXT_LINE_COUNT),
		args.terminal
	]).then((r) => {
		if (!r?.stdout) return;
		const clean = buildBoundedSessionTranscript(r.stdout);
		if (clean) copyText(clean, cx);
	}).catch(() => {});
}
function selectAll(args, { cx }) {
	if (!args.terminal) return;
	focusPane(args);
	hc([
		"read",
		"--lines",
		String(CONTEXT_MENU__TERMINAL_BUFFER_LINE_COUNT),
		args.terminal
	]).then((r) => {
		if (r?.code === 0 && r.stdout.trim()) copyText(r.stdout, cx);
	}).catch(() => {});
}
function writeToTerminal(hcArgs) {
	return (args) => {
		if (!args.terminal) return;
		focusPane(args);
		hc(hcArgs(args.terminal));
	};
}
function terminalDialog(size, action) {
	return (args) => {
		focusPane(args);
		openOverlay({
			mod: "orca-handoff",
			kind: OVERLAY_KIND.dialog,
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
	[COMMAND.copyTabId, (args, { cx }) => copyText(`orcaTabId: ${args.id}`, cx)],
	[COMMAND.copyPath, copyPath],
	[COMMAND.copyName, copyName],
	[COMMAND.closeGroup, (args) => {
		for (const id of args?.ids ?? []) run(COMMAND.spaceClose, {
			id,
			confirmed: true
		});
	}],
	[COMMAND.forgetProject, forgetProject],
	[COMMAND.toggleUnread, toggleUnread],
	[COMMAND.closeOthers, closeOthers],
	[COMMAND.closeRight, closeSide("right")],
	[COMMAND.closeLeft, closeSide("left")],
	[COMMAND.deleteAllTabs, deleteAllTabs],
	[COMMAND.moveTabSplit, (args) => setShared(KEY.headerAction, {
		kind: "move-tab-split",
		tab: args.id,
		direction: args.direction
	})],
	[COMMAND.unsplitToTab, (args) => setShared(KEY.headerAction, {
		kind: "unsplit-to-tab",
		terminal: args.terminal,
		pane: args.pane
	})],
	[COMMAND.closeSplitPanes, closeSplitPanes],
	[COMMAND.splitLeft, splitThenSwap("right")],
	[COMMAND.splitUp, splitThenSwap("down")],
	[COMMAND.copyTerminal, copyId],
	[COMMAND.copyPaneId, copyId],
	[COMMAND.copyContext, copyContext],
	[COMMAND.handoff, terminalDialog(CONTEXT_MENU__HANDOFF_DIALOG_SIZE_PX, "handoff")],
	[COMMAND.fork, terminalDialog(CONTEXT_MENU__FORK_DIALOG_SIZE_PX, "fork")],
	[COMMAND.selectAll, selectAll],
	[COMMAND.clearScreen, writeToTerminal((terminal) => [
		"keys",
		terminal,
		"ctrl+l"
	])],
	[COMMAND.resetTerminal, writeToTerminal((terminal) => [
		"send",
		terminal,
		"reset"
	])]
]);
function copyOrPaste(args, { p, command }) {
	const tg = p?.target ?? {};
	if (tg.pane || tg.terminal) run(COMMAND.paneFocus, tg.pane ? { pane: tg.pane } : { terminal: tg.terminal });
	run(command, args);
}
function splitPane(args, { p }) {
	const tabId = p?.target?.id;
	if (p?.tab === MENU.tab && tabId) run(COMMAND.tabSelect, { id: tabId });
	focusPane(args);
	run(COMMAND.paneSplit, args);
}
function openTerminalInSpace(args, { p, command }) {
	if (p?.tab !== MENU.space) {
		run(command, args);
		return;
	}
	const tg = p?.target ?? {};
	if (spaces().some((s) => s.id === tg.id)) {
		run(COMMAND.spaceSelect, { id: tg.id });
		run(COMMAND.terminalOpen, args);
	} else {
		const folder = args?.folder || tg.folder || tg.top || tg.path;
		run(COMMAND.spaceNew, worktreeArgs(null, folder, tg.machine));
	}
	run(COMMAND.layoutSelect, { ...LAYOUT_CHILD });
}
function openWorktreeDialog(args) {
	const picker = args.action === "open" || args.action === "switch";
	openOverlay({
		mod: "orca-worktree",
		kind: OVERLAY_KIND.dialog,
		...picker ? CONTEXT_MENU__WORKTREE_PICKER_DIALOG_SIZE_PX : CONTEXT_MENU__WORKTREE_CONFIRM_DIALOG_SIZE_PX,
		props: args
	});
}
function closeTab(args) {
	const tab = tabsOf(owningSpace(args.id)).find((x) => x.id === args.id);
	if (tab && !confirmCloseTab(tab)) return;
	run(COMMAND.tabClose, args);
}
function confirmCloseTab(tab) {
	const tabPanes = panesOfTab(tab.id);
	const label = tabLabel(tab, tabPanes.find((x) => x.program?.agent) ?? tabPanes[0]);
	if (tab.settled && !storageFlag(KEY.confirmClosePinnedTab, "false")) {
		openConfirmClose({
			kind: CONFIRM_KIND.pinned,
			tabId: tab.id,
			tabLabel: label
		}, CONTEXT_MENU__PINNED_CLOSE_DIALOG_SIZE_PX);
		return false;
	}
	const isAgent = tabPanes.some((x) => x.program?.agent || x.status === STATUS.working || x.status === STATUS.blocked) || tab.status === STATUS.working || tab.status === STATUS.blocked;
	const isRunningCommand = tabPanes.some((x) => x.program && !x.program.shell && !x.program.agent);
	if (storageFlag(KEY.skipCloseRunningProcess, "true") || !(isAgent || isRunningCommand)) return true;
	openConfirmClose({
		kind: isAgent ? CONFIRM_KIND.agent : CONFIRM_KIND.command,
		tabId: tab.id,
		tabLabel: label
	}, isAgent ? CONTEXT_MENU__AGENT_CLOSE_DIALOG_SIZE_PX : CONTEXT_MENU__COMMAND_CLOSE_DIALOG_SIZE_PX);
	return false;
}
function storageFlag(key, value) {
	try {
		return globalThis.localStorage.getItem(key) === value;
	} catch {
		return false;
	}
}
const HOST_ACTIONS =                 new Map([
	[COMMAND.terminalCopy, copyOrPaste],
	[COMMAND.terminalPaste, copyOrPaste],
	[COMMAND.paneSwap, (args) => {
		focusPane(args);
		run(COMMAND.paneSwap, {
			direction: args.direction,
			...paneArg(args)
		});
	}],
	[COMMAND.paneZoom, (args) => {
		focusPane(args);
		run(COMMAND.paneZoom, args);
	}],
	[COMMAND.paneSplit, splitPane],
	[COMMAND.terminalOpen, openTerminalInSpace],
	[COMMAND.worktree, openWorktreeDialog],
	[COMMAND.tabClose, closeTab]
]);
function rowColor(accent, off, { t, bad }) {
	if (accent) return bad;
	return off ? t.muted : t.foreground;
}
function dismiss(p) {
	closeOverlay(p?.overlay);
}
function itemIdentity(command, args) {
	const encodedArgs = args === void 0 ? "" : JSON.stringify(Object.entries(args).sort(([x], [y]) => x.localeCompare(y)));
	return encodeURIComponent(`${command}${encodedArgs}`);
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
		const space = p?.tab === MENU.space ? spaces().find((s) => s.id === tg.id) : void 0;
		const folder = space ? place(space) : tg.folder ?? tg.top ?? null;
		if (p?.tab === MENU.space && folder && typeof tg.linked !== "boolean") cx.spawn(async (taskCx) => {
			this.git = await classifyCheckout(folder, tg.machine ?? space?.machine ?? null).catch(() => null);
			taskCx.notify();
		});
	}
	choose(i, cx) {
		const p = menuProps();
		const it = items(p, this.git)[i];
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
	handleKeyDown(e, cx, count) {
		if (e.key === "down") this.at = (this.at + 1) % count;
		else if (e.key === "up") this.at = (this.at + count - 1) % count;
		else if (e.key === "home") this.at = 0;
		else if (e.key === "end") this.at = count - 1;
		else if (e.key === "enter" || e.key === "space") this.choose(this.at, cx);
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
		return v_flex().when(section(p, list, i), (el) => el.child(div().mx(10).my(5).h(1).bg(t.border))).child(h_flex().id(`${CONTEXT_MENU__COMMAND_ID_PREFIX}${itemIdentity(it[1], it[2])}`).h(p?.tab === MENU.tab ? 30 : 24).px(10).when(inset, (el) => el.pl(32)).gap(8).rounded(6).items_center().justify_between().line_height("16px").whitespace_nowrap().text_color(rowColor(accent, off, look)).when(current, (el) => el.bg(accent ? `${bad}1a` : t.selected)).on_hover((hovered, cx) => {
			if (hovered && !off && this.at !== i) {
				this.at = i;
				cx.notify();
			}
		}).on_click((_e, cx) => this.choose(i, cx)).when(!inset, (el) => el.child(svg(menuIcon(it, zoomed)).size(14).flex_none().text_color(accent ? bad : t.muted))).child(div().flex_1().min_w(0).truncate().child(it[0])).child(div().pl(16).flex_none().whitespace_nowrap().text_color(t.muted).child(p?.tab === MENU.tab ? keyHint(shortcut(it[1], it[2])) : shortcut(it[1], it[2]))));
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
		return v_flex().id(CONTEXT_MENU__ROOT_ID).track_focus(this.handle).w_full().min_h(0).p(4).bg(t.popover).text_size(13).on_key_down((e, cx) => this.handleKeyDown(e, cx, list.length)).children([
			...p?.tab === MENU.space && p?.multi ? [div().px(10).pt(5).pb(3).text_size(11).font_semibold().text_color(t.muted).child("Workspace")] : [],
			...p?.tab === MENU.tab ? [contextHeader(p, t)] : [],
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

export { closeRow, Menu as default, isDestructive, keyHint, menuIcon, shortcut, stored };
