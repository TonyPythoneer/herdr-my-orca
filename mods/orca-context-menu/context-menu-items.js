import { CONTEXT_MENU__ACTION_LABEL, CONTEXT_MENU__AGENT_STATUS, CONTEXT_MENU__COMMAND_ID, CONTEXT_MENU__EXTERNAL_KEY, CONTEXT_MENU__TARGET_KIND } from "./constants.js";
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
function paneTerminal(tg) {
	const all = terminals();
	const term = all.find((t) => t.address === tg.terminal);
	return {
		term,
		parent: term?.parent ? all.find((t) => t.address === term.parent) : void 0,
		toProgram: term?.labels?.[CONTEXT_MENU__EXTERNAL_KEY.rightClickLabel] === "program"
	};
}
function isWorking(x) {
	return x?.status === CONTEXT_MENU__AGENT_STATUS.working || x?.status === CONTEXT_MENU__AGENT_STATUS.blocked;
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
			CONTEXT_MENU__COMMAND_ID.paneZoom,
			{ pane: tg.pane }
		],
		...paneTitleRows(own, curTab),
		...paneIdentityRows(term, parent, toProgram),
		[
			"Copy Pane ID",
			CONTEXT_MENU__COMMAND_ID.copyPaneId,
			{ id: tg.pane ?? "" }
		],
		...paneCloseRows(tg, own, alone, curTab),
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
	const owner = owningSpace(tg.id);
	const several = tabsOf(owner).length > 1;
	const tab = tabsOf(owner).find((x) => x.id === tg.id);
	const mine = panesOfTab(tg.id);
	const pane = (mine.find((x) => x.focused) ?? mine[0])?.pane;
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
	const open = spaces().some((s) => s.id === tg.id);
	const { linked, repo } = worktreeFacts(tg, git);
	const folder = tg.top || tg.folder || tg.path || null;
	const args = worktreeArgs(open ? tg.id : null, folder, tg.machine);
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
