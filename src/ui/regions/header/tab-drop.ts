import { BOTTOM_STATUS_BAR__HEIGHT_PX } from "../../../config/ui-settings/bottom-status-bar-layout.js";
import { PANE__COMMAND_ID } from "../../../config/definitions/pane-commands.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import { MOD__HEADER_ID } from "../../../config/definitions/mod-ids.js";
import { LAYOUT__RIGHT_SIDEBAR_ID } from "../../../config/definitions/layout-ids.js";
import type { AsyncContext, Task } from "gpui-kit";
import { closeOverlay, panes, shared, setShared, spaces, type PaneInfo } from "herdr";
import { openOverlay, run } from "../../../apis/native/herdr/core-routing.js";
import { edgeZone, type Box, type Zone } from "./drop-zone.js";
import { find, layoutTree, scaledWidth, visibleSize, zoomOf } from "./header-layout.js";
import type { Point } from "../../../models/layout.js";
import {
  TAB_DRAG__DROP_STILL_TICK_COUNT,
  TAB_DRAG__LEFT_SIDEBAR_DEFAULT_WIDTH_PX,
  TAB_DRAG__MOUNT_POLL_LIMIT,
  TAB_DRAG__POLL_INTERVAL_MS,
} from "../../../config/system-settings/tab-drag-policy.js";
import { TAB_BAR__RIGHT_SIDEBAR_DEFAULT_OPEN_PX } from "../../../config/ui-settings/header/tab-bar.js";

export const DROP_KEY = `${MOD__HEADER_ID}.drop`;

export type DropTabBar = {
  x: number;
  y: number;
  width: number;
  height: number;
  tabBarHeight: number;
};

export type DropRecord = {
  tab?: string | null;
  terminal?: string | null;
  pane?: string | null;
  tabBar?: DropTabBar;
  overlay?: string;
  zone?: Zone | null;
  released?: Zone;
  still?: number;
  lastPos?: Point;
};

export type GlobalWindow = {
  viewport_size(): { width: number; height: number };
  mouse_position(): Point;
};

let dropDrag: DropRecord | null = null;
let pollTimer: Task | null = null;

export function globalWindow(): GlobalWindow | undefined {
  const host: { window?: unknown } = globalThis;
  return host.window as GlobalWindow | undefined;
}

export function currentDrop(): DropRecord | null {
  return dropDrag;
}

export function dragRecord(): DropRecord | null {
  const s = shared(DROP_KEY) as DropRecord | undefined;
  return dropDrag ?? (s?.tab ? s : null);
}

function cancelTimer(timer: Task): void {
  try {
    timer.cancel();
  } catch {}
}

function stopDropPoll(): void {
  if (!pollTimer) return;
  cancelTimer(pollTimer);
  pollTimer = null;
}

export function setDragRecord(value: DropRecord | null): void {
  dropDrag = value;
  if (!value) stopDropPoll();
  setShared(DROP_KEY, value ?? null);
}

export function dropHalf(
  zone: Zone | null | undefined,
  width: number,
  height: number,
): { left: number; top: number; width: number; height: number } | null {
  if (!zone) return null;
  const halfWidth = Math.round(width / 2);
  const halfHeight = Math.round(height / 2);
  if (zone === "up") return { left: 0, top: 0, width, height: halfHeight };
  if (zone === "down") return { left: 0, top: halfHeight, width, height: height - halfHeight };
  if (zone === "left") return { left: 0, top: 0, width: halfWidth, height };
  return { left: halfWidth, top: 0, width: width - halfWidth, height };
}

function containsPointer(tabBarBox: Box, at: Point): boolean {
  return (
    at.x >= tabBarBox.left &&
    at.x <= tabBarBox.left + tabBarBox.width &&
    at.y >= tabBarBox.top &&
    at.y <= tabBarBox.top + tabBarBox.height
  );
}

