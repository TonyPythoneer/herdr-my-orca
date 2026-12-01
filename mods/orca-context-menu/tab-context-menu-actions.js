import { CONTEXT_MENU__AGENT_CLOSE_DIALOG_SIZE_PX, CONTEXT_MENU__AGENT_STATUS, CONTEXT_MENU__COMMAND_CLOSE_DIALOG_SIZE_PX, CONTEXT_MENU__COMMAND_ID, CONTEXT_MENU__CONFIRM_KIND, CONTEXT_MENU__EXTERNAL_KEY, CONTEXT_MENU__PINNED_CLOSE_DIALOG_SIZE_PX } from "./constants.js";
import { panes, run, setShared, spaces } from "herdr";

                                                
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
	const seen =                 new Set();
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
function closeTab(tab, paneList, label, tabId) {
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

export { closeOthersTabIds, closeTab, deleteTabsConfirmation, moveTabToSplit, owningSpace, panesOfTab, tabMenuFacts, tabsOf, unpinnedTabs, unsplitToTab };
