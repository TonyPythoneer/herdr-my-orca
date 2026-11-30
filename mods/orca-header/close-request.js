import { MOD__ORCA_HEADER_ID } from "./mod-ids.js";
import { TAB_BAR__CLOSE_DIALOG_HEIGHT_PX, TAB_BAR__CLOSE_DIALOG_WIDTH_PX } from "./tab-bar.js";
import { openOverlay, run } from "herdr";

                                     
const PINNED_TAB_CLOSE_CONFIRMATION_KEY = "orca.confirmClosePinnedTab";
function requestTabClose(tab, label) {
	if (!tab.settled) {
		run("tab.close", { id: tab.id });
		return;
	}
	let skipConfirmation = false;
	try {
		skipConfirmation = localStorage.getItem(PINNED_TAB_CLOSE_CONFIRMATION_KEY) === "false";
	} catch {}
	if (skipConfirmation) {
		run("tab.close", { id: tab.id });
		return;
	}
	openOverlay({
		mod: MOD__ORCA_HEADER_ID,
		kind: "dialog",
		modal: true,
		width: 384,
		height: 200,
		props: { confirmClose: {
			kind: "pinned",
			tabId: tab.id,
			tabLabel: label
		} }
	});
}

export { PINNED_TAB_CLOSE_CONFIRMATION_KEY, requestTabClose };
