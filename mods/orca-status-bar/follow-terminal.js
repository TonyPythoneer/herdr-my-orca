import { BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_POLL_INTERVAL_MS, BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_WAIT_MS } from "./status-bar-settings.js";
import { FOLLOW_STATE_KEY } from "./wt-follow.js";
import { notify, panes, run, setShared, shared, spaces } from "herdr";

                                            
function movedState() {
	return shared("wt-follow.moved") ?? {};
}
async function till(cx, ok, ms = BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_WAIT_MS) {
	for (let i = 0; i < ms / 50; i++) {
		if (ok()) return true;
		await cx.sleep(50);
	}
	return ok();
}
async function ensureTargetSpace(move, known, cx) {
	const existing = known.find((s) => s.checkout?.top === move.to);
	if (existing) return {
		target: existing,
		spareTab: null
	};
	run("space.new", {
		folder: move.to,
		focus: false
	});
	await till(cx, () => (spaces() ?? []).some((s) => s.folder === move.to));
	const target = (spaces() ?? []).find((s) => s.folder === move.to);
	if (!target) return null;
	return {
		target,
		spareTab: (target.tabs ?? [])[0]?.id ?? null
	};
}
function landedTab(move, target) {
	const tab = (panes() ?? []).find((p) => p.terminal === move.terminal)?.tab;
	const space = (spaces() ?? []).find((s) => s.id === target.id);
	return tab && (space?.tabs ?? []).some((t) => t.id === tab) ? tab : null;
}
async function moveTerminalInto(move, target, cx) {
	const source = (spaces() ?? []).find((s) => s.id === move.from.space);
	if (move.from.onlyTerminal && source) run("tab.new", {
		space: source.id,
		folder: source.folder,
		focus: false
	});
	run("space.select", { id: target.id });
	await till(cx, () => (spaces() ?? []).find((s) => s.active)?.id === target.id);
	run("terminal.park", { terminal: move.terminal });
	await till(cx, () => !(panes() ?? []).some((p) => p.terminal === move.terminal));
	run("terminal.keep", {
		terminal: move.terminal,
		place: "tab"
	});
	const landed = () => landedTab(move, target);
	if (landed()) return landed();
	await till(cx, () => Boolean(landed()));
	return landed();
}
function finishMove(move, tabId, spareTab, before) {
	run("tab.rename", {
		id: tabId,
		name: move.from.tabName || move.app
	});
	if (spareTab && spareTab !== tabId) run("tab.close", { id: spareTab });
	setShared(FOLLOW_STATE_KEY, {
		...movedState(),
		[move.terminal]: move.to
	});
	if (!move.from.active && before) run("space.select", { id: before });
	notify({
		title: `${move.app} is in ${move.branch || move.to.split("/").pop()}`,
		body: `Its tab moved to ${move.to}.`,
		level: "success"
	});
}

export { ensureTargetSpace, finishMove, moveTerminalInto, movedState, till };
