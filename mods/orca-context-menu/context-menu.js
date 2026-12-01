import { CONTEXT_MENU__ACTION_LABEL, CONTEXT_MENU__COMMAND_ID, CONTEXT_MENU__TARGET_KIND } from "./constants.js";

                                              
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
const ITEM_VARIANTS =                 new Map([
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

export { BREAK_BY_MENU, globalBreak, groupBreak, itemIdentity, moveTabRows, paneBreak, section, spaceBreak, tabBreak, worktreeRows };
