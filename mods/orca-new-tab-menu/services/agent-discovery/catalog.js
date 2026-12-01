import { NEW_TAB_MENU__AGENT_DISCOVERY_TIMEOUT_MS, NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS } from "./../../config/system-settings/new-tab-menu-policy.js";
import { withLocalProgramRuns } from "./../agent-launch/manager-config.js";
import { knownAgents } from "herdr";

const agentsByMachine =                 new Map();
const agentsFailedByMachine =                 new Set();
const catalogRequests =                 new Map();
const machineKey = (machine) => JSON.stringify(machine);
async function fetchAgentCatalog(machine) {
	const agents = await knownAgents({ on: machine });
	return machine ? agents : withLocalProgramRuns(agents);
}
function agentCatalogSnapshot(machine) {
	const key = machineKey(machine);
	return {
		agents: agentsByMachine.get(key) ?? null,
		failed: agentsFailedByMachine.has(key)
	};
}
function refreshAgentCatalog(machine) {
	const key = machineKey(machine);
	const running = catalogRequests.get(key);
	if (running) return running;
	const request = fetchAgentCatalog(machine).then((agents) => {
		agentsByMachine.set(key, agents);
		agentsFailedByMachine.delete(key);
		return {
			agents,
			failed: false
		};
	}).catch(() => {
		agentsFailedByMachine.add(key);
		return {
			agents: agentsByMachine.get(key) ?? null,
			failed: true
		};
	}).finally(() => catalogRequests.delete(key));
	catalogRequests.set(key, request);
	return request;
}
function currentInventory(inventory, now = Date.now()) {
	const value = inventory;
	return value && Array.isArray(value.agents) && now - Number(value.at) < 12e4 ? value : null;
}
function mergeInventory(known, inventory) {
	if (!Array.isArray(inventory) || inventory.length === 0) return known ?? [];
	if (!Array.isArray(known) || known.length === 0) return inventory;
	const fresh = new Map(inventory.filter((agent) => agent?.key).map((agent) => [agent.key, agent]));
	return known.map((agent) => {
		const current = fresh.get(agent.key);
		if (!current) return agent;
		const run = Array.isArray(current.run) && current.run.length ? [...current.run] : agent.run;
		return {
			...agent,
			installed: Boolean(current.installed),
			run
		};
	});
}
function freebuffCheckArgs() {
	return ["-lic", "command -v -- freebuff >/dev/null 2>&1"];
}
async function detectFreebuff(exec, machine = null) {
	try {
		return (await exec("zsh", freebuffCheckArgs(), {
			timeout: NEW_TAB_MENU__AGENT_DISCOVERY_TIMEOUT_MS,
			...machine ? { on: machine } : {}
		})).code === 0;
	} catch {
		return false;
	}
}

export { agentCatalogSnapshot, currentInventory, detectFreebuff, fetchAgentCatalog, freebuffCheckArgs, mergeInventory, refreshAgentCatalog };
