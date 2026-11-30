const STATUS = {
	blocked: "blocked",
	working: "working",
	done: "done",
	idle: "idle"
};
const STATUS_ORDER = [
	STATUS.blocked,
	STATUS.working,
	STATUS.done,
	STATUS.idle
];
const LIVE_STATE = "live";
function agentGroupMembershipOf(all, address) {
	if (!address) return {
		managing: [],
		managedBy: null
	};
	const managing = all.filter((t) => t.parent === address && t.state === LIVE_STATE && t.status);
	const parentAddr = all.find((t) => t.address === address)?.parent ?? null;
	return {
		managing,
		managedBy: parentAddr ? anyAgent(all, parentAddr) : null
	};
}
function anyAgent(all, address) {
	return all.find((t) => t.address === address && t.status) ?? null;
}
function agentGroupMembers(agentGroup) {
	const seen =                 new Set();
	const members = [];
	for (const t of [...agentGroup.managing, ...agentGroup.managedBy ? [agentGroup.managedBy] : []]) {
		if (seen.has(t.address)) continue;
		seen.add(t.address);
		members.push(t);
	}
	return members;
}
function agentGroupSections(agentGroup) {
	const members = agentGroupMembers(agentGroup);
	const byStatus =                 new Map();
	for (const t of members) {
		const status = t.status;
		if (!status) continue;
		const list = byStatus.get(status);
		if (list) list.push(t);
		else byStatus.set(status, [t]);
	}
	const groups = [];
	for (const status of STATUS_ORDER) {
		const ms = byStatus.get(status);
		if (ms && ms.length) groups.push({
			status,
			members: ms
		});
	}
	return groups;
}
function agentGroupSignature(agentGroup) {
	return agentGroupMembers(agentGroup).map((t) => `${t.address}:${t.status}`).join(",");
}
const paneAddressOf = (paneList, pane) => paneList.find((candidate) => candidate.pane === pane)?.terminal ?? null;
function paneIsGone(paneList, spaceList, pane) {
	const found = paneList.find((candidate) => candidate.pane === pane);
	if (!found) return true;
	return !spaceList.find((candidate) => candidate.tabs.some((tab) => tab.id === found.tab))?.tabs.find((tab) => tab.id === found.tab)?.active;
}

export { STATUS, STATUS_ORDER, agentGroupMembers, agentGroupMembershipOf, agentGroupSections, agentGroupSignature, paneAddressOf, paneIsGone };
