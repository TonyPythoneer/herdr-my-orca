import { OFFICIAL_AGENT_KEYS } from "./agent-catalog.js";
import { FREEBUFF__APP_ID, FREEBUFF__RUN } from "./freebuff.js";

                                      
function agentWindow(total, start, full = 5) {
	const last = Math.max(0, total - full);
	const at = Math.max(0, Math.min(start, last));
	return {
		start: at,
		count: Math.min(total - at, at < last ? full + 1 : full),
		left: at > 0,
		right: at < last
	};
}
function installedEnabledAgents(agents, disabled) {
	const seen =                 new Set();
	return (agents ?? []).filter((agent) => {
		if (!agent || typeof agent.key !== "string" || !OFFICIAL_AGENT_KEYS.has(agent.key) || disabled.has(agent.key) || seen.has(agent.key)) return false;
		if (!agent.installed) return false;
		seen.add(agent.key);
		return true;
	});
}
const offeredAgents = installedEnabledAgents;
function freebuffVisible(detected) {
	return detected === true;
}
function freebuffRun(agents) {
	const run = (agents ?? []).find((agent) => agent?.key === FREEBUFF__APP_ID)?.run;
	if (Array.isArray(run) && run.length && run.every((part) => typeof part === "string")) return [...run];
	return [...FREEBUFF__RUN];
}
function emptyAgentState(officialCount, freebuff) {
	return officialCount === 0 && !freebuff;
}

export { agentWindow, emptyAgentState, freebuffRun, freebuffVisible, installedEnabledAgents, offeredAgents };
