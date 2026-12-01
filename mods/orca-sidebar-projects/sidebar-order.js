import { setShared, shared } from "herdr";

                                               
const AGENT_LIST_ORDER_KEY = "rail.order";
function isStringArray(value) {
	return Array.isArray(value) && value.every((item) => typeof item === "string");
}
function readAgentListOrder() {
	const raw = shared(AGENT_LIST_ORDER_KEY);
	const record = raw !== null && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
	return {
		unofficial: isStringArray(record.unofficial) ? [...record.unofficial] : [],
		providers: isStringArray(record.providers) ? [...record.providers] : []
	};
}
function persistAgentListOrder(order) {
	setShared(AGENT_LIST_ORDER_KEY, order);
}
function applyAgentListOrder(list, order, keyOf) {
	const byKey =                 new Map();
	for (const item of list) byKey.set(keyOf(item), item);
	const ordered = [];
	const seen =                 new Set();
	for (const key of order) {
		const item = byKey.get(key);
		if (item && !seen.has(key)) {
			ordered.push(item);
			seen.add(key);
		}
	}
	for (const item of list) if (!seen.has(keyOf(item))) {
		ordered.push(item);
		seen.add(keyOf(item));
	}
	return ordered;
}
function moveInOrder(base, key, target) {
	if (!base.includes(key)) return base.slice();
	const rest = base.filter((item) => item !== key);
	rest.splice(Math.max(0, Math.min(target, rest.length)), 0, key);
	return rest;
}
function dragSlot(pointerY, pressOffset, rowHeight, count) {
	const slot = Math.floor((pointerY - pressOffset + rowHeight / 2) / rowHeight);
	return Math.max(0, Math.min(count - 1, slot));
}

export { AGENT_LIST_ORDER_KEY, applyAgentListOrder, dragSlot, moveInOrder, persistAgentListOrder, readAgentListOrder };
