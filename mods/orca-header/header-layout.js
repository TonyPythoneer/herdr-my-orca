import { TAB_BAR__SIDEBAR_TOGGLE_LEFT_FULLSCREEN_PX, TAB_BAR__SIDEBAR_TOGGLE_LEFT_MACOS_PX, TAB_BAR__SIDEBAR_TOGGLE_LEFT_NON_MACOS_PX } from "./tab-bar.js";
import { layout, settings } from "herdr";

                                           
function layoutTree() {
	return layout();
}
function find(node, id) {
	if (node && node.id === id) return node;
	for (const child of node?.children ?? []) {
		const found = find(child, id);
		if (found) return found;
	}
	return null;
}
function scaledWidth(node, defaultPx, zoom) {
	return node?.hidden ? 0 : (node?.size?.px ?? defaultPx) / zoom;
}
function visibleSize(node, defaultPx) {
	return node?.hidden ? 0 : node?.size?.px ?? defaultPx;
}
function toggleLeft(w, leftPad = 0) {
	if (w.platform && w.platform !== "macos") return 6;
	return (w.fullscreen ? 8 : 75) - leftPad;
}
function zoomOf() {
	return settings()?.zoom || 1;
}

export { find, layoutTree, scaledWidth, toggleLeft, visibleSize, zoomOf };
