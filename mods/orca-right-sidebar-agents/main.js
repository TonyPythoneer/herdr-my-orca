import { AGENT_SESSIONS__LIVE_AGENTS_LIST_ID, AGENT_SESSIONS__LIVE_AGENT_ID_PREFIX, AGENT_SESSIONS__ROOT_ID, AGENT_SESSIONS__SCOPE_TOGGLE_ID_PREFIX, AGENT_SESSIONS__SEARCH_CLEAR_BUTTON_ID, AGENT_SESSIONS__SESSION_HISTORY_ID_PREFIX } from "./agent-sessions-ids.js";
import { panelFrame } from "./panel-motion.js";
import { AGENT } from "./agent-catalog.js";
import { SESSION_HISTORY__REPAINT_INTERVAL_MS, SESSION_HISTORY__RESCAN_INTERVAL_MS } from "./session-history.js";
import { themeColor } from "./theme-color.js";
import { scanSessionHistory } from "./omp-session-history.js";
import { RIGHT_SIDEBAR_AGENTS__AGENT_META_GAP_PX, RIGHT_SIDEBAR_AGENTS__AGENT_META_MARGIN_TOP_PX, RIGHT_SIDEBAR_AGENTS__CLEAR_ICON_SIZE_PX, RIGHT_SIDEBAR_AGENTS__CONTROLS_BORDER_WIDTH_PX, RIGHT_SIDEBAR_AGENTS__CONTROLS_DESCRIPTION_FONT_SIZE_PX, RIGHT_SIDEBAR_AGENTS__CONTROLS_GAP_PX, RIGHT_SIDEBAR_AGENTS__CONTROLS_PADDING_X_PX, RIGHT_SIDEBAR_AGENTS__CONTROLS_PADDING_Y_PX, RIGHT_SIDEBAR_AGENTS__CONTROLS_TITLE_FONT_SIZE_PX, RIGHT_SIDEBAR_AGENTS__COUNT_BADGE_FONT_SIZE_PX, RIGHT_SIDEBAR_AGENTS__COUNT_BADGE_PADDING_X_PX, RIGHT_SIDEBAR_AGENTS__COUNT_BADGE_PADDING_Y_PX, RIGHT_SIDEBAR_AGENTS__COUNT_BADGE_RADIUS_PX, RIGHT_SIDEBAR_AGENTS__COUNT_BAR_BACKGROUND_OPACITY, RIGHT_SIDEBAR_AGENTS__COUNT_BAR_BORDER_WIDTH_PX, RIGHT_SIDEBAR_AGENTS__COUNT_BAR_HEIGHT_PX, RIGHT_SIDEBAR_AGENTS__COUNT_BAR_PADDING_LEFT_PX, RIGHT_SIDEBAR_AGENTS__COUNT_BAR_PADDING_RIGHT_PX, RIGHT_SIDEBAR_AGENTS__COUNT_FONT_SIZE_PX, RIGHT_SIDEBAR_AGENTS__EMPTY_ICON_MARGIN_BOTTOM_PX, RIGHT_SIDEBAR_AGENTS__EMPTY_ICON_OPACITY, RIGHT_SIDEBAR_AGENTS__EMPTY_ICON_SIZE_PX, RIGHT_SIDEBAR_AGENTS__EMPTY_STATE_PADDING_X_PX, RIGHT_SIDEBAR_AGENTS__EMPTY_TITLE_FONT_SIZE_PX, RIGHT_SIDEBAR_AGENTS__ERROR_FONT_SIZE_PX, RIGHT_SIDEBAR_AGENTS__ERROR_PADDING_X_PX, RIGHT_SIDEBAR_AGENTS__ERROR_PADDING_Y_PX, RIGHT_SIDEBAR_AGENTS__FADE_FOREGROUND_OPACITY, RIGHT_SIDEBAR_AGENTS__GROUP_HEADER_BORDER_WIDTH_PX, RIGHT_SIDEBAR_AGENTS__GROUP_HEADER_GAP_PX, RIGHT_SIDEBAR_AGENTS__GROUP_HEADER_HEIGHT_PX, RIGHT_SIDEBAR_AGENTS__GROUP_HEADER_PADDING_X_PX, RIGHT_SIDEBAR_AGENTS__IDLE_DOT_SIZE_PX, RIGHT_SIDEBAR_AGENTS__LIVE_AGENT_ROW_BORDER_WIDTH_PX, RIGHT_SIDEBAR_AGENTS__LOADING_FONT_SIZE_PX, RIGHT_SIDEBAR_AGENTS__LOADING_GAP_PX, RIGHT_SIDEBAR_AGENTS__LOADING_ICON_SIZE_PX, RIGHT_SIDEBAR_AGENTS__LOADING_PADDING_X_PX, RIGHT_SIDEBAR_AGENTS__LOADING_PADDING_Y_PX, RIGHT_SIDEBAR_AGENTS__META_FONT_SIZE_PX, RIGHT_SIDEBAR_AGENTS__META_LINE_HEIGHT_PX, RIGHT_SIDEBAR_AGENTS__NO_LIVE_AGENTS_FONT_SIZE_PX, RIGHT_SIDEBAR_AGENTS__NO_LIVE_AGENTS_PADDING_X_PX, RIGHT_SIDEBAR_AGENTS__NO_LIVE_AGENTS_PADDING_Y_PX, RIGHT_SIDEBAR_AGENTS__PREVIEW_FONT_SIZE_PX, RIGHT_SIDEBAR_AGENTS__PREVIEW_LINE_HEIGHT_PX, RIGHT_SIDEBAR_AGENTS__PREVIEW_MARGIN_TOP_PX, RIGHT_SIDEBAR_AGENTS__PROGRAM_ICON_FRAME_SIZE_PX, RIGHT_SIDEBAR_AGENTS__PROGRAM_ICON_SIZE_PX, RIGHT_SIDEBAR_AGENTS__ROW_GAP_PX, RIGHT_SIDEBAR_AGENTS__ROW_PADDING_X_PX, RIGHT_SIDEBAR_AGENTS__ROW_PADDING_Y_PX, RIGHT_SIDEBAR_AGENTS__ROW_TITLE_FONT_SIZE_PX, RIGHT_SIDEBAR_AGENTS__ROW_TITLE_LINE_HEIGHT_PX, RIGHT_SIDEBAR_AGENTS__SCOPE_ACTIVE_BACKGROUND_OPACITY, RIGHT_SIDEBAR_AGENTS__SCOPE_GROUP_BACKGROUND_OPACITY, RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_FONT_SIZE_PX, RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_GROUP_GAP_PX, RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_GROUP_PADDING_PX, RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_GROUP_RADIUS_PX, RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_HEIGHT_PX, RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_PADDING_X_PX, RIGHT_SIDEBAR_AGENTS__SCOPE_TOGGLE_RADIUS_PX, RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_BACKGROUND_OPACITY, RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_GAP_PX, RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_HEIGHT_PX, RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_PADDING_X_PX, RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_RADIUS_PX, RIGHT_SIDEBAR_AGENTS__SEARCH_CLEAR_BUTTON_RADIUS_PX, RIGHT_SIDEBAR_AGENTS__SEARCH_CLEAR_BUTTON_SIZE_PX, RIGHT_SIDEBAR_AGENTS__SEARCH_ICON_SIZE_PX, RIGHT_SIDEBAR_AGENTS__SEARCH_INPUT_FONT_SIZE_PX, RIGHT_SIDEBAR_AGENTS__SESSION_ROW_BORDER_WIDTH_PX, RIGHT_SIDEBAR_AGENTS__STATUS_ICON_SIZE_PX, RIGHT_SIDEBAR_AGENTS__STATUS_SPINNER_INTERVAL_MS, RIGHT_SIDEBAR_AGENTS__UNAVAILABLE_SCOPE_OPACITY } from "./right-sidebar-agents-layout.js";
import { View, div, image, svg } from "gpui-kit";
import { Input, InputState, h_flex, v_flex } from "gpui-base";
import { agents, run, spaces, theme } from "herdr";

                                                              
const ROLE = {
	user: "user",
	assistant: "assistant"
};
const SCOPE = {
	workspace: "workspace",
	project: "project",
	all: "all"
};
const TRANSPARENT = "#00000000";
const SEPARATOR = "·";
const AGENT_LABEL = "Agent";
const OMP_LABEL = "OMP";
const UNKNOWN_FOLDER = "unknown folder";
const GIT_CACHE_KEY = "git.cache.v2";
const PREVIEW_EMPTY = "No conversation preview available";
const ICON = {
	spinner: "mods/orca-assets/agent-working-spinner.svg",
	blocked: "mods/orca-assets/message-circle-question.svg",
	done: "mods/orca-assets/circle-check.svg",
	search: "mods/orca-assets/search--orca-right-sidebar-agents.svg",
	clear: "mods/orca-assets/x--orca-files.svg",
	empty: "mods/orca-assets/archive-restore.svg"
};
function agentsTheme() {
	const raw = theme();
	return {
		foreground: themeColor(raw.foreground),
		muted: themeColor(raw.muted),
		dim: themeColor(raw.dim),
		border: themeColor(raw.border),
		hover: themeColor(raw.hover),
		working: themeColor(raw.working),
		blocked: themeColor(raw.blocked),
		done: themeColor(raw.done),
		idle: themeColor(raw.idle),
		raised: themeColor(raw.raised),
		background: themeColor(raw.background),
		input: themeColor(raw.input)
	};
}
function fade(color, factor) {
	if (!color || typeof color !== "string") return TRANSPARENT;
	const alpha = color.length === 9 ? parseInt(color.slice(7), 16) : 255;
	return themeColor(color.slice(0, 7) + Math.round(alpha * factor).toString(16).padStart(2, "0"));
}
function icon(p, size, color) {
	if (!p?.icon) return null;
	return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}
