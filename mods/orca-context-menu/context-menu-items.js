import { COMMAND, KEY, LABEL, MENU, STATUS } from "./constants.js";
import { closeSideTabs } from "./close-sides.js";
import { closeRows } from "./close-space.js";
import { moveTabRows, worktreeFacts, worktreeRows } from "./context-menu.js";
import { panes, spaces, terminals } from "herdr";

                                          
function place(s) {
	return s?.folder ?? null;
}
function tabsOf(space) {
	return space?.tabs ?? [];
}
function owningSpace(tabId) {
	return spaces().find((s) => tabsOf(s).some((x) => x.id === tabId));
}
function panesOfTab(tabId) {
	return panes().filter((x) => x.tab === tabId);
}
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
			COMMAND.terminalCopy,
			{}
		],
		...term ? [terminalRow("Copy Terminal Buffer", COMMAND.selectAll, term, tg)] : [],
		[
			"Paste",
			COMMAND.terminalPaste,
			{}
		],
		[
			"Quick Commands",
			COMMAND.appPalette,
			{}
		],
		...term ? [
			...isAgent ? [terminalRow("Hand off to agent", COMMAND.handoff, term, tg)] : [],
			terminalRow("Fork Agent Session…", COMMAND.fork, term, tg),
			terminalRow("Copy Context", COMMAND.copyContext, term, tg)
		] : []
	];
}
function paneSplitRows(tg, term, hasSiblings) {
	return [
		[
			"Split Terminal Right",
			COMMAND.paneSplit,
			{
				direction: "right",
				pane: tg.pane
			}
		],
		[
			"Split Terminal Left",
			COMMAND.splitLeft,
			{ pane: tg.pane }
		],
		[
			"Split Terminal Down",
			COMMAND.paneSplit,
			{
				direction: "down",
				pane: tg.pane
			}
		],
		[
			"Split Terminal Up",
			COMMAND.splitUp,
			{ pane: tg.pane }
		],
		...hasSiblings ? [
			[
				"Move to New Tab",
				COMMAND.unsplitToTab,
				{
					pane: tg.pane,
					terminal: term?.address
				}
			],
			[
				"Swap with Left",
				COMMAND.paneSwap,
				{
					pane: tg.pane,
					direction: "left"
				}
			],
			[
				"Swap with Right",
				COMMAND.paneSwap,
				{
					pane: tg.pane,
					direction: "right"
				}
			],
			[
				"Swap with Above",
				COMMAND.paneSwap,
				{
					pane: tg.pane,
					direction: "up"
				}
			],
			[
				"Swap with Below",
				COMMAND.paneSwap,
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
		LABEL.setTitle,
		COMMAND.tabRename,
		{ id: own.tab }
	], ...curTab?.named ? [[
		LABEL.clearPaneTitle,
		COMMAND.tabRename,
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
			COMMAND.terminalRightClick,
			{
				terminal: term.address,
				to: "menu"
			}
		] : [
			"Send right-clicks to pane",
			COMMAND.terminalRightClick,
			{
				terminal: term.address,
				to: "program"
			}
		],
		...parent ? [[
			`Send back to ${parent.name || parent.address}`,
			COMMAND.terminalPark,
			{ terminal: term.address }
		]] : [],
		[
			"Copy Terminal ID",
			COMMAND.copyTerminal,
			{ id: term.address }
		]
	];
}
function paneCloseRows(tg, own, alone, curTab) {
	if (alone && curTab?.settled) return [];
	return alone ? [[
		"Close tab",
		COMMAND.tabClose,
		{ id: own?.tab }
	]] : [[
		"Close Pane",
		COMMAND.paneClose,
		{ pane: tg.pane }
	]];
}
function paneTerminal(tg) {
	const all = terminals();
	const term = all.find((t) => t.address === tg.terminal);
	return {
		term,
		parent: term?.parent ? all.find((t) => t.address === term.parent) : void 0,
		toProgram: term?.labels?.[KEY.rightClickLabel] === "program"
	};
}
function isWorking(x) {
	return x?.status === STATUS.working || x?.status === STATUS.blocked;
}
function paneIsAgent(own, term) {
	return Boolean(own?.program?.agent || isWorking(own) || term?.agent);
}
function paneItems(tg) {
	const { term, parent, toProgram } = paneTerminal(tg);
	const own = panes().find((x) => x.pane === tg.pane);
	const paneCount = own ? panesOfTab(own.tab).length : 0;
	const alone = Boolean(own) && paneCount < 2;
	const curTab = spaces().flatMap(tabsOf).find((t) => t.id === own?.tab);
	return [
		...paneClipboardRows(tg, term, paneIsAgent(own, term)),
		...paneSplitRows(tg, term, Boolean(own) && paneCount > 1),
		[
			own?.zoomed ? "Collapse Pane" : "Expand Pane",
			COMMAND.paneZoom,
			{ pane: tg.pane }
		],
		...paneTitleRows(own, curTab),
		...paneIdentityRows(term, parent, toProgram),
		[
			"Copy Pane ID",
			COMMAND.copyPaneId,
			{ id: tg.pane ?? "" }
		],
		...paneCloseRows(tg, own, alone, curTab),
		...term ? [terminalRow("Clear Screen", COMMAND.clearScreen, term, tg), terminalRow("Reset Terminal", COMMAND.resetTerminal, term, tg)] : []
	];
}
function closeSideRows(owner, tg) {
	return [...closeSideTabs(owner, tg.id, "right").length ? [[
		"Close Tabs to the Right",
		COMMAND.closeRight,
		{ id: tg.id }
	]] : [], ...closeSideTabs(owner, tg.id, "left").length ? [[
		"Close Tabs to the Left",
		COMMAND.closeLeft,
		{ id: tg.id }
	]] : []];
}
function tabItems(tg) {
	const owner = owningSpace(tg.id);
	const several = tabsOf(owner).length > 1;
	const tab = tabsOf(owner).find((x) => x.id === tg.id);
	const mine = panesOfTab(tg.id);
	const pane = (mine.find((x) => x.focused) ?? mine[0])?.pane;
	return [
		...several ? moveTabRows(tg) : [],
		...pane ? [[
			"Split terminal right",
			COMMAND.paneSplit,
			{
				direction: "right",
				pane
			}
		], [
			"Split terminal down",
			COMMAND.paneSplit,
			{
				direction: "down",
				pane
			}
		]] : [],
		tab?.settled ? [
			"Unpin Tab",
			COMMAND.tabUnsettle,
			{ id: tg.id }
		] : [
			"Pin Tab",
			COMMAND.tabSettle,
			{ id: tg.id }
		],
		[
			"Copy Tab ID",
			COMMAND.copyTabId,
			{ id: tg.id }
		],
		[
			"Close",
			COMMAND.tabClose,
			{ id: tg.id }
		],
		...several ? [[
			"Close Others",
			COMMAND.closeOthers,
			{ id: tg.id }
		]] : [],
		...closeSideRows(owner, tg),
		...mine.length > 1 ? [[
			"Close split pane",
			COMMAND.closeSplitPanes,
			{ id: tg.id }
		]] : [],
		[
			LABEL.changeTitle,
			COMMAND.tabRename,
			{ id: tg.id }
		]
	];
}
function worktreeArgs(space, folder, machine) {
	return {
		...space ? { space } : {},
		...folder ? { folder } : {},
		...machine ? { machine } : {}
	};
}
function groupItems(tg) {
	const open = spaces().some((s) => s.id === tg.id);
	const inGroup = (s) => s.id === tg.id || Boolean(tg.path && (s.folder === tg.path || s.folder?.startsWith(tg.path + "/")));
	const groupSpaces = spaces().filter(inGroup);
	const groupIds = (tg.spaces?.length ? tg.spaces : groupSpaces.map((s) => s.id)).filter((id) => spaces().some((s) => s.id === id));
	const openSpace = groupSpaces[0];
	const folder = tg.path ?? (openSpace ? place(openSpace) : null);
	const args = worktreeArgs(open ? tg.id : openSpace?.id, folder, tg.machine);
	return [
		[
			"New worktree",
			COMMAND.worktree,
			{
				...args,
				action: "new"
			}
		],
		[
			"Open worktree",
			COMMAND.worktree,
			{
				...args,
				action: "open"
			}
		],
		[
			"Copy Path",
			COMMAND.copyPath,
			{
				path: folder,
				id: tg.id
			}
		],
		...openSpace ? [[
			"Rename workspace",
			COMMAND.spaceRename,
			{ id: openSpace.id }
		]] : [],
		[
			"Delete all tabs",
			COMMAND.deleteAllTabs,
			{
				ids: tg.spaces ?? [],
				disabled: !unpinnedTabs(tg.spaces ?? []).length
			}
		],
		...closeRows(groupIds),
		...tg.repo && groupIds.length === 0 ? [[
			"Remove Project from Sidebar",
			COMMAND.forgetProject,
			{ repo: tg.repo }
		]] : []
	];
}
function spaceItems(tg, git) {
	const open = spaces().some((s) => s.id === tg.id);
	const { linked, repo } = worktreeFacts(tg, git);
	const folder = tg.top || tg.folder || tg.path || null;
	const args = worktreeArgs(open ? tg.id : null, folder, tg.machine);
	return [
		...open ? [[
			"Update",
			COMMAND.spaceRename,
			{ id: tg.id }
		]] : [],
		[
			"Open in Terminal",
			COMMAND.terminalOpen,
			folder ? { folder } : {}
		],
		[
			"Copy Path",
			COMMAND.copyPath,
			{
				path: folder,
				id: tg.id
			}
		],
		[
			"Copy Worktree Name",
			COMMAND.copyName,
			{
				id: tg.id,
				name: tg.branch ?? null,
				folder
			}
		],
		[
			"Mark " + (tg.unread ? "Read" : "Unread"),
			COMMAND.toggleUnread,
			{ id: tg.id }
		],
		...worktreeRows(args, repo, linked),
		[
			"Delete all tabs",
			COMMAND.deleteAllTabs,
			{
				ids: [tg.id],
				disabled: !unpinnedTabs([tg.id]).length
			}
		],
		...open ? closeRows([tg.id], "Close") : [],
		...!open && tg.repo ? [[
			"Remove Project from Sidebar",
			COMMAND.forgetProject,
			{ repo: tg.repo }
		]] : []
	];
}
function globalItems() {
	return [
		[
			"New space",
			COMMAND.spaceNew,
			{}
		],
		[
			"Keybinds",
			COMMAND.appHelp,
			{}
		],
		[
			"Theme: graphite",
			COMMAND.appTheme,
			{ name: "graphite" }
		],
		[
			"Theme: ink",
			COMMAND.appTheme,
			{ name: "ink" }
		],
		[
			"Theme: moss",
			COMMAND.appTheme,
			{ name: "moss" }
		],
		[
			"Theme: atom one dark",
			COMMAND.appTheme,
			{ name: "atom-one-dark" }
		]
	];
}
function items(p, git) {
	const menu = p ?? {};
	const tg = menu.target ?? {};
	switch (menu.tab) {
		case MENU.pane: return paneItems(tg);
		case MENU.tab: return tabItems(tg);
		case MENU.group: return groupItems(tg);
		case MENU.space: return spaceItems(tg, git);
		default: return globalItems();
	}
}
function unpinnedTabs(ids) {
	const all = spaces();
	const out = [];
	const seen =                 new Set();
	for (const id of toList(ids)) {
		const me = all.find((s) => s.id === id);
		if (!me) continue;
		const sameCheckout = all.filter((s) => s.machine === me.machine && place(s) === place(me));
		for (const t of sameCheckout.flatMap(tabsOf)) {
			if (t.settled || seen.has(t.id)) continue;
			seen.add(t.id);
			out.push(t.id);
		}
	}
	return out;
}
function toList(ids) {
	if (Array.isArray(ids)) return ids;
	return ids == null ? [] : [ids];
}

export { items, owningSpace, panesOfTab, place, tabsOf, unpinnedTabs, worktreeArgs };