function releasedBelowTabBar(record: DropRecord, at: Point, tabBar: DropTabBar): boolean {
  return (
    (record.still ?? 0) >= TAB_DRAG__DROP_STILL_TICK_COUNT && at.y > tabBar.y + tabBar.tabBarHeight
  );
}

function trackPointer(record: DropRecord, at: Point): void {
  const moved = !record.lastPos || record.lastPos.x !== at.x || record.lastPos.y !== at.y;
  record.lastPos = { x: at.x, y: at.y };
  record.still = moved ? 0 : (record.still ?? 0) + 1;
}

export function pollDrop(cx: AsyncContext): void {
  const poll = { lastZone: null as Zone | null };
  stopDropPoll();
  pollTimer = cx.timer.every(TAB_DRAG__POLL_INTERVAL_MS, (tickCx) => {
    const record = dropDrag;
    if (!record || !shared(DROP_KEY)) {
      dropDrag = null;
      stopDropPoll();
      return;
    }
    const sharedDrag = shared(DROP_KEY) as DropRecord | undefined;
    const releasedZone = record.released || sharedDrag?.released;
    if (releasedZone) {
      dropResolve(releasedZone, tickCx);
      return;
    }
    const at = globalWindow()?.mouse_position() ?? null;
    if (!at) return;
    const tabBar = record.tabBar as DropTabBar;
    const zone = sampleDrop(record, at, tabBar, poll);
    if (releasedBelowTabBar(record, at, tabBar)) {
      record.still = 0;
      dropResolve(zone, tickCx);
    }
  });
}

function sampleDrop(
  record: DropRecord,
  at: Point,
  tabBar: DropTabBar,
  poll: { lastZone: Zone | null },
): Zone | null {
  const tabBarBox = { left: tabBar.x, top: tabBar.y, width: tabBar.width, height: tabBar.height };
  const inside = containsPointer(tabBarBox, at);
  const zone = inside ? edgeZone(tabBarBox, at, tabBar.tabBarHeight) : null;
  trackPointer(record, at);
  if (zone !== poll.lastZone) {
    poll.lastZone = zone;
    record.zone = zone;
    setShared(DROP_KEY, { ...record });
  }
  return zone;
}

function keepTerminal(args: { terminal: string; place?: string }): { pane?: string } | null {
  return run(HERDR__COMMAND_ID.terminalKeep, args);
}

function whenParked(
  cx: AsyncContext,
  terminal: string,
  keep: (tickCx: AsyncContext) => void,
): void {
  let ticks = 0;
  const timer = cx.timer.every(TAB_DRAG__POLL_INTERVAL_MS, (tickCx) => {
    ticks++;
    const attached = (panes() ?? []).some((p) => p.terminal === terminal);
    if (attached && ticks < TAB_DRAG__MOUNT_POLL_LIMIT) return;
    cancelTimer(timer);
    if (!attached) keep(tickCx);
  });
}

function swapWhenMounted(
  cx: AsyncContext,
  terminal: string,
  direction: Zone,
  targetPane: string | null | undefined,
): void {
  let ticks = 0;
  const timer = cx.timer.every(TAB_DRAG__POLL_INTERVAL_MS, () => {
    ticks++;
    const current = panes() ?? [];
    const mounted = targetPane
      ? current.some((p) => p.pane === targetPane)
      : current.some((p) => p.terminal === terminal);
    if (!mounted && ticks < TAB_DRAG__MOUNT_POLL_LIMIT) return;
    cancelTimer(timer);
    if (!mounted) return;
    const pane = targetPane ?? current.find((p) => p.terminal === terminal)?.pane;
    if (pane) {
      run(PANE__COMMAND_ID.swap, { direction, pane });
    }
  });
}

function sourceTerminal(tabId: string, allPanes: PaneInfo[]): string | null | undefined {
  return (
    allPanes.find((p) => p.tab === tabId && p.focused)?.terminal ??
    allPanes.find((p) => p.tab === tabId)?.terminal
  );
}

