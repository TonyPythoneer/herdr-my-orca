import { CONTEXT_MENU__COMMAND_ID, CONTEXT_MENU__EXTERNAL_KEY } from "./../../config/ui-settings/context-menu.js";
import { CONTEXT_MENU__COPIED_CONTEXT_LINE_COUNT, CONTEXT_MENU__TERMINAL_BUFFER_LINE_COUNT } from "./../../config/system-settings/context-menu-policy.js";
import { buildBoundedSessionTranscript } from "./../agent-handoff/transcript.js";
import { hc, panes, run, spaces, terminals } from "herdr";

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
function closeSplitPanes(tabId) {
	const own = panes().filter((pane) => pane.tab === tabId);
	const keep = own.find((pane) => pane.focused) ?? own[0];
	for (const pane of own) if (pane !== keep) run(CONTEXT_MENU__COMMAND_ID.paneClose, { pane: pane.pane });
}
function splitThenSwap(direction, pane) {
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
async function copyContext(terminal) {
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
function splitPane(tabId, pane, args) {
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

export { closeSplitPanes, copyContext, focusPane, paneMenuFacts, readTerminalBuffer, runPaneCommand, splitPane, splitThenSwap, swapPane, writeTerminalInput, zoomPane };
