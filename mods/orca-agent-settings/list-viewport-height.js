import { FULL_ROWS, viewportHeight } from "./list-viewport.js";
import { AGENT_SETTINGS__LIST_ROW_HEIGHT_PX } from "./agent-settings-page-layout.js";

                                                        
function listViewportHeight(rowCount, expanded = false) {
	return rowCount > FULL_ROWS || expanded ? viewportHeight(FULL_ROWS + 1, 56) + 2 : null;
}

export { listViewportHeight };
