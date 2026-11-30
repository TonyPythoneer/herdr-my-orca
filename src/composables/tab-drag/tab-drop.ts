import { PANE__COMMAND_ID } from "../../config/definitions/pane-commands.js";
import { HERDR__COMMAND_ID } from "../../config/definitions/herdr-commands.js";
import { MOD__ORCA_HEADER_ID } from "../../config/definitions/mod-ids.js";
import type { AsyncContext, Task } from "gpui-kit";
import {
  closeOverlay,
  openOverlay,
  panes,
  run,
  shared,
  setShared,
  spaces,
  writeTextFile,
  type PaneInfo,
} from "herdr";
import { edgeZone, type Box, type Zone } from "./drop-zone.js";
import { find, layoutTree, scaledWidth, visibleSize, zoomOf } from "../tab-bar/header-layout.js";
import type { Point } from "../../services/desktop/layout-types.js";
import {
  TAB_DRAG__DROP_STILL_TICK_COUNT,
  TAB_DRAG__INITIAL_TRACE_TICK_COUNT,
  TAB_DRAG__LEFT_SIDEBAR_FALLBACK_PX,
  TAB_DRAG__MOUNT_POLL_LIMIT,
  TAB_DRAG__POLL_INTERVAL_MS,
  TAB_DRAG__STATUS_BAR_HEIGHT_PX,
} from "../../config/system-settings/tab-drag-policy.js";
import { TAB_BAR__RIGHT_PANEL_DEFAULT_OPEN_PX } from "../../config/ui-settings/header/tab-bar.js";

export const DROP_KEY = "orca-header.drop";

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

let dropSeq = 0;
let dropDrag: DropRecord | null = null;
let pollTimer: Task | null = null;

export function globalWindow(): GlobalWindow | undefined {
  const host: { window?: unknown } = globalThis;
  return host.window as GlobalWindow | undefined;
}

export function dropTrace(event: string, detail: unknown): void {
  const path = `/tmp/drop-${String(Date.now())}-${dropSeq++}-${event}.json`;
  writeTextFile(path, JSON.stringify({ event, detail }, null, 1), null).catch(() => {});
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

function containsPointer(panel: Box, at: Point): boolean {
  return (
    at.x >= panel.left &&
    at.x <= panel.left + panel.width &&
    at.y >= panel.top &&
    at.y <= panel.top + panel.height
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
  const poll = { lastZone: null as Zone | null, seq: 0 };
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
  poll: { lastZone: Zone | null; seq: number },
): Zone | null {
  const panel = { left: tabBar.x, top: tabBar.y, width: tabBar.width, height: tabBar.height };
  const inside = containsPointer(panel, at);
  const zone = inside ? edgeZone(panel, at, tabBar.tabBarHeight) : null;
  if (poll.seq++ < TAB_DRAG__INITIAL_TRACE_TICK_COUNT || zone !== poll.lastZone)
    dropTrace("poll", { at, zone, inside });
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
  timeoutEvent: string,
  keep: (tickCx: AsyncContext) => void,
): void {
  let ticks = 0;
  const timer = cx.timer.every(TAB_DRAG__POLL_INTERVAL_MS, (tickCx) => {
    ticks++;
    const attached = (panes() ?? []).some((p) => p.terminal === terminal);
    if (attached && ticks < TAB_DRAG__MOUNT_POLL_LIMIT) return;
    cancelTimer(timer);
    if (attached) dropTrace(timeoutEvent, { terminal });
    else keep(tickCx);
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
      dropTrace("move-swap", { pane, direction });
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
  dropTrace("move-park", { terminal: fromTerminal, fromTab: fromTabId, zone });
  if (!cx) return;
  const place = zone === "left" || zone === "right" ? "right" : "down";
  whenParked(cx, fromTerminal, "move-park-timeout", (tickCx) => {
    const res = keepTerminal({ terminal: fromTerminal, place });
    dropTrace("move-keep", { terminal: fromTerminal, place, res });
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
  dropTrace("unsplit-park", { terminal: targetTerminal });
  if (!cx) return;
  whenParked(cx, targetTerminal, "unsplit-park-timeout", () => {
    const res = keepTerminal({ terminal: targetTerminal, place: "tab" });
    dropTrace("unsplit-keep", { terminal: targetTerminal, res });
  });
}

export function dropResolve(zone: Zone | null | undefined, cx: AsyncContext | undefined): void {
  dropTrace("resolve", { zone });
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

export function panelRect(
  top: number,
  tabBarHeight: number,
): (Box & { tabBarHeight: number }) | null {
  const vp = globalWindow()?.viewport_size() ?? null;
  if (!vp) return null;
  const root = layoutTree();
  const sidebar = find(root, "left-sidebar");
  const panel = find(root, "right-sidebar");
  const zoom = zoomOf();
  const left = scaledWidth(sidebar, TAB_DRAG__LEFT_SIDEBAR_FALLBACK_PX, zoom);
  const right = scaledWidth(panel, TAB_BAR__RIGHT_PANEL_DEFAULT_OPEN_PX, zoom);
  const status = find(root, "bottom-bar");
  const bottom = visibleSize(status, TAB_DRAG__STATUS_BAR_HEIGHT_PX) / zoom;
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
    press: Point;
    at: Point;
    tab?: string | null;
    terminal?: string | null;
    pane?: string | null;
  },
  cx: AsyncContext,
): void {
  const { rect, press, at } = input;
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
  dropTrace("handoff", { press, at, rect });
  const bodyTop = rect.top + rect.tabBarHeight;
  const bodyHeight = Math.max(1, rect.height - rect.tabBarHeight);
  record.overlay = openOverlay({
    mod: MOD__ORCA_HEADER_ID,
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
