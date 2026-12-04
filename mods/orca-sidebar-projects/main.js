import { View, div, image, svg } from "gpui-kit";
import { HoverCard, Link, ScrollHandle, Scrollbar, h_flex, v_flex } from "gpui-base";
import { agents, appHome, exec, hc, keys, layout, machines, nextCommand, notify, openOverlay, panes, run, setShared, shared, spaces, theme, watchFolder, window } from "herdr";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG = `mods/${APP_PREFIX}-assets/agent-working-spinner.svg`;
const PRODUCT_ASSET__AIDER_SVG = `mods/${APP_PREFIX}-assets/aider.svg`;
const PRODUCT_ASSET__BELL_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/bell--context-menu.svg`;
const PRODUCT_ASSET__BELL_FILLED_SVG = `mods/${APP_PREFIX}-assets/bell-filled.svg`;
const PRODUCT_ASSET__BOT_SVG = `mods/${APP_PREFIX}-assets/bot.svg`;
const PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG = `mods/${APP_PREFIX}-assets/chevron-down--files.svg`;
const PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG = `mods/${APP_PREFIX}-assets/chevron-right--agent-settings.svg`;
const PRODUCT_ASSET__CIRCLE_CHECK_SVG = `mods/${APP_PREFIX}-assets/circle-check.svg`;
const PRODUCT_ASSET__CODEX_HEADER_SVG = `mods/${APP_PREFIX}-assets/codex--header.svg`;
const PRODUCT_ASSET__CURSOR_PNG = `mods/${APP_PREFIX}-assets/cursor.png`;
const PRODUCT_ASSET__DOWNLOAD_SVG = `mods/${APP_PREFIX}-assets/download.svg`;
const PRODUCT_ASSET__DROID_SVG = `mods/${APP_PREFIX}-assets/droid.svg`;
const PRODUCT_ASSET__DSH_PNG = `mods/${APP_PREFIX}-assets/dsh.png`;
const PRODUCT_ASSET__ELLIPSIS_PANE_HEADER_SVG = `mods/${APP_PREFIX}-assets/ellipsis--pane-header.svg`;
const PRODUCT_ASSET__FOLDER_SIDEBAR_PROJECTS_SVG = `mods/${APP_PREFIX}-assets/folder--sidebar-projects.svg`;
const PRODUCT_ASSET__FOLDER_PLUS_SIDEBAR_PROJECTS_SVG = `mods/${APP_PREFIX}-assets/folder-plus--sidebar-projects.svg`;
const PRODUCT_ASSET__GEMINI_PNG = `mods/${APP_PREFIX}-assets/gemini.png`;
const PRODUCT_ASSET__GIT_BRANCH_HEADER_SVG = `mods/${APP_PREFIX}-assets/git-branch--header.svg`;
const PRODUCT_ASSET__GROK_PNG = `mods/${APP_PREFIX}-assets/grok.png`;
const PRODUCT_ASSET__HARD_DRIVE_SVG = `mods/${APP_PREFIX}-assets/hard-drive.svg`;
const PRODUCT_ASSET__HERMES_PNG = `mods/${APP_PREFIX}-assets/hermes.png`;
const PRODUCT_ASSET__KILO_SVG = `mods/${APP_PREFIX}-assets/kilo.svg`;
const PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_PNG = `mods/${APP_PREFIX}-assets/litellm_favicon_light_32.png`;
const PRODUCT_ASSET__LOADER_CIRCLE_SVG = `mods/${APP_PREFIX}-assets/loader-circle.svg`;
const PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG = `mods/${APP_PREFIX}-assets/message-circle-question.svg`;
const PRODUCT_ASSET__OMP_SVG = `mods/${APP_PREFIX}-assets/omp.svg`;
const PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG = `mods/${APP_PREFIX}-assets/plus--float-workspace.svg`;
const PRODUCT_ASSET__QODER_PNG = `mods/${APP_PREFIX}-assets/qoder.png`;
const PRODUCT_ASSET__SETTINGS_SVG = `mods/${APP_PREFIX}-assets/settings.svg`;
const PRODUCT_ASSET__SQUARE_PEN_SIDEBAR_PROJECTS_SVG = `mods/${APP_PREFIX}-assets/square-pen--sidebar-projects.svg`;
const PRODUCT_ASSET__TRASH_SVG = `mods/${APP_PREFIX}-assets/trash.svg`;
const PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__BELL_SVG = `mods/${APP_PREFIX}-sidebar-projects/bell.svg`;
const PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__CHEVRON_DOWN_SVG = `mods/${APP_PREFIX}-sidebar-projects/chevron-down.svg`;
const PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__CHEVRON_RIGHT_SVG = `mods/${APP_PREFIX}-sidebar-projects/chevron-right.svg`;
const PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__ELLIPSIS_SVG = `mods/${APP_PREFIX}-sidebar-projects/ellipsis.svg`;
const PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__FOLDER_PLUS_SVG = `mods/${APP_PREFIX}-sidebar-projects/folder-plus.svg`;
const PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__FOLDER_SVG = `mods/${APP_PREFIX}-sidebar-projects/folder.svg`;
const PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__GIT_BRANCH_SVG = `mods/${APP_PREFIX}-sidebar-projects/git-branch.svg`;
const PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__PLUS_SVG = `mods/${APP_PREFIX}-sidebar-projects/plus.svg`;
const PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__SQUARE_PEN_SVG = `mods/${APP_PREFIX}-sidebar-projects/square-pen.svg`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS = `mods/${APP_PREFIX}-sidebar-projects/`;

// src/config/definitions/sidebar-projects-assets.ts
const SIDEBAR_PROJECTS__SHARED_ASSET_PATHS = Object.freeze({
	[PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__BELL_SVG]: PRODUCT_ASSET__BELL_CONTEXT_MENU_SVG,
	[PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__CHEVRON_DOWN_SVG]: PRODUCT_ASSET__CHEVRON_DOWN_FILES_SVG,
	[PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__CHEVRON_RIGHT_SVG]: PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
	[PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__ELLIPSIS_SVG]: PRODUCT_ASSET__ELLIPSIS_PANE_HEADER_SVG,
	[PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__FOLDER_PLUS_SVG]: PRODUCT_ASSET__FOLDER_PLUS_SIDEBAR_PROJECTS_SVG,
	[PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__FOLDER_SVG]: PRODUCT_ASSET__FOLDER_SIDEBAR_PROJECTS_SVG,
	[PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__GIT_BRANCH_SVG]: PRODUCT_ASSET__GIT_BRANCH_HEADER_SVG,
	[PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__PLUS_SVG]: PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG,
	[PRODUCT_ASSET_SOURCE__SIDEBAR_PROJECTS__SQUARE_PEN_SVG]: PRODUCT_ASSET__SQUARE_PEN_SIDEBAR_PROJECTS_SVG
});

// src/config/definitions/herdr-commands.ts
const HERDR__COMMAND_ID = {
	layoutSelect: "layout.select",
	layoutShow: "layout.show",
	layoutHide: "layout.hide",
	layoutResize: "layout.resize",
	tabNew: "tab.new",
	tabRename: "tab.rename",
	spaceNew: "space.new",
	spaceSelect: "space.select",
	terminalPark: "terminal.park",
	terminalOpen: "terminal.open",
	terminalKeep: "terminal.keep",
	windowMinimize: "window.minimize",
	windowMaximize: "window.maximize",
	windowClose: "window.close",
	agentFocus: "agent.focus"
};

// src/config/definitions/mod-ids.ts
const MOD__CONTEXT_MENU_ID = `${APP_PREFIX}-context-menu`;
const MOD__SIDEBAR_PROJECTS_ID = `${APP_PREFIX}-sidebar-projects`;

// src/config/definitions/layout-ids.ts
const LAYOUT__LEFT_SIDEBAR_NAVIGATION_ID = "left-sidebar-navigation";
const LAYOUT__MAIN_CONTENT_ID = "main-content";
const LAYOUT__TERMINAL_PAGE_ID = "terminal-page";
const LAYOUT__AGENT_SETTINGS_PAGE_ID = "agent-settings-page";

// src/config/system-settings/sidebar-projects-policy.ts
const SIDEBAR_PROJECTS__WORKSPACE_REFRESH_INTERVAL_MS = 15e3;
const SIDEBAR_PROJECTS__SAVED_CHECK_INTERVAL_MS = 15e3;
const SIDEBAR_PROJECTS__STALE_CHECK_TTL_MS = 6e4;

// src/services/projects/project.ts
const PALETTE = [
	["#9ca3af", "#4b5563"],
	["#f87171", "#dc2626"],
	["#fb923c", "#ea580c"],
	["#fbbf24", "#d97706"],
	["#facc15", "#ca8a04"],
	["#a3e635", "#65a30d"],
	["#4ade80", "#16a34a"],
	["#34d399", "#059669"],
	["#2dd4bf", "#0d9488"],
	["#22d3ee", "#0891b2"],
	["#38bdf8", "#0284c7"],
	["#60a5fa", "#2563eb"],
	["#818cf8", "#4f46e5"],
	["#a78bfa", "#7c3aed"],
	["#c084fc", "#9333ea"],
	["#e879f9", "#c026d3"],
	["#f472b6", "#db2777"],
	["#fb7185", "#e11d48"]
];
function tint(name, dark) {
	const seed = name.normalize("NFKC").trim().toLocaleLowerCase("en-US") || "project";
	let i = 0;
	for (const g of seed) i = (i * 31 + (g.codePointAt(0) ?? 0)) % PALETTE.length;
	return PALETTE[i][dark ? 0 : 1];
}
function parseRemote(remoteUrl) {
	const trimmed = String(remoteUrl ?? "").trim().replace(/^git\+/, "");
	if (!trimmed) return null;
	if (trimmed.includes("://")) {
		try {
			const url = new URL(trimmed);
			const host = url.hostname.toLowerCase();
			const parts = url.pathname.replace(/^\/+/, "").replace(/\/+$/, "").replace(/\.git$/i, "").split("/").map((p) => p.trim()).filter(Boolean);
			if (parts.length >= 2 && /^[A-Za-z0-9_.-]+$/.test(parts[0]) && parts[1]) return {
				host,
				owner: parts[0],
				repo: parts[1]
			};
		} catch {
			return null;
		}
		return null;
	}
	const scp = trimmed.match(/^(?:[^@/:]+@)?([^:\s/]+):([^\s/]+)\/([^\s/]+?)(?:\.git)?\/?$/);
	if (scp && /^[A-Za-z0-9_.-]+$/.test(scp[2]) && scp[3]) return {
		host: scp[1].toLowerCase(),
		owner: scp[2],
		repo: scp[3]
	};
	return null;
}
function avatarUrlFor({ host, owner }) {
	return /^[A-Za-z0-9-]+$/.test(owner) ? `https://${host}/${owner}.png?size=64` : null;
}
const avatarPath = (url) => `avatars/${url.replace(/[^A-Za-z0-9.-]+/g, "_")}.png`;
const avatarTried = /* @__PURE__ */ new Set();
const avatarWritten = /* @__PURE__ */ new Set();
function ensureAvatar(url, cx) {
	if (!url || avatarTried.has(url)) return;
	avatarTried.add(url);
	const rel = avatarPath(url);
	const path = `${appHome()}/${rel}`;
	cx.spawn(async (taskCx) => {
		try {
			const dir = `${appHome()}/avatars`;
			await exec("mkdir", ["-p", dir]);
			if ((await exec("test", ["-s", path])).code !== 0) {
				const tmp = `${path}.tmp`;
				if ((await exec("curl", [
					"-sfL",
					"--max-time",
					`${10}`,
					url,
					"-o",
					tmp
				])).code !== 0) return;
				if ((await exec("convert", [tmp, `png:${path}`])).code !== 0) await exec("mv", [tmp, path]);
				else await exec("rm", ["-f", tmp]);
			}
			avatarWritten.add(url);
			taskCx.notify();
		} catch {}
	});
}
function avatarFile(url) {
	return url && avatarWritten.has(url) ? avatarPath(url) : null;
}

// src/config/definitions/repository-logo-icon-assets.ts
const REPOSITORY_LOGO_ICON__FOLDER_ICON_ASSET_PATH = PRODUCT_ASSET__FOLDER_SIDEBAR_PROJECTS_SVG;

// src/config/ui-settings/repository-logo-icon-style.ts
const REPOSITORY_LOGO_ICON__BADGE_COLOR = "#737373";

// src/declarative-ui/definitions/left-sidebar/repository-logo-icon.ts
function repositoryLogoIcon(size, avatarUrl) {
	const file = avatarFile(avatarUrl);
	return h_flex().size(size).flex_none().items_center().justify_center().rounded(4).overflow_hidden().child(file ? image(file).size(size) : svg(REPOSITORY_LOGO_ICON__FOLDER_ICON_ASSET_PATH).size(14).text_color(REPOSITORY_LOGO_ICON__BADGE_COLOR));
}

// src/config/definitions/agent-status.ts
const AGENT_STATUS = {
	blocked: "blocked",
	working: "working",
	done: "done",
	idle: "idle"
};
const AGENT_STATUS_ORDER = [
	AGENT_STATUS.blocked,
	AGENT_STATUS.working,
	AGENT_STATUS.done,
	AGENT_STATUS.idle
];
const AGENT_STATUS_RANK = {
	blocked: 4,
	done: 3,
	working: 2,
	idle: 1
};

