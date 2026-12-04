import { View, div, svg } from "gpui-kit";
import { Button, h_flex, v_flex } from "gpui-base";
import { closeOverlay, layout, machines, openOverlay, pickFolder, props, run, setShared, shared, spaces, theme, window } from "herdr";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__CHEVRONS_DOWN_UP_SVG = `mods/${APP_PREFIX}-assets/chevrons-down-up.svg`;
const PRODUCT_ASSET__CHEVRONS_UP_DOWN_SVG = `mods/${APP_PREFIX}-assets/chevrons-up-down.svg`;
const PRODUCT_ASSET__FOLDER_PLUS_SIDEBAR_TOP_SVG = `mods/${APP_PREFIX}-assets/folder-plus--sidebar-top.svg`;
const PRODUCT_ASSET__PLUS_SIDEBAR_TOP_SVG = `mods/${APP_PREFIX}-assets/plus--sidebar-top.svg`;
const PRODUCT_ASSET__SEARCH_RIGHT_SIDEBAR_AGENTS_SVG = `mods/${APP_PREFIX}-assets/search--right-sidebar-agents.svg`;
const PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG = `mods/${APP_PREFIX}-assets/sliders-horizontal.svg`;

// src/config/definitions/mod-ids.ts
const MOD__SIDEBAR_PROJECTS_ID = `${APP_PREFIX}-sidebar-projects`;
const MOD__WORKSPACE_SETTINGS_ID = `${APP_PREFIX}-workspace-settings`;

// src/config/system-settings/keyboard.ts
const KEYBOARD__ENTER_KEY = "enter";
const KEYBOARD__ESCAPE_KEY = "escape";

// src/config/definitions/ui-ids/workspace-settings-ids.ts
const WORKSPACE_SETTINGS__GROUP_BY_ID_PREFIX = "workspace-settings--group-by-";
const WORKSPACE_OPTIONS__OPTION_ID_PREFIX = "workspace-options--option-";
const WORKSPACE_SETTINGS__TOGGLE_ALL_PROJECTS_BUTTON_ID = "workspace-settings--toggle-all-projects-button";
const WORKSPACE_SETTINGS__OPEN_OPTIONS_BUTTON_ID = "workspace-settings--open-options-button";
const WORKSPACE_SETTINGS__ADD_PROJECT_BUTTON_ID = "workspace-settings--add-project-button";

// src/config/definitions/ui-ids/left-sidebar-ids.ts
const LEFT_SIDEBAR__SEARCH_WORKTREES_TRIGGER_ID = "left-sidebar--search-worktrees-trigger";

// src/config/ui-settings/workspace-settings-layout.ts
const WORKSPACE_SETTINGS__SEARCH_TRIGGER_HEIGHT_PX = 31.5;
const WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY = .4;

// src/declarative-ui/extensions/theme-color.ts
function themeColor(token) {
	return token;
}

// src/declarative-ui/extensions/icon-button.ts
const FULL_EXTENT = "full";
function IconButton(id, label, icon, options) {
	const { t, active = false, disabled = false, color = themeColor(t.muted), hover = true, hoverBg = themeColor(t.hover), hoverFg = themeColor(t.foreground) } = options;
	const base = frame(id, label, icon, options);
	if (active) return base.bg(themeColor(t.foreground)).text_color(themeColor(t.background));
	if (disabled) return base.text_color(themeColor(t.dim));
	const colored = base.text_color(color);
	if (!hover) return colored;
	return applyHover(colored, hoverBg, hoverFg);
}
function frame(id, label, icon, { size = 24, w = null, h = null, radius = 6, border = null, bg = null, textSize = null, tooltip = null, disabled = false, onActivate }) {
	const named = outline(corners(box(id, {
		size,
		w,
		h
	}).flex_none().flex().items_center().justify_center(), radius), {
		border,
		bg,
		textSize
	}).when(!disabled, (element) => element.cursor_pointer()).role("button").accessibility_label(label);
	return (tooltip ? named.tooltip(tooltip) : named).on_click(onActivate).child(icon);
}
function outline(element, { border, bg, textSize }) {
	let out = element;
	if (border !== null) out = out.border_1().border_color(border);
	if (bg !== null) out = out.bg(bg);
	if (textSize !== null) out = out.text_size(textSize);
	return out;
}
function box(id, { size, w, h }) {
	const element = Button.new(id);
	if (w === null) return element.size(size);
	return h === FULL_EXTENT ? element.w(w).h_full() : element.w(w).h(h);
}
function corners(element, radius) {
	if (radius === FULL_EXTENT) return element.rounded_full();
	return radius === null ? element : element.rounded(radius);
}
function applyHover(element, bg, fg) {
	return element.hover((style) => (bg === null ? style : style.bg(bg)).text_color(fg));
}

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

