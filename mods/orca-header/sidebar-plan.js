import { TAB_BAR__SIDEBAR_DEFAULT_OPEN_PX, TAB_BAR__STEPPED_MOTION_BASE_MS, TAB_BAR__STEPPED_MOTION_DISTANCE_MS, TAB_BAR__STEPPED_MOTION_DISTANCE_WEIGHT, TAB_BAR__STEPPED_MOTION_TAIL_MS } from "./tab-bar.js";

                                                     
const layoutSidebarEase = (() => {
	const [x1, y1, x2, y2] = [
		.32,
		.72,
		0,
		1
	];
	const bx = (t) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
	const by = (t) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
	return (x) => {
		let lo = 0;
		let hi = 1;
		let t = x;
		for (let i = 0; i < 24; i++) {
			if (bx(t) < x) lo = t;
			else hi = t;
			t = (lo + hi) / 2;
		}
		return by(t);
	};
})();
function sidebarMotionMs(distance) {
	return (320 + 120 * distance) * (TAB_BAR__STEPPED_MOTION_DISTANCE_WEIGHT + TAB_BAR__STEPPED_MOTION_DISTANCE_WEIGHT * distance) + 60;
}
function sidebarPlan(controller, node) {
	const hidden = Boolean(node?.hidden);
	const open = controller.openPx > 0 ? controller.openPx : 259;
	if (controller.busy) return {
		open,
		target: controller.goal === 1 ? 0 : 1,
		from: controller.p
	};
	return {
		open,
		target: hidden ? 1 : 0,
		from: hidden ? 0 : Math.min(1, (node?.size?.px ?? open) / open)
	};
}
function settingsFrom(sidebar, restore) {
	return sidebar?.hidden ? 1 : sidebar?.size?.px ?? restore;
}
function settingsStabilized(resize, sidebar, from) {
	if (resize === 0 && sidebar?.hidden) return true;
	return !sidebar?.hidden && from === resize;
}

export { layoutSidebarEase, settingsFrom, settingsStabilized, sidebarMotionMs, sidebarPlan };
