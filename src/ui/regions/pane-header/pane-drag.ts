import { setShared, settings } from "herdr";
import type { AsyncContext, Context, Point, Task } from "gpui-kit";
import {
  PANE_HEADER__ACTION_SHARED_KEY,
  PANE_HEADER__DRAG_POLL_INTERVAL_MS,
  PANE_HEADER__DRAG_SHARED_KEY,
  PANE_HEADER__UNSPLIT_TO_TAB_ACTION_KIND,
} from "../../../config/system-settings/pane-header-policy.js";
import {
  PANE_HEADER__DRAG_START_DISTANCE_PX,
  PANE_HEADER__DRAG_STILL_TICK_COUNT,
  PANE_HEADER__TAB_BAR_HEIGHT_PX,
} from "../../../config/ui-settings/pane-header.js";

type DragStart = { x: number; y: number; pane: string; terminal: string | null; time: number };

const pointerAt = (defaultPoint: Point | null = null): Point | null =>
  typeof window === "undefined"
    ? defaultPoint
    : Reflect.apply(Reflect.get(window, "mouse_position"), window, []);

const tabBarBottom = (): number => PANE_HEADER__TAB_BAR_HEIGHT_PX * Number(settings().zoom || 1);

function cancelQuietly(timer: Task): void {
  try {
    timer.cancel();
  } catch {}
}

export class PaneDrag {
  dragStart: DragStart | null = null;
  isDragging = false;
  pollTimer: Task | null = null;
  lastPos: Point | null = null;
  still = 0;

  reset(): void {
    this.dragStart = null;
    this.isDragging = false;
    this.pollTimer = null;
    this.lastPos = null;
    this.still = 0;
  }

  start(pos: Point, pane: string, terminal: string | null, cx: AsyncContext): void {
    this.dragStart = { x: pos.x, y: pos.y, pane, terminal, time: Date.now() };
    this.isDragging = false;
    this.still = 0;
    this.lastPos = { x: pos.x, y: pos.y };
    this.stopPolling();
    this.pollTimer = cx.timer.every(PANE_HEADER__DRAG_POLL_INTERVAL_MS, (tickCx) =>
      this.poll(tickCx),
    );
  }

  stopPolling(): void {
    if (!this.pollTimer) return;
    cancelQuietly(this.pollTimer);
    this.pollTimer = null;
  }

  abandon(): void {
    this.dragStart = null;
    this.stopPolling();
  }

  cancel(): void {
    this.abandon();
    this.reset();
    setShared(PANE_HEADER__DRAG_SHARED_KEY, null);
  }

  poll(cx: Context): void {
    if (!this.dragStart) {
      this.stopPolling();
      return;
    }
    const at = pointerAt();
    if (!at) return;
    const dist = Math.hypot(at.x - this.dragStart.x, at.y - this.dragStart.y);
    if (!this.isDragging && dist >= PANE_HEADER__DRAG_START_DISTANCE_PX) this.isDragging = true;
    if (!this.isDragging) return;

    setShared(PANE_HEADER__DRAG_SHARED_KEY, {
      active: true,
      pane: this.dragStart.pane,
      terminal: this.dragStart.terminal,
      x: at.x,
      y: at.y,
      inTabBar: at.y <= tabBarBottom(),
    });

    const moved = !this.lastPos || this.lastPos.x !== at.x || this.lastPos.y !== at.y;
    this.lastPos = { x: at.x, y: at.y };
    this.still = moved ? 0 : (this.still ?? 0) + 1;

    if (this.still >= PANE_HEADER__DRAG_STILL_TICK_COUNT) this.finish(at, cx);
  }

  finish(at: Point, cx: Context): void {
    const drag = this.dragStart;
    this.dragStart = null;
    this.isDragging = false;
    this.still = 0;
    this.lastPos = null;
    this.stopPolling();
    setShared(PANE_HEADER__DRAG_SHARED_KEY, null);

    if (!drag) return;

    if (at.y <= tabBarBottom()) {
      setShared(PANE_HEADER__ACTION_SHARED_KEY, {
        kind: PANE_HEADER__UNSPLIT_TO_TAB_ACTION_KIND,
        terminal: drag.terminal,
        pane: drag.pane,
        dropX: at.x,
      });
      cx.notify();
    }
  }

  end(pos: Point, cx: Context): boolean {
    if (!this.dragStart) return false;
    const wasDragging = this.isDragging;
    this.finish(pointerAt(pos) ?? pos, cx);
    return !wasDragging;
  }
}
