import { PANE__COMMAND_ID } from "./pane-commands.js";
import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { MOD__ORCA_HEADER_ID } from "./mod-ids.js";
import { edgeZone } from "./drop-zone.js";
import { find, layoutTree, scaledWidth, visibleSize, zoomOf } from "./header-layout.js";
import { TAB_DRAG__DROP_STILL_TICK_COUNT, TAB_DRAG__INITIAL_TRACE_TICK_COUNT, TAB_DRAG__LEFT_SIDEBAR_FALLBACK_PX, TAB_DRAG__MOUNT_POLL_LIMIT, TAB_DRAG__POLL_INTERVAL_MS, TAB_DRAG__STATUS_BAR_HEIGHT_PX } from "./tab-drag-policy.js";
import { TAB_BAR__RIGHT_PANEL_DEFAULT_OPEN_PX } from "./tab-bar.js";
import { closeOverlay, openOverlay, panes, run, setShared, shared, spaces, writeTextFile } from "herdr";

                                       
const DROP_KEY = "orca-header.drop";
let dropSeq = 0;
let dropDrag = null;
let pollTimer = null;
function globalWindow() {
	return globalThis.window;
}
function dropTrace(event, detail) {
	const path = `/tmp/drop-${String(Date.now())}-${dropSeq++}-${event}.json`;
	writeTextFile(path, JSON.stringify({
		event,
		detail
	}, null, 1), null).catch(() => {});
}
function currentDrop() {
	return dropDrag;
}
function dragRecord() {
	const s = shared(DROP_KEY);
	return dropDrag ?? (s?.tab ? s : null);
}
function cancelTimer(timer) {
	try {
		timer.cancel();
	} catch {}
}
function stopDropPoll() {
	if (!pollTimer) return;
	cancelTimer(pollTimer);
	pollTimer = null;
}
function setDragRecord(value) {
	dropDrag = value;
	if (!value) stopDropPoll();
	setShared(DROP_KEY, value ?? null);
}
function dropHalf(zone, width, height) {
	if (!zone) return null;
	const halfWidth = Math.round(width / 2);
	const halfHeight = Math.round(height / 2);
	if (zone === "up") return {
		left: 0,
		top: 0,
		width,
		height: halfHeight
	};
	if (zone === "down") return {
		left: 0,
		top: halfHeight,
		width,
		height: height - halfHeight
	};
	if (zone === "left") return {
		left: 0,
		top: 0,
		width: halfWidth,
		height
	};
	return {
		left: halfWidth,
		top: 0,
		width: width - halfWidth,
		height
	};
}
function containsPointer(panel, at) {
	return at.x >= panel.left && at.x <= panel.left + panel.width && at.y >= panel.top && at.y <= panel.top + panel.height;
}
function releasedBelowTabBar(record, at, tabBar) {
	return (record.still ?? 0) >= 20 && at.y > tabBar.y + tabBar.tabBarHeight;
}
function trackPointer(record, at) {
	const moved = !record.lastPos || record.lastPos.x !== at.x || record.lastPos.y !== at.y;
	record.lastPos = {
		x: at.x,
		y: at.y
	};
	record.still = moved ? 0 : (record.still ?? 0) + 1;
}
function pollDrop(cx) {
	const poll = {
		lastZone: null,
		seq: 0
	};
	stopDropPoll();
	pollTimer = cx.timer.every(16, (tickCx) => {
		const record = dropDrag;
		if (!record || !shared("orca-header.drop")) {
			dropDrag = null;
			stopDropPoll();
			return;
		}
		const sharedDrag = shared(DROP_KEY);
		const releasedZone = record.released || sharedDrag?.released;
		if (releasedZone) {
			dropResolve(releasedZone, tickCx);
			return;
		}
		const at = globalWindow()?.mouse_position() ?? null;
		if (!at) return;
		const tabBar = record.tabBar;
		const zone = sampleDrop(record, at, tabBar, poll);
		if (releasedBelowTabBar(record, at, tabBar)) {
			record.still = 0;
			dropResolve(zone, tickCx);
		}
	});
}
function sampleDrop(record, at, tabBar, poll) {
	const panel = {
		left: tabBar.x,
		top: tabBar.y,
		width: tabBar.width,
		height: tabBar.height
	};
	const inside = containsPointer(panel, at);
	const zone = inside ? edgeZone(panel, at, tabBar.tabBarHeight) : null;
	if (poll.seq++ < 8 || zone !== poll.lastZone) dropTrace("poll", {
		at,
		zone,
		inside
	});
	trackPointer(record, at);
	if (zone !== poll.lastZone) {
		poll.lastZone = zone;
		record.zone = zone;
		setShared(DROP_KEY, { ...record });
	}
	return zone;
}
function keepTerminal(args) {
	return run(HERDR__COMMAND_ID.terminalKeep, args);
}
function whenParked(cx, terminal, timeoutEvent, keep) {
	let ticks = 0;
	const timer = cx.timer.every(16, (tickCx) => {
		ticks++;
		const attached = (panes() ?? []).some((p) => p.terminal === terminal);
		if (attached && ticks < 60) return;
		cancelTimer(timer);
		if (attached) dropTrace(timeoutEvent, { terminal });
		else keep(tickCx);
	});
}
function swapWhenMounted(cx, terminal, direction, targetPane) {
	let ticks = 0;
	const timer = cx.timer.every(16, () => {
		ticks++;
		const current = panes() ?? [];
		const mounted = targetPane ? current.some((p) => p.pane === targetPane) : current.some((p) => p.terminal === terminal);
		if (!mounted && ticks < 60) return;
		cancelTimer(timer);
		if (!mounted) return;
		const pane = targetPane ?? current.find((p) => p.terminal === terminal)?.pane;
		if (pane) {
			run(PANE__COMMAND_ID.swap, {
				direction,
				pane
			});
			dropTrace("move-swap", {
				pane,
				direction
			});
		}
	});
}
function sourceTerminal(tabId, allPanes) {
	return allPanes.find((p) => p.tab === tabId && p.focused)?.terminal ?? allPanes.find((p) => p.tab === tabId)?.terminal;
}
function moveTabToSplit(fromTabId, zone, cx, fromTerminalHint) {
	if (((spaces() ?? []).find((s) => s.active)?.tabs ?? []).length <= 1) return;
	const allPanes = panes() ?? [];
	const fromTerminal = fromTerminalHint ?? sourceTerminal(fromTabId, allPanes);
	if (!fromTerminal) return;
	run(HERDR__COMMAND_ID.terminalPark, { terminal: fromTerminal });
	dropTrace("move-park", {
		terminal: fromTerminal,
		fromTab: fromTabId,
		zone
	});
	if (!cx) return;
	const place = zone === "left" || zone === "right" ? "right" : "down";
	whenParked(cx, fromTerminal, "move-park-timeout", (tickCx) => {
		const res = keepTerminal({
			terminal: fromTerminal,
			place
		});
		dropTrace("move-keep", {
			terminal: fromTerminal,
			place,
			res
		});
		if (zone === "left" || zone === "up") swapWhenMounted(tickCx, fromTerminal, zone, res?.pane);
	});
}
function unsplitPaneToTab(terminal, cx, paneId) {
	const allPanes = panes() ?? [];
	const targetTerminal = terminal ?? allPanes.find((p) => p.pane === paneId)?.terminal;
	if (!targetTerminal) return;
	run(HERDR__COMMAND_ID.terminalPark, { terminal: targetTerminal });
	dropTrace("unsplit-park", { terminal: targetTerminal });
	if (!cx) return;
	whenParked(cx, targetTerminal, "unsplit-park-timeout", () => {
		const res = keepTerminal({
			terminal: targetTerminal,
			place: "tab"
		});
		dropTrace("unsplit-keep", {
			terminal: targetTerminal,
			res
		});
	});
}
function dropResolve(zone, cx) {
	dropTrace("resolve", { zone });
	const drag = dropDrag ?? shared("orca-header.drop");
	if (!drag) return;
	const overlay = drag.overlay;
	const fromTabId = drag.tab;
	const fromTerminal = drag.terminal;
	setDragRecord(null);
	if (overlay) closeOverlay(overlay);
	if (!zone || !fromTabId) return;
	moveTabToSplit(fromTabId, zone, cx, fromTerminal);
}
function panelRect(top, tabBarHeight) {
	const vp = globalWindow()?.viewport_size() ?? null;
	if (!vp) return null;
	const root = layoutTree();
	const sidebar = find(root, "left-sidebar");
	const panel = find(root, "right-sidebar");
	const zoom = zoomOf();
	const left = scaledWidth(sidebar, 280, zoom);
	const right = scaledWidth(panel, 350, zoom);
	const status = find(root, "bottom-bar");
	const bottom = visibleSize(status, 24) / zoom;
	return {
		left,
		top,
		width: Math.max(0, vp.width - left - right),
		height: Math.max(0, vp.height - top - bottom),
		tabBarHeight
	};
}
function handOffToDropOverlay(input, cx) {
	const { rect, press, at } = input;
	const record = {
		tab: input.tab,
		terminal: input.terminal,
		pane: input.pane,
		tabBar: {
			x: rect.left,
			y: rect.top,
			width: rect.width,
			height: rect.height,
			tabBarHeight: rect.tabBarHeight
		}
	};
	setDragRecord(record);
	dropTrace("handoff", {
		press,
		at,
		rect
	});
	const bodyTop = rect.top + rect.tabBarHeight;
	const bodyHeight = Math.max(1, rect.height - rect.tabBarHeight);
	record.overlay = openOverlay({
		mod: MOD__ORCA_HEADER_ID,
		kind: "popup",
		frame: "none",
		at: {
			x: rect.left,
			y: bodyTop
		},
		width: rect.width,
		height: bodyHeight,
		props: { drop: true }
	});
	setShared(DROP_KEY, { ...record });
	pollDrop(cx);
}

export { DROP_KEY, currentDrop, dragRecord, dropHalf, dropResolve, dropTrace, globalWindow, handOffToDropOverlay, moveTabToSplit, panelRect, pollDrop, setDragRecord, unsplitPaneToTab };
