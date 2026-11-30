import { CONTEXT_MENU__COMMAND_ID_PREFIX, CONTEXT_MENU__ROOT_ID } from "./context-menu-ids.js";
import { LAYOUT__CENTER_STACK_ID, LAYOUT__TERMINALS_PAGE_ID } from "./layout-ids.js";
import { copyText } from "./clip.js";
import { buildBoundedSessionTranscript } from "./transcript.js";
import { classifyCheckout } from "./checkout-kind.js";
import { closeSideTabs } from "./close-sides.js";
import { section } from "./context-menu.js";
import { items, owningSpace, panesOfTab, place, tabsOf, unpinnedTabs, worktreeArgs } from "./context-menu-items.js";
import { themeColor } from "./theme-color.js";
import { CONTEXT_MENU__ACTION_LABEL, CONTEXT_MENU__AGENT_CLOSE_DIALOG_SIZE_PX, CONTEXT_MENU__AGENT_STATUS, CONTEXT_MENU__COMMAND_CLOSE_DIALOG_SIZE_PX, CONTEXT_MENU__COMMAND_ID, CONTEXT_MENU__CONFIRM_DIALOG_SIZE_PX, CONTEXT_MENU__CONFIRM_KIND, CONTEXT_MENU__EXTERNAL_KEY, CONTEXT_MENU__FORK_DIALOG_SIZE_PX, CONTEXT_MENU__HANDOFF_DIALOG_SIZE_PX, CONTEXT_MENU__OVERLAY_KIND, CONTEXT_MENU__PINNED_CLOSE_DIALOG_SIZE_PX, CONTEXT_MENU__TARGET_KIND, CONTEXT_MENU__WORKTREE_CONFIRM_DIALOG_SIZE_PX, CONTEXT_MENU__WORKTREE_PICKER_DIALOG_SIZE_PX } from "./constants.js";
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
	return globalThis.window.appearance() === "dark" ? "#ff6568" : "#e40014";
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
	return v_flex().px(8).pt(6).pb(8).gap(3).child(h_flex().items_center().gap(7).child(div().flex_1().min_w(0).truncate().text_size(13).font_semibold().text_color(t.foreground).child(label)).when(Boolean(tab.settled), (el) => el.child(h_flex().flex_none().items_center().justify_center().p(4).rounded(5).border_1().border_color(t.border).child(svg("mods/orca-assets/pin.svg").size(10).text_color(t.muted))))).when(Boolean(where), (el) => el.child(div().truncate().text_size(10).text_color(t.muted).child(where)));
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
		mod: "orca-header",
		kind: CONTEXT_MENU__OVERLAY_KIND.dialog,
		modal: true,
		...size,
		props: { confirmClose }
	});
}
function focusPane(args) {
	if (args?.pane) run(CONTEXT_MENU__COMMAND_ID.paneFocus, { pane: args.pane });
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
	setShared(CONTEXT_MENU__EXTERNAL_KEY.projectsForget, {
		repo: args.repo,
		at: Date.now()
	});
	run(CONTEXT_MENU__COMMAND_ID.projectsForgetProject);
}
function toggleUnread(args) {
	try {
		const list = stored(CONTEXT_MENU__EXTERNAL_KEY.unreadStorage, []);
		const set = new Set(Array.isArray(list) ? list : []);
		if (!set.delete(args.id)) set.add(args.id);
		const updated = [...set];
		globalThis.localStorage.setItem(CONTEXT_MENU__EXTERNAL_KEY.unreadStorage, JSON.stringify(updated));
		setShared(CONTEXT_MENU__EXTERNAL_KEY.unreadStorage, updated);
	} catch {}
}
function closeOthers(args) {
	const tabIds = tabsOf(owningSpace(args.id)).filter((x) => x.id !== args.id && !x.settled).map((x) => x.id);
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
	const wanted = new Set(ids);
	const owners = new Set(spaces().filter((s) => tabsOf(s).some((t) => wanted.has(t.id))).map((s) => `${s.machine ?? ""}\u0000${place(s)}`));
	const detail = owners.size > 1 ? `${ids.length} tabs in ${owners.size} worktrees` : void 0;
	openConfirmClose({
		kind: CONTEXT_MENU__CONFIRM_KIND.bulk,
		scope: "all",
		tabIds: ids,
		...detail ? { detail } : {}
	});
}
function closeSplitPanes(args) {
	const mine = panesOfTab(args.id);
	const keep = mine.find((x) => x.focused) ?? mine[0];
	for (const x of mine) if (x !== keep) run(CONTEXT_MENU__COMMAND_ID.paneClose, { pane: x.pane });
}
function splitThenSwap(direction) {
	return (args) => {
		const pane = args?.pane ?? panes().find((p) => p.focused)?.pane;
		if (!pane) return;
		focusPane({ pane });
		run(CONTEXT_MENU__COMMAND_ID.paneSplit, {
			direction,
			pane
		});
		run(CONTEXT_MENU__COMMAND_ID.paneSwap, {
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
	[CONTEXT_MENU__COMMAND_ID.closeGroup, (args) => {
		for (const id of args?.ids ?? []) run(CONTEXT_MENU__COMMAND_ID.spaceClose, {
			id,
			confirmed: true
		});
	}],
	[CONTEXT_MENU__COMMAND_ID.forgetProject, forgetProject],
	[CONTEXT_MENU__COMMAND_ID.toggleUnread, toggleUnread],
	[CONTEXT_MENU__COMMAND_ID.closeOthers, closeOthers],
	[CONTEXT_MENU__COMMAND_ID.closeRight, closeSide("right")],
	[CONTEXT_MENU__COMMAND_ID.closeLeft, closeSide("left")],
	[CONTEXT_MENU__COMMAND_ID.deleteAllTabs, deleteAllTabs],
	[CONTEXT_MENU__COMMAND_ID.moveTabSplit, (args) => setShared(CONTEXT_MENU__EXTERNAL_KEY.headerAction, {
		kind: "move-tab-split",
		tab: args.id,
		direction: args.direction
	})],
	[CONTEXT_MENU__COMMAND_ID.unsplitToTab, (args) => setShared(CONTEXT_MENU__EXTERNAL_KEY.headerAction, {
		kind: "unsplit-to-tab",
		terminal: args.terminal,
		pane: args.pane
	})],
	[CONTEXT_MENU__COMMAND_ID.closeSplitPanes, closeSplitPanes],
	[CONTEXT_MENU__COMMAND_ID.splitLeft, splitThenSwap("right")],
	[CONTEXT_MENU__COMMAND_ID.splitUp, splitThenSwap("down")],
	[CONTEXT_MENU__COMMAND_ID.copyTerminal, copyId],
	[CONTEXT_MENU__COMMAND_ID.copyPaneId, copyId],
	[CONTEXT_MENU__COMMAND_ID.copyContext, copyContext],
	[CONTEXT_MENU__COMMAND_ID.handoff, terminalDialog(CONTEXT_MENU__HANDOFF_DIALOG_SIZE_PX, "handoff")],
	[CONTEXT_MENU__COMMAND_ID.fork, terminalDialog(CONTEXT_MENU__FORK_DIALOG_SIZE_PX, "fork")],
	[CONTEXT_MENU__COMMAND_ID.selectAll, selectAll],
	[CONTEXT_MENU__COMMAND_ID.clearScreen, writeToTerminal((terminal) => [
		"keys",
		terminal,
		"ctrl+l"
	])],
	[CONTEXT_MENU__COMMAND_ID.resetTerminal, writeToTerminal((terminal) => [
		"send",
		terminal,
		"reset"
	])]
]);
function copyOrPaste(args, { p, command }) {
	const tg = p?.target ?? {};
	if (tg.pane || tg.terminal) run(CONTEXT_MENU__COMMAND_ID.paneFocus, tg.pane ? { pane: tg.pane } : { terminal: tg.terminal });
	run(command, args);
}
function splitPane(args, { p }) {
	const tabId = p?.target?.id;
	if (p?.tab === CONTEXT_MENU__TARGET_KIND.tab && tabId) run(CONTEXT_MENU__COMMAND_ID.tabSelect, { id: tabId });
	focusPane(args);
	run(CONTEXT_MENU__COMMAND_ID.paneSplit, args);
}
function openTerminalInSpace(args, { p, command }) {
	if (p?.tab !== CONTEXT_MENU__TARGET_KIND.space) {
		run(command, args);
		return;
	}
	const tg = p?.target ?? {};
	if (spaces().some((s) => s.id === tg.id)) {
		run(CONTEXT_MENU__COMMAND_ID.spaceSelect, { id: tg.id });
		run(CONTEXT_MENU__COMMAND_ID.terminalOpen, args);
	} else {
		const folder = args?.folder || tg.folder || tg.top || tg.path;
		run(CONTEXT_MENU__COMMAND_ID.spaceNew, worktreeArgs(null, folder, tg.machine));
	}
	run(CONTEXT_MENU__COMMAND_ID.layoutSelect, { ...LAYOUT_CHILD });
}
function openWorktreeDialog(args) {
	const picker = args.action === "open" || args.action === "switch";
	openOverlay({
		mod: "orca-worktree",
		kind: CONTEXT_MENU__OVERLAY_KIND.dialog,
		...picker ? CONTEXT_MENU__WORKTREE_PICKER_DIALOG_SIZE_PX : CONTEXT_MENU__WORKTREE_CONFIRM_DIALOG_SIZE_PX,
		props: args
	});
}
function closeTab(args) {
	const tab = tabsOf(owningSpace(args.id)).find((x) => x.id === args.id);
	if (tab && !confirmCloseTab(tab)) return;
	run(CONTEXT_MENU__COMMAND_ID.tabClose, args);
}
function confirmCloseTab(tab) {
	const tabPanes = panesOfTab(tab.id);
	const label = tabLabel(tab, tabPanes.find((x) => x.program?.agent) ?? tabPanes[0]);
	if (tab.settled && !storageFlag(CONTEXT_MENU__EXTERNAL_KEY.confirmClosePinnedTab, "false")) {
		openConfirmClose({
			kind: CONTEXT_MENU__CONFIRM_KIND.pinned,
			tabId: tab.id,
			tabLabel: label
		}, CONTEXT_MENU__PINNED_CLOSE_DIALOG_SIZE_PX);
		return false;
	}
	const isAgent = tabPanes.some((x) => x.program?.agent || x.status === CONTEXT_MENU__AGENT_STATUS.working || x.status === CONTEXT_MENU__AGENT_STATUS.blocked) || tab.status === CONTEXT_MENU__AGENT_STATUS.working || tab.status === CONTEXT_MENU__AGENT_STATUS.blocked;
	const isRunningCommand = tabPanes.some((x) => x.program && !x.program.shell && !x.program.agent);
	if (storageFlag(CONTEXT_MENU__EXTERNAL_KEY.skipCloseRunningProcess, "true") || !(isAgent || isRunningCommand)) return true;
	openConfirmClose({
		kind: isAgent ? CONTEXT_MENU__CONFIRM_KIND.agent : CONTEXT_MENU__CONFIRM_KIND.command,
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
	[CONTEXT_MENU__COMMAND_ID.terminalCopy, copyOrPaste],
	[CONTEXT_MENU__COMMAND_ID.terminalPaste, copyOrPaste],
	[CONTEXT_MENU__COMMAND_ID.paneSwap, (args) => {
		focusPane(args);
		run(CONTEXT_MENU__COMMAND_ID.paneSwap, {
			direction: args.direction,
			...paneArg(args)
		});
	}],
	[CONTEXT_MENU__COMMAND_ID.paneZoom, (args) => {
		focusPane(args);
		run(CONTEXT_MENU__COMMAND_ID.paneZoom, args);
	}],
	[CONTEXT_MENU__COMMAND_ID.paneSplit, splitPane],
	[CONTEXT_MENU__COMMAND_ID.terminalOpen, openTerminalInSpace],
	[CONTEXT_MENU__COMMAND_ID.worktree, openWorktreeDialog],
	[CONTEXT_MENU__COMMAND_ID.tabClose, closeTab]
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
		const space = p?.tab === CONTEXT_MENU__TARGET_KIND.space ? spaces().find((s) => s.id === tg.id) : void 0;
		const folder = space ? place(space) : tg.folder ?? tg.top ?? null;
		if (p?.tab === CONTEXT_MENU__TARGET_KIND.space && folder && typeof tg.linked !== "boolean") cx.spawn(async (taskCx) => {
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
		return v_flex().when(section(p, list, i), (el) => el.child(div().mx(10).my(5).h(1).bg(t.border))).child(h_flex().id(`${CONTEXT_MENU__COMMAND_ID_PREFIX}${itemIdentity(it[1], it[2])}`).h(p?.tab === CONTEXT_MENU__TARGET_KIND.tab ? 30 : 24).px(10).when(inset, (el) => el.pl(32)).gap(8).rounded(6).items_center().justify_between().line_height("16px").whitespace_nowrap().text_color(rowColor(accent, off, look)).when(current, (el) => el.bg(accent ? `${bad}1a` : t.selected)).on_hover((hovered, cx) => {
			if (hovered && !off && this.at !== i) {
				this.at = i;
				cx.notify();
			}
		}).on_click((_e, cx) => this.choose(i, cx)).when(!inset, (el) => el.child(svg(menuIcon(it, zoomed)).size(14).flex_none().text_color(accent ? bad : t.muted))).child(div().flex_1().min_w(0).truncate().child(it[0])).child(div().pl(16).flex_none().whitespace_nowrap().text_color(t.muted).child(p?.tab === CONTEXT_MENU__TARGET_KIND.tab ? keyHint(shortcut(it[1], it[2])) : shortcut(it[1], it[2]))));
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
			...p?.tab === CONTEXT_MENU__TARGET_KIND.space && p?.multi ? [div().px(10).pt(5).pb(3).text_size(11).font_semibold().text_color(t.muted).child("Workspace")] : [],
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

export { closeRow, Menu as default, isDestructive, keyHint, menuIcon, shortcut, stored };
