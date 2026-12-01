import { PANE_HEADER__ACTION_SHARED_KEY, PANE_HEADER__DRAG_POLL_INTERVAL_MS, PANE_HEADER__DRAG_SHARED_KEY, PANE_HEADER__UNSPLIT_TO_TAB_ACTION_KIND } from "./pane-header-policy.js";
import { PANE_HEADER__DRAG_START_DISTANCE_PX, PANE_HEADER__DRAG_STILL_TICK_COUNT, PANE_HEADER__TAB_BAR_HEIGHT_PX } from "./pane-header.js";
import { setShared, settings } from "herdr";

                                           
const pointerAt = (defaultPoint = null) => typeof window === "undefined" ? defaultPoint : Reflect.apply(Reflect.get(window, "mouse_position"), window, []);
const tabBarBottom = () => 48 * Number(settings().zoom || 1);
function cancelQuietly(timer) {
	try {
		timer.cancel();
	} catch {}
}
var PaneDrag = class {
	dragStart = null;
	isDragging = false;
	pollTimer = null;
	lastPos = null;
	still = 0;
	reset() {
		this.dragStart = null;
		this.isDragging = false;
		this.pollTimer = null;
		this.lastPos = null;
		this.still = 0;
	}
	start(pos, pane, terminal, cx) {
		this.dragStart = {
			x: pos.x,
			y: pos.y,
			pane,
			terminal,
			time: Date.now()
		};
		this.isDragging = false;
		this.still = 0;
		this.lastPos = {
			x: pos.x,
			y: pos.y
		};
		this.stopPolling();
		this.pollTimer = cx.timer.every(16, (tickCx) => this.poll(tickCx));
	}
	stopPolling() {
		if (!this.pollTimer) return;
		cancelQuietly(this.pollTimer);
		this.pollTimer = null;
	}
	abandon() {
		this.dragStart = null;
		this.stopPolling();
	}
	cancel() {
		this.abandon();
		this.reset();
		setShared(PANE_HEADER__DRAG_SHARED_KEY, null);
	}
	poll(cx) {
		if (!this.dragStart) {
			this.stopPolling();
			return;
		}
		const at = pointerAt();
		if (!at) return;
		const dist = Math.hypot(at.x - this.dragStart.x, at.y - this.dragStart.y);
		if (!this.isDragging && dist >= 8) this.isDragging = true;
		if (!this.isDragging) return;
		setShared(PANE_HEADER__DRAG_SHARED_KEY, {
			active: true,
			pane: this.dragStart.pane,
			terminal: this.dragStart.terminal,
			x: at.x,
			y: at.y,
			inTabBar: at.y <= tabBarBottom()
		});
		const moved = !this.lastPos || this.lastPos.x !== at.x || this.lastPos.y !== at.y;
		this.lastPos = {
			x: at.x,
			y: at.y
		};
		this.still = moved ? 0 : (this.still ?? 0) + 1;
		if (this.still >= 15) this.finish(at, cx);
	}
	finish(at, cx) {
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
				dropX: at.x
			});
			cx.notify();
		}
	}
	end(pos, cx) {
		if (!this.dragStart) return false;
		const wasDragging = this.isDragging;
		this.finish(pointerAt(pos) ?? pos, cx);
		return !wasDragging;
	}
};

export { PaneDrag };
