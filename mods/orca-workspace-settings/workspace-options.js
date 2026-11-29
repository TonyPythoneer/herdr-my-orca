import { setShared, shared } from "herdr";

                                                       
const OPTIONS_KEY = "workspace.options.v1";
const OPTIONS_DEFAULT_GROUP = "repo";
const OPTIONS_DEFAULT_SORT = "manual";
const OPTIONS_DEFAULTS = {
	groupBy: OPTIONS_DEFAULT_GROUP,
	sortBy: OPTIONS_DEFAULT_SORT,
	projectOrderBy: OPTIONS_DEFAULT_SORT,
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
function isOptions(value) {
	return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function storedOptions() {
	try {
		return JSON.parse(localStorage.getItem(OPTIONS_KEY) ?? "null");
	} catch {
		return null;
	}
}
function readOptions() {
	let saved = shared(OPTIONS_KEY);
	if (!isOptions(saved)) saved = storedOptions();
	return isOptions(saved) ? {
		...OPTIONS_DEFAULTS,
		...saved
	} : { ...OPTIONS_DEFAULTS };
}
function writeOptions(patch) {
	const next = {
		...readOptions(),
		...patch
	};
	localStorage.setItem(OPTIONS_KEY, JSON.stringify(next));
	setShared(OPTIONS_KEY, next);
	return next;
}
function activeFilterCount(o) {
	let n = 0;
	if (o.hideSleepingWorkspaces) n++;
	if (o.hideSleepingWorkspaces && o.alwaysShowDefaultBranchWorkspace === false) n++;
	if (o.hideDefaultBranchWorkspace) n++;
	if (o.hideAutomationGeneratedWorkspaces) n++;
	if (o.hideCliCreatedWorkspaces) n++;
	if (o.hideWorkspacesFromOtherDevices) n++;
	if (o.hideDetachedHeadWorkspaces) n++;
	if (o.visibleWorkspaceHostIds !== null) n++;
	n += o.filterRepoIds.length;
	return n;
}

export { activeFilterCount, readOptions, writeOptions };