// src/services/workspace-settings/workspace-options.ts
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
		const seen = /* @__PURE__ */ new Map();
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
	const seen = /* @__PURE__ */ new Map();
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

// src/declarative-ui/definitions/workspace-settings/native-workspace-settings.ts
const SETTINGS_ROW_KIND = {
	label: "label",
	heading: "heading",
	separator: "separator",
	gap: "gap",
	groupby: "groupby",
	action: "action",
	page: "page",
	back: "back",
	toggle: "toggle",
	radio: "radio",
	host: "host",
	hostAll: "hostAll",
	project: "project",
	projectClear: "projectClear"
};
const PAGE = {
	hosts: "hosts",
	projects: "projects",
	sort: "sort",
	projectOrder: "projectOrder"
};
const WORKSPACE_OPTIONS_MENU = "workspace-options";
const SELF_MOD = MOD__WORKSPACE_SETTINGS_ID;
const PICKER_MOD = "picker";
const LEFT_SIDEBAR_ID = "left-sidebar";
const LEFT_SIDEBAR_OPEN_PX_KEY = "left-sidebar.openPx";
const WORKSPACE_OPTIONS_LABEL = "Workspace options";
const ALL_PROJECTS_LABEL = "All projects";
const PROJECTS_LABEL = "Projects";
const BACK_LABEL = "Back";
const UNAVAILABLE_LABEL = "Unavailable";
const BADGE_OVERFLOW_TEXT = "9+";
const CHECK_MARK = "✓";
const RADIO_MARK = "●";
const HEX6 = /^#[0-9a-f]{6}$/i;
const ICON = {
	search: PRODUCT_ASSET__SEARCH_RIGHT_SIDEBAR_AGENTS_SVG,
	chevronsUpDown: PRODUCT_ASSET__CHEVRONS_UP_DOWN_SVG,
	chevronsDownUp: PRODUCT_ASSET__CHEVRONS_DOWN_UP_SVG,
	slidersHorizontal: PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG,
	folderPlus: PRODUCT_ASSET__FOLDER_PLUS_SIDEBAR_TOP_SVG,
	plus: PRODUCT_ASSET__PLUS_SIDEBAR_TOP_SVG
};
const COLOR = {
	searchBg: "#f0f0f00d",
	searchHoverBg: "#f0f0f014",
	searchText: "#f0f0f099",
	searchIcon: "#f0f0f04d",
	groupSelectedBg: "#f0f0f01a",
	projectsTitle: "#8a8a8a"
};
const SORT_CHOICES = [
	["name", "Name"],
	["smart", "Agent Activity"],
	["recent", "Recent"],
	["repo", "Project"],
	["manual", "Manual"]
];
const PROJECT_ORDER_CHOICES = [
	["manual", "Manual"],
	["name", "Name"],
	["recent", "Recent"]
];
const GROUP_BY_CHOICES = [
	["none", "None"],
	["workspace-status", "Status"],
	["repo", "Project"]
];
const NON_NAV_KINDS = /* @__PURE__ */ new Set([
	SETTINGS_ROW_KIND.separator,
	SETTINGS_ROW_KIND.label,
	SETTINGS_ROW_KIND.heading,
	SETTINGS_ROW_KIND.gap,
	SETTINGS_ROW_KIND.groupby
]);
const CHECK_KINDS = /* @__PURE__ */ new Set([
	SETTINGS_ROW_KIND.radio,
	SETTINGS_ROW_KIND.host,
	SETTINGS_ROW_KIND.hostAll,
	SETTINGS_ROW_KIND.project,
	SETTINGS_ROW_KIND.toggle
]);
function readTheme() {
	const raw = theme();
	return {
		surface: themeColor(raw.surface),
		background: themeColor(raw.background),
		dim: themeColor(raw.dim),
		border: themeColor(raw.border),
		foreground: themeColor(raw.foreground),
		muted: themeColor(raw.muted),
		popover: themeColor(raw.popover),
		selected: themeColor(raw.selected),
		hover: themeColor(raw.hover),
		accent: themeColor(raw.accent),
		accent_foreground: themeColor(raw.accent_foreground)
	};
}
function find(node, id) {
	if (node?.id === id) return node;
	for (const child of node?.children ?? []) {
		const found = find(child, id);
		if (found) return found;
	}
	return null;
}
function labelOf(choices, value) {
	return choices.find(([id]) => id === value)?.[1] ?? choices[0][1];
}
function filterCount(count) {
	return `${count} filter${count === 1 ? "" : "s"}`;
}
function withAlpha(color, alpha) {
	return `${color}${alpha}`;
}
function sidebarFrame(inner) {
	const open = shared(LEFT_SIDEBAR_OPEN_PX_KEY);
	const px = find(layout(), LEFT_SIDEBAR_ID)?.size?.px;
	if (!(open > 0) || !(px > 0) || px >= open - .5) return inner;
	const k = px / open;
	const surface = themeColor(theme().surface);
	const cover = Math.max(0, Math.min(1, 1 - (k - .15) / .85));
	const alpha = Math.round(cover * 255).toString(16).padStart(2, "0");
	return div().size_full().overflow_hidden().relative().child(div().w(open).h_full().relative().left(-(1 - k) * 28).child(inner)).child(div().absolute().top(0).left(0).right(0).bottom(0).bg(HEX6.test(surface) ? withAlpha(surface, alpha) : surface));
}
function SearchWorktreesTrigger() {
	return h_flex().id(LEFT_SIDEBAR__SEARCH_WORKTREES_TRIGGER_ID).w_full().h(WORKSPACE_SETTINGS__SEARCH_TRIGGER_HEIGHT_PX).px(8).gap(8).items_center().rounded(6).bg(COLOR.searchBg).text_size(13).font_medium().text_color(COLOR.searchText).cursor_pointer().role("button").accessibility_label("Search worktrees").hover((s) => s.bg(COLOR.searchHoverBg)).on_click(() => run("mod.open", { name: PICKER_MOD })).child(svg(ICON.search).size(16).flex_none().text_color(COLOR.searchIcon)).child(div().flex_1().child("Search"));
}
function collapseAllButton(t, allCollapsed) {
	return IconButton(WORKSPACE_SETTINGS__TOGGLE_ALL_PROJECTS_BUTTON_ID, allCollapsed ? "Expand all projects" : "Collapse all projects", svg(allCollapsed ? ICON.chevronsUpDown : ICON.chevronsDownUp).size(12), {
		t,
		onActivate: () => run(allCollapsed ? `${MOD__SIDEBAR_PROJECTS_ID}.expand-all` : `${MOD__SIDEBAR_PROJECTS_ID}.collapse-all`)
	});
}
function badge(t, filters) {
	return div().absolute().top(-2).right(-2).h(12).min_w(12).px(2).rounded_full().bg(t.accent).flex().items_center().justify_center().text_size(9).line_height(`${9}px`).text_color(t.accent_foreground).child(filters > 9 ? BADGE_OVERFLOW_TEXT : String(filters));
}
function optionsButton(t) {
	const filters = activeFilterCount(readOptions());
	const summary = filters ? `${WORKSPACE_OPTIONS_LABEL} (${filterCount(filters)})` : WORKSPACE_OPTIONS_LABEL;
	return IconButton(WORKSPACE_SETTINGS__OPEN_OPTIONS_BUTTON_ID, filters ? `${WORKSPACE_OPTIONS_LABEL} (${filterCount(filters)} active)` : WORKSPACE_OPTIONS_LABEL, svg(ICON.slidersHorizontal).size(14).flex_none(), {
		t,
		tooltip: summary,
		onActivate: () => openOverlay({
			mod: SELF_MOD,
			kind: "popup",
			width: 288,
			height: 560,
			props: { navMenu: WORKSPACE_OPTIONS_MENU }
		})
	}).relative().when(filters > 0, (el) => el.child(badge(t, filters)));
}
function addProjectButton(t) {
	return IconButton(WORKSPACE_SETTINGS__ADD_PROJECT_BUTTON_ID, "Add project", svg(ICON.folderPlus).size(14), {
		t,
		onActivate: () => void pickAndOpenWorkspaceForProjectFolder()
	});
}
function hostPatch(row, o) {
	return toggledVisibleHosts(row.host, workspaceHostChoices().map((h) => h.id), o.visibleWorkspaceHostIds);
}
const OPTION_PATCH = {
	[SETTINGS_ROW_KIND.toggle]: (row, o) => {
		const key = row.key;
		return { [key]: !o[key] };
	},
	[SETTINGS_ROW_KIND.radio]: (row) => {
		return { [row.key]: row.value };
	},
	[SETTINGS_ROW_KIND.groupby]: (row) => ({ groupBy: row.value }),
	[SETTINGS_ROW_KIND.hostAll]: () => ({ visibleWorkspaceHostIds: null }),
	[SETTINGS_ROW_KIND.host]: hostPatch,
	[SETTINGS_ROW_KIND.projectClear]: () => ({ filterRepoIds: [] }),
	[SETTINGS_ROW_KIND.project]: (row, o) => {
		const project = row.project;
		return { filterRepoIds: o.filterRepoIds.includes(project) ? o.filterRepoIds.filter((id) => id !== project) : [...o.filterRepoIds, project] };
	}
};
function staticRow(row, t) {
	if (row.kind === SETTINGS_ROW_KIND.separator) return div().mx(10).my(5).h(1).bg(t.border);
	if (row.kind === SETTINGS_ROW_KIND.label) return div().px(10).pt(5).text_size(14).text_color(t.foreground).child(row.text);
	if (row.kind === SETTINGS_ROW_KIND.heading) return div().px(10).pt(5).pb(3).text_size(11).font_semibold().text_color(t.muted).child(row.text);
	return null;
}
function checkMark(row) {
	if (!row.checked) return "";
	return row.kind === SETTINGS_ROW_KIND.radio ? RADIO_MARK : CHECK_MARK;
}
function optionIdentity(row) {
	const parts = [];
	const push = (name, value) => {
		if (value !== void 0 && value !== null) parts.push([name, value]);
	};
	push("kind", row.kind);
	push("key", row.key);
	push("value", row.value);
	push("host", row.host);
	push("project", row.project);
	push("command", row.command);
	push("page", row.page);
	return encodeURIComponent(JSON.stringify(parts));
}
const VALUE_TEXT = {
	[SETTINGS_ROW_KIND.page]: (row) => `${row.value} ›`,
	[SETTINGS_ROW_KIND.action]: (row) => row.value,
	[SETTINGS_ROW_KIND.gap]: () => UNAVAILABLE_LABEL
};
function valueText(row) {
	const format = VALUE_TEXT[row.kind];
	return format ? format(row) : "";
}
function heading(text) {
	return {
		kind: SETTINGS_ROW_KIND.heading,
		text
	};
}
function separator() {
	return { kind: SETTINGS_ROW_KIND.separator };
}
function gap(label, note) {
	return {
		kind: SETTINGS_ROW_KIND.gap,
		label,
		note
	};
}
function toggle(key, label) {
	return {
		kind: SETTINGS_ROW_KIND.toggle,
		key,
		label
	};
}
function showRows(o, hostCount, projectCount) {
	const showHosts = hostCount > 1 || o.visibleWorkspaceHostIds !== null;
	const showProjects = projectCount > 1;
	const rows = [];
	if (showHosts || showProjects) rows.push(heading("Show"));
	if (showHosts) rows.push({
		kind: SETTINGS_ROW_KIND.page,
		page: PAGE.hosts,
		label: "Hosts",
		value: o.visibleWorkspaceHostIds === null ? "All hosts" : `${o.visibleWorkspaceHostIds.length} hosts`
	});
	if (showProjects) rows.push({
		kind: SETTINGS_ROW_KIND.page,
		page: PAGE.projects,
		label: PROJECTS_LABEL,
		value: o.filterRepoIds.length ? `${o.filterRepoIds.length} projects` : ALL_PROJECTS_LABEL
	});
	return rows;
}
function groupRows() {
	return [
		separator(),
		heading("Group by"),
		{ kind: SETTINGS_ROW_KIND.groupby },
		separator()
	];
}
function sortRows(o) {
	const rows = [{
		kind: SETTINGS_ROW_KIND.page,
		page: PAGE.sort,
		label: "Worktree sort",
		value: labelOf(SORT_CHOICES, o.sortBy)
	}];
	if (o.groupBy === "repo") rows.push({
		kind: SETTINGS_ROW_KIND.page,
		page: PAGE.projectOrder,
		label: "Project sort",
		value: labelOf(PROJECT_ORDER_CHOICES, o.projectOrderBy)
	});
	rows.push(gap("Card layout", "Herdr draws one card style; worktree-card-surface.tsx has no compact layout."), gap("Show properties", "Herdr's card has no per-property model; branch and review badge are fixed."), separator());
	return rows;
}
function filterRows() {
	const rows = [
		heading("Filters"),
		gap("Hide sleeping", "Herdr has no sleep state; Model::status is working, blocked, done or idle."),
		toggle("hideDefaultBranchWorkspace", "Hide default branch"),
		gap("Hide automation-created", "Herdr records no automation provenance for a space."),
		gap("Hide CLI-created", "Herdr records no CLI provenance for a space.")
	];
	if (workspaceMachineCount() > 1) rows.push(gap("Hide other-client workspaces", "Herdr records no other-client provenance for a space."));
	rows.push(toggle("hideDetachedHeadWorkspaces", "Hide detached HEAD"));
	return rows;
}
function hostsPageRows(o) {
	const all = o.visibleWorkspaceHostIds === null;
	const rows = [{
		kind: SETTINGS_ROW_KIND.hostAll,
		label: "All hosts",
		checked: all
	}];
	for (const h of workspaceHostChoices()) rows.push({
		kind: SETTINGS_ROW_KIND.host,
		host: h.id,
		label: h.label,
		checked: o.visibleWorkspaceHostIds === null || o.visibleWorkspaceHostIds.includes(h.id)
	});
	return rows;
}
function projectsPageRows(o) {
	const rows = [{
		kind: SETTINGS_ROW_KIND.projectClear,
		label: "Clear",
		disabled: o.filterRepoIds.length === 0
	}];
	for (const p of readProjectChoices()) rows.push({
		kind: SETTINGS_ROW_KIND.project,
		project: p.id,
		label: p.label,
		checked: o.filterRepoIds.includes(p.id)
	});
	return rows;
}
function choicePageRows(o, page) {
	const choices = page === PAGE.sort ? SORT_CHOICES : PROJECT_ORDER_CHOICES;
	const key = page === PAGE.sort ? "sortBy" : "projectOrderBy";
	return choices.map(([value, label]) => ({
		kind: SETTINGS_ROW_KIND.radio,
		key,
		value,
		label,
		checked: o[key] === value
	}));
}
function groupToggleItem(value, label, o, t) {
	return div().id(`${WORKSPACE_SETTINGS__GROUP_BY_ID_PREFIX}${value}`).flex_1().h(24).flex().items_center().justify_center().px(4).text_size(10).cursor_pointer().when(o.groupBy === value, (el) => el.bg(COLOR.groupSelectedBg).font_semibold().text_color(t.foreground)).when(o.groupBy !== value, (el) => el.text_color(t.muted).hover((s) => s.text_color(t.foreground))).on_click((_e, clickCx) => {
		writeOptions({ groupBy: value });
		clickCx.notify();
	}).child(label);
}
var Nav = class extends View {
	at = -1;
	page = null;
	handle;
	headerHover;
	init(_props, cx) {
		if (!props()?.navMenu) return;
		this.at = -1;
		this.page = null;
		this.handle = cx.focus_handle();
		this.handle.focus();
		migrateLegacyProjectsShared();
	}
	render(cx) {
		return props()?.navMenu ? this.renderBody(cx) : sidebarFrame(this.renderBody(cx));
	}
	renderBody(cx) {
		if (props()?.navMenu === WORKSPACE_OPTIONS_MENU) return this.optionsView(cx);
		const t = readTheme();
		return v_flex().w_full().flex_none().px(8).pt(8).pb(4).gap(2).bg(t.surface).child(SearchWorktreesTrigger()).child(this.projectsHeader(t));
	}
	projectsHeader(t) {
		return h_flex().w_full().h(32).mt(8).gap(6).items_center().justify_between().on_hover((isHovered, eventCx) => {
			const live = isHovered && window().active;
			if (live !== this.headerHover) {
				this.headerHover = live;
				eventCx.notify();
			}
		}).child(this.projectsTitle(t)).child(h_flex().flex_none().items_center().gap(4).child(optionsButton(t)).child(addProjectButton(t)));
	}
	projectsTitle(t) {
		const allCollapsed = Boolean(shared(SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY));
		const projectCount = Number(shared("sidebar-projects.count") ?? 0);
		return h_flex().min_w(0).items_center().child(div().pl(8).pr(2).text_size(12).font_semibold().text_color(COLOR.projectsTitle).child(PROJECTS_LABEL)).when(projectCount > 0 && this.headerHover, (el) => el.child(collapseAllButton(t, allCollapsed)));
	}
	optionsView(cx) {
		const t = readTheme();
		const rows = this.page ? this.pageRows(this.page) : this.rootRows();
		const nav = rows.filter((r) => !NON_NAV_KINDS.has(r.kind));
		if (!nav.includes(rows[this.at])) this.at = rows.indexOf(nav[0] ?? rows[0]);
		return v_flex().id(WORKSPACE_OPTIONS_MENU).track_focus(this.handle).w_full().min_h(0).p(4).bg(t.popover).text_size(13).on_key_down((e, eventCx) => {
			if (e.key === "down" || e.key === "up") {
				const i = Math.max(0, nav.indexOf(rows[this.at]));
				const next = e.key === "down" ? (i + 1) % nav.length : (i + nav.length - 1) % nav.length;
				this.at = rows.indexOf(nav[next]);
			} else if (e.key === "home") this.at = rows.indexOf(nav[0]);
			else if (e.key === "end") this.at = rows.indexOf(nav[nav.length - 1]);
			else if (e.key === "enter" || e.key === "space") {
				const row = rows[this.at];
				if (row) this.act(row, eventCx);
			} else if (e.key === "escape") closeOverlay(props()?.overlay);
			else return;
			eventCx.notify();
		}).children(rows.map((row, i) => this.menuRow(row, i, t)));
	}
	rootRows() {
		const o = readOptions();
		return [
			{
				kind: SETTINGS_ROW_KIND.label,
				text: WORKSPACE_OPTIONS_LABEL
			},
			{
				kind: SETTINGS_ROW_KIND.action,
				command: "refresh",
				label: "Refresh branches",
				value: ALL_PROJECTS_LABEL
			},
			...showRows(o, workspaceHostChoices().length, readProjectChoices().length),
			...groupRows(),
			...sortRows(o),
			...filterRows()
		];
	}
	pageRows(page) {
		const o = readOptions();
		const rows = [{
			kind: SETTINGS_ROW_KIND.back,
			label: BACK_LABEL
		}];
		if (page === PAGE.hosts) return [...rows, ...hostsPageRows(o)];
		if (page === PAGE.projects) return [...rows, ...projectsPageRows(o)];
		return [...rows, ...choicePageRows(o, page)];
	}
	act(row, cx) {
		if (row.kind === SETTINGS_ROW_KIND.action) {
			run(`${MOD__SIDEBAR_PROJECTS_ID}.${row.command}`);
			closeOverlay(props()?.overlay);
			return;
		}
		if (row.kind === SETTINGS_ROW_KIND.back || row.kind === SETTINGS_ROW_KIND.page) {
			this.page = row.kind === SETTINGS_ROW_KIND.back ? null : row.page;
			this.at = -1;
			cx.notify();
			return;
		}
		const patch = OPTION_PATCH[row.kind]?.(row, readOptions());
		if (!patch) return;
		writeOptions(patch);
		cx.notify();
	}
	menuRow(row, i, t) {
		if (row.kind === SETTINGS_ROW_KIND.groupby) return this.groupToggle(readOptions(), t);
		return staticRow(row, t) ?? this.optionRow(row, i, t);
	}
	optionRow(row, i, t) {
		const current = this.at === i;
		const disabled = row.kind === SETTINGS_ROW_KIND.gap || Boolean(row.disabled);
		return h_flex().when(row.kind !== SETTINGS_ROW_KIND.gap, (el) => el.id(`${WORKSPACE_OPTIONS__OPTION_ID_PREFIX}${optionIdentity(row)}`)).h(24).px(10).gap(8).items_center().justify_between().rounded(6).text_size(13).line_height(`${16}px`).text_color(disabled ? t.muted : t.foreground).when(disabled, (el) => el.opacity(WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY).tooltip(row.note)).when(current && !disabled, (el) => el.bg(t.selected)).when(!disabled, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).on_hover((isHovered, hoverCx) => {
			if (isHovered && this.at !== i) {
				this.at = i;
				hoverCx.notify();
			}
		}).on_click((_e, clickCx) => this.act(row, clickCx))).when(CHECK_KINDS.has(row.kind), (el) => el.child(div().w(14).flex_none().text_size(12).child(checkMark(row)))).child(div().flex_1().min_w(0).truncate().child(row.label)).child(div().flex_none().max_w(150).truncate().text_size(11).font_medium().text_color(t.muted).child(valueText(row)));
	}
	groupToggle(o, t) {
		return h_flex().mx(8).mt(2).mb(4).h(24).rounded(6).border_1().border_color(t.border).children(GROUP_BY_CHOICES.map(([value, label]) => groupToggleItem(value, label, o, t)));
	}
};

export { Nav as default };