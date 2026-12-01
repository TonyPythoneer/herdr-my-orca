const GLOBAL_SELECTION_KEY = "global";
const PROVIDER_ADD_SELECTION_KEY = "provider-add";
const PROVIDER_SELECTION_PREFIX = "provider:";
function providerSelectionKey(id) {
	return `${PROVIDER_SELECTION_PREFIX}${id}`;
}
function providerIdOfSelectionKey(key) {
	return key.startsWith(PROVIDER_SELECTION_PREFIX) ? key.slice(9) : null;
}

export { GLOBAL_SELECTION_KEY, PROVIDER_ADD_SELECTION_KEY, providerIdOfSelectionKey, providerSelectionKey };
