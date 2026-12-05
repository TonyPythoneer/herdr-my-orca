import { PANE__COMMAND_ID } from "../../config/definitions/pane-commands.js";
import { MOD__HEADER_ID } from "../../config/definitions/mod-ids.js";
import { openOverlay, run } from "../../apis/native/herdr/core-routing.js";
import {
  TAB_BAR__CLOSE_DIALOG_HEIGHT_PX,
  TAB_BAR__CLOSE_DIALOG_WIDTH_PX,
} from "../../config/ui-settings/header/tab-bar.js";

export const PINNED_TAB_CLOSE_CONFIRMATION_KEY = "orca.confirmClosePinnedTab";

export function requestTabClose(tab: { id: string; settled?: boolean }, label: string): void {
  if (!tab.settled) {
    run(PANE__COMMAND_ID.closeTab, { id: tab.id });
    return;
  }
  let skipConfirmation = false;
  try {
    skipConfirmation = localStorage.getItem(PINNED_TAB_CLOSE_CONFIRMATION_KEY) === "false";
  } catch {}
  if (skipConfirmation) {
    run(PANE__COMMAND_ID.closeTab, { id: tab.id });
    return;
  }
  openOverlay({
    mod: MOD__HEADER_ID,
    kind: "dialog",
    modal: true,
    width: TAB_BAR__CLOSE_DIALOG_WIDTH_PX,
    height: TAB_BAR__CLOSE_DIALOG_HEIGHT_PX,
    props: { confirmClose: { kind: "pinned", tabId: tab.id, tabLabel: label } },
  });
}
