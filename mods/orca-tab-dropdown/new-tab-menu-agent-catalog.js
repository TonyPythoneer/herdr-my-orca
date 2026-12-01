import { agentCatalogSnapshot, currentInventory, mergeInventory, refreshAgentCatalog } from "./catalog.js";

                                                             
function createNewTabMenuAgentCatalog() {
	const state = {
		agents: null,
		failed: false,
		loading: false
	};
	let generation = 0;
	return {
		state,
		restore(machine, value) {
			const inventory = currentInventory(value);
			const cached = agentCatalogSnapshot(machine);
			state.agents = cached.agents?.length ? mergeInventory(cached.agents, inventory?.agents) : inventory?.agents ?? cached.agents;
			state.failed = cached.failed;
			return {
				inventory,
				cached: cached.agents ?? void 0
			};
		},
		current(value) {
			const inventory = this.inventory(value);
			return inventory?.agents ? mergeInventory(state.agents ?? [], inventory.agents) : state.agents;
		},
		inventory(value) {
			return currentInventory(value);
		},
		async refresh(machine, defaultAgents, isCurrent) {
			const request = ++generation;
			state.loading = true;
			const result = await refreshAgentCatalog(machine);
			if (request !== generation) return false;
			if (!isCurrent()) {
				state.loading = false;
				return false;
			}
			state.agents = result.agents ?? state.agents ?? defaultAgents;
			state.failed = result.failed;
			state.loading = false;
			return true;
		}
	};
}

export { createNewTabMenuAgentCatalog };
