import { AGENT } from "./agent-catalog.js";
import { agents } from "herdr";

                                               
const SCOPE = {
	workspace: "workspace",
	project: "project",
	all: "all"
};
const GIT_CACHE_KEY = "git.cache.v2";
function inFolder(root, path) {
	return Boolean(root && path && (path === root || path.startsWith(root + "/") || root.startsWith(path + "/")));
}
function gitCache() {
	try {
		return JSON.parse(localStorage.getItem(GIT_CACHE_KEY) ?? "{}") ?? {};
	} catch {
		return {};
	}
}
function addRepoPaths(paths, cache, repo) {
	if (!repo) return;
	for (const g of Object.values(cache)) {
		if (g?.repo !== repo) continue;
		if (g.top) paths.add(g.top);
		for (const wt of g.worktrees ?? []) if (wt.path) paths.add(wt.path);
	}
}
function findActiveGit(cache, activeSpace, projectFolder) {
	return cache[JSON.stringify([activeSpace.machine ?? null, projectFolder])] ?? Object.values(cache).find((g) => g?.top === projectFolder || (g?.worktrees ?? []).some((wt) => wt.path === projectFolder)) ?? null;
}
function resolveProjectScope(activeSpace, sp) {
	if (!activeSpace) return {
		projectFolder: null,
		projectPaths:                 new Set(),
		isSameProject: () => false
	};
	const projectFolder = activeSpace.folder ?? null;
	const cache = gitCache();
	const activeRepo = findActiveGit(cache, activeSpace, projectFolder)?.repo ?? null;
	const projectPaths =                 new Set();
	if (projectFolder) projectPaths.add(projectFolder);
	addRepoPaths(projectPaths, cache, activeRepo);
	const sharesRepo = (space) => cache[JSON.stringify([space.machine ?? null, space.folder])]?.repo === activeRepo || Boolean(space.folder && projectPaths.has(space.folder));
	const isSameProject = (space) => {
		if (!space) return false;
		if (space.id === activeSpace.id) return true;
		if (activeRepo && sharesRepo(space)) return true;
		return Boolean(projectFolder && space.folder && inFolder(projectFolder, space.folder));
	};
	for (const s of sp) if (s.folder && isSameProject(s)) projectPaths.add(s.folder);
	return {
		projectFolder,
		projectPaths,
		isSameProject
	};
}
function effectiveScopeOf(scope, workspaceAvailable, projectAvailable) {
	if (scope === SCOPE.workspace && !workspaceAvailable) return projectAvailable ? SCOPE.project : SCOPE.all;
	if (scope === SCOPE.project && !projectAvailable) return SCOPE.all;
	return scope;
}
function scopedHistory(history, scope, activeSpace, projectPaths) {
	if (scope === SCOPE.workspace && activeSpace?.folder) return history.filter((s) => inFolder(activeSpace.folder, s.cwd));
	if (scope === SCOPE.project && projectPaths) {
		const paths = [...projectPaths];
		return history.filter((s) => s.cwd && paths.some((p) => inFolder(p, s.cwd)));
	}
	return history;
}
function searchedHistory(history, query) {
	if (!query) return history;
	return history.filter((s) => [
		s.title,
		s.cwd || "",
		s.model || "",
		AGENT.omp
	].some((value) => value.toLowerCase().includes(query)));
}
function liveAgents(scope, activeSpace, sp, projectAvailable, isSameProject) {
	const all = agents() ?? [];
	if (scope === SCOPE.workspace && activeSpace) return all.filter((a) => a.space === activeSpace.id);
	if (scope === SCOPE.project && projectAvailable) return all.filter((a) => isSameProject(sp.find((x) => x.id === a.space)));
	return all;
}

export { SCOPE, effectiveScopeOf, liveAgents, resolveProjectScope, scopedHistory, searchedHistory };
