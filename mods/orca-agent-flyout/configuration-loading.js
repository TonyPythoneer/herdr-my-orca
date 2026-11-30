import { isFresh } from "./model-catalog.js";

                                                        
async function loadAgentConfiguration(steps, cx) {
	try {
		const stored = await steps.read();
		steps.store(stored);
		cx.notify();
		const loaded = steps.parse(stored.snapshot);
		await steps.applySaved(loaded.saved, cx);
		steps.markLoaded();
		if (loaded.cachedModels?.length) steps.applyCachedModels(loaded.cachedModels, loaded.saved, cx);
		if (isFresh(loaded.cached, loaded.cachedModels)) return;
		await steps.checkCatalog(cx, loaded);
	} catch (error) {
		steps.reportError(error);
		cx.notify();
	}
}

export { loadAgentConfiguration };
