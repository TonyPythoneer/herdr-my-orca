import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { agents, run, spaces } from "herdr";

                                                      
function focusLiveAgent(address) {
	run(HERDR__COMMAND_ID.agentFocus, { terminal: address });
}
function discoverLiveAgents() {
	return agents() ?? [];
}
function discoverSpaces() {
	return spaces() ?? [];
}
function liveAgents(all, scope, activeSpace, allSpaces, isSameProject) {
	if (scope === "workspace" && activeSpace) return all.filter((agent) => agent.space === activeSpace.id);
	if (scope === "project") return all.filter((agent) => isSameProject(allSpaces.find((space) => space.id === agent.space)));
	return all;
}

export { discoverLiveAgents, discoverSpaces, focusLiveAgent, liveAgents };
