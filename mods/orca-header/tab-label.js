import { UNOFFICIAL_APPS, unofficialByTerminal } from "./unofficial-apps.js";
import { stripLeadingAgentTitleDecoration } from "./tab-title.js";
import { panes, terminals } from "herdr";

                                 
function paneForLabel(tabId) {
	return (panes() ?? []).find((p) => p.tab === tabId && p.program?.agent) ?? (panes() ?? []).find((p) => p.tab === tabId);
}
function derivedTabName(raw, pane, unofficial) {
	return unofficial?.name || pane?.title || pane?.program?.name || raw || "Terminal";
}
function tabLabel(tab, pane, unofficial) {
	const raw = tab.name ?? "Terminal";
	const name = tab.named ? raw : derivedTabName(raw, pane, unofficial);
	return pane?.program?.agent ? stripLeadingAgentTitleDecoration(name) : name;
}
function unofficialAppOf(pane, byTerminal) {
	if (!pane) return null;
	const direct = UNOFFICIAL_APPS.find((a) => a.key === pane.app);
	if (direct) return direct;
	if (pane.program?.agent) return null;
	return (byTerminal ?? unofficialByTerminal(terminals() ?? [])).get(pane.terminal) ?? null;
}

export { paneForLabel, tabLabel, unofficialAppOf };
