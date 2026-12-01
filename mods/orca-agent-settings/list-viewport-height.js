import { FULLY_VISIBLE_ITEM_COUNT, viewportHeight } from "./list-viewport.js";
import { AGENT_SETTINGS__LIST_ITEM_HEIGHT_PX } from "./agent-settings-page-layout.js";

                                                        
function listViewportHeight(rowCount, expanded = false) {
	return rowCount > FULLY_VISIBLE_ITEM_COUNT || expanded ? viewportHeight(FULLY_VISIBLE_ITEM_COUNT + 1, 56) + 2 : null;
}

export { listViewportHeight };
