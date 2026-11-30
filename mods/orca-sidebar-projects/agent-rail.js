import { scrolls, viewportHeight } from "./list-viewport.js";
import { AGENT_LIST_ITEM__LOGO_BUTTON_SIZE_PX, ROW__HEIGHT_PX, SELECTION_INDICATOR__HOVER_HEIGHT_PX, SELECTION_INDICATOR__IDLE_HEIGHT_PX, SELECTION_INDICATOR__SELECTED_HEIGHT_PX, SIDEBAR__WIDTH_PX } from "./sidebar.js";

                                            
function agentListGeometry(selected = false, hovered = false) {
	const idleHeight = hovered ? 20 : 10;
	const height = selected ? 40 : idleHeight;
	return {
		logoButtonLeft: (76 - 46) / 2,
		logoButtonTop: (60 - 46) / 2,
		indicatorLeft: 0,
		indicatorTop: (60 - height) / 2,
		indicatorHeight: height
	};
}
function agentListViewport(count) {
	return {
		height: viewportHeight(count, 60),
		scroll: scrolls(count)
	};
}
function agentListRows(rows) {
	return [...rows.filter((row) => row.installed), ...rows.filter((row) => !row.installed)];
}
function agentListControl(row) {
	return row.installed ? {
		kind: "switch",
		checked: Boolean(row.enabled)
	} : { kind: "install" };
}

export { agentListControl, agentListGeometry, agentListRows, agentListViewport };
