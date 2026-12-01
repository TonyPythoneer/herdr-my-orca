import { NEW_TAB_MENU__MODEL_SPECS } from "./models.js";
import { cachedModels, checkModels } from "./model-cache.js";

                                                               
function createNewTabMenuModelSelection() {
	const state = {
		agent: null,
		backAt: 0,
		models: null,
		failed: false,
		filter: ""
	};
	let generation = 0;
	return {
		state,
		reset() {
			generation += 1;
			state.agent = null;
			state.backAt = 0;
			state.models = null;
			state.failed = false;
			state.filter = "";
		},
		select(agent, backAt) {
			generation += 1;
			state.agent = agent;
			state.backAt = backAt;
			state.models = cachedModels(agent.key ?? "");
			state.failed = false;
			state.filter = "";
			return state.models || !NEW_TAB_MENU__MODEL_SPECS[agent.key ?? ""]?.check ? null : generation;
		},
		back() {
			generation += 1;
			state.agent = null;
		},
		async load(agent, request) {
			try {
				const models = await checkModels(agent.key ?? "");
				if (request === generation && state.agent === agent && models) state.models = models;
			} catch {
				if (request === generation && state.agent === agent) state.failed = true;
			}
		}
	};
}

export { createNewTabMenuModelSelection };