// src/services/worktrees/worktree-plan.ts
function parseWorktreeList(output) {
	const out = [];
	for (const block of output.trim().split(/\r?\n\r?\n/)) {
		let path = "", branch = "", bare = false;
		for (const line of block.trim().split(/\r?\n/)) if (line.startsWith("worktree ")) path = line.slice(9);
		else if (line.startsWith("branch ")) branch = line.slice(7).replace(/^refs\/heads\//, "");
		else if (line === "bare" || line.startsWith("prunable")) bare = true;
		if (path && !bare) out.push({
			path,
			branch
		});
	}
	return out;
}
function place(s, _ps = []) {
	return s?.folder ?? null;
}
const where = (s, ps = []) => JSON.stringify([s?.machine ?? null, place(s, ps)]);
function groupSpaceIds(group, live = []) {
	const known = new Set(live ?? []);
	const ids = [];
	let seen = null;
	function add(w) {
		const id = w?.id;
		if (!id || !known.has(id)) return;
		if (seen ? seen.has(id) : ids.includes(id)) return;
		ids.push(id);
		if (seen) seen.add(id);
		else if (ids.length === 32) seen = new Set(ids);
	}
	for (const r of group?.rows ?? []) {
		add(r.w);
		for (const a of r.also ?? []) add(a.w);
	}
	return ids;
}
function forgetProject(cache, repo, liveKeys = []) {
	if (!repo) return 0;
	const live = new Set(liveKeys);
	let removed = 0;
	for (const key of Object.keys(cache ?? {})) {
		if (cache[key]?.repo !== repo || live.has(key)) continue;
		delete cache[key];
		removed++;
	}
	return removed;
}
function pruneGitCache(cache, spaces, checked = {}) {
	const active = new Set(spaces.map((s) => where(s)));
	const remove = (key) => {
		delete cache[key];
		delete checked[key];
	};
	for (const key of Object.keys(cache)) if (cache[key] === null && !active.has(key)) remove(key);
}
const base = (path) => typeof path === "string" ? path.replace(/\/+$/, "").split("/").pop() ?? "" : "";
const readPair$1 = (s) => {
	try {
		const value = JSON.parse(s);
		return Array.isArray(value) ? value : [];
	} catch {
		return [];
	}
};
function activeReviewKeys(rows) {
	return [...new Set(rows.filter((r) => !r.w.machine && Boolean(r.g?.branch)).map((r) => `${readPair$1(r.g.repo)[1]}::${r.g.branch}`))];
}
function foldKey({ w, g }) {
	return g?.repo ?? `space:${w.id}`;
}
function planRenderRows(rows, groupBy, repairing, folded, hidden = repairing) {
	const hosts = /* @__PURE__ */ new Map();
	rows.forEach((row, index) => {
		const machine = row.w.machine ?? null;
		if (!hosts.has(machine)) hosts.set(machine, []);
		hosts.get(machine)?.push(index);
	});
	const names = [null, .../* @__PURE__ */ new Set([...rows.map((r) => r.w.machine).filter((machine) => Boolean(machine)), ...repairing])].filter((m) => hosts.has(m) || repairing.has(m));
	const result = [];
	const addRows = (indices) => {
		if (groupBy !== "workspace-status") {
			indices.forEach((index, position) => result.push({
				kind: "row",
				index,
				position
			}));
			return;
		}
		for (const [status, label] of [
			["blocked", "Blocked"],
			["working", "Working"],
			["done", "Done"],
			["idle", "Idle"]
		]) {
			const group = indices.filter((index) => rows[index].w.status === status);
			if (group.length) result.push({
				kind: "status",
				label,
				count: group.length
			});
			group.forEach((index, position) => result.push({
				kind: "row",
				index,
				position
			}));
		}
	};
	if (names.filter((m) => hosts.has(m)).length <= 1 && !names.some((m) => repairing.has(m))) addRows(rows.map((_, i) => i));
	else for (const machine of names) {
		const indices = hosts.get(machine) ?? [];
		result.push({
			kind: "host",
			machine,
			count: indices.length
		});
		if (!hidden.has(machine) && !folded.has(machine)) addRows(indices);
	}
	return result;
}
function agentsByRow(rows, agents) {
	const result = new Map(rows.map((row) => [row, []]));
	const tabs = /* @__PURE__ */ new Map();
	for (const row of rows) {
		const ids = new Set([row.w, ...(row.also ?? []).map((a) => a.w)].flatMap((w) => (w.tabs ?? []).map((t) => t.id)));
		for (const id of ids) {
			if (!tabs.has(id)) tabs.set(id, []);
			tabs.get(id)?.push(row);
		}
	}
	for (const agent of agents) for (const row of tabs.get(agent.tab) ?? []) result.get(row)?.push(agent);
	return result;
}
function otherTabs(row, agents) {
	const withAgent = new Set(agents.map((a) => a.tab));
	const tabs = [row.w, ...(row.also ?? []).map((a) => a.w)].flatMap((w) => w.tabs ?? []);
	return [...new Map(tabs.filter((t) => !withAgent.has(t.id)).map((t) => [t.id, t])).values()];
}
function recentOf(r) {
	return Math.max(0, ...(r.w.tabs ?? []).map((tab) => tab.changed_at ?? 0));
}
function optionTitle(r) {
	const branch = r.g?.branch ?? r.w.branch ?? null;
	return !r.w.named && branch ? branch : r.w.name;
}
function sortRows(rows, sortBy) {
	if (sortBy === "manual") return rows;
	const main = rows.filter((r) => r.g && !r.g.linked);
	const rest = rows.filter((r) => !(r.g && !r.g.linked));
	const cmp = sortBy ? {
		name: (a, b) => optionTitle(a).localeCompare(optionTitle(b)),
		smart: (a, b) => (AGENT_STATUS_RANK[b.w.status ?? ""] ?? 0) - (AGENT_STATUS_RANK[a.w.status ?? ""] ?? 0) || recentOf(b) - recentOf(a) || optionTitle(a).localeCompare(optionTitle(b)),
		recent: (a, b) => recentOf(b) - recentOf(a) || optionTitle(a).localeCompare(optionTitle(b)),
		repo: (a, b) => (a.g?.name ?? "").localeCompare(b.g?.name ?? "") || optionTitle(a).localeCompare(optionTitle(b))
	}[sortBy] : void 0;
	return cmp ? [...main, ...rest.sort(cmp)] : rows;
}
function rowFilter(o, hosts, repos) {
	return (r) => {
		if (hosts && !hosts.has(r.w.machine ?? null)) return false;
		if (!r.g) return true;
		if (o.hideDefaultBranchWorkspace && !r.g.linked) return false;
		if (o.hideDetachedHeadWorkspaces && r.g.branch === "(detached)") return false;
		return !repos || repos.has(r.g.repo);
	};
}
function groupWorkspaceBlocks(rows) {
	const blocks = [];
	for (const r of rows) {
		const k = r.g ? `repo:${r.g.repo}` : `space:${r.w.id}`;
		const last = blocks[blocks.length - 1];
		if (last?.key === k) last.rows.push(r);
		else blocks.push({
			key: k,
			repo: r.g?.repo ?? null,
			rows: [r]
		});
	}
	return blocks;
}
function orderWorkspaceBlocks(blocks, orderBy) {
	if (orderBy === "name") {
		const title = (block) => block.rows[0].g?.name ?? optionTitle(block.rows[0]);
		blocks.sort((a, b) => title(a).localeCompare(title(b)));
	} else if (orderBy === "recent") blocks.sort((a, b) => recentOf(b.rows[0]) - recentOf(a.rows[0]));
}
function applyWorkspaceOptions(rows, o = {}) {
	const hosts = Array.isArray(o.visibleWorkspaceHostIds) ? new Set(o.visibleWorkspaceHostIds) : null;
	const repos = Array.isArray(o.filterRepoIds) && o.filterRepoIds.length ? new Set(o.filterRepoIds) : null;
	const kept = rows.filter(rowFilter(o, hosts, repos));
	if (o.groupBy !== "repo") return sortRows(kept, o.sortBy);
	const blocks = groupWorkspaceBlocks(kept);
	orderWorkspaceBlocks(blocks, o.projectOrderBy);
	return blocks.flatMap((b) => sortRows(b.rows, o.sortBy).map((r, i) => ({
		...r,
		head: i === 0
	})));
}
function mainCheckout(key, g) {
	if (g.worktrees?.[0]) return g.worktrees[0];
	if (g.linked) return null;
	return {
		path: readPair$1(key)[1] ?? null,
		branch: g.branch
	};
}
function unopenedMainRows(gitState, open) {
	const anchored = /* @__PURE__ */ new Set();
	const mainRows = [];
	for (const key of Object.keys(gitState)) {
		const g = gitState[key];
		if (!g || anchored.has(g.repo)) continue;
		anchored.add(g.repo);
		const main = mainCheckout(key, g);
		if (!main?.path) continue;
		const [on] = readPair$1(key);
		const machine = on ?? null;
		const mainKey = JSON.stringify([machine, main.path]);
		if (open.has(mainKey)) continue;
		mainRows.push({
			w: {
				id: `repo:${mainKey}`,
				name: g.name,
				named: false,
				tabs: [],
				active: false,
				status: null,
				machine,
				folder: main.path
			},
			i: -1,
			g: {
				...g,
				top: main.path,
				linked: false,
				branch: main.branch ?? g.branch
			},
			ok: true,
			unopened: true
		});
	}
	return mainRows;
}
function mergeWorktreeRows(rows) {
	const seen = /* @__PURE__ */ new Map();
	const list = [];
	for (const r of rows) {
		const key = r.g ? JSON.stringify([r.w.machine ?? null, r.g.top]) : `space:${r.w.id}`;
		if (seen.has(key)) {
			seen.get(key)?.also?.push(r);
			continue;
		}
		const row = {
			...r,
			key,
			also: []
		};
		seen.set(key, row);
		list.push(row);
	}
	return list;
}
function projectSections(list) {
	const repoGroups = /* @__PURE__ */ new Map();
	for (const r of list) {
		const key = r.g ? r.g.repo : `space:${r.w.id}`;
		if (!repoGroups.has(key)) repoGroups.set(key, []);
		repoGroups.get(key)?.push(r);
	}
	return repoGroups.values();
}
function orderedRepoRows(items) {
	const mainG = items.find((it) => it.g && !it.g.linked)?.g ?? items[0].g;
	const mainWorktrees = items.filter((it) => it.g && !it.g.linked);
	const linkedWorktrees = items.filter((it) => it.g && it.g.linked);
	const ordered = [...mainWorktrees, ...linkedWorktrees];
	const openedTops = new Set(ordered.map((it) => it.g?.top));
	for (const wt of (mainG.worktrees ?? []).slice(1)) {
		if (openedTops.has(wt.path)) continue;
		openedTops.add(wt.path);
		const w = {
			id: `wt:${mainG.repo}:${wt.path}`,
			name: wt.branch || wt.path.split("/").pop(),
			named: false,
			tabs: [],
			active: false,
			status: null,
			machine: items[0].w?.machine ?? null,
			folder: wt.path
		};
		const g = {
			...mainG,
			top: wt.path,
			branch: wt.branch || "",
			linked: true,
			pr: void 0
		};
		ordered.push({
			w,
			i: -1,
			g,
			key: `wt:${wt.path}`,
			also: [],
			unopened: true
		});
	}
	return ordered;
}
function visibleGroups(visibleRows) {
	const groupMap = /* @__PURE__ */ new Map();
	const groups = [];
	for (const r of visibleRows) {
		const k = foldKey(r);
		let g = groupMap.get(k);
		if (!g) {
			g = {
				key: k,
				repo: r.g?.repo ?? null,
				rows: []
			};
			groupMap.set(k, g);
			groups.push(g);
		}
		g.rows.push(r);
	}
	return groups;
}
function collectOpenRows(sp, gitState, loaded, getWhere) {
	const open = /* @__PURE__ */ new Set();
	const rows = [];
	for (let i = 0; i < sp.length; i++) {
		if (!(i in sp)) continue;
		const w = sp[i];
		const key = getWhere(w);
		open.add(key);
		const g = gitState[key] ?? null;
		if (g?.linked && g.worktrees && !g.worktrees.some((wt) => wt.path === g.top)) continue;
		rows.push({
			w,
			i,
			g,
			ok: loaded || key in gitState
		});
	}
	return {
		open,
		rows
	};
}
function projectWorktreePlan({ spaces: sp = [], panes: ps = [], gitState = {}, foldedRepos = /* @__PURE__ */ new Set(), loaded = false, whereFn = where, options = {} } = {}) {
	const getWhere = (w) => whereFn ? whereFn(w, ps) : where(w, ps);
	const { open, rows } = collectOpenRows(sp, gitState, loaded, getWhere);
	const list = mergeWorktreeRows(unopenedMainRows(gitState, open).concat(rows));
	const out = [];
	for (const items of projectSections(list)) {
		const ordered = items[0].g ? orderedRepoRows(items) : items;
		const count = ordered.length - 1;
		ordered.forEach((row, index) => out.push({
			...row,
			head: index === 0,
			kids: count,
			count
		}));
	}
	const visibleRows = applyWorkspaceOptions(out.filter((r) => r.unopened || r.ok), options);
	const rowIndex = new Map(visibleRows.map((r, i) => [r.w.id, i]));
	const projectKeys = [...new Set(visibleRows.filter((r) => r.head).map(foldKey))];
	return {
		groups: visibleGroups(visibleRows),
		list,
		visibleRows,
		projectKeys,
		rowIndex,
		out
	};
}

// src/services/projects/git-identity.ts
async function readGitIdentity(cwd, on) {
	const top = await exec("git", ["rev-parse", "--show-toplevel"], {
		cwd,
		on
	});
	const topDir = top.stdout.trim();
	const common = await exec("git", [
		"rev-parse",
		"--path-format=absolute",
		"--git-common-dir"
	], {
		cwd,
		on
	});
	const commonDir = common.stdout.trim();
	if (top.code !== 0 || common.code !== 0 || !topDir || !commonDir) throw new Error("Incomplete git identity");
	return {
		topDir,
		commonDir,
		name: commonDir.endsWith("/.git") ? base(commonDir.slice(0, -5)) : base(commonDir).replace(/\.git$/, "")
	};
}
async function forkParent(origin, cwd) {
	const q = await exec("gh", [
		"repo",
		"view",
		`${origin.owner}/${origin.repo}`,
		"--json",
		"isFork,parent"
	], { cwd }).catch(() => null);
	if (q?.code !== 0) return null;
	const d = JSON.parse(q.stdout);
	const owner = d?.parent?.owner?.login;
	const repo = d?.parent?.name;
	return d?.isFork && owner && repo ? {
		owner,
		repo
	} : null;
}
async function fillRemoteIdentity(found, cwd, on) {
	const origin = await exec("git", [
		"remote",
		"get-url",
		"origin"
	], {
		cwd,
		on
	});
	const o = origin.code === 0 ? parseRemote(origin.stdout) : null;
	if (!o) return;
	found.head = o.owner;
	const u = await upstreamRemote(cwd, on);
	found.baseRepo = `${(u ?? o).owner}/${(u ?? o).repo}`;
	let slug = u && !(u.owner === o.owner && u.repo === o.repo) ? u : null;
	const parent = !slug && !on ? await forkParent(o, cwd) : null;
	if (parent) {
		slug = {
			host: o.host,
			owner: parent.owner,
			repo: parent.repo
		};
		found.baseRepo = `${parent.owner}/${parent.repo}`;
	}
	found.owner = avatarOwner(o, slug);
}
function avatarOwner(origin, slug) {
	return avatarUrlFor(slug && slug.repo !== origin.repo ? origin : slug ?? origin);
}
async function upstreamRemote(cwd, on) {
	const up = await exec("git", [
		"remote",
		"get-url",
		"upstream"
	], {
		cwd,
		on
	}).catch(() => null);
	return up?.code === 0 ? parseRemote(up.stdout) : null;
}
async function readRemoteIdentity(cwd, on) {
	const found = {
		baseRepo: null,
		head: null,
		owner: null
	};
	try {
		await fillRemoteIdentity(found, cwd, on);
	} catch {}
	return found;
}
function branchOf(status) {
	let branch = null;
	for (const line of status.split("\n")) if (line.startsWith("# branch.head ")) branch = line.slice(14);
	return branch;
}
async function readGitInfo(status, cwd, on) {
	const { topDir, commonDir, name } = await readGitIdentity(cwd, on);
	const { baseRepo, head, owner } = await readRemoteIdentity(cwd, on);
	const info = {
		name,
		top: topDir,
		branch: branchOf(status),
		owner,
		base: baseRepo,
		head,
		repo: JSON.stringify([on, commonDir]),
		linked: commonDir !== `${topDir}/.git`
	};
	const wt = await exec("git", [
		"worktree",
		"list",
		"--porcelain"
	], {
		cwd,
		on
	});
	if (wt.code !== 0) throw new Error("Couldn't list git worktrees");
	info.worktrees = parseWorktreeList(wt.stdout);
	return {
		info,
		commonDir
	};
}
function pullRequestState(pr) {
	if (pr.merged_at) return "merged";
	if (pr.draft) return "draft";
	return String(pr.state ?? "").toLowerCase();
}
function reviewFromPullRequests(list, head) {
	const mine = list.filter((p) => {
		return String(p.head?.repo?.owner?.login ?? p.head?.user?.login ?? p.user?.login ?? "").toLowerCase() === String(head).toLowerCase();
	});
	const first = mine.find((p) => String(p.state ?? "").toLowerCase() === "open") ?? mine[0];
	if (!first?.number) return null;
	const review = {
		number: first.number,
		title: first.title,
		state: pullRequestState(first)
	};
	if (first.html_url) review.url = first.html_url;
	return review;
}
async function isFolderMissing(folder) {
	const result = await exec("test", ["-d", folder]).catch(() => null);
	return result ? result.code !== 0 : false;
}
const readBranchStatus = (cwd, on) => exec("git", [
	"--no-optional-locks",
	"-c",
	"core.fsmonitor=false",
	"status",
	"--porcelain=v2",
	"--branch",
	"--untracked-files=no"
], {
	cwd,
	on
});
const listRepositoryWorktrees = (gitDir, on) => exec("git", [
	"--git-dir",
	gitDir,
	"worktree",
	"list",
	"--porcelain"
], { on });
async function listPullRequests(query, cwd) {
	const result = await exec("gh", ["api", query], { cwd });
	return result.code === 0 ? JSON.parse(result.stdout || "[]") : [];
}
const openUrl = (url, platform) => exec(platform === "macos" ? "open" : "xdg-open", [url]);

// src/declarative-ui/definitions/left-sidebar/indentation.ts
const PROJECT_WORKTREE_CARD_EXTRA_INDENT = 2;
const CARD_ROW_GAP = 2;
const WORKTREE_HIERARCHY_IMMEDIATE_PARENT_STEP = 18 + PROJECT_WORKTREE_CARD_EXTRA_INDENT;
const WORKTREE_HIERARCHY_CHILDREN_INLINE_OFFSET = WORKTREE_HIERARCHY_IMMEDIATE_PARENT_STEP - 4 - 2;
const GROUPED_CARD_TITLE_HEADER_LABEL_OFFSET = 22 - (4 + 1 + 16 + CARD_ROW_GAP - 4);
const PROJECT_GROUP_HEADER_BASE_PADDING = 10;
const PROJECT_GROUP_HEADER_INDENT = 10;
const MAX_PROJECT_GROUP_HEADER_DEPTH = 6;
const clampDepth = (d) => Math.max(0, Math.floor(typeof d === "number" && Number.isFinite(d) ? d : 0));
function getProjectGroupHeaderPaddingLeft(depth) {
	return 10 + Math.min(clampDepth(depth), MAX_PROJECT_GROUP_HEADER_DEPTH) * PROJECT_GROUP_HEADER_INDENT;
}
function getWorktreeCardContentIndent({ isGrouped, groupDepth, worktreeHierarchyDepth }) {
	const worktreeHierarchyIndent = clampDepth(worktreeHierarchyDepth) * 18;
	return isGrouped ? getProjectGroupHeaderPaddingLeft(groupDepth) + GROUPED_CARD_TITLE_HEADER_LABEL_OFFSET + worktreeHierarchyIndent : worktreeHierarchyIndent;
}
function getFolderWorkspaceCardContentIndent({ groupDepth }) {
	return getProjectGroupHeaderPaddingLeft(Math.max(0, clampDepth(groupDepth) - 1)) + GROUPED_CARD_TITLE_HEADER_LABEL_OFFSET;
}
function getFolderWorkspaceCardSurfaceOffset({ isGrouped, groupDepth }) {
	const maxSurfaceOffset = getFolderWorkspaceCardContentIndent({ groupDepth }) - 4 - 2;
	return Math.min(getWorktreeCardSurfaceOffset({
		isGrouped,
		groupDepth
	}), Math.max(0, maxSurfaceOffset));
}
function getWorktreeCardSurfaceOffset({ isGrouped, groupDepth }) {
	return isGrouped ? getProjectGroupHeaderPaddingLeft(groupDepth) - 10 : 0;
}
function getEdgeAlignedWorktreeCardPaddingLeft(contentIndent, applyNewCardStyleStatusIndicatorColumnOffset = false) {
	const indentationReduction = 4 + (applyNewCardStyleStatusIndicatorColumnOffset ? 8 : 0);
	return contentIndent > 0 ? Math.max(2, contentIndent - indentationReduction) : 2;
}
function getFolderWorkspaceRowGeometry({ experimentalNewWorktreeCardStyle, isFolderBackedWorkspaceChild, isGrouped, groupDepth, worktreeHierarchyDepth }) {
	if (experimentalNewWorktreeCardStyle && isFolderBackedWorkspaceChild) {
		const parentGroupDepth = Math.max(0, clampDepth(groupDepth) - 1);
		const contentAnchor = getWorktreeCardContentIndent({
			isGrouped: true,
			groupDepth: parentGroupDepth,
			worktreeHierarchyDepth: 0
		});
		const surfaceOffset = getWorktreeCardSurfaceOffset({
			isGrouped: true,
			groupDepth: parentGroupDepth
		});
		return {
			surfaceOffset,
			cardContentIndent: Math.max(0, contentAnchor - surfaceOffset)
		};
	}
	const contentIndent = isFolderBackedWorkspaceChild ? getFolderWorkspaceCardContentIndent({ groupDepth }) : getWorktreeCardContentIndent({
		isGrouped,
		groupDepth,
		worktreeHierarchyDepth
	});
	const surfaceOffset = isFolderBackedWorkspaceChild ? getFolderWorkspaceCardSurfaceOffset({
		isGrouped: true,
		groupDepth
	}) : getWorktreeCardSurfaceOffset({
		isGrouped,
		groupDepth
	});
	return {
		surfaceOffset,
		cardContentIndent: Math.max(0, contentIndent - surfaceOffset)
	};
}

// src/config/definitions/ui-ids/sidebar-projects-ids.ts
const SIDEBAR_PROJECTS__TIP_ID_PREFIX = "sidebar-projects--tip-";
const SIDEBAR_PROJECTS__MACHINE_ID_PREFIX = "sidebar-projects--machine-";
const SIDEBAR_PROJECTS__MACHINE_STATE_ID_PREFIX = "sidebar-projects--machine-state-";
const SIDEBAR_PROJECTS__MACHINE_CONNECT_ID_PREFIX = "sidebar-projects--machine-connect-";
const SIDEBAR_PROJECTS__MACHINE_ADD_ID_PREFIX = "sidebar-projects--machine-add-";
const SIDEBAR_PROJECTS__MACHINE_FOLD_ID_PREFIX = "sidebar-projects--machine-fold-";
const SIDEBAR_PROJECTS__PULL_REQUEST_ID_PREFIX = "sidebar-projects--pull-request-";
const SIDEBAR_PROJECTS__SAVED_PROJECT_ID_PREFIX = "sidebar-projects--saved-project-";
const SIDEBAR_PROJECTS__SAVED_PROJECT_REMOVE_ID_PREFIX = "sidebar-projects--saved-project-remove-";
const SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX = "sidebar-projects--space-agents-";
const SIDEBAR_PROJECTS__SPACE_UNREAD_ID_PREFIX = "sidebar-projects--space-unread-";
const SIDEBAR_PROJECTS__SPACE_ID_PREFIX = "sidebar-projects--space-";
const SIDEBAR_PROJECTS__SPACE_HEAD_ID_PREFIX = "sidebar-projects--space-head-";
const SIDEBAR_PROJECTS__WORKSPACE_GROUP_COLLAPSE_ID_PREFIX = "sidebar-projects--workspace-group-collapse-";
const SIDEBAR_PROJECTS__WORKSPACE_GROUP_MENU_ID_PREFIX = "sidebar-projects--workspace-group-menu-";
const SIDEBAR_PROJECTS__NEW_WORKSPACE_ID_PREFIX = "sidebar-projects--new-workspace-";
const SIDEBAR_PROJECTS__WORKSPACE_LIST_ID = "sidebar-projects--workspace-list";
const SIDEBAR_PROJECTS__WORKSPACE_CONTENT_ID = "sidebar-projects--workspace-content";
const SIDEBAR_PROJECTS__WORKSPACE_AGENT_ITEM_ID_PREFIX = "sidebar-projects--workspace-agent-item-";

// src/declarative-ui/definitions/left-sidebar/tip.ts
function keyOf(action) {
	const k = keys().find((b) => b.action === action);
	if (!k?.keys.trim()) return "";
	const mac = window()?.platform === "macos";
	const names = mac ? {
		ctrl: "⌃",
		alt: "⌥",
		shift: "⇧",
		cmd: "⌘",
		fn: "fn"
	} : {
		ctrl: "Ctrl",
		alt: "Alt",
		shift: "Shift",
		cmd: "Super",
		fn: "Fn"
	};
	const alias = {
		secondary: mac ? "cmd" : "ctrl",
		super: "cmd",
		win: "cmd"
	};
	return k.keys.trim().split(/\s+/).map((stroke) => {
		const parts = stroke.split("-");
		let key = parts.pop() ?? "";
		if (key === "") {
			key = "-";
			parts.pop();
		}
		const held = new Set(parts.map((m) => alias[m.toLowerCase()] ?? m.toLowerCase()));
		if (/^[A-Z]$/.test(key)) held.add("shift");
		const label = key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1).toLowerCase();
		return [...Object.entries(names).filter(([modifier]) => held.has(modifier)).map(([, name]) => name), label].join(mac ? "" : "+");
	}).join(" ");
}
function tip({ hoveredTipId, t, id, label, trigger, action, hint, below, delay = 150 }) {
	const key = action ? keyOf(action) : "";
	return HoverCard.new(`${SIDEBAR_PROJECTS__TIP_ID_PREFIX}${id}`).anchor(below ? "top_center" : "bottom_center").open_delay(delay).close_delay(0).trigger(trigger).content(hoveredTipId !== id ? div() : v_flex().when(below, (el) => el.mt(4)).when(!below, (el) => el.mb(4)).px(8).py(4).rounded(6).border(1).border_color(t.border).bg(t.chrome).shadow_md().text_size(12).text_color(t.foreground).child(div().child(key ? `${label} (${key})` : label)).when(Boolean(hint), (el) => el.child(div().text_color(t.muted).child(hint ?? ""))));
}
function tipIcon(view, t, { id, triggerId = id, label, statusIcon, ...options }) {
	if (!label) return statusIcon;
	const lit = div().id(triggerId).flex_none().on_hover((on, cx) => {
		if (on) view.hoveredTipId = id;
		else if (view.hoveredTipId === id) view.hoveredTipId = null;
		cx.notify();
	}).child(statusIcon);
	return tip({
		hoveredTipId: view.hoveredTipId,
		t,
		id,
		label,
		trigger: lit,
		action: options.action,
		hint: options.hint,
		below: options.below,
		delay: options.delay
	});
}

