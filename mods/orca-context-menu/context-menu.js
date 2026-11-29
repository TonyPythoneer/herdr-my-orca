import { COMMAND, LABEL, MENU } from "./constants.js";

                                    
function worktreeFacts(tg, git) {
	const known = typeof tg.linked === "boolean";
	return {
		linked: known ? Boolean(tg.linked) : git === "linked",
		repo: known || git !== null
	};
}
function worktreeRows(args, repo, linked) {
	return [...repo ? [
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
			"Checkout branch",
			COMMAND.worktree,
			{
				...args,
				action: "switch"
			}
		]
	] : [], ...linked ? [[
		"Remove worktree",
		COMMAND.worktree,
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
		COMMAND.moveTabSplit,
		{
			id: tg.id,
			direction
		}
	]);
}
const SPLIT_COMMANDS = [
	COMMAND.paneSplit,
	COMMAND.splitLeft,
	COMMAND.splitUp,
	COMMAND.unsplitToTab
];
function isSplitRow(x) {
	return Boolean(x && SPLIT_COMMANDS.includes(x[1]));
}
const TITLE_BLOCK_COMMANDS = [
	COMMAND.tabRename,
	COMMAND.terminalRightClick,
	COMMAND.terminalPark,
	COMMAND.copyTerminal,
	COMMAND.copyPaneId
];
function isTitleRow(x) {
	return Boolean(x && (x[0] === LABEL.setTitle || TITLE_BLOCK_COMMANDS.includes(x[1])));
}
function paneBreak(it, prev) {
	if (isSplitRow(it) && !isSplitRow(prev)) return true;
	if (it[1] === COMMAND.paneSwap && prev[1] !== COMMAND.paneSwap) return true;
	if (it[1] === COMMAND.paneZoom && prev[1] !== COMMAND.paneZoom) return true;
	if (isTitleRow(it) && !isTitleRow(prev)) return true;
	return it[1] === COMMAND.clearScreen;
}
const TAB_BREAK_COMMANDS = [
	COMMAND.tabSettle,
	COMMAND.tabUnsettle,
	COMMAND.closeSplitPanes
];
function tabBreak(it) {
	return TAB_BREAK_COMMANDS.includes(it[1]) || it[0] === LABEL.changeTitle;
}
const SPACE_BREAK_COMMANDS = [
	COMMAND.terminalOpen,
	COMMAND.toggleUnread,
	COMMAND.forgetProject
];
function spaceBreak(it, prev) {
	if (it[1] === COMMAND.worktree) return prev[1] !== COMMAND.worktree;
	return SPACE_BREAK_COMMANDS.includes(it[1]);
}
const GROUP_BREAK_COMMANDS = [
	COMMAND.copyPath,
	COMMAND.spaceRename,
	COMMAND.forgetProject
];
function groupBreak(it) {
	return GROUP_BREAK_COMMANDS.includes(it[1]);
}
function globalBreak(it, prev) {
	return it[1] === COMMAND.appHelp || it[1] === COMMAND.appTheme && prev[1] !== COMMAND.appTheme;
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
	if (it[1] === COMMAND.deleteAllTabs) return true;
	if (it[1].endsWith(".close") || it[1] === COMMAND.closeGroup) return prev[1] !== COMMAND.deleteAllTabs;
	const menu = p?.tab || MENU.global;
	return Object.hasOwn(BREAK_BY_MENU, menu) ? BREAK_BY_MENU[menu](it, prev) : false;
}

export { BREAK_BY_MENU, globalBreak, groupBreak, moveTabRows, paneBreak, section, spaceBreak, tabBreak, worktreeFacts, worktreeRows };
