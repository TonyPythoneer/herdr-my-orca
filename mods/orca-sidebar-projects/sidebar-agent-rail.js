import { railView } from "./agent-rail-view.js";
import { ScrollHandle, v_flex } from "gpui-base";
import { layout, setShared, shared } from "herdr";

                                                    
const find = (n, id) => {
	if (n?.id === id) return n;
	for (const c of n?.children ?? []) {
		const r = find(c, id);
		if (r) return r;
	}
	return null;
};
function isLayoutNode(value) {
	return typeof value === "object" && value !== null && ("id" in value || "children" in value || "active" in value || "hidden" in value);
}
function railRows(value) {
	return Array.isArray(value) ? value.filter((row) => typeof row === "object" && row !== null && "key" in row && typeof row.key === "string") : [];
}
function providerRows(value) {
	return Array.isArray(value) ? value.filter((row) => typeof row === "object" && row !== null && "id" in row && typeof row.id === "string") : [];
}
function agentSettingsOpen() {
	const rootValue = layout();
	const root = isLayoutNode(rootValue) ? rootValue : null;
	const nav = find(root, "sidebar-top");
	return find(root, "center-stack")?.active === "agent-settings" && (!nav || Boolean(nav.hidden));
}
function agentRailOwner() {
	return {
		railHover: null,
		officialRailScroll: ScrollHandle.new(),
		unofficialRailScroll: ScrollHandle.new(),
		providerRailScroll: ScrollHandle.new(),
		providerRailOpen: true,
		railDrag: null,
		get litellmEnabled() {
			return shared("agent-manager.litellm-enabled") === true;
		},
		get railSelection() {
			const selected = shared("agent-manager.selected");
			return typeof selected === "object" && selected !== null && "key" in selected && typeof selected.key === "string" ? selected.key : "global";
		},
		selectRail: (key) => setShared("agent-manager.open-agent", { key }),
		toggleEnabled: (row) => setShared("agent-manager.toggle-agent", { key: row.key })
	};
}
function leftSidebarAgentRail(host, t) {
	const inventory = shared("agent-manager.inventory");
	const inventoryRecord = typeof inventory === "object" && inventory !== null ? inventory : {};
	const official = railRows("agents" in inventoryRecord ? inventoryRecord.agents : void 0);
	const unofficial = railRows("unofficial" in inventoryRecord ? inventoryRecord.unofficial : void 0);
	const providers = providerRows(shared("agent-manager.providers"));
	return v_flex().size_full().min_h(0).items_start().child(railView(host.agentRail, official, unofficial, providers, t).h_full());
}

export { agentRailOwner, agentSettingsOpen, leftSidebarAgentRail };