// src/config/system-settings/keyboard.ts
const KEYBOARD__ENTER_KEY = "enter";

// src/declarative-ui/definitions/left-sidebar/focus.ts
const MODE = "t3-focus";
const POOL = 64;
const notify$1 = (view, cx) => {
	if (view.notify) view.notify(cx);
	else cx.notify();
};
function stopsInit(view, cx, kind) {
	view.fs = {
		handles: /* @__PURE__ */ new Map(),
		free: Array.from({ length: POOL }, () => cx.focus_handle()),
		modal: kind === "modal",
		me: String(Math.random()),
		keyboard: false,
		watch: null,
		last: null,
		hold: null
	};
	if (kind === "entry" && shared(MODE)) setShared(MODE, null);
}
function handleOf(s, id) {
	let h = s.handles.get(id);
	if (!h) {
		const free = s.free.pop();
		if (free) {
			s.handles.set(id, free);
			h = free;
		}
	}
	return h;
}
function focusedStopId(view) {
	const s = view.fs;
	if (!s?.keyboard) return null;
	for (const [id, h] of s.handles) if (h.is_focused()) return id;
	return null;
}
function within(view, ids) {
	return ids.includes(focusedStopId(view));
}
function watch(view, cx) {
	const s = view.fs;
	if (s.watch) return;
	let lost = 0, seen = focusedStopId(view);
	s.watch = cx.timer.every(150, (tickCx) => {
		const id = focusedStopId(view);
		if (id !== seen) {
			seen = id;
			notify$1(view, tickCx);
		}
		if (id || s.hold?.()) {
			lost = 0;
			s.last = id ?? s.last;
			return;
		}
		if (++lost < 3) return;
		s.watch?.cancel();
		s.watch = null;
		s.keyboard = false;
		if (shared(MODE) === s.me) setShared(MODE, null);
		notify$1(view, tickCx);
	});
}
function enter(view, cx, first) {
	const s = view.fs;
	const h = handleOf(s, s.last ?? first);
	s.last = null;
	s.keyboard = true;
	setShared(MODE, s.me);
	h?.focus();
	watch(view, cx);
	notify$1(view, cx);
}
function focusRoot(view, el) {
	const s = view.fs;
	if (!s.modal && !shared(MODE)) {
		s.free.push(...s.handles.values());
		s.handles.clear();
		return el;
	}
	return el.on_key_up((e, cx) => {
		if (e.key !== "tab") return;
		s.keyboard = true;
		const id = focusedStopId(view);
		if (!id) {
			s.keyboard = false;
			return;
		}
		s.last = id;
		while (s.free.length < POOL / 4) s.free.push(cx.focus_handle());
		if (!s.modal) setShared(MODE, s.me);
		watch(view, cx);
		notify$1(view, cx);
	}).on_mouse_down("left", (_e, cx) => {
		s.keyboard = false;
		notify$1(view, cx);
	});
}
function stop(view, t, id, el, { radius = 6, enter: act, handle } = {}) {
	const s = view.fs;
	if (!s.modal && !shared(MODE)) return el;
	if (handle) s.handles.set(id, handle);
	const h = handleOf(s, id);
	if (!h) return el;
	return el.track_focus(h).tab_index(0).when(Boolean(act), (e) => e.on_key_down((k, cx) => {
		if (k.keystroke !== "enter" && k.keystroke !== "space" || !h.is_focused()) return;
		cx.stop_propagation();
		act?.();
		notify$1(view, cx);
	})).when(s.keyboard && h.is_focused(), (e) => e.relative().child(div().absolute().inset_0().rounded(radius).border(2).border_color(t.accent)));
}

// src/config/definitions/workspace-card-assets.ts
const WORKSPACE_CARD__AGENT_ICON_PATHS = Object.freeze({
	codex: PRODUCT_ASSET__CODEX_HEADER_SVG,
	omp: PRODUCT_ASSET__OMP_SVG,
	gemini: PRODUCT_ASSET__GEMINI_PNG,
	cursor: PRODUCT_ASSET__CURSOR_PNG,
	grok: PRODUCT_ASSET__GROK_PNG,
	qoder: PRODUCT_ASSET__QODER_PNG,
	hermes: PRODUCT_ASSET__HERMES_PNG,
	"dsh-tui": PRODUCT_ASSET__DSH_PNG,
	droid: PRODUCT_ASSET__DROID_SVG,
	kilo: PRODUCT_ASSET__KILO_SVG,
	aider: PRODUCT_ASSET__AIDER_SVG
});

// src/config/ui-settings/agent-status-colors.ts
const AGENT_STATUS__COLORS = {
	[AGENT_STATUS.blocked]: "#ea580c",
	[AGENT_STATUS.working]: "#eab308",
	[AGENT_STATUS.done]: "#10b981",
	[AGENT_STATUS.idle]: "#73737366"
};

// src/declarative-ui/definitions/left-sidebar/status.ts
const DEFAULT_COLORS = AGENT_STATUS__COLORS;
const box = (size) => div().size(size).flex_none().flex().items_center().justify_center();
const dot = (size, inner, color) => box(size).child(div().size(inner).rounded_full().flex_none().bg(color));
function statusIcon(status, size = 12, colors = DEFAULT_COLORS) {
	const c = colors ?? DEFAULT_COLORS;
	if (status === AGENT_STATUS.blocked) return box(size).child(svg(PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG).size(size).flex_none().text_color(c.blocked ?? DEFAULT_COLORS.blocked));
	if (status === AGENT_STATUS.working) return box(size).child(svg(PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG).size(12).flex_none().text_color(c.working ?? DEFAULT_COLORS.working).spin(1e3));
	const emerald = status === AGENT_STATUS.done || status === AGENT_STATUS.idle;
	return dot(size, 8, emerald ? c.done ?? DEFAULT_COLORS.done : DEFAULT_COLORS.idle);
}
function agentStateIcon(status, colors = DEFAULT_COLORS) {
	const c = colors ?? DEFAULT_COLORS;
	const size = 10, inner = 6;
	if (status === AGENT_STATUS.blocked) return box(size).child(svg(PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG).size(size).flex_none().text_color(c.blocked ?? DEFAULT_COLORS.blocked));
	if (status === AGENT_STATUS.working) return box(size).child(svg(PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG).size(inner).flex_none().text_color(c.working ?? DEFAULT_COLORS.working).spin(1e3));
	if (status === AGENT_STATUS.done) return box(size).child(svg(PRODUCT_ASSET__CIRCLE_CHECK_SVG).size(size).flex_none().text_color(c.done ?? DEFAULT_COLORS.done));
	return dot(size, inner, c[status] ?? c.idle ?? DEFAULT_COLORS[status] ?? DEFAULT_COLORS.idle);
}

