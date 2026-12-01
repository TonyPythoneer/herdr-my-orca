import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { machines, pickFolder, run, setShared, shared, spaces } from "herdr";

                                                       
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
const PROJECTS_SAVED_KEY = "projects.saved.v1";
const GIT_CACHE_KEY = "git.cache.v2";
function readProjectChoices() {
	try {
		const cache = JSON.parse(localStorage.getItem(GIT_CACHE_KEY) ?? "{}") ?? {};
		const seen =                 new Map();
		for (const g of Object.values(cache)) if (g?.repo) seen.set(g.repo, g.name ?? g.repo);
		return [...seen].map(([id, label]) => ({
			id,
			label
		}));
	} catch {
		return [];
	}
}
function rememberProjectFolder(folder) {
	let existing = [];
	try {
		const value = JSON.parse(localStorage.getItem(PROJECTS_SAVED_KEY) || "[]");
		if (Array.isArray(value)) existing = value;
	} catch {}
	if (!existing.includes(folder)) {
		existing.push(folder);
		localStorage.setItem(PROJECTS_SAVED_KEY, JSON.stringify(existing));
	}
}
function openWorkspaceForProjectFolder(folder) {
	rememberProjectFolder(folder);
	run(HERDR__COMMAND_ID.spaceNew, { folder });
}
async function pickAndOpenWorkspaceForProjectFolder() {
	const folder = await pickFolder();
	if (folder) openWorkspaceForProjectFolder(folder);
}
const THIS_COMPUTER_LABEL = "This computer";
function hostChoicesOf(spaceList, machineList) {
	const seen =                 new Map();
	for (const space of spaceList) seen.set(space.machine ?? null, space.machine ?? THIS_COMPUTER_LABEL);
	for (const machine of machineList) {
		const name = machine.name ?? null;
		if (!seen.has(name)) seen.set(name, name ?? THIS_COMPUTER_LABEL);
	}
	return [...seen].map(([id, label]) => ({
		id,
		label
	}));
}
function workspaceHostChoices() {
	return hostChoicesOf(spaces(), machines());
}
function workspaceMachineCount() {
	return machines().length;
}
function toggledVisibleHosts(host, allHostIds, visible) {
	const current = visible === null ? allHostIds : visible;
	const next = current.includes(host) ? current.filter((id) => id !== host) : [...current, host];
	if (next.length === 0) return null;
	return { visibleWorkspaceHostIds: next.length === allHostIds.length ? null : next };
}

export { SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY, SIDEBAR_PROJECTS_COUNT_KEY, activeFilterCount, hostChoicesOf, migrateLegacyProjectsShared, openWorkspaceForProjectFolder, pickAndOpenWorkspaceForProjectFolder, readOptions, readProjectChoices, rememberProjectFolder, toggledVisibleHosts, workspaceHostChoices, workspaceMachineCount, writeOptions };
