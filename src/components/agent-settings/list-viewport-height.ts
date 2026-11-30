import { FULL_ROWS, viewportHeight } from "../../primitives/list-viewport.js";
import { AGENT_SETTINGS__LIST_ROW_HEIGHT_PX } from "../../config/ui-settings/agent-settings/agent-settings-page-layout.js";

export function listViewportHeight(rowCount: number, expanded = false): number | null {
  return rowCount > FULL_ROWS || expanded
    ? viewportHeight(FULL_ROWS + 1, AGENT_SETTINGS__LIST_ROW_HEIGHT_PX) + 2
    : null;
}