function title(a) {
	return a.title?.trim() || a.app || a.program?.name || AGENT_LABEL;
}
function stateDot(status, t) {
	const box = div().size(10).flex_none().flex().items_center().justify_center();
	if (status === "working") return box.child(svg(ICON.spinner).size(10).flex_none().text_color(t.working).spin(RIGHT_SIDEBAR_AGENTS__STATUS_SPINNER_INTERVAL_MS));
	if (status === "blocked") return box.child(svg(ICON.blocked).size(10).flex_none().text_color(t.blocked));
	if (status === "done") return box.child(svg(ICON.done).size(10).flex_none().text_color(t.done));
	return box.child(div().size(6).rounded_full().flex_none().bg(themeColor(`${t.idle}66`)));
}
function separator(t) {
	return div().flex_none().text_color(t.dim).child(SEPARATOR);
}
function rowTitle(text, t) {
	return div().min_w(0).truncate().text_size(13).font_medium().line_height(`${20}px`).text_color(t.foreground).child(text);
}
function agentMeta(a, t) {
	return h_flex().mt(4).gap(6).items_center().text_size(11).line_height(`${16}px`).text_color(t.muted).child(h_flex().size(16).flex_none().items_center().justify_center().child(icon(a.program, 14, t.muted))).child(stateDot(a.status, t)).child(div().min_w(0).truncate().child(a.app || a.program?.name || "agent")).child(separator(t)).child(div().min_w(0).truncate().child(a.space_name || a.space)).child(separator(t)).child(div().min_w(0).truncate().child(a.tab_name || `tab ${a.tab_index}`));
}
function previewRow(preview, t) {
	const line = h_flex().mt(2).w_full().min_w(0).text_size(12).line_height(`${16}px`).text_color(t.muted);
	if (!preview) return line.child(div().min_w(0).truncate().child(PREVIEW_EMPTY));
	return line.child(div().flex_none().font_medium().text_color(fade(t.foreground, RIGHT_SIDEBAR_AGENTS__FADE_FOREGROUND_OPACITY)).child(preview.role === ROLE.user ? "You" : AGENT_LABEL)).child(div().flex_1().min_w(0).truncate().child(`: ${preview.text}`));
}
function sessionMeta(s, t) {
	const line = h_flex().mt(4).gap(6).items_center().text_size(11).line_height(`${16}px`).text_color(t.muted).child(div().flex_none().child(OMP_LABEL)).child(separator(t)).child(div().flex_none().child(ago(s.updatedAt)));
	return (s.model ? line.child(separator(t)).child(div().min_w(0).truncate().child(s.model)) : line).child(separator(t)).child(div().min_w(0).truncate().child(s.cwd || UNKNOWN_FOLDER));
}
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
function ago(ms) {
	if (ms === null || !Number.isFinite(ms)) return "Unknown time";
	const diff = Date.now() - ms;
	if (diff < 6e4) return "Just now";
	const minutes = Math.floor(diff / 6e4);
	if (minutes < 60) return `${minutes}m ago`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours}h ago`;
	const days = Math.floor(hours / 24);
	if (days < 30) return `${days}d ago`;
	const months = Math.floor(days / 30);
	if (months < 12) return `${months}mo ago`;
	return `${Math.floor(months / 12)}y ago`;
}
function countLabel(shown, loaded) {
	if (shown !== loaded) return `${shown} of ${loaded} sessions`;
	return `${shown} session${shown === 1 ? "" : "s"}`;
}
function countBar(shown, loaded, t) {
	return h_flex().h(32).flex_none().items_center().pl(12).pr(6).border_b(1).border_color(t.border).bg(fade(t.raised, RIGHT_SIDEBAR_AGENTS__COUNT_BAR_BACKGROUND_OPACITY)).child(div().flex_1().min_w(0).truncate().text_size(12).font_semibold().child(countLabel(shown, loaded)));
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
function noLiveAgentsLine(t) {
	return h_flex().px(12).py(6).text_size(11).text_color(t.muted).child("No live agents");
}
function errorLine(message, t) {
	return v_flex().px(12).py(8).text_size(11).text_color(t.blocked).child(message);
}
function loadingLine(t) {
	return h_flex().px(12).py(12).gap(6).items_center().text_size(11).text_color(t.muted).child(svg(ICON.spinner).size(14).flex_none().text_color(t.working).spin(RIGHT_SIDEBAR_AGENTS__STATUS_SPINNER_INTERVAL_MS)).child("Scanning sessions");
}
var RightSidebarAgents = class extends View {
	timers = [];
	seen = "";
	scope = SCOPE.workspace;
	search;
	history = [];
	historyLoading = false;
	historyError = null;
	init(_props, cx) {
		this.seen = "";
		this.scope = SCOPE.workspace;
		this.search = InputState.new({ placeholder: "Search sessions" });
		this.search.on("change", (_e, changeCx) => changeCx.notify());
		this.history = [];
		this.historyLoading = false;
		this.historyError = null;
		this.timers.push(cx.timer.every(SESSION_HISTORY__REPAINT_INTERVAL_MS, (tickCx) => {
			const now = (agents() ?? []).map((a) => `${a.address}:${a.status}`).join(",");
			if (now === this.seen) return;
			this.seen = now;
			tickCx.notify();
		}));
		this.refreshHistory(cx);
		this.timers.push(cx.timer.every(SESSION_HISTORY__RESCAN_INTERVAL_MS, (tickCx) => this.refreshHistory(tickCx)));
	}
	refreshHistory(cx) {
		if (this.historyLoading) return;
		this.historyLoading = true;
		cx.spawn(async (jobCx) => {
			try {
				this.history = await scanSessionHistory();
				this.historyError = null;
			} catch (e) {
				this.historyError = e instanceof Error ? e.message : String(e);
			}
			this.historyLoading = false;
			jobCx.notify();
		});
	}
	resume(session) {
		const args = { argv: [AGENT.omp, "--resume=" + session.path] };
		if (session.cwd) args.folder = session.cwd;
		run("terminal.open", args);
	}
	row(a, t) {
		return h_flex().id(`${AGENT_SESSIONS__LIVE_AGENT_ID_PREFIX}${a.address}`).w_full().min_w(0).flex_none().px(12).py(8).gap(6).items_start().border_b(1).border_color(t.border).cursor_pointer().hover((s) => s.bg(t.hover)).role("button").accessibility_label(`${title(a)} — ${a.status}`).on_click(() => run("agent.focus", { terminal: a.address })).child(v_flex().flex_1().min_w(0).child(rowTitle(title(a), t)).child(agentMeta(a, t)));
	}
	historyRow(s, t) {
		return h_flex().id(`${AGENT_SESSIONS__SESSION_HISTORY_ID_PREFIX}${s.path}`).w_full().min_w(0).flex_none().px(12).py(8).gap(6).items_start().border_b(1).border_color(t.border).cursor_pointer().hover((st) => st.bg(t.hover)).role("button").accessibility_label(`Resume ${s.title}`).on_click(() => this.resume(s)).child(v_flex().flex_1().min_w(0).child(rowTitle(s.title, t)).child(previewRow(s.preview, t)).child(sessionMeta(s, t)));
	}
	groupHeader(label, count, t) {
		return h_flex().w_full().h(32).flex_none().items_center().gap(6).px(12).border_t(1).border_b(1).border_color(t.border).bg(fade(t.raised, RIGHT_SIDEBAR_AGENTS__COUNT_BAR_BACKGROUND_OPACITY)).child(div().flex_1().min_w(0).truncate().text_size(12).font_semibold().child(label)).child(div().flex_none().px(6).py(2).rounded(4).border_1().border_color(t.border).bg(t.background).text_size(11).font_semibold().child(String(count)));
	}
	agentSessionScopeToggleGroup(scope, workspaceAvailable, projectAvailable, t) {
		const seg = (key, label, available) => {
			const active = scope === key;
			return div().id(`${AGENT_SESSIONS__SCOPE_TOGGLE_ID_PREFIX}${key}`).flex_1().min_w(0).h(24).flex().items_center().justify_center().rounded(4).px(6).text_size(11).font_medium().when(active, (e) => e.bg(fade(t.foreground, RIGHT_SIDEBAR_AGENTS__SCOPE_ACTIVE_BACKGROUND_OPACITY)).text_color(t.foreground).border_1().border_color(t.border)).when(!active && available, (e) => e.text_color(t.muted).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))).when(!available, (e) => e.text_color(t.dim).opacity(RIGHT_SIDEBAR_AGENTS__UNAVAILABLE_SCOPE_OPACITY)).on_click((_e, clickCx) => {
				if (!available || this.scope === key) return;
				this.scope = key;
				clickCx.notify();
			}).child(label);
		};
		return h_flex().w_full().p(2).gap(2).rounded(6).border_1().border_color(t.border).bg(fade(t.raised, RIGHT_SIDEBAR_AGENTS__SCOPE_GROUP_BACKGROUND_OPACITY)).child(seg(SCOPE.workspace, "Workspace", workspaceAvailable)).child(seg(SCOPE.project, "Project", projectAvailable)).child(seg(SCOPE.all, "All", true));
	}
	searchBar(t) {
		const q = this.search.value();
		return h_flex().w_full().h(30).px(8).gap(6).items_center().rounded(6).border_1().border_color(t.border).bg(fade(t.input, RIGHT_SIDEBAR_AGENTS__SEARCH_BAR_BACKGROUND_OPACITY)).child(svg(ICON.search).size(13).flex_none().text_color(t.muted)).child(Input.new(this.search).flex_1().min_w(0).text_size(12).text_color(t.foreground).bg(TRANSPARENT)).when(Boolean(q), (e) => e.child(div().id(AGENT_SESSIONS__SEARCH_CLEAR_BUTTON_ID).size(18).flex_none().flex().items_center().justify_center().rounded(4).cursor_pointer().text_color(t.muted).hover((s) => s.text_color(t.foreground).bg(t.hover)).on_click((_e, clickCx) => {
			this.search.set_value("");
			clickCx.notify();
		}).child(svg(ICON.clear).size(12))));
	}
	controls(t, scope, workspaceAvailable, projectAvailable) {
		return v_flex().flex_none().px(10).py(8).gap(8).border_b(1).border_color(t.border).child(v_flex().w_full().min_w(0).child(div().truncate().text_size(12).font_semibold().child("Agent Session History")).child(div().truncate().text_size(11).text_color(t.muted).child("Resume past sessions"))).child(this.agentSessionScopeToggleGroup(scope, workspaceAvailable, projectAvailable, t)).child(this.searchBar(t));
	}
	close() {
		for (const timer of this.timers) timer.cancel();
	}
	render() {
		return panelFrame(this.renderBody());
	}
	renderBody() {
		const t = agentsTheme();
		const sp = spaces() ?? [];
		const activeSpace = sp.find((s) => s.active);
		const workspaceAvailable = Boolean(activeSpace);
		const { projectFolder, projectPaths, isSameProject } = resolveProjectScope(activeSpace, sp);
		const projectAvailable = Boolean(projectFolder);
		const effectiveScope = effectiveScopeOf(this.scope, workspaceAvailable, projectAvailable);
		const filtered = liveAgents(effectiveScope, activeSpace, sp, projectAvailable, isSameProject);
		const history = searchedHistory(scopedHistory(this.history, effectiveScope, activeSpace, projectAvailable ? projectPaths : null), this.search.value().trim().toLowerCase());
		return v_flex().id(AGENT_SESSIONS__ROOT_ID).size_full().min_h(0).overflow_hidden().text_color(t.foreground).child(this.controls(t, effectiveScope, workspaceAvailable, projectAvailable)).child(countBar(history.length, this.history.length, t)).child(this.sessionList(t, filtered, history));
	}
	emptyState(t) {
		return v_flex().size_full().items_center().justify_center().px(16).text_color(t.muted).child(div().mb(12).opacity(RIGHT_SIDEBAR_AGENTS__EMPTY_ICON_OPACITY).child(svg(ICON.empty).size(28))).child(div().text_size(14).font_medium().text_center().child(this.history.length ? "No sessions match the current filters" : "No agent sessions found"));
	}
	sessionList(t, filtered, history) {
		return v_flex().id(AGENT_SESSIONS__LIVE_AGENTS_LIST_ID).flex_1().min_h(0).overflow_y_scrollbar().child(this.groupHeader("Live agents", filtered.length, t)).children(filtered.map((a) => this.row(a, t))).when(!filtered.length, (el) => el.child(noLiveAgentsLine(t))).child(this.groupHeader("Past sessions", history.length, t)).when(Boolean(this.historyError), (el) => el.child(errorLine(this.historyError ?? "", t))).when(this.historyLoading && !this.history.length, (el) => el.child(loadingLine(t))).children(history.map((s) => this.historyRow(s, t))).when(!this.historyLoading && !history.length, (el) => el.child(this.emptyState(t)));
	}
};

export { RightSidebarAgents as default, resolveProjectScope };
