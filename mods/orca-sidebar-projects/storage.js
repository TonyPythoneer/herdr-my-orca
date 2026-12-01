import { shared } from "herdr";

                                   
const _storedCache =                 new Map();
function stored(key, defaultValue) {
	try {
		const raw = localStorage.getItem(key);
		const cached = _storedCache.get(key);
		if (cached && cached.raw === raw) return cached.value;
		const v = JSON.parse(raw ?? "null");
		const value = Array.isArray(defaultValue) === Array.isArray(v) && v !== null && typeof v === "object" ? v : defaultValue;
		_storedCache.set(key, {
			raw,
			value
		});
		return value;
	} catch {
		return defaultValue;
	}
}
const WORKSPACE_OPTIONS_KEY = "workspace.options.v1";
const WORKSPACE_OPTIONS_DEFAULTS = {
	groupBy: "repo",
	sortBy: "manual",
	projectOrderBy: "manual",
	filterRepoIds: [],
	visibleWorkspaceHostIds: null,
	hideSleepingWorkspaces: false,
	alwaysShowDefaultBranchWorkspace: true,
	hideDefaultBranchWorkspace: false,
	hideAutomationGeneratedWorkspaces: false,
	hideCliCreatedWorkspaces: false,
	hideWorkspacesFromOtherDevices: false,
	hideDetachedHeadWorkspaces: false
};
const isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
let _workspaceOptionsCache = {
	src: void 0,
	value: null
};
function workspaceOptions() {
	const published = shared(WORKSPACE_OPTIONS_KEY);
	const saved = isRecord(published) ? published : stored(WORKSPACE_OPTIONS_KEY, null);
	if (_workspaceOptionsCache.src === saved && _workspaceOptionsCache.value) return _workspaceOptionsCache.value;
	const value = isRecord(saved) ? {
		...WORKSPACE_OPTIONS_DEFAULTS,
		...saved
	} : { ...WORKSPACE_OPTIONS_DEFAULTS };
	_workspaceOptionsCache = {
		src: saved,
		value
	};
	return value;
}

export { stored, workspaceOptions };