// src/declarative-ui/definitions/left-sidebar/workspace-card.ts
const SUMMARY_ORDER = [
	"blocked",
	"working",
	"done",
	"idle"
];
const AGENTS_WITH_ORIGINAL_LOGO_COLORS = /* @__PURE__ */ new Set([
	"omp",
	"droid",
	"kilo"
]);
function workspaceAgentTitle(a, w) {
	const label = a.title || a.app || a.program?.name || "agent";
	return label === w.name || label === `π: ${w.name}` ? a.app || a.program?.name || "agent" : label;
}
function agentIcon(a, size, t) {
	const p = a.program;
	const app = a.app ?? "";
	const override = Object.hasOwn(WORKSPACE_CARD__AGENT_ICON_PATHS, app) ? WORKSPACE_CARD__AGENT_ICON_PATHS[app] : null;
	if (override === "mono") return p?.icon ? svg(p.icon).size(size).flex_none().text_color(t.muted) : null;
	if (override) return AGENTS_WITH_ORIGINAL_LOGO_COLORS.has(app) || !override.endsWith(".svg") ? image(override).w(size).h(size).flex_none() : svg(override).size(size).flex_none().text_color(t.muted);
	if (!p?.icon) return null;
	return p.tint ? svg(p.icon).size(size).flex_none().text_color(t.muted) : image(p.icon).w(size).h(size).flex_none();
}
function workspaceAgentListItem(a, t, w) {
	const type = agentIcon(a, 13, t);
	const title = workspaceAgentTitle(a, w);
	return h_flex().id(`${SIDEBAR_PROJECTS__WORKSPACE_AGENT_ITEM_ID_PREFIX}${a.address}`).role("button").accessibility_label(title).min_w(0).h(24).px(4).gap(4).items_center().text_size(11).line_height("11px").text_color(t.muted).hover((s) => s.bg("#4040402e")).cursor_pointer().on_click((_e, cx) => {
		cx.stop_propagation();
		if (agents().some((x) => x.address === a.address)) run(HERDR__COMMAND_ID.agentFocus, { terminal: a.address });
	}).on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_mouse_up("left", (_e, cx) => cx.stop_propagation()).child(agentStateIcon(a.status)).when(Boolean(type), (el) => type ? el.child(type) : el).child(div().min_w(0).flex_1().truncate().child(title));
}
function summaryGroups(mine) {
	const groups = SUMMARY_ORDER.map((state) => ({
		state,
		count: mine.reduce((n, a) => n + (a.status === state ? 1 : 0), 0)
	})).filter((entry) => entry.count > 0);
	return {
		visible: groups.slice(0, 3),
		hiddenCount: groups.slice(3).reduce((n, entry) => n + entry.count, 0)
	};
}
function agentSummaryGroup(group, mine, t) {
	const icons = [];
	for (const agent of mine) {
		if (agent.status !== group.state) continue;
		const icon = agentIcon(agent, 13, t);
		if (icon) icons.push(icon);
		if (icons.length === 3) break;
	}
	const hidden = group.count - icons.length;
	return h_flex().flex_none().items_center().gap(2).rounded(2).px(4).py(2).bg("#2a2a2ab3").child(agentStateIcon(group.state)).child(h_flex().flex_none().items_center().pl(2).children(icons.map((type, i) => div().size(16).flex_none().flex().items_center().justify_center().rounded_full().border_1().border_color("#ffffff0d").bg(t.chrome).when(i > 0, (el) => el.ml(-2)).child(type)))).when(hidden > 0, (el) => el.child(div().flex_none().text_size(10).text_color(t.dim).child(`+${hidden}`)));
}
function workspaceAgentList(owner, row, mine, t) {
	const expanded = owner.expandedAgents.has(row.w.id);
	return v_flex().min_w(0).mt(4).gap(2).child(workspaceAgentListTrigger(owner, row, mine, t)).when(expanded, (el) => el.child(expandedWorkspaceAgentRows(row.w, mine, t)));
}
function workspaceAgentListTrigger(owner, { w, also }, mine, t) {
	const expanded = owner.expandedAgents.has(w.id);
	const others = otherTabs({
		w,
		also
	}, mine);
	const otherLabel = `${others.length} other tab${others.length === 1 ? "" : "s"}`;
	const listLabel = `${mine.length} agent${mine.length === 1 ? "" : "s"}`;
	const { visible, hiddenCount } = summaryGroups(mine);
	const chevron = sharedAsset$1(`${PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS}chevron-${expanded ? "down" : "right"}.svg`);
	return h_flex().id(`${SIDEBAR_PROJECTS__SPACE_AGENTS_ID_PREFIX}${w.id}`).h(24).w_full().min_w(0).px(4).gap(4).items_center().rounded(2).text_size(11).line_height("11px").text_color(t.muted).cursor_pointer().role("button").accessibility_label(expanded ? `Collapse ${listLabel}` : `Expand ${listLabel}`).when(!expanded, (el) => el.border_1().border_color("#ffffff0d").bg("#35353559")).hover((s) => s.bg("#f0f0f009")).on_click((_e, cx) => {
		cx.stop_propagation();
		owner.toggleAgents(w.id, cx);
	}).on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_mouse_up("left", (_e, cx) => cx.stop_propagation()).when(expanded, (el) => el.child(div().min_w(0).flex_1().truncate().px(4).font_medium().child(listLabel))).when(!expanded, (el) => el.child(h_flex().min_w(0).flex_1().items_center().gap(4).overflow_hidden().children(visible.map((group) => agentSummaryGroup(group, mine, t))).when(hiddenCount > 0, (s) => s.child(div().flex_none().text_size(10).text_color(t.dim).child(`+${hiddenCount}`))))).when(others.length > 0, (el) => el.child(div().flex_none().text_size(10).text_color(t.dim).child(otherLabel))).child(svg(chevron).size(12).flex_none());
}
function expandedWorkspaceAgentRows(w, mine, t) {
	return v_flex().min_w(0).gap(2).pt(2).children(mine.map((a) => workspaceAgentListItem(a, t, w)));
}
function rolledUpStatus(group) {
	const rank = (status) => status ? AGENT_STATUS_RANK[status] ?? 0 : 0;
	return group.map((s) => s.status).reduce((best, status) => rank(status) > rank(best) ? status ?? best : best, null);
}
function cardTitle(w, branch, review) {
	return w.named ? w.name : review?.title || branch || w.name;
}
function cardGeometry(g) {
	return getFolderWorkspaceRowGeometry({
		experimentalNewWorktreeCardStyle: false,
		isFolderBackedWorkspaceChild: !g,
		isGrouped: Boolean(g),
		groupDepth: g ? 0 : 1,
		worktreeHierarchyDepth: 0
	});
}
function activateCard(w, g, unopened = false) {
	if (unopened) run(HERDR__COMMAND_ID.spaceNew, {
		folder: g?.top ?? w.folder,
		machine: w.machine ?? ""
	});
	else run(HERDR__COMMAND_ID.spaceSelect, { id: w.id });
	run(HERDR__COMMAND_ID.layoutSelect, {
		stack: LAYOUT__MAIN_CONTENT_ID,
		child: LAYOUT__TERMINAL_PAGE_ID
	});
}
function dropIndicator(owner, pos) {
	const fromIndex = owner.pressedWorkspaceId ? owner.rowIndex?.get(owner.pressedWorkspaceId) ?? -1 : -1;
	return div().absolute().left(12).right(8).h(12).items_center().when(fromIndex >= 0 && fromIndex < pos, (line) => line.bottom(-6)).when(fromIndex < 0 || fromIndex > pos, (line) => line.top(-6)).child(h_flex().w_full().items_center().child(div().size(6).flex_none().rounded_full().bg("#737373")).child(div().h(2).flex_1().rounded_full().bg("#737373")).child(div().size(6).flex_none().rounded_full().bg("#737373")));
}
function pressCard(owner, w, unopened = false) {
	if (unopened) return;
	owner.pressedWorkspaceId = w.id;
	owner.dropTargetWorkspaceId = w.id;
}
function dragOverCard(owner, w, cx) {
	const source = spaces().find((s) => s.id === owner.pressedWorkspaceId);
	const over = source && (source.machine ?? null) === (w.machine ?? null) ? w.id : null;
	if (owner.pressedWorkspaceId !== null && owner.dropTargetWorkspaceId !== over) {
		owner.dropTargetWorkspaceId = over;
		owner.notify(cx);
	}
}
function releaseCard(owner, { w, g, unopened }, e, cx) {
	if (unopened) {
		activateCard(w, g, true);
		owner.notify(cx);
		return;
	}
	if (e.click_count === 2) {
		owner.pressedWorkspaceId = null;
		owner.dropTargetWorkspaceId = null;
		run("space.rename", { id: w.id });
		owner.notify(cx);
		return;
	}
	const from = owner.pressedWorkspaceId;
	const over = owner.dropTargetWorkspaceId;
	owner.pressedWorkspaceId = null;
	owner.dropTargetWorkspaceId = null;
	if (from !== null && over === w.id && from !== w.id) {
		const index = spaces().findIndex((s) => s.id === w.id);
		if (index !== -1) run("space.move", {
			id: from,
			index: index + 1
		});
	} else if (from === w.id) activateCard(w, g, false);
	owner.notify(cx);
}
function workspaceStatusIndicatorColumn(owner, w, t, dot) {
	const unread = owner.unread.has(w.id);
	const hot = owner.statusIndicatorColumnHot === w.id;
	return div().flex_none().w(16).flex().items_start().justify_center().pt(2).child(div().id(`${SIDEBAR_PROJECTS__SPACE_UNREAD_ID_PREFIX}${w.id}`).size(16).flex_none().flex().items_center().justify_center().rounded(4).cursor_pointer().role("button").accessibility_label(unread ? "Mark as read" : "Mark as unread").tooltip(unread ? "Mark as read" : "Mark as unread").hover((s) => s.bg(t.hover)).on_hover((on, cx) => {
		if (on === (owner.statusIndicatorColumnHot === w.id)) return;
		owner.statusIndicatorColumnHot = on ? w.id : null;
		owner.notify(cx);
	}).on_click((_e, cx) => {
		cx.stop_propagation();
		owner.toggleUnread(w.id, cx);
	}).on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_mouse_up("left", (_e, cx) => cx.stop_propagation()).when(unread, (el) => el.child(svg(PRODUCT_ASSET__BELL_FILLED_SVG).size(13).flex_none().text_color("#f59e0b"))).when(!unread && hot, (el) => el.child(svg(PRODUCT_ASSET__BELL_CONTEXT_MENU_SVG).size(12).flex_none().text_color(t.muted))).when(!unread && !hot, (el) => el.child(statusIcon(dot, 12))));
}
function cardTitleRow({ w, g }, title, t) {
	const isPrimary = Boolean(g && !g.linked);
	return h_flex().w_full().min_w(0).gap(6).items_center().child(div().min_w(0).max_w(150).truncate().text_size(13).line_height("20px").text_color(t.foreground).when(title === (g?.branch ?? w.branch), (el) => el.tooltip(title ?? "")).child(title ?? "")).when(isPrimary, (el) => el.child(div().flex_none().h(16).px(6).rounded(4).border_1().border_color("#f0f0f033").bg("#f0f0f00f").text_size(10).font_medium().line_height("14px").text_color("#f0f0f0b3").child("primary"))).child(div().flex_1());
}
function cardMetadataRow(owner, { w, g }, t, { metaText, metaMono }) {
	return h_flex().w_full().min_w(0).items_center().when(Boolean(metaText), (row) => row.child(div().min_w(0).truncate().text_size(11).line_height("11px").text_color(t.muted).when(metaMono, (m) => m.font_family("JetBrains Mono")).child(metaText ?? ""))).child(div().flex_1()).when(Boolean(owner.reviewOf(g)), (row) => row.child(owner.pullRequestStatusBadge(owner.reviewOf(g) ?? null, t, w.id, g)));
}
function cardText(owner, row, t, data) {
	const { g } = row;
	const { title, metaText, others, mine, agentBlockOf } = data;
	const otherLabel = `${others.length} other tab${others.length === 1 ? "" : "s"}`;
	return v_flex().flex_1().min_w(0).gap(6).child(cardTitleRow(row, title, t)).when(Boolean(metaText) || Boolean(owner.reviewOf(g)), (el) => el.child(cardMetadataRow(owner, row, t, data))).when(mine.length > 0, (el) => el.child(agentBlockOf())).when(others.length > 0 && mine.length === 0, (el) => el.child(div().mt(4).px(4).text_size(11).line_height("11px").text_color(t.muted).child(otherLabel)));
}
function workspaceCard(owner, row, t, ps, mine) {
	const { w, g, also, unopened, pos } = row;
	const group = [w, ...(also ?? []).map((a) => a.w)];
	const on = group.some((s) => s.active);
	const text = {
		title: cardTitle(w, g?.branch ?? w.branch ?? null, owner.reviewOf(g)),
		metaText: g ? null : base(place(w, ps)),
		metaMono: !g,
		others: otherTabs({
			w,
			also
		}, mine),
		mine,
		agentBlockOf: () => workspaceAgentList(owner, {
			w,
			also
		}, mine, t)
	};
	const { surfaceOffset, cardContentIndent } = cardGeometry(g);
	const pressed = owner.pressedWorkspaceId;
	const isPressed = pressed === w.id && owner.dropTargetWorkspaceId !== w.id;
	const isDrop = pressed !== null && owner.dropTargetWorkspaceId === w.id && pressed !== w.id;
	return stop(owner, t, `${SIDEBAR_PROJECTS__SPACE_ID_PREFIX}${w.id}`, v_flex().relative().id(`${SIDEBAR_PROJECTS__SPACE_ID_PREFIX}${w.id}`).ml(4 + surfaceOffset).pr(6).pt(5).pb(6).flex_none().rounded(8).border_1().border_color("#00000000").role("button").accessibility_label(w.name ?? "Workspace").when(on, (el) => el.bg("#3e3e3e").border_color("#f0f0f02e")).when(isPressed, (el) => el.opacity(.5)).when(isDrop, (el) => el.child(dropIndicator(owner, pos ?? 0))).on_mouse_down("left", () => pressCard(owner, w, unopened)).on_mouse_move((_e, cx) => dragOverCard(owner, w, cx)).on_mouse_up("left", (e, cx) => releaseCard(owner, row, e, cx)).on_mouse_down("right", () => owner.menu(w, g)).child(h_flex().w_full().min_w(0).items_start().gap(2).pl(getEdgeAlignedWorktreeCardPaddingLeft(cardContentIndent, false)).child(workspaceStatusIndicatorColumn(owner, w, t, rolledUpStatus(group))).child(cardText(owner, row, t, text))), {
		radius: 8,
		enter: () => activateCard(w, g, unopened)
	});
}
function sharedAsset$1(path) {
	return SIDEBAR_PROJECTS__SHARED_ASSET_PATHS[path] ?? `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`;
}

// src/config/definitions/agent-settings-selection.ts
const GLOBAL_SELECTION_KEY = "global";
const ADD_PROVIDER_SELECTION_KEY = "provider-action:add";
const PROVIDER_SELECTION_KEY_PREFIX = "provider:";

// src/config/definitions/ui-ids/agent-settings-ids.ts
const AGENT_SETTINGS__ADD_PROVIDER_ROW_ID = "agent-settings--add-provider-row";
const AGENT_SETTINGS__GROUP_PANEL_MODEL_PROVIDERS_ID = "agent-settings--group-panel-model-providers";
const AGENT_SETTINGS__ADD_MORE_SELECTION_PROVIDER_ID = "agent-settings--add-more-selection-provider";
const AGENT_SETTINGS__SELECT_GLOBAL_ID = "agent-settings--select-global";
const AGENT_SETTINGS__SIDEBAR_ID = "agent-settings--sidebar";
const AGENT_SETTINGS__AVATAR_HIGHLIGHT_ID_PREFIX = "agent-settings--avatar-highlight-";
const AGENT_SETTINGS__AGENT_ROW_ID_PREFIX = "agent-settings--agent-row-";
const AGENT_SETTINGS__SELECT_PROVIDER_ID_PREFIX = "agent-settings--select-provider-";
const AGENT_SETTINGS__PROVIDER_ROW_ID_PREFIX = "agent-settings--provider-row-";
const AGENT_SETTINGS__SELECT_AGENT_ID_PREFIX = "agent-settings--select-agent-";
const AGENT_SETTINGS__AGENT_ENABLE_SWITCH_ID_PREFIX = "agent-settings--agent-enable-switch-";
const AGENT_SETTINGS__SIDEBAR_INSTALL_AGENT_ID_PREFIX = "agent-settings--sidebar-install-agent-";
const AGENT_SETTINGS__GLOBAL_SELECTION_INDICATOR_ID = "agent-settings--global-selection-indicator";
const AGENT_SETTINGS__PROVIDER_SELECTION_INDICATOR_ID_PREFIX = "agent-settings--provider-selection-indicator-";
const AGENT_SETTINGS__AGENT_SELECTION_INDICATOR_ID_PREFIX = "agent-settings--agent-selection-indicator-";
const AGENT_SETTINGS__GROUP_TRIGGER_ID_PREFIX = "agent-settings--group-trigger-";
const AGENT_SETTINGS__GROUP_PANEL_ID_PREFIX = "agent-settings--group-panel-";
const AGENT_SETTINGS__GLOBAL_ROW_ID = "agent-settings--global-row";
const AGENT_SETTINGS__GLOBAL_AVATAR_HIGHLIGHT_ID = "agent-settings--global-avatar-highlight";
const AGENT_SETTINGS__OPEN_GLOBAL_SETTINGS_BUTTON_ID = "agent-settings--open-global-settings-button";

// src/declarative-ui/extensions/theme-color.ts
function themeColor(token) {
	return token;
}

// src/declarative-ui/definitions/logo-icon.ts
function logoIcon(row, size, t) {
	if (row.icon) {
		const iconPath = row.icon;
		if (row.tint) return svg(iconPath).size(size).flex_none().text_color(themeColor(t.muted));
		return image(iconPath).w(size).h(size).flex_none().rounded(3);
	}
	return div().size(size).flex_none().rounded(3).bg(themeColor(t.raised)).flex().items_center().justify_center().text_size(Math.round(size * .55)).text_color(themeColor(t.muted)).child((row.name ?? "?").slice(0, 1).toUpperCase());
}

// src/declarative-ui/extensions/list-viewport.ts
const FULLY_VISIBLE_ITEM_COUNT = 5;
const VISIBLE_ITEM_COUNT = FULLY_VISIBLE_ITEM_COUNT + .5;
function viewportHeight(count, rowHeight, gap = 0) {
	if (count <= 0) return 0;
	if (count <= FULLY_VISIBLE_ITEM_COUNT) return count * rowHeight + (count - 1) * gap;
	return FULLY_VISIBLE_ITEM_COUNT * (rowHeight + gap) + rowHeight / 2;
}
const scrolls = (count) => count > FULLY_VISIBLE_ITEM_COUNT;

// src/config/ui-settings/agent-settings/sidebar.ts
const SIDEBAR__WIDTH_PX = 76;
const ROW__HEIGHT_PX = 60;
const AGENT_LIST_ITEM__LOGO_BUTTON_SIZE_PX = 46;
const AGENT_LIST_ITEM__LOGO_BUTTON_RADIUS_PX = 13;
const SELECTION_INDICATOR__WIDTH_PX = 5;
const SELECTION_INDICATOR__IDLE_HEIGHT_PX = 10;
const SELECTION_INDICATOR__SELECTED_HEIGHT_PX = 40;
const SELECTION_INDICATOR__HOVER_HEIGHT_PX = 20;
const GROUP__LEFT_OFFSET_PX = 9;
const GROUP__WIDTH_PX = 58;
const GROUP__RADIUS_PX = 16;
const GROUP__GAP_PX = 8;
const ENABLE_SWITCH__TOP_OFFSET_PX = 38;
const GLOBAL_LOGO__ICON_SIZE_PX = 25;
const AGENT_LOGO__SIZE_PX = 28;
const AGENT_LOGO__MISSING_OPACITY = .45;

// src/declarative-ui/definitions/left-sidebar/agent-list.ts
function agentListGeometry(selected = false, hovered = false) {
	const idleHeight = hovered ? 20 : 10;
	const height = selected ? 40 : idleHeight;
	return {
		logoButtonLeft: (76 - 46) / 2,
		logoButtonTop: (60 - 46) / 2,
		indicatorLeft: 0,
		indicatorTop: (60 - height) / 2,
		indicatorHeight: height
	};
}
function agentListViewport(count) {
	return {
		height: viewportHeight(count, 60),
		scroll: scrolls(count)
	};
}
function agentListRows(rows) {
	return [...rows.filter((row) => row.installed), ...rows.filter((row) => !row.installed)];
}
function agentListControl(row) {
	return row.installed ? {
		kind: "switch",
		checked: Boolean(row.enabled)
	} : { kind: "install" };
}

// src/declarative-ui/extensions/selection-ui.ts
const MOTION$1 = {
	duration: 200,
	easing: "ease-out"
};
function hoverHighlight(hovered, t, radius) {
	return div().absolute().inset_0().rounded(radius).bg(themeColor(t.hover)).opacity(hovered ? 1 : 0).transition("opacity", MOTION$1);
}

// src/declarative-ui/native/toggle-switch.ts
const THUMB_TRANSITION = {
	duration: 200,
	easing: "ease-out"
};
function ToggleSwitch(id, label, { t, checked, onActivate, onHoverChange }) {
	const trackColor = checked ? t.accent : t.ring;
	const thumbLeft = checked ? 27 - 11 - 4 : 2;
	const frame = div().id(id).w(27).h(17).flex().items_center().justify_center().role("switch").checked(checked).accessibility_label(label);
	return (onHoverChange === void 0 ? frame : frame.on_hover((hovered, cx) => onHoverChange(hovered, cx))).cursor_pointer().on_click(onActivate).child(div().relative().w(27).h(17).rounded_full().bg(trackColor).border_1().border_color(trackColor).hover((s) => s.border_color(t.foreground)).child(div().absolute().top(2).left(thumbLeft).size(11).rounded_full().bg(t.foreground).transition("left", THUMB_TRANSITION)));
}

// src/services/agent-settings/sidebar-order.ts
const AGENT_LIST_ORDER_KEY = "rail.order";
function isStringArray(value) {
	return Array.isArray(value) && value.every((item) => typeof item === "string");
}
function readAgentListOrder() {
	const raw = shared(AGENT_LIST_ORDER_KEY);
	const record = raw !== null && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
	return {
		unofficial: isStringArray(record.unofficial) ? [...record.unofficial] : [],
		providers: isStringArray(record.providers) ? [...record.providers] : []
	};
}
function persistAgentListOrder(order) {
	setShared(AGENT_LIST_ORDER_KEY, order);
}
function applyAgentListOrder(list, order, keyOf) {
	const byKey = /* @__PURE__ */ new Map();
	for (const item of list) byKey.set(keyOf(item), item);
	const ordered = [];
	const seen = /* @__PURE__ */ new Set();
	for (const key of order) {
		const item = byKey.get(key);
		if (item && !seen.has(key)) {
			ordered.push(item);
			seen.add(key);
		}
	}
	for (const item of list) if (!seen.has(keyOf(item))) {
		ordered.push(item);
		seen.add(keyOf(item));
	}
	return ordered;
}
function moveInOrder(base, key, target) {
	if (!base.includes(key)) return base.slice();
	const rest = base.filter((item) => item !== key);
	rest.splice(Math.max(0, Math.min(target, rest.length)), 0, key);
	return rest;
}
function dragSlot(pointerY, pressOffset, rowHeight, count) {
	const slot = Math.floor((pointerY - pressOffset + rowHeight / 2) / rowHeight);
	return Math.max(0, Math.min(count - 1, slot));
}

