import { setShared, shared } from "herdr";

                                                       
const SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY = "sidebar-projects.allCollapsed";
const SIDEBAR_PROJECTS_COUNT_KEY = "sidebar-projects.count";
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
function migrateLegacyProjectsShared() {
	if (shared("sidebar-projects.allCollapsed") === void 0 && shared("projects.allCollapsed") !== void 0) setShared(SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY, shared("projects.allCollapsed"));
	if (shared("sidebar-projects.count") === void 0 && shared("projects.count") !== void 0) setShared(SIDEBAR_PROJECTS_COUNT_KEY, shared("projects.count"));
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

export { SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY, SIDEBAR_PROJECTS_COUNT_KEY, activeFilterCount, migrateLegacyProjectsShared, readOptions, writeOptions };
