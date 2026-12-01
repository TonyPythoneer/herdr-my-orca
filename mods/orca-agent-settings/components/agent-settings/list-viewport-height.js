import { FULLY_VISIBLE_ITEM_COUNT, viewportHeight } from "./../../primitives/list-viewport.js";

function listViewportHeight(rowCount, expanded = false) {
	return rowCount > FULLY_VISIBLE_ITEM_COUNT || expanded ? viewportHeight(FULLY_VISIBLE_ITEM_COUNT + 1, 56) + 2 : null;
}

export { listViewportHeight };