// src/declarative-ui/definitions/left-sidebar/agent-list-view.ts
const MOTION = {
	duration: 200,
	easing: "ease-out"
};
const LITELLM_ICON = PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_PNG;
const LOGO_BUTTON_RIGHT = (76 + 46) / 2;
const HEALTH_LABEL = {
	healthy: "Healthy",
	checking: "Checking",
	unhealthy: "Unhealthy",
	unknown: "Not checked"
};
function litellmBadge(t, size = 14) {
	return div().absolute().right(1).bottom(1).size(size).rounded_full().bg(t.surface).border_2().border_color(t.surface).flex().items_center().justify_center().tooltip("LiteLLM enabled").child(image(LITELLM_ICON).w(size - 4).h(size - 4).rounded_full());
}
function hoverTracker(owner, key) {
	return (inside, cx) => {
		if (!inside && owner.hoveredAgentId !== key) return;
		const next = inside ? key : null;
		if (next === owner.hoveredAgentId) return;
		owner.hoveredAgentId = next;
		cx.notify();
	};
}
function getAgentSelectionState(owner, row) {
	const global = row.key === "global";
	const selected = owner.agentListSelection === row.key;
	const hovered = owner.hoveredAgentId === row.key;
	return {
		global,
		selected,
		hovered,
		logoButtonHovered: hovered && owner.agentListControlHover !== row.key,
		geometry: agentListGeometry(selected, hovered),
		label: global ? "Global Agent Settings" : row.name ?? ""
	};
}
function indicator(id, g, t) {
	return div().absolute().left(g.indicatorLeft).top(0).bottom(0).w(5).flex().items_center().child(div().id(id).w_full().h(g.indicatorHeight).rounded_r(5).bg(t.foreground).transition("height", MOTION));
}
function selectableAvatar(options) {
	return div().id(options.id).absolute().left(options.geometry.logoButtonLeft).top(options.geometry.logoButtonTop).size(46).rounded(options.radius).bg(options.fill).flex().items_center().justify_center().cursor_pointer().role("button").accessibility_label(options.label).tooltip(options.label).on_click((_e, cx) => options.onSelect(cx));
}
function agentLogoButton(owner, row, t, logoButtonFill, s) {
	return selectableAvatar({
		id: s.global ? AGENT_SETTINGS__SELECT_GLOBAL_ID : `${AGENT_SETTINGS__SELECT_AGENT_ID_PREFIX}${row.key}`,
		geometry: s.geometry,
		label: s.label,
		fill: logoButtonFill,
		radius: 13,
		onSelect: (cx) => owner.selectAgentList(row.key, cx)
	}).child(div().id(s.global ? AGENT_SETTINGS__GLOBAL_AVATAR_HIGHLIGHT_ID : `${AGENT_SETTINGS__AVATAR_HIGHLIGHT_ID_PREFIX}${row.key}`).absolute().inset_0().rounded(13).bg(t.hover).opacity(s.selected || s.logoButtonHovered ? 1 : 0).transition("opacity", MOTION)).child(div().size_full().relative().flex().items_center().justify_center().child(s.global ? svg(PRODUCT_ASSET__BOT_SVG).size(25).text_color(t.foreground) : div().when(!row.installed, (el) => el.opacity(AGENT_LOGO__MISSING_OPACITY)).child(logoIcon(row, 28, t))).when(!s.global && owner.litellmEnabled, (el) => el.child(litellmBadge(t))));
}
function agentListItem(owner, row, t, logoButtonFill = t.raised) {
	const s = getAgentSelectionState(owner, row);
	const control = s.global || row.installed === void 0 ? null : agentListControl(row);
	return div().id(s.global ? AGENT_SETTINGS__GLOBAL_ROW_ID : `${AGENT_SETTINGS__AGENT_ROW_ID_PREFIX}${row.key}`).relative().w(76).h(60).flex_none().on_hover(hoverTracker(owner, row.key)).child(indicator(s.global ? AGENT_SETTINGS__GLOBAL_SELECTION_INDICATOR_ID : `${AGENT_SETTINGS__AGENT_SELECTION_INDICATOR_ID_PREFIX}${row.key}`, s.geometry, t)).child(agentLogoButton(owner, row, t, logoButtonFill, s)).child(agentAvailabilityAction(owner, row, t, control, s.label));
}
function getProviderHealthStatusColor(health, t) {
	return {
		healthy: t.done,
		checking: t.accent,
		unhealthy: t.blocked,
		unknown: t.dim
	}[health] ?? t.dim;
}
function providerState(owner, provider, t) {
	const key = `${PROVIDER_SELECTION_KEY_PREFIX}${provider.id}`;
	const selected = owner.agentListSelection === key;
	const hovered = owner.hoveredAgentId === key;
	const health = provider.health ?? "unknown";
	const home = `${appHome()}/`;
	const iconPath = provider.iconPath ?? "";
	return {
		id: provider.id,
		key,
		selected,
		hovered,
		geometry: agentListGeometry(selected, hovered),
		label: `${provider.name || "Model provider"} · ${HEALTH_LABEL[health] ?? "Not checked"}`,
		healthColor: getProviderHealthStatusColor(health, t),
		src: iconPath.startsWith(home) ? iconPath.slice(home.length) : iconPath
	};
}
function providerLogo(owner, s, t) {
	return selectableAvatar({
		id: `${AGENT_SETTINGS__SELECT_PROVIDER_ID_PREFIX}${s.id}`,
		geometry: s.geometry,
		label: s.label,
		fill: t.surface,
		radius: 13,
		onSelect: (cx) => owner.selectAgentList(s.key, cx)
	}).child(div().size_full().relative().flex().items_center().justify_center().child(hoverHighlight(s.hovered && !s.selected, t, 13)).child(s.src ? image(s.src).w(28).h(28).rounded(6) : svg(PRODUCT_ASSET__HARD_DRIVE_SVG).size(28).text_color(t.muted)).child(div().absolute().right(2).bottom(2).size(11).rounded_full().bg(s.healthColor).border_2().border_color(t.raised).tooltip(s.label)));
}
function providerItem(owner, provider, t) {
	const s = providerState(owner, provider, t);
	return div().id(`${AGENT_SETTINGS__PROVIDER_ROW_ID_PREFIX}${provider.id}`).relative().w(76).h(60).flex_none().on_hover(hoverTracker(owner, s.key)).child(indicator(`${AGENT_SETTINGS__PROVIDER_SELECTION_INDICATOR_ID_PREFIX}${provider.id}`, s.geometry, t)).child(providerLogo(owner, s, t));
}
function providerAddItem(owner, t) {
	const key = ADD_PROVIDER_SELECTION_KEY;
	const selected = owner.agentListSelection === key;
	const hovered = owner.hoveredAgentId === key;
	const g = agentListGeometry(selected, hovered);
	return div().id(AGENT_SETTINGS__ADD_PROVIDER_ROW_ID).relative().w(76).h(60).flex_none().on_hover(hoverTracker(owner, key)).child(div().absolute().left(g.indicatorLeft).top(0).bottom(0).w(5).flex().items_center().child(div().w_full().h(g.indicatorHeight).rounded_r(5).bg(t.foreground).transition("height", MOTION))).child(selectableAvatar({
		id: AGENT_SETTINGS__ADD_MORE_SELECTION_PROVIDER_ID,
		geometry: g,
		label: "Add model provider",
		fill: t.surface,
		radius: 13,
		onSelect: (cx) => owner.selectAgentList(key, cx)
	}).rounded_full().border_1().border_dashed().border_color(t.border).hover((s) => s.bg(t.hover).border_color(t.accent)).text_size(23).line_height("23px").text_color(selected || hovered ? t.accent : t.muted).child("+"));
}
function controlHover(owner, key, hovered, cx) {
	const next = hovered ? key : null;
	if (next === (owner.agentListControlHover ?? null)) return;
	owner.agentListControlHover = next;
	cx.notify();
}
function globalAction(owner, t, label) {
	return div().id(AGENT_SETTINGS__OPEN_GLOBAL_SETTINGS_BUTTON_ID).role("button").accessibility_label(label).absolute().left(LOGO_BUTTON_RIGHT - 20).top(39).size(20).rounded_full().bg(t.raised).border_1().border_color(t.border).flex().items_center().justify_center().cursor_pointer().tooltip(label).on_click((_e, cx) => owner.selectAgentList("global", cx)).child(svg(PRODUCT_ASSET__SETTINGS_SVG).size(12).text_color(t.muted));
}
function AgentAvailabilitySwitch(owner, row, t, checked) {
	return ToggleSwitch(`${AGENT_SETTINGS__AGENT_ENABLE_SWITCH_ID_PREFIX}${row.key}`, "Enable " + row.name, {
		t,
		checked,
		onHoverChange: (hovered, cx) => controlHover(owner, row.key, hovered, cx),
		onActivate: (_e, cx) => {
			cx.stop_propagation();
			owner.toggleEnabled(row, cx);
		}
	}).absolute().left(LOGO_BUTTON_RIGHT - 27).top(38);
}
function installAction(owner, row, t) {
	const icon = div().size(22).rounded_full().bg(t.raised).border_1().border_color(t.border).hover((s) => s.border_color(t.foreground)).flex().items_center().justify_center().text_color(t.accent).child(svg(PRODUCT_ASSET__DOWNLOAD_SVG).size(14));
	const hit = h_flex().w(30).h(27).items_center().justify_center().child(icon);
	const action = row.homepage ? Link.new(`${AGENT_SETTINGS__SIDEBAR_INSTALL_AGENT_ID_PREFIX}${row.key}`).href(row.homepage).tooltip("Install " + row.name).child(hit) : div().id(`${AGENT_SETTINGS__SIDEBAR_INSTALL_AGENT_ID_PREFIX}${row.key}`).role("button").accessibility_label("Install " + row.name).tooltip("Install " + row.name).cursor_pointer().on_click((_e, cx) => {
		cx.stop_propagation();
		owner.selectAgentList(row.key, cx);
	}).child(hit);
	return div().absolute().left(LOGO_BUTTON_RIGHT - 26).top(33).w(30).h(27).flex().items_center().justify_center().on_hover((hovered, cx) => controlHover(owner, row.key, hovered, cx)).child(action);
}
function agentAvailabilityAction(owner, row, t, control, label) {
	if (row.key === "global") return globalAction(owner, t, label);
	if (control?.kind === "switch") return AgentAvailabilitySwitch(owner, row, t, control.checked);
	if (control?.kind === "install") return installAction(owner, row, t);
	return div().size(0);
}
function agentGroupCollapsibleTrigger(id, action, toggle, badge, t) {
	return div().id(id).relative().w(76).h(60).flex_none().flex().items_center().justify_center().cursor_pointer().role("button").accessibility_label(action).tooltip(action).on_click((_e, cx) => toggle(cx)).child(div().relative().size(32).flex().items_center().justify_center().child(svg(PRODUCT_ASSET__FOLDER_SIDEBAR_PROJECTS_SVG).size(25).text_color(t.accent)).child(badge));
}
function agentGroupCollapsiblePanel(list, open, height) {
	return div().relative().w(76).h(open ? height : 0).overflow_hidden().transition("height", MOTION).opacity(open ? 1 : 0).transition("opacity", MOTION).child(div().relative().w(76).h(height).overflow_hidden().child(list));
}
function agentGroupCollapsible(folder, list, open, height, t) {
	return div().relative().w(76).flex_none().mb(8).child(div().absolute().left(9).w(58).top(0).bottom(0).rounded(16).bg(t.raised)).child(v_flex().w(76).child(folder).child(agentGroupCollapsiblePanel(list, open, height)));
}
function handleSidebarDragStart(owner, group, key, pressOffset, cx) {
	const base = owner.agentListDisplayed?.[group] ?? [];
	const index = base.indexOf(key);
	if (index < 0) return;
	owner.agentListDrag = {
		group,
		key,
		base,
		pressOffset,
		pointerY: index * 60 + pressOffset
	};
	cx.notify();
}
function handleSidebarDragMove(owner, group, e, cx) {
	const drag = owner.agentListDrag;
	if (!drag || drag.group !== group) return;
	drag.pointerY = e.local_position?.y ?? drag.pointerY;
	cx.notify();
}
function handleSidebarDragEnd(owner, cx) {
	const drag = owner.agentListDrag;
	owner.agentListDrag = null;
	if (drag) {
		const target = dragSlot(drag.pointerY, drag.pressOffset, 60, drag.base.length);
		const next = moveInOrder(drag.base, drag.key, target);
		if (next.some((key, i) => key !== drag.base[i])) persistAgentListOrder({
			...readAgentListOrder(),
			[drag.group]: next
		});
	}
	cx.notify();
}
function DraggableAgentGroupRows(owner, group, items, keyOf, render) {
	const drag = owner.agentListDrag && owner.agentListDrag.group === group ? owner.agentListDrag : null;
	const byKey = new Map(items.map((item) => [keyOf(item), item]));
	const keys = drag ? moveInOrder(drag.base, drag.key, dragSlot(drag.pointerY, drag.pressOffset, 60, drag.base.length)) : items.map(keyOf);
	return div().relative().w(76).h(keys.length * 60).children(keys.map((key, slot) => {
		const dragged = drag?.key === key;
		const top = drag && dragged ? drag.pointerY - drag.pressOffset : slot * 60;
		const item = byKey.get(key);
		return div().absolute().left(0).top(top).w(76).h(60).when(!dragged, (el) => el.transition("top", MOTION)).when(dragged, (el) => el.shadow_lg()).on_mouse_down("left", (e, cx) => handleSidebarDragStart(owner, group, key, e.local_position?.y ?? 0, cx)).when(item !== void 0, (el) => el.child(render(item)));
	}));
}
function agentCategoryGroup(owner, category, rows, scroll, t) {
	const title = category === "official" ? "Official" : "Unofficial";
	const key = category === "official" ? "officialAgentListOpen" : "unofficialAgentListOpen";
	const open = owner[key] !== false;
	const action = `${open ? "Collapse" : "Expand"} ${title}`;
	const medal = category === "official" ? "🏅" : "🥉";
	const isUnofficial = category === "unofficial";
	const rowsInGroup = agentListRows(rows);
	const displayed = isUnofficial ? applyAgentListOrder(rowsInGroup, readAgentListOrder().unofficial, (row) => row.key) : rowsInGroup;
	if (isUnofficial) owner.agentListDisplayed = {
		...owner.agentListDisplayed,
		unofficial: displayed.map((row) => row.key)
	};
	const { height, scroll: overflow } = agentListViewport(displayed.length);
	return agentGroupCollapsible(agentGroupCollapsibleTrigger(`${AGENT_SETTINGS__GROUP_TRIGGER_ID_PREFIX}${category}`, action, (cx) => {
		owner[key] = !open;
		cx.notify();
	}, div().absolute().right(-7).bottom(-6).text_size(20).child(medal), t), v_flex().id(`${AGENT_SETTINGS__GROUP_PANEL_ID_PREFIX}${category}`).when(isUnofficial, (el) => el.on_mouse_move((e, cx) => handleSidebarDragMove(owner, "unofficial", e, cx)).on_mouse_up("left", (_e, cx) => handleSidebarDragEnd(owner, cx))).w(76).track_scroll(scroll).when(overflow, (inner) => inner.absolute().inset_0().overflow_y_scroll()).children(isUnofficial ? [DraggableAgentGroupRows(owner, "unofficial", displayed, (row) => row.key, (row) => agentListItem(owner, row, t, t.surface))] : displayed.map((row) => agentListItem(owner, row, t, t.surface))), open, height, t);
}
function modelProviderGroup(owner, providers, t) {
	const open = owner.providerAgentListOpen !== false;
	const action = `${open ? "Collapse" : "Expand"} Model providers`;
	const displayed = applyAgentListOrder(providers, readAgentListOrder().providers, (provider) => provider.id);
	owner.agentListDisplayed = {
		...owner.agentListDisplayed,
		providers: displayed.map((provider) => provider.id)
	};
	const { height, scroll: overflow } = agentListViewport(displayed.length + 1);
	return agentGroupCollapsible(agentGroupCollapsibleTrigger(`${AGENT_SETTINGS__GROUP_TRIGGER_ID_PREFIX}model-providers`, action, (cx) => {
		owner.providerAgentListOpen = !open;
		cx.notify();
	}, div().absolute().right(-7).bottom(-6).size(20).rounded_full().bg(t.raised).border_1().border_color(t.border).flex().items_center().justify_center().child(svg(PRODUCT_ASSET__HARD_DRIVE_SVG).size(12).text_color(t.muted)), t), v_flex().id(AGENT_SETTINGS__GROUP_PANEL_MODEL_PROVIDERS_ID).on_mouse_move((e, cx) => handleSidebarDragMove(owner, "providers", e, cx)).on_mouse_up("left", (_e, cx) => handleSidebarDragEnd(owner, cx)).w(76).track_scroll(owner.providerAgentListScroll).when(overflow, (inner) => inner.absolute().inset_0().overflow_y_scroll()).children([DraggableAgentGroupRows(owner, "providers", displayed, (provider) => provider.id, (provider) => providerItem(owner, provider, t))]).child(providerAddItem(owner, t)), open, height, t);
}
function agentListView(owner, official, unofficial, providers, t) {
	const agentKeys = /* @__PURE__ */ new Set(["global"]);
	const uniqueAgents = (rows) => rows.filter((row) => {
		if (agentKeys.has(row.key)) return false;
		agentKeys.add(row.key);
		return true;
	});
	const officialRows = uniqueAgents(official);
	const unofficialRows = uniqueAgents(unofficial);
	const providerIds = /* @__PURE__ */ new Set();
	const providerRows = providers.filter((provider) => {
		if (providerIds.has(provider.id)) return false;
		providerIds.add(provider.id);
		return true;
	});
	return v_flex().id(AGENT_SETTINGS__SIDEBAR_ID).w(76).flex_none().min_h(0).bg(t.surface).overflow_y_scrollbar().child(agentListItem(owner, { key: "global" }, t)).child(div().w_full().h(12).flex().items_center().justify_center().child(div().w(32).h(2).rounded_full().bg(t.border))).child(agentCategoryGroup(owner, "official", officialRows, owner.officialAgentListScroll, t)).child(agentCategoryGroup(owner, "unofficial", unofficialRows, owner.unofficialAgentListScroll, t)).child(div().w_full().h(12).flex().items_center().justify_center().child(div().w(32).h(2).rounded_full().bg(t.border))).child(modelProviderGroup(owner, providerRows, t));
}