export function moveTabToSplit(
  fromTabId: string,
  zone: Zone,
  cx: AsyncContext | undefined,
  fromTerminalHint: string | null | undefined,
): void {
  const space = (spaces() ?? []).find((s) => s.active);
  const shown = space?.tabs ?? [];
  if (shown.length <= 1) return;
  const allPanes = panes() ?? [];
  const fromTerminal = fromTerminalHint ?? sourceTerminal(fromTabId, allPanes);
  if (!fromTerminal) return;
  run(HERDR__COMMAND_ID.terminalPark, { terminal: fromTerminal });
  if (!cx) return;
  const place = zone === "left" || zone === "right" ? "right" : "down";
  whenParked(cx, fromTerminal, (tickCx) => {
    const res = keepTerminal({ terminal: fromTerminal, place });
    if (zone === "left" || zone === "up") swapWhenMounted(tickCx, fromTerminal, zone, res?.pane);
  });
}

export function unsplitPaneToTab(
  terminal: string | null | undefined,
  cx: AsyncContext | undefined,
  paneId: string | null | undefined,
): void {
  const allPanes = panes() ?? [];
  const targetTerminal = terminal ?? allPanes.find((p) => p.pane === paneId)?.terminal;
  if (!targetTerminal) return;
  run(HERDR__COMMAND_ID.terminalPark, { terminal: targetTerminal });
  if (!cx) return;
  whenParked(cx, targetTerminal, () => {
    keepTerminal({ terminal: targetTerminal, place: "tab" });
  });
}

export function dropResolve(zone: Zone | null | undefined, cx: AsyncContext | undefined): void {
  const drag = dropDrag ?? (shared(DROP_KEY) as DropRecord | undefined);
  if (!drag) return;
  const overlay = drag.overlay;
  const fromTabId = drag.tab;
  const fromTerminal = drag.terminal;
  setDragRecord(null);
  if (overlay) closeOverlay(overlay);
  if (!zone || !fromTabId) return;
  moveTabToSplit(fromTabId, zone, cx, fromTerminal);
}

export function rightSidebarRect(
  top: number,
  tabBarHeight: number,
): (Box & { tabBarHeight: number }) | null {
  const vp = globalWindow()?.viewport_size() ?? null;
  if (!vp) return null;
  const root = layoutTree();
  const sidebar = find(root, "left-sidebar");
  const rightSidebar = find(root, LAYOUT__RIGHT_SIDEBAR_ID);
  const zoom = zoomOf();
  const left = scaledWidth(sidebar, TAB_DRAG__LEFT_SIDEBAR_DEFAULT_WIDTH_PX, zoom);
  const right = scaledWidth(rightSidebar, TAB_BAR__RIGHT_SIDEBAR_DEFAULT_OPEN_PX, zoom);
  const status = find(root, "bottom-bar");
  const bottom = visibleSize(status, BOTTOM_STATUS_BAR__HEIGHT_PX) / zoom;
  return {
    left,
    top,
    width: Math.max(0, vp.width - left - right),
    height: Math.max(0, vp.height - top - bottom),
    tabBarHeight,
  };
}

export function handOffToDropOverlay(
  input: {
    rect: Box & { tabBarHeight: number };
    tab?: string | null;
    terminal?: string | null;
    pane?: string | null;
  },
  cx: AsyncContext,
): void {
  const { rect } = input;
  const record: DropRecord = {
    tab: input.tab,
    terminal: input.terminal,
    pane: input.pane,
    tabBar: {
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height,
      tabBarHeight: rect.tabBarHeight,
    },
  };
  setDragRecord(record);
  const bodyTop = rect.top + rect.tabBarHeight;
  const bodyHeight = Math.max(1, rect.height - rect.tabBarHeight);
  record.overlay = openOverlay({
    mod: MOD__HEADER_ID,
    kind: "popup",
    frame: "none",
    at: { x: rect.left, y: bodyTop },
    width: rect.width,
    height: bodyHeight,
    props: { drop: true },
  });
  setShared(DROP_KEY, { ...record });
  pollDrop(cx);
}
