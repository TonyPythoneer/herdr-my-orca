import { FULLY_VISIBLE_ITEM_COUNT, viewportHeight } from "../../components/list-viewport.js";
import { AGENT_SETTINGS__LIST_ITEM_HEIGHT_PX } from "../../../config/ui-settings/agent-settings/agent-settings-page-layout.js";

export function listViewportHeight(rowCount: number, expanded = false): number | null {
  return rowCount > FULLY_VISIBLE_ITEM_COUNT || expanded
    ? viewportHeight(FULLY_VISIBLE_ITEM_COUNT + 1, AGENT_SETTINGS__LIST_ITEM_HEIGHT_PX) + 2
    : null;
}
