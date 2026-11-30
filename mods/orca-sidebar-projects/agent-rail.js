import { scrolls, viewportHeight } from "./list-viewport.js";
import { AVATAR__SIZE_PX, ROW__HEIGHT_PX, SELECTION_INDICATOR__HOVER_HEIGHT_PX, SELECTION_INDICATOR__IDLE_HEIGHT_PX, SELECTION_INDICATOR__SELECTED_HEIGHT_PX, SIDEBAR__WIDTH_PX } from "./sidebar.js";

                                            
function railGeometry(selected = false, hovered = false) {
	const idleHeight = hovered ? 20 : 10;
	const height = selected ? 40 : idleHeight;
	return {
		avatarLeft: (76 - 46) / 2,
		avatarTop: (60 - 46) / 2,
		indicatorLeft: 0,
		indicatorTop: (60 - height) / 2,
		indicatorHeight: height
	};
}
function railViewport(count) {
	return {
		height: viewportHeight(count, 60),
		scroll: scrolls(count)
	};
}
function railRows(rows) {
	return [...rows.filter((row) => row.installed), ...rows.filter((row) => !row.installed)];
}
function railControl(row) {
	return row.installed ? {
		kind: "switch",
		checked: Boolean(row.enabled)
	} : { kind: "install" };
}

export { railControl, railGeometry, railRows, railViewport };