// src/declarative-ui/definitions/left-sidebar/agent-list-host.ts
function find(n, id) {
	if (n?.id === id) return n;
	for (const child of n?.children ?? []) {
		const result = find(child, id);
		if (result) return result;
	}
	return null;
}
function isLayoutNode(value) {
	return typeof value === "object" && value !== null && ("id" in value || "children" in value || "active" in value || "hidden" in value);
}
function agentRows(value) {
	return Array.isArray(value) ? value.filter((row) => typeof row === "object" && row !== null && "key" in row && typeof row.key === "string") : [];
}
function providerRows(value) {
	return Array.isArray(value) ? value.filter((row) => typeof row === "object" && row !== null && "id" in row && typeof row.id === "string") : [];
}
function agentSettingsOpen() {
	const rootValue = layout();
	const root = isLayoutNode(rootValue) ? rootValue : null;
	const nav = find(root, LAYOUT__LEFT_SIDEBAR_NAVIGATION_ID);
	return find(root, "main-content")?.active === "agent-settings-page" && (!nav || Boolean(nav.hidden));
}
function agentListOwner() {
	return {
		hoveredAgentId: null,
		agentListControlHover: null,
		agentListDrag: null,
		agentListDisplayed: {},
		get agentListSelection() {
			const selected = shared("agent-manager.selected");
			return typeof selected === "object" && selected !== null && "key" in selected && typeof selected.key === "string" ? selected.key : GLOBAL_SELECTION_KEY;
		},
		officialAgentListOpen: true,
		unofficialAgentListOpen: true,
		providerAgentListOpen: true,
		officialAgentListScroll: ScrollHandle.new(),
		unofficialAgentListScroll: ScrollHandle.new(),
		providerAgentListScroll: ScrollHandle.new(),
		get litellmEnabled() {
			return shared("agent-manager.litellm-enabled") === true;
		},
		selectAgentList(key, _cx) {
			setShared("agent-manager.open-agent", { key });
		},
		toggleEnabled(row, _cx) {
			setShared("agent-manager.toggle-agent", { key: row.key });
		}
	};
}
function leftSidebarAgentList(host, t) {
	const inventory = shared("agent-manager.inventory");
	const inventoryRecord = typeof inventory === "object" && inventory !== null ? inventory : {};
	const official = agentRows("agents" in inventoryRecord ? inventoryRecord.agents : void 0);
	const unofficial = agentRows("unofficial" in inventoryRecord ? inventoryRecord.unofficial : void 0);
	const providers = providerRows(shared("agent-manager.providers"));
	return agentListView(host.agentList, official, unofficial, providers, t).h_full();
}

// src/services/projects/storage.ts
const _storedCache = /* @__PURE__ */ new Map();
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

// src/config/system-settings/git-review-policy.ts
const PULL_REQUEST__FOUND_CACHE_TTL_MS = 6e4;
const PULL_REQUEST__NO_REVIEW_REFRESH_INTERVAL_MS = 9e5;

// src/services/source-control/review-store.ts
const CACHE_KEY = "pr.cache.v2";
const ACTIVE_KEY = "pr.active.v1";
function isReviewCacheRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isReviewFresh(entry, now = Date.now()) {
	if (!entry || typeof entry.at !== "number") return false;
	if (entry.data && entry.data.title === void 0) return false;
	const ttl = entry.data ? PULL_REQUEST__FOUND_CACHE_TTL_MS : PULL_REQUEST__NO_REVIEW_REFRESH_INTERVAL_MS;
	return now - entry.at < ttl;
}
function loadReviewCache() {
	const sh = shared(CACHE_KEY);
	if (isReviewCacheRecord(sh)) return { ...sh };
	try {
		const v = localStorage.getItem(CACHE_KEY);
		return v ? JSON.parse(v) : {};
	} catch {
		return {};
	}
}
function saveReviewCache(cache) {
	const keys = Object.keys(cache);
	if (keys.length > 200) {
		const active = shared(ACTIVE_KEY);
		const protectedKeys = new Set(Array.isArray(active) ? active : []);
		const now = Date.now();
		keys.filter((k) => !protectedKeys.has(k) && !isReviewFresh(cache[k], now)).map((k) => ({
			k,
			at: cache[k] && typeof cache[k].at === "number" ? cache[k].at : 0
		})).sort((a, b) => a.at - b.at).slice(0, keys.length - 200).forEach(({ k }) => {
			delete cache[k];
		});
	}
	try {
		localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
	} catch {}
	setShared(CACHE_KEY, cache);
}

