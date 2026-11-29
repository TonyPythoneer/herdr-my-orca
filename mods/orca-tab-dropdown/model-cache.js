import { NEW_TAB_MENU__MODEL_CACHE_TTL_MS } from "./new-tab-menu.js";

                                           
const MODEL_CACHE_STORAGE_KEY = "new-menu.models.v1";
function cachedModels(key) {
	try {
		const hit = JSON.parse(localStorage.getItem(MODEL_CACHE_STORAGE_KEY) ?? "{}")[key];
		return hit && Date.now() - hit.at < 6e5 ? hit.models : null;
	} catch {
		return null;
	}
}
function rememberModels(key, models) {
	try {
		const all = JSON.parse(localStorage.getItem(MODEL_CACHE_STORAGE_KEY) ?? "{}");
		all[key] = {
			at: Date.now(),
			models
		};
		localStorage.setItem(MODEL_CACHE_STORAGE_KEY, JSON.stringify(all));
	} catch {}
}
const probesInFlight =                 new Map();
function probeModels(key, probe) {
	const running = probesInFlight.get(key);
	if (running) return running;
	const started = probe().then((models) => {
		if (models) rememberModels(key, models);
		return models;
	}).finally(() => probesInFlight.delete(key));
	probesInFlight.set(key, started);
	return started;
}

export { cachedModels, probeModels, rememberModels };
