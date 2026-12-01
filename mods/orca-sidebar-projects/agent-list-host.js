import { LAYOUT__AGENT_SETTINGS_PAGE_ID, LAYOUT__LEFT_SIDEBAR_NAVIGATION_ID, LAYOUT__MAIN_CONTENT_ID } from "./layout-ids.js";
import { GLOBAL_SELECTION_KEY } from "./agent-settings-selection.js";
import { agentListView } from "./agent-list-view.js";
import { ScrollHandle } from "gpui-base";
import { layout, setShared, shared } from "herdr";

                                                 
function find(n, id) {
	if (n?.id === id) return n;
	for (const child of n?.children ?? []) {
		const result = find(child, id);
		if (result) return result;
	}
	return null;
}
function isLayoutNode(value) {
	return typeof value === "object" && value !== null && ("id" in value || "children" in value || "active" in value || "hidden" in value);
}
function agentRows(value) {
	return Array.isArray(value) ? value.filter((row) => typeof row === "object" && row !== null && "key" in row && typeof row.key === "string") : [];
}
function providerRows(value) {
	return Array.isArray(value) ? value.filter((row) => typeof row === "object" && row !== null && "id" in row && typeof row.id === "string") : [];
}
function agentSettingsOpen() {
	const rootValue = layout();
	const root = isLayoutNode(rootValue) ? rootValue : null;
	const nav = find(root, LAYOUT__LEFT_SIDEBAR_NAVIGATION_ID);
	return find(root, "main-content")?.active === "agent-settings-page" && (!nav || Boolean(nav.hidden));
}
function agentListOwner() {
	return {
		hoveredAgentId: null,
		agentListControlHover: null,
		agentListDrag: null,
		agentListDisplayed: {},
		get agentListSelection() {
			const selected = shared("agent-manager.selected");
			return typeof selected === "object" && selected !== null && "key" in selected && typeof selected.key === "string" ? selected.key : GLOBAL_SELECTION_KEY;
		},
		officialAgentListOpen: true,
		unofficialAgentListOpen: true,
		providerAgentListOpen: true,
		officialAgentListScroll: ScrollHandle.new(),
		unofficialAgentListScroll: ScrollHandle.new(),
		providerAgentListScroll: ScrollHandle.new(),
		get litellmEnabled() {
			return shared("agent-manager.litellm-enabled") === true;
		},
		selectAgentList(key, _cx) {
			setShared("agent-manager.open-agent", { key });
		},
		toggleEnabled(row, _cx) {
			setShared("agent-manager.toggle-agent", { key: row.key });
		}
	};
}
function leftSidebarAgentList(host, t) {
	const inventory = shared("agent-manager.inventory");
	const inventoryRecord = typeof inventory === "object" && inventory !== null ? inventory : {};
	const official = agentRows("agents" in inventoryRecord ? inventoryRecord.agents : void 0);
	const unofficial = agentRows("unofficial" in inventoryRecord ? inventoryRecord.unofficial : void 0);
	const providers = providerRows(shared("agent-manager.providers"));
	return agentListView(host.agentList, official, unofficial, providers, t).h_full();
}

export { agentListOwner, agentSettingsOpen, leftSidebarAgentList };