// src/declarative-ui/definitions/left-sidebar/native-sidebar-projects.ts
function readSidebarTheme() {
	const colors = theme();
	return {
		accent: themeColor(colors.accent),
		ansi: themeColor(colors.ansi),
		ansi2: themeColor(colors.ansi2),
		blocked: themeColor(colors.blocked),
		border: themeColor(colors.border),
		chrome: themeColor(colors.chrome),
		dim: themeColor(colors.dim),
		done: themeColor(colors.done),
		foreground: themeColor(colors.foreground),
		hover: themeColor(colors.hover),
		muted: themeColor(colors.muted),
		raised: themeColor(colors.raised),
		ring: themeColor(colors.ring),
		surface: themeColor(colors.surface)
	};
}
function sidebarFrame(inner) {
	const find = (n, id) => {
		if (n?.id === id) return n;
		for (const c of n?.children ?? []) {
			const r = find(c, id);
			if (r) return r;
		}
		return null;
	};
	const open = shared("left-sidebar.openPx");
	const px = find(layout(), "left-sidebar")?.size?.px;
	if (!(open > 0) || !(px > 0) || px >= open - .5) return inner;
	const k = px / open;
	const bg = theme().surface;
	const cover = Math.max(0, Math.min(1, 1 - (k - .15) / .85));
	const alpha = Math.round(cover * 255).toString(16).padStart(2, "0");
	return div().size_full().overflow_hidden().relative().child(div().w(open).h_full().relative().left(-(1 - k) * 28).child(inner)).child(div().absolute().top(0).left(0).right(0).bottom(0).bg(themeColor(/^#[0-9a-f]{6}$/i.test(bg) ? `${bg}${alpha}` : bg)));
}
function gitFacts(w, g) {
	return {
		top: g?.top ?? w.folder ?? null,
		branch: g?.branch ?? w.branch ?? null,
		machine: w.machine ?? null,
		linked: g ? Boolean(g.linked) : null
	};
}
function isBusy(pane) {
	return pane.status === "working" || !(pane.program?.shell || pane.program?.agent);
}
function newSpaceIn(w, g) {
	run(HERDR__COMMAND_ID.spaceNew, {
		folder: g?.top ?? w.folder,
		machine: w.machine ?? ""
	});
	run(HERDR__COMMAND_ID.layoutSelect, {
		stack: LAYOUT__MAIN_CONTENT_ID,
		child: LAYOUT__TERMINAL_PAGE_ID
	});
}
const PR_ICONS = /* @__PURE__ */ new Map([
	["merged", "git-merge"],
	["closed", "git-pull-request-closed"],
	["draft", "git-pull-request-draft"]
]);
const PULL_REQUEST_STATUS_COLORS = /* @__PURE__ */ new Map([
	["merged", "#c084fcb3"],
	["open", "#10b981cc"],
	["draft", "#acacac80"],
	["closed", "#acacac99"]
]);
function readPair(value) {
	return readPair$1(value);
}
var Spaces = class extends View {
	fs;
	retainedRows;
	retainedPending;
	retainedSynced;
	ownerCx;
	agentList;
	menuKey;
	foldedRepos;
	git;
	prCache;
	lastSharedPrCache;
	prAsking;
	checked;
	unsure;
	pending;
	busy;
	ready;
	at;
	watching;
	loaded;
	refreshing;
	refreshingAll;
	missingFolders;
	savedChecked;
	pressedWorkspaceId;
	dropTargetWorkspaceId;
	listHover;
	machines;
	reconnecting;
	folded;
	expandedAgents;
	unread;
	statusIndicatorColumnHot;
	hoveredTipId;
	hoveredRepo;
	retainedKeyboardMode;
	retainedFocus;
	rowIndex;
	statusSeen;
	closed;
	refreshTimers;
	refreshTimer;
	plan;
	hoveredMachineId;
	activeReviewSignature;
	renderPlan;
	renderPlanSignature;
	init(_props, cx) {
		this.closed = false;
		this.refreshTimers = [];
		this.refreshTimer = null;
		this.initRetainedRows(cx);
		this.listenForCommands(cx);
		this.restoreWorkspaceState();
		this.startWorkspaceRefresh(cx);
	}
	initRetainedRows(cx) {
		stopsInit(this, cx, "entry");
		this.retainedRows = /* @__PURE__ */ new Map();
		this.retainedPending = /* @__PURE__ */ new Map();
		this.ownerCx = cx;
		this.agentList = agentListOwner();
	}
	listenForCommands(cx) {
		cx.spawn(async (taskCx) => {
			while (!this.closed) {
				const cmd = await nextCommand();
				if (this.closed) return;
				if (cmd === "focus") {
					this.menuKey = null;
					const first = this.ordered().find((r) => r.head);
					if (first) enter(this, taskCx, `${SIDEBAR_PROJECTS__NEW_WORKSPACE_ID_PREFIX}${first.w.id}`);
				} else if (cmd === "collapse-all" || cmd === "expand-all") {
					if (cmd === "collapse-all") for (const k of this.projectKeys(taskCx)) this.foldedRepos.add(k);
					else this.foldedRepos.clear();
					localStorage.setItem("repos.folded", JSON.stringify([...this.foldedRepos]));
					this.notify(taskCx);
				} else if (cmd === "options-changed") this.notify(taskCx);
				else if (cmd === "refresh") this.refreshAll(taskCx);
				else if (cmd === "forget-project") this.forgetProject(taskCx);
			}
		});
	}
	restoreWorkspaceState() {
		this.git = { ...stored("git.cache.v2", {}) };
		this.prCache = loadReviewCache();
		this.lastSharedPrCache = null;
		this.prAsking = /* @__PURE__ */ new Set();
		this.checked = {};
		this.unsure = /* @__PURE__ */ new Set();
		this.pending = /* @__PURE__ */ new Set();
		this.busy = {};
		this.ready = {};
		this.at = {};
		this.watching = /* @__PURE__ */ new Map();
		this.loaded = Object.keys(this.git).length > 0;
		this.missingFolders = /* @__PURE__ */ new Set();
		this.savedChecked = /* @__PURE__ */ new Set();
		this.pressedWorkspaceId = null;
		this.menuKey = null;
		this.dropTargetWorkspaceId = null;
		this.listHover = false;
		this.machines = [];
		this.reconnecting = Object.fromEntries(Object.entries(stored("machines.reconnecting", {})).map(([key, value]) => [key, value && typeof value === "object" ? { ...value } : value]));
		for (const state of Object.values(this.reconnecting)) if (state && typeof state === "object") state.busy = false;
		this.folded = new Set(stored("machines.folded", []));
		this.foldedRepos = new Set(stored("repos.folded", []));
		this.expandedAgents = new Set(stored("agents.expanded", []));
		this.unread = new Set(stored("spaces.unread.v1", []));
		this.statusIndicatorColumnHot = null;
	}
	startWorkspaceRefresh(cx) {
		this.refreshMachines(cx);
		this.refreshTimers.push(cx.timer.every(SIDEBAR_PROJECTS__WORKSPACE_REFRESH_INTERVAL_MS, (timerCx) => this.refreshMachines(timerCx)));
		this.refreshTimers.push(cx.timer.every(SIDEBAR_PROJECTS__SAVED_CHECK_INTERVAL_MS, (timerCx) => {
			this.checkSaved(timerCx);
		}));
		this.refreshTimer = cx.timer.every(250, (timerCx) => this.checkNew(timerCx));
	}
	notify(_cx) {
		this.refreshRetained();
		this.syncRetained(this.ownerCx);
		this.ownerCx.notify();
	}
	syncRetained(cx) {
		if (this.retainedSynced === this.retainedPending) return false;
		let operations = 0;
		let changed = false;
		for (const [key, held] of this.retainedRows) if (!this.retainedPending.has(key)) {
			if (++operations > 16) return changed;
			held.entity.release();
			this.retainedRows.delete(key);
			changed = true;
		}
		for (const [key, data] of this.retainedPending) {
			const held = this.retainedRows.get(key);
			if (!held) {
				if (++operations > 16) return changed;
				this.retainedRows.set(key, {
					signature: data.signature,
					entity: newWorkspaceRow(cx, {
						owner: this,
						key
					})
				});
				changed = true;
			} else if (held.signature !== data.signature) {
				if (++operations > 16) return changed;
				held.entity.set_props({
					owner: this,
					key
				});
				held.signature = data.signature;
				changed = true;
			}
		}
		this.retainedSynced = this.retainedPending;
		return changed;
	}
	rowElements({ r, t, ps, mine, groupBy }) {
		return groupBy === "repo" ? this.row(r, t, ps, mine) : [this.card(r, t, ps, mine)];
	}
	refreshRetained() {
		const focused = focusedStopId(this);
		const keyboardMode = this.retainedKeyboardMode = Boolean(shared("t3-focus"));
		for (const data of this.retainedPending.values()) data.signature = this.rowSignature(data, focused, keyboardMode);
		this.retainedSynced = null;
	}
	rowSignature({ r, t, mine, groupBy, sortBy }, focused = focusedStopId(this), keyboardMode = Boolean(shared("t3-focus"))) {
		const key = r.w.id;
		const fold = foldKey(r);
		const git = { ...r.g };
		delete git.worktrees;
		return JSON.stringify([
			r.w,
			Boolean(r.g),
			git,
			r.also?.map((row) => row.w),
			r.head,
			r.count,
			r.unopened,
			r.pos,
			t,
			mine,
			groupBy,
			sortBy,
			this.reviewOf(r.g),
			avatarFile(r.g?.owner),
			this.foldedRepos.has(fold),
			this.expandedAgents.has(key),
			this.unread.has(key),
			this.hoveredTipId?.endsWith(key) ? this.hoveredTipId : null,
			this.hoveredRepo === fold,
			this.menuKey === fold,
			this.statusIndicatorColumnHot === key,
			this.pressedWorkspaceId === key,
			this.dropTargetWorkspaceId === key,
			this.dropTargetWorkspaceId === key ? [this.pressedWorkspaceId, this.pressedWorkspaceId ? this.rowIndex?.get(this.pressedWorkspaceId) : void 0] : null,
			keyboardMode,
			this.fs.keyboard,
			focused?.endsWith(key) ? focused : null
		]);
	}
	retainedRow(r, t, ps, mine, { groupBy, sortBy } = {}) {
		const key = r.w.id;
		const data = {
			r,
			t,
			ps,
			mine,
			groupBy,
			sortBy,
			signature: ""
		};
		const keyboardMode = this.retainedKeyboardMode ?? Boolean(shared("t3-focus"));
		const signature = data.signature = this.rowSignature(data, this.retainedFocus, keyboardMode);
		this.retainedPending.set(key, data);
		const held = this.retainedRows.get(key);
		return !keyboardMode && held?.signature === signature ? [held.entity] : this.rowElements(data);
	}
	close() {
		for (const timer of this.refreshTimers) timer.cancel();
		this.refreshTimers = [];
		this.refreshTimer?.cancel();
		this.refreshTimer = null;
		for (const { entity } of this.retainedRows.values()) entity.release();
		this.retainedRows.clear();
		this.closed = true;
		this.pending?.clear();
		for (const repo of this.watching?.keys() ?? []) this.stopWatch(repo);
	}
	async checkSaved(cx) {
		if (this.closed) return;
		const unseen = stored("projects.saved.v1", []).filter((folder) => !this.savedChecked.has(folder));
		if (!unseen.length) return;
		let changed = false;
		for (const folder of unseen) {
			this.savedChecked.add(folder);
			const missing = await isFolderMissing(folder);
			if (this.closed) return;
			if (missing !== this.missingFolders.has(folder)) {
				if (missing) this.missingFolders.add(folder);
				else this.missingFolders.delete(folder);
				changed = true;
			}
		}
		if (changed) this.notify(cx);
	}
	checkNew(cx) {
		if (this.closed) return;
		const now = Date.now();
		const sp = spaces();
		const due = this.due(now, sp, panes());
		if (due.size) this.refreshGit(due, cx);
		else if (!this.loaded && !this.refreshing) {
			this.loaded = true;
			this.notify(cx);
		}
		this.stabilizeRows(cx);
		const now2 = {
			spaces: sp.map((s) => `${s.id}:${s.status}`).join(","),
			agents: agents().map((a) => `${a.address}:${a.status}`).join(",")
		};
		const changed = now2.spaces !== this.statusSeen?.spaces || now2.agents !== this.statusSeen?.agents;
		this.statusSeen = now2;
		if (changed && !this.refreshing) this.notify(cx);
		if (this.syncRetained(cx)) cx.notify();
	}
	due(now, sp, ps) {
		const at = {};
		for (const s of sp) at[s.id] = where(s, ps);
		const keys = new Set(Object.values(at).filter((key) => typeof key === "string" && Boolean(readPair(key)[1])));
		const due = new Set([...keys].filter((k) => this.needsFirstLook(k)));
		for (const [id, k] of Object.entries(at)) if (this.at[id] && this.at[id] !== k && keys.has(k)) due.add(k);
		this.at = at;
		this.addFinishedCommands(due, {
			sp,
			ps,
			at,
			keys
		});
		this.addReturningHosts(due, keys);
		if (window()?.active) this.addStaleRechecks(due, keys, now);
		return due;
	}
	needsFirstLook(key) {
		return !(key in this.git) || this.git[key] !== null && this.git[key]?.owner === void 0;
	}
	addFinishedCommands(due, { sp, ps, at, keys }) {
		const spaceOf = {};
		for (const s of sp) for (const tab of s.tabs ?? []) spaceOf[tab.id] = s;
		const busy = {};
		for (const p of ps) {
			if (!p.terminal || !spaceOf[p.tab]) continue;
			busy[p.pane] = isBusy(p);
			if (this.busy[p.pane] && !busy[p.pane]) this.sameRepo(at[spaceOf[p.tab].id], keys).forEach((k) => due.add(k));
		}
		this.busy = busy;
	}
	addReturningHosts(due, keys) {
		for (const m of machines()) {
			const ready = m.layout === "ready";
			const name = String(m.name);
			if (ready && this.ready[name] === false) {
				for (const k of keys) if (readPair(k)[0] === m.name) due.add(k);
			}
			this.ready[name] = ready;
		}
	}
	addStaleRechecks(due, keys, now) {
		for (const k of keys) if ((k in this.git || this.unsure.has(k)) && !this.folded.has(readPair(k)[0]) && now - (this.checked[k] ?? 0) > 6e4) due.add(k);
	}
	sameRepo(key, keys) {
		const repo = this.git[key]?.repo;
		return [...key ? [key] : [], ...repo ? [...keys].filter((k) => this.git[k]?.repo === repo) : []];
	}
	refreshMachines(cx) {
		if (this.closed) return;
		cx.spawn(async (taskCx) => {
			try {
				const r = await hc([
					"machine",
					"ls",
					"--json"
				]);
				if (this.closed) return;
				if (r.code === 0) this.machines = (JSON.parse(r.stdout).machines ?? []).filter((machine) => !machine.temporary);
			} catch {}
			if (!this.closed) this.notify(taskCx);
		});
	}
	rebuilt(machine) {
		return machine?.state === "unreachable" && /^a different core answers there \("[^"]+"\)$/.test(machine.why ?? "");
	}
	reconnect(machine, cx) {
		if (!machine) return;
		const name = machine.name;
		if (this.reconnecting[name]?.busy) return;
		const state = this.reconnecting[name] ??= {
			machine,
			removed: false
		};
		state.busy = true;
		state.error = null;
		localStorage.setItem("machines.reconnecting", JSON.stringify(this.reconnecting));
		this.notify(cx);
		cx.spawn(async (taskCx) => {
			try {
				const ask = async (args) => {
					const r = await hc([...args, "--json"]);
					if (r.code !== 0) {
						let error;
						try {
							error = JSON.parse(r.stdout || r.stderr).error?.message;
						} catch {}
						throw new Error(error || r.stderr || r.stdout || "Couldn't connect.");
					}
				};
				if (!state.removed) {
					await ask([
						"machine",
						"rm",
						name
					]);
					state.removed = true;
					localStorage.setItem("machines.reconnecting", JSON.stringify(this.reconnecting));
				}
				const args = ["machine", "add"];
				if (machine.via) args.push("--via", machine.target);
				else args.push(machine.target);
				args.push("--name", name);
				if (machine.session) args.push("--session", machine.session);
				if (machine.temporary) args.push("--temp");
				await ask(args);
				this.folded.delete(name);
				localStorage.setItem("machines.folded", JSON.stringify([...this.folded]));
				delete this.reconnecting[name];
			} catch (e) {
				state.error = e instanceof Error ? e.message : String(e);
				state.busy = false;
			}
			localStorage.setItem("machines.reconnecting", JSON.stringify(this.reconnecting));
			this.refreshMachines(taskCx);
			this.notify(taskCx);
		});
	}
	refreshAll(cx) {
		if (this.closed) return;
		this.refreshingAll = true;
		this.refreshGit(/* @__PURE__ */ new Set([...spaces().map((s) => where(s, panes())), ...Object.keys(this.git)]), cx);
		this.notify(cx);
	}
	refreshGit(keys, cx) {
		if (this.closed) return;
		for (const k of keys) this.pending.add(k);
		if (this.refreshing) return;
		this.refreshing = true;
		cx.spawn(async (taskCx) => {
			while (this.pending.size) {
				const batch = [...this.pending];
				this.pending.clear();
				await Promise.all(batch.map((key) => this.check(key, taskCx)));
			}
			if (this.closed) return;
			pruneGitCache(this.git, spaces(), this.checked);
			const used = new Set(Object.values(this.git).filter((g) => Boolean(g)).map((g) => readPair(g.repo)).filter(([on, repo]) => !on && typeof repo === "string").map(([, repo]) => repo));
			for (const repo of this.watching.keys()) if (!used.has(repo)) this.stopWatch(repo);
			this.refreshing = false;
			this.refreshingAll = false;
			this.loaded = true;
			localStorage.setItem("git.cache.v2", JSON.stringify(this.git));
			this.notify(taskCx);
		});
	}
	async check(key, cx) {
		const [on, cwd] = readPair(key);
		const cached = this.git[key];
		if (this.closed) return;
		const started = this.checked[key] = Date.now();
		const stillCurrent = () => !this.closed && this.checked[key] === started;
		this.unsure.delete(key);
		try {
			const r = await readBranchStatus(cwd, on);
			if (!stillCurrent()) return;
			if (r.code !== 0) return await this.checkFailed(key, cached, on, stillCurrent, r.stderr);
			if (!cwd) return;
			await this.checkSucceeded(r.stdout, {
				key,
				cwd,
				on,
				cx,
				stillCurrent
			});
		} catch {
			await this.checkFailed(key, cached, on, stillCurrent);
		}
	}
	async checkSucceeded(stdout, { key, cwd, on, cx, stillCurrent }) {
		const { info, commonDir } = await readGitInfo(stdout, cwd, on);
		if (!stillCurrent()) return;
		for (const entry of Object.values(this.git)) if (entry?.repo === info.repo) entry.worktrees = info.worktrees;
		this.git[key] = info;
		if (!on && info.branch) this.lookupPRByBranch(`${commonDir}::${info.branch}`, info, cwd, cx);
		if (!on) this.watch(commonDir, cx);
	}
	async checkFailed(key, cached, on, stillCurrent, stderr = "") {
		if (!stillCurrent()) return;
		await this.refreshCatalog(cached, on, stillCurrent);
		if (!stillCurrent()) return;
		if (/not a git repository/i.test(stderr)) this.git[key] = null;
		else {
			this.git[key] ??= null;
			this.unsure.add(key);
		}
	}
	async refreshCatalog(cached, on, stillCurrent = () => true) {
		if (!cached?.linked) return;
		try {
			const repoDirectory = readPair(cached.repo)[1];
			const wt = await listRepositoryWorktrees(repoDirectory ?? "", on);
			if (wt.code === 0 && stillCurrent()) {
				const worktrees = parseWorktreeList(wt.stdout);
				for (const entry of Object.values(this.git)) if (entry?.repo === cached.repo) entry.worktrees = worktrees;
			}
		} catch {}
	}
	stopWatch(repo) {
		const pending = this.watching.get(repo);
		this.watching.delete(repo);
		pending?.cancel?.();
	}
	watch(repo, cx) {
		if (this.closed || this.watching.has(repo)) return;
		const pending = watchFolder(repo);
		this.watching.set(repo, pending);
		cx.spawn(async (taskCx) => {
			let current = pending;
			try {
				for (;;) {
					await current;
					if (this.watching.get(repo) !== current) return;
					const mine = JSON.stringify([null, repo]);
					const keys = new Set(Object.keys(this.git).filter((k) => this.git[k]?.repo === mine));
					if (keys.size === 0) break;
					this.refreshGit(keys, taskCx);
					if (this.watching.get(repo) !== current) return;
					current = watchFolder(repo);
					this.watching.set(repo, current);
				}
			} catch {}
			if (this.watching.get(repo) === current) this.stopWatch(repo);
		});
	}
	reviewCache() {
		const sh = shared("pr.cache.v2");
		if (sh && typeof sh === "object" && sh !== this.lastSharedPrCache) {
			this.lastSharedPrCache = sh;
			this.prCache = { ...sh };
		}
		return this.prCache;
	}
	reviewOf(info) {
		if (!info?.branch || !info.repo) return null;
		return this.reviewCache()[`${readPair(info.repo)[1]}::${info.branch}`]?.data ?? null;
	}
	lookupPRByBranch(key, { base: baseRepo, head, branch }, cwd, cx) {
		const entry = this.reviewCache()[key];
		if (this.prAsking.has(key) || isReviewFresh(entry)) return;
		if (this.prAsking.size >= 2) return;
		if (!baseRepo || !head || !branch) {
			this.setPr(key, null);
			return;
		}
		this.prAsking.add(key);
		cx.spawn(async (taskCx) => {
			try {
				const [owner, repo] = baseRepo.split("/");
				const q = `repos/${owner}/${repo}/pulls?head=${encodeURIComponent(`${head}:${branch}`)}&state=all&per_page=${10}`;
				const list = await listPullRequests(q, cwd);
				this.setPr(key, reviewFromPullRequests(list, head));
			} catch {
				this.setPr(key, null);
			} finally {
				this.prAsking.delete(key);
				this.notify(taskCx);
			}
		});
	}
	setPr(key, data) {
		this.reviewCache()[key] = {
			data,
			at: Date.now()
		};
		saveReviewCache(this.prCache);
	}
	menu(w, g) {
		const s = spaces().find((x) => x.id === w.id);
		const path = s ? place(s, panes()) : g?.top ?? w.folder ?? null;
		openOverlay({
			mod: MOD__CONTEXT_MENU_ID,
			kind: "popup",
			width: 208,
			height: 320,
			props: {
				tab: "space",
				target: this.menuTarget(w, g, path)
			}
		});
	}
	menuTarget(w, g, path) {
		return {
			id: w.id,
			path,
			...gitFacts(w, g),
			folder: w.folder ?? g?.top ?? path,
			unread: this.unread.has(w.id),
			named: Boolean(w.named),
			name: w.name ?? null,
			repo: g?.repo ?? null
		};
	}
	ordered() {
		const plan = projectWorktreePlan({
			spaces: spaces(),
			panes: panes(),
			gitState: this.git,
			foldedRepos: this.foldedRepos,
			loaded: this.loaded,
			whereFn: where,
			options: workspaceOptions()
		});
		this.plan = plan;
		this.rowIndex = plan.rowIndex;
		return plan.visibleRows;
	}
	stabilizeRows(cx) {
		const out = this.ordered();
		const keys = activeReviewKeys(out);
		const signature = JSON.stringify(keys);
		if (signature !== this.activeReviewSignature) {
			this.activeReviewSignature = signature;
			setShared("pr.active.v1", keys);
		}
		for (const r of out) {
			if (this.prAsking.size >= 2) break;
			if (r.w.machine || !r.g?.branch) continue;
			const key = `${readPair(r.g.repo)[1]}::${r.g.branch}`;
			if (this.prAsking.has(key)) continue;
			const entry = this.reviewCache()[key];
			if (isReviewFresh(entry)) continue;
			this.lookupPRByBranch(key, r.g, r.g.top, cx);
		}
	}
	toggleAgents(id, cx) {
		this.expandedAgents.has(id) ? this.expandedAgents.delete(id) : this.expandedAgents.add(id);
		localStorage.setItem("agents.expanded", JSON.stringify([...this.expandedAgents]));
		this.notify(cx);
	}
	toggleUnread(id, cx) {
		this.unread.has(id) ? this.unread.delete(id) : this.unread.add(id);
		const updated = [...this.unread];
		localStorage.setItem("spaces.unread.v1", JSON.stringify(updated));
		setShared("spaces.unread.v1", updated);
		this.notify(cx);
	}
	toggleRepo(repo, cx = null) {
		this.foldedRepos.has(repo) ? this.foldedRepos.delete(repo) : this.foldedRepos.add(repo);
		localStorage.setItem("repos.folded", JSON.stringify([...this.foldedRepos]));
		this.notify(cx);
	}
	forgetProject(cx) {
		const ask = shared(`${MOD__SIDEBAR_PROJECTS_ID}.forget`);
		setShared(`${MOD__SIDEBAR_PROJECTS_ID}.forget`, null);
		const repo = ask?.repo;
		if (!repo) return;
		const live = spaces().map((s) => where(s));
		const candidates = Object.keys(this.git).filter((key) => this.git[key]?.repo === repo);
		if (!forgetProject(this.git, repo, live)) return;
		const [on, commonDir] = readPair(repo);
		if (!on && commonDir && !Object.values(this.git).some((entry) => entry?.repo === repo)) this.stopWatch(commonDir);
		for (const key of candidates) if (!(key in this.git)) {
			delete this.checked[key];
			this.pending.delete(key);
			this.unsure.delete(key);
		}
		localStorage.setItem("git.cache.v2", JSON.stringify(this.git));
		this.notify(cx);
	}
	glow(id) {
		return (on, cx) => {
			if (on) this.hoveredTipId = id;
			else if (this.hoveredTipId === id) this.hoveredTipId = null;
			this.notify(cx);
		};
	}
	grouped(t, cx, rows = this.ordered()) {
		const ps = panes();
		const rowAgents = agentsByRow(rows, agents());
		const counts = new Map((this.plan?.groups ?? []).map((g) => [g.key, g.rows.length]));
		const groupBy = workspaceOptions().groupBy;
		const sortBy = workspaceOptions().sortBy;
		const draw = (r, i) => {
			const pos = this.rowIndex?.get(r.w.id) ?? i;
			return this.retainedRow({
				...r,
				count: counts.get(foldKey(r)) ?? 0,
				pos
			}, t, ps, rowAgents.get(r) ?? [], {
				groupBy,
				sortBy
			});
		};
		const repairing = /* @__PURE__ */ new Set([...Object.keys(this.reconnecting), ...this.machines.filter((m) => this.rebuilt(m)).map((m) => m.name)]);
		const hidden = new Set([...repairing].filter((m) => {
			const repair = this.reconnecting[String(m)];
			return this.rebuilt(this.machines.find((k) => k.name === m) ?? repair?.machine) || !!repair;
		}));
		const signature = JSON.stringify([
			groupBy,
			rows.map((r) => [r.w.machine ?? null, r.w.status]),
			[...repairing],
			[...this.folded],
			[...hidden]
		]);
		if (signature !== this.renderPlanSignature) {
			this.renderPlanSignature = signature;
			this.renderPlan = planRenderRows(rows, groupBy, repairing, this.folded, hidden);
		}
		return this.renderPlan.flatMap((item) => {
			if (item.kind === "row") return draw(rows[item.index], item.position);
			if (item.kind === "status") return [this.workspaceStatusGroupHeader(item.label, item.count, t)];
			return [this.workspaceHostGroupHeader(item, t)];
		});
	}
	machineStatus(m) {
		const repair = this.reconnecting[String(m)];
		const machine = this.machines.find((k) => k.name === m) ?? repair?.machine;
		return {
			repair,
			machine,
			connected: !m || machine?.state === "connected",
			rebuilt: this.rebuilt(machine) || !!repair
		};
	}
	workspaceHostGroupHeader(item, t) {
		const m = item.machine;
		const slug = m ?? "local";
		const status = this.machineStatus(m);
		const folded = this.folded.has(m);
		const machineId = `${SIDEBAR_PROJECTS__MACHINE_ID_PREFIX}${slug}`;
		const head = h_flex().id(machineId).pt(8).h(30).flex_none().pl(8).pr(2).gap(4).items_center().text_size(12).font_medium().text_color(t.muted).role("button").accessibility_label(`${folded ? "Expand" : "Collapse"} ${m ?? "This computer"}`).on_hover((on, cx) => {
			if (on) this.hoveredMachineId = machineId;
			else if (this.hoveredMachineId === machineId) this.hoveredMachineId = null;
			this.notify(cx);
		}).on_click((_e, cx) => {
			folded ? this.folded.delete(m) : this.folded.add(m);
			localStorage.setItem("machines.folded", JSON.stringify([...this.folded]));
			this.notify(cx);
		}).child(this.workspaceHostIcon(m)).child(this.workspaceHostDetails(m, status, t, slug)).child(this.workspaceHostCount(item.count, t)).when(!status.connected && !status.rebuilt, (el) => el.child(div().flex_none().child(this.workspaceHostState(status.machine)))).when(status.rebuilt, (el) => el.child(this.connectWorkspaceHostButton(m, status.machine, status.repair, t))).child(this.workspaceHostActions(item, status, t, slug, folded));
		return stop(this, t, machineId, head, { radius: 8 });
	}
	workspaceHostIcon(m) {
		return svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS}${m ? "server" : "monitor"}.svg`)).size(14).ml(-1).flex_none();
	}
	workspaceHostDetails(m, status, t, slug) {
		const { machine, connected } = status;
		return h_flex().flex_1().min_w(0).gap(6).items_center().child(div().min_w(0).truncate().child(m ?? "This computer")).child(tipIcon(this, t, {
			id: `machine-state-${slug}`,
			triggerId: `${SIDEBAR_PROJECTS__MACHINE_STATE_ID_PREFIX}${slug}`,
			label: connected ? "Connected" : this.workspaceHostState(machine).replace(/^./, (c) => c.toUpperCase()),
			statusIcon: div().size(6).rounded_full().flex_none().bg(connected ? t.ansi2 : t.dim)
		}));
	}
	workspaceHostState(machine) {
		return (machine?.state ?? "asleep").replace(/_/g, " ");
	}
	workspaceHostCount(count, t) {
		return div().flex_none().h(16).px(6).flex().items_center().justify_center().rounded_full().border_1().border_color(t.border).bg(t.hover).text_size(9).line_height("9px").text_color(t.muted).child(String(count));
	}
	workspaceHostActions(item, status, t, slug, folded) {
		const { connected } = status;
		const machineId = `${SIDEBAR_PROJECTS__MACHINE_ID_PREFIX}${slug}`;
		return h_flex().flex_none().gap(2).items_center().when(connected, (el) => el.child(this.newWorkspaceOnHostButton(item.machine, t))).when(item.count > 0, (el) => el.child(div().id(`${SIDEBAR_PROJECTS__MACHINE_FOLD_ID_PREFIX}${slug}`).w(26).flex_none().flex().items_center().justify_center().opacity(this.hoveredMachineId === machineId ? 1 : 0).child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS}chevron-${folded ? "right" : "down"}.svg`)).size(12).flex_none())));
	}
	connectWorkspaceHostButton(m, machine, repair, t) {
		const id = `machine-connect-${m}`;
		const triggerId = `${SIDEBAR_PROJECTS__MACHINE_CONNECT_ID_PREFIX}${m}`;
		return h_flex().flex_none().gap(3).items_center().child(div().max_w(140).truncate().child(repair?.error || "rebuilt ·")).child(tip({
			hoveredTipId: this.hoveredTipId,
			t,
			id,
			label: `Connect ${m}`,
			trigger: stop(this, t, triggerId, div().id(triggerId).text_color(repair?.error ? t.blocked : t.muted).hover((s) => s.text_color(t.foreground)).on_hover(this.glow(id)).role("button").accessibility_label(`Connect ${m}`).on_click((_e, cx) => {
				cx.stop_propagation();
				this.reconnect(machine, cx);
			}).child(repair?.busy ? "Connecting…" : "Connect"), { radius: 4 })
		}));
	}
	newWorkspaceOnHostButton(m, t) {
		const id = `machine-add-${m ?? "local"}`;
		const triggerId = `${SIDEBAR_PROJECTS__MACHINE_ADD_ID_PREFIX}${m ?? "local"}`;
		return tip({
			hoveredTipId: this.hoveredTipId,
			t,
			id,
			label: "New space here",
			trigger: stop(this, t, triggerId, div().id(triggerId).w(26).h(20).flex_none().flex().items_center().justify_center().rounded(4).text_color(this.hoveredTipId === id ? t.foreground : t.dim).on_hover(this.glow(id)).role("button").accessibility_label("New space here").on_click((_e, cx) => {
				cx.stop_propagation();
				run(HERDR__COMMAND_ID.spaceNew, { machine: m ?? "" });
				run(HERDR__COMMAND_ID.layoutSelect, {
					stack: LAYOUT__MAIN_CONTENT_ID,
					child: LAYOUT__TERMINAL_PAGE_ID
				});
			}).child(svg(PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG).size(12)), { radius: 4 }),
			action: (spaces().find((s) => s.active)?.machine ?? null) === m ? HERDR__COMMAND_ID.spaceNew : null
		});
	}
	workspaceStatusGroupHeader(label, count, t) {
		return h_flex().h(28).pl(8).pr(2).gap(6).items_center().text_size(12).font_semibold().text_color(t.muted).child(div().child(label)).child(div().h(16).px(6).flex().items_center().justify_center().rounded_full().border_1().border_color(t.border).bg(t.hover).text_size(9).line_height("9px").child(String(count)));
	}
	pullRequestStatusBadge(pr, t, id, info) {
		const icon = PR_ICONS.get(pr.state) ?? "git-pull-request";
		const tone = PULL_REQUEST_STATUS_COLORS.get(pr.state) ?? "#acacacb3";
		return div().flex_none().flex().items_center().justify_center().pr(6).child(tip({
			hoveredTipId: this.hoveredTipId,
			t,
			id: `pr-${id}`,
			label: `Open PR #${pr.number}`,
			trigger: stop(this, t, `${SIDEBAR_PROJECTS__PULL_REQUEST_ID_PREFIX}${id}`, div().id(`${SIDEBAR_PROJECTS__PULL_REQUEST_ID_PREFIX}${id}`).size(20).flex_none().flex().items_center().justify_center().rounded(6).cursor_pointer().hover((s) => s.bg("#404040b3")).on_click((_e, cx) => {
				cx.stop_propagation();
				this.openPR(pr, info);
			}).child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS}${icon}.svg`)).size(14).flex_none().text_color(tone)), { enter: () => this.openPR(pr, info) })
		}));
	}
	prURL(pr, info) {
		if (pr?.url) return pr.url;
		return pr?.number && info?.base ? `https://github.com/${info.base}/pull/${pr.number}` : null;
	}
	openPR(pr, info) {
		const url = this.prURL(pr, info);
		if (!url) return;
		openUrl(url, window()?.platform).catch((error) => notify({
			title: `Failed to open PR #${pr.number}`,
			body: String(error?.message ?? error),
			level: "error"
		}));
	}
	projectKeys(_cx) {
		return this.plan?.projectKeys ?? [];
	}
	openGroupMenu(w, g, groupSpaces) {
		openOverlay({
			mod: MOD__CONTEXT_MENU_ID,
			kind: "popup",
			width: 176,
			height: 248,
			props: {
				tab: "group",
				target: {
					id: w.id,
					path: g?.top ?? w.folder,
					machine: w.machine ?? null,
					spaces: groupSpaces,
					repo: g?.repo ?? null
				}
			}
		});
	}
	header({ w, g, count }, t, ps) {
		const key = foldKey({
			w,
			g
		});
		const folded = this.foldedRepos.has(key);
		const id = `${SIDEBAR_PROJECTS__SPACE_HEAD_ID_PREFIX}${w.id}`;
		const groupSpaces = groupSpaceIds((this.plan?.groups ?? []).find((x) => x.key === key), spaces().flatMap((s) => typeof s.id === "string" ? [s.id] : []));
		return stop(this, t, id, h_flex().id(id).h(28).flex_none().w_full().pl(getProjectGroupHeaderPaddingLeft(0)).pr(8).gap(6).items_center().mt(4).role("button").accessibility_label(g?.name ?? w.name ?? "Workspace").on_mouse_down("right", () => this.openGroupMenu(w, g, groupSpaces)).on_click((_e, cx) => this.toggleRepo(key, cx)).on_hover((on, cx) => {
			if (on) this.hoveredRepo = key;
			else if (this.hoveredRepo === key) this.hoveredRepo = null;
			this.notify(cx);
		}).child(repositoryLogoIcon(16, g?.owner ?? null)).child(div().min_w(0).flex_1().truncate().text_size(13).font_semibold().line_height("16px").text_color(t.foreground).child(g?.name ?? w.name ?? "")).child(this.headerActions(w, g, {
			id,
			key,
			folded,
			count,
			groupSpaces
		}, t)), {
			radius: 6,
			enter: () => this.toggleRepo(key)
		});
	}
	headerActions(w, g, { id, key, folded, count = 0, groupSpaces }, t) {
		const visible = this.hoveredRepo === key || this.menuKey === key || within(this, [
			id,
			`${"sidebar-projects--workspace-group-collapse-"}${w.id}`,
			`${"sidebar-projects--workspace-group-menu-"}${w.id}`,
			`${"sidebar-projects--new-workspace-"}${w.id}`
		]);
		return h_flex().absolute().right(4).top(4).flex_none().items_center().gap(2).rounded(6).bg(t.surface).pl(4).opacity(visible ? 1 : 0).when(count > 0, (el) => el.child(this.workspaceGroupCollapseAction(w, key, folded, t))).child(this.workspaceGroupMenuAction(w, g, key, groupSpaces, t)).child(this.newWorkspaceAction(w, g, t));
	}
	workspaceGroupCollapseAction(w, key, folded, t) {
		return stop(this, t, `${SIDEBAR_PROJECTS__WORKSPACE_GROUP_COLLAPSE_ID_PREFIX}${w.id}`, div().size(20).flex_none().flex().items_center().justify_center().rounded(6).role("button").accessibility_label(folded ? "Expand group" : "Collapse group").text_color(t.muted).hover((s) => s.bg("#404040b3").text_color(t.foreground)).on_click((_e, cx) => {
			cx.stop_propagation();
			this.toggleRepo(key, cx);
		}).child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__SIDEBAR_PROJECTS}chevron-${folded ? "right" : "down"}.svg`)).size(14).flex_none()), {
			radius: 6,
			enter: () => this.toggleRepo(key, null)
		});
	}
	workspaceGroupMenuAction(w, g, key, groupSpaces, t) {
		return stop(this, t, `${SIDEBAR_PROJECTS__WORKSPACE_GROUP_MENU_ID_PREFIX}${w.id}`, div().size(20).flex_none().flex().items_center().justify_center().rounded(6).role("button").accessibility_label("Group menu").text_color(t.muted).hover((s) => s.bg("#404040b3").text_color(t.foreground)).on_click((_e, cx) => {
			cx.stop_propagation();
			this.menuKey = key;
			this.openGroupMenu(w, g, groupSpaces);
			this.notify(cx);
		}).child(svg(PRODUCT_ASSET__ELLIPSIS_PANE_HEADER_SVG).size(14).flex_none()), {
			radius: 6,
			enter: () => {
				this.menuKey = key;
				this.openGroupMenu(w, g, groupSpaces);
			}
		});
	}
	newWorkspaceAction(w, g, t) {
		return stop(this, t, `${SIDEBAR_PROJECTS__NEW_WORKSPACE_ID_PREFIX}${w.id}`, div().size(20).flex_none().flex().items_center().justify_center().rounded(6).role("button").accessibility_label("New space").text_color(t.muted).hover((s) => s.bg("#404040b3").text_color(t.foreground)).on_click((_e, cx) => {
			cx.stop_propagation();
			newSpaceIn(w, g);
		}).child(svg(PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG).size(12).flex_none()), {
			radius: 6,
			enter: () => {
				newSpaceIn(w, g);
			}
		});
	}
	card(row, t, ps, mine) {
		return workspaceCard(this, row, t, ps, mine);
	}
	row(r, t, ps, mine) {
		const key = foldKey(r);
		if (this.foldedRepos.has(key)) return r.head ? [this.header(r, t, ps)] : [];
		return r.head ? [this.header(r, t, ps), this.card(r, t, ps, mine)] : [this.card(r, t, ps, mine)];
	}
	publishProjectState(cx) {
		const keys = this.projectKeys(cx);
		const allCollapsed = keys.length > 0 && keys.every((k) => this.foldedRepos.has(k));
		if (allCollapsed !== Boolean(shared("projects.allCollapsed"))) setShared("projects.allCollapsed", allCollapsed);
		if (keys.length !== shared("projects.count")) setShared("projects.count", keys.length);
	}
	savedProjectRow(folder, t) {
		const basename = folder.split("/").pop() || folder;
		const missing = this.missingFolders.has(folder);
		return div().id(`${SIDEBAR_PROJECTS__SAVED_PROJECT_ID_PREFIX}${folder}`).h(24).w_full().flex().items_center().gap(6).px(8).rounded(4).text_color(missing ? t.dim : t.muted).hover((s) => s.bg(t.hover).text_color(missing ? t.dim : t.foreground)).cursor_pointer().role("button").accessibility_label(missing ? `Saved project ${basename} (folder missing)` : `Open saved project ${basename}`).on_click((_e, clickCx) => {
			clickCx.spawn(async () => {
				run(HERDR__COMMAND_ID.spaceNew, { folder });
				run(HERDR__COMMAND_ID.layoutSelect, {
					stack: LAYOUT__MAIN_CONTENT_ID,
					child: LAYOUT__TERMINAL_PAGE_ID
				});
			});
		}).child(svg(PRODUCT_ASSET__FOLDER_SIDEBAR_PROJECTS_SVG).size(14).flex_none()).child(div().flex_1().truncate().text_size(13).child(basename)).when(missing, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child("missing"))).child(div().id(`${SIDEBAR_PROJECTS__SAVED_PROJECT_REMOVE_ID_PREFIX}${folder}`).size(20).flex_none().flex().items_center().justify_center().rounded(4).text_color(t.dim).hover((s) => s.bg("#404040b3").text_color(t.foreground)).cursor_pointer().role("button").accessibility_label(`Remove saved project ${basename}`).on_click((_e, clickCx) => {
			clickCx.stop_propagation();
			const filtered = stored("projects.saved.v1", []).filter((f) => f !== folder);
			localStorage.setItem("projects.saved.v1", JSON.stringify(filtered));
			this.notify(clickCx);
		}).child(svg(PRODUCT_ASSET__TRASH_SVG).size(10)));
	}
	render(cx) {
		return agentSettingsOpen() ? this.agentListBody() : sidebarFrame(this.renderBody(cx));
	}
	agentListBody() {
		const t = readSidebarTheme();
		return v_flex().size_full().min_h(0).bg(t.surface).text_size(13).child(leftSidebarAgentList(this, t));
	}
	renderBody(cx) {
		const t = readSidebarTheme();
		const sp = spaces();
		const shUnread = shared("spaces.unread.v1");
		if (Array.isArray(shUnread)) this.unread = new Set(shUnread);
		const rows = this.ordered();
		this.retainedPending = /* @__PURE__ */ new Map();
		this.retainedFocus = focusedStopId(this);
		this.retainedKeyboardMode = Boolean(shared("t3-focus"));
		const colors = Object.fromEntries(sp.filter((p) => p.name !== "~").map((p) => [p.id, tint(p.name, false)]));
		if (JSON.stringify(colors) !== JSON.stringify(shared("space.colors") ?? {})) setShared("space.colors", colors);
		this.publishProjectState(cx);
		for (const g of Object.values(this.git)) if (g?.owner) ensureAvatar(g.owner, cx);
		const savedRows = this.savedProjectRows(sp, t);
		return focusRoot(this, this.workspaceList(t, cx, rows, savedRows));
	}
	savedProjectRows(sp, t) {
		return stored("projects.saved.v1", []).filter((folder) => !sp.some((s) => typeof s.folder === "string" && (s.folder === folder || s.folder.startsWith(folder + "/")))).map((folder) => this.savedProjectRow(folder, t));
	}
	workspaceList(t, cx, rows, savedRows) {
		return v_flex().size_full().min_h(0).bg(t.surface).text_size(13).child(this.workspaceListViewport(t, cx, rows, savedRows));
	}
	workspaceListViewport(t, cx, rows, savedRows) {
		return div().w_full().flex_1().min_h(0).relative().child(v_flex().id(SIDEBAR_PROJECTS__WORKSPACE_LIST_ID).absolute().inset_0().overflow_y_scroll().on_mouse_up("left", (_e, upCx) => {
			this.pressedWorkspaceId = this.dropTargetWorkspaceId = null;
			this.notify(upCx);
		}).on_hover((on, hoverCx) => {
			if (this.listHover !== on) {
				this.listHover = on;
				this.notify(hoverCx);
			}
			if (on || this.pressedWorkspaceId === null) return;
			this.pressedWorkspaceId = this.dropTargetWorkspaceId = null;
			this.notify(hoverCx);
		}).child(this.workspaceListContent(t, cx, rows, savedRows))).child(Scrollbar.vertical(SIDEBAR_PROJECTS__WORKSPACE_LIST_ID).mode(this.listHover ? "always" : "hover").absolute().inset_0());
	}
	workspaceListContent(t, cx, rows, savedRows) {
		return v_flex().id(SIDEBAR_PROJECTS__WORKSPACE_CONTENT_ID).w_full().flex_none().pr(12).pb(8).when(!this.loaded || this.refreshingAll, (el) => el.child(this.workspaceLoadingRow(t))).when(this.loaded && rows.length === 0, (el) => el.child(this.workspaceEmptyState(t))).children(rows.length ? this.grouped(t, cx, rows) : []).when(savedRows.length > 0, (el) => el.child(this.savedProjectsSection(savedRows)));
	}
	workspaceLoadingRow(t) {
		return h_flex().flex_none().mx(12).mb(8).gap(8).items_center().text_size(12).text_color(t.muted).child(svg(PRODUCT_ASSET__LOADER_CIRCLE_SVG).size(16).flex_none().spin(1e3)).child(div().child(this.loaded ? "Refreshing workspaces…" : "Loading workspaces…"));
	}
	workspaceEmptyState(t) {
		return div().flex().flex_col().items_center().gap(8).px(16).py(24).w_full().text_size(11).text_center().text_color(t.muted).child(div().child("No workspaces found"));
	}
	savedProjectsSection(rows) {
		return v_flex().flex_none().w_full().mt(8).gap(4).child(div().text_size(11).text_color("#6a6a6a").child("Saved Projects")).children(rows);
	}
};
var WorkspaceRow = class extends View {
	owner;
	key;
	init(rowProps) {
		this.update(rowProps);
	}
	update(rowProps) {
		this.owner = rowProps.owner;
		this.key = rowProps.key;
	}
	render() {
		const data = this.owner.retainedPending.get(this.key);
		return data ? v_flex().w_full().flex_none().children(this.owner.rowElements(data)) : div();
	}
};
function isEntity(value) {
	return typeof value === "object" && value !== null && "release" in value && typeof value.release === "function" && "set_props" in value && typeof value.set_props === "function";
}
function newWorkspaceRow(cx, props) {
	const factory = Reflect.get(cx, "new");
	if (typeof factory !== "function") throw new Error("View context cannot create an entity");
	const entity = Reflect.apply(factory, cx, [WorkspaceRow, props]);
	if (!isEntity(entity)) throw new Error("View context returned an invalid entity");
	return entity;
}
function sharedAsset(path) {
	return SIDEBAR_PROJECTS__SHARED_ASSET_PATHS[path] ?? `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { Spaces as default };