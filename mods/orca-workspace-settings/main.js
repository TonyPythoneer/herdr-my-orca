import { PRODUCT_ASSET__CHEVRONS_DOWN_UP_SVG, PRODUCT_ASSET__CHEVRONS_UP_DOWN_SVG, PRODUCT_ASSET__FOLDER_PLUS_ORCA_SIDEBAR_TOP_SVG, PRODUCT_ASSET__PLUS_ORCA_SIDEBAR_TOP_SVG, PRODUCT_ASSET__SEARCH_ORCA_RIGHT_SIDEBAR_AGENTS_SVG, PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG } from "./config/definitions/product-assets.js";
import { MOD__ORCA_WORKSPACE_SETTINGS_ID } from "./mod-ids.js";
import { KEYBOARD__ENTER_KEY, KEYBOARD__ESCAPE_KEY } from "./keyboard.js";
import { WORKSPACE_OPTIONS__OPTION_ID_PREFIX, WORKSPACE_SETTINGS__ADD_PROJECT_BUTTON_ID, WORKSPACE_SETTINGS__GROUP_BY_ID_PREFIX, WORKSPACE_SETTINGS__OPEN_OPTIONS_BUTTON_ID, WORKSPACE_SETTINGS__TOGGLE_ALL_PROJECTS_BUTTON_ID } from "./workspace-settings-ids.js";
import { LEFT_SIDEBAR__SEARCH_WORKTREES_TRIGGER_ID } from "./left-sidebar-ids.js";
import { WORKSPACE_SETTINGS__ADD_PROJECT_ICON_SIZE_PX, WORKSPACE_SETTINGS__BADGE_HORIZONTAL_PADDING_PX, WORKSPACE_SETTINGS__BADGE_LINE_HEIGHT_PX, WORKSPACE_SETTINGS__BADGE_MAX_COUNT, WORKSPACE_SETTINGS__BADGE_RIGHT_PX, WORKSPACE_SETTINGS__BADGE_SIZE_PX, WORKSPACE_SETTINGS__BADGE_TEXT_SIZE_PX, WORKSPACE_SETTINGS__BADGE_TOP_PX, WORKSPACE_SETTINGS__COLLAPSE_ALL_ICON_SIZE_PX, WORKSPACE_SETTINGS__GROUP_TOGGLE_BORDER_RADIUS_PX, WORKSPACE_SETTINGS__GROUP_TOGGLE_BOTTOM_MARGIN_PX, WORKSPACE_SETTINGS__GROUP_TOGGLE_HEIGHT_PX, WORKSPACE_SETTINGS__GROUP_TOGGLE_HORIZONTAL_MARGIN_PX, WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_HEIGHT_PX, WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_HORIZONTAL_PADDING_PX, WORKSPACE_SETTINGS__GROUP_TOGGLE_ITEM_TEXT_SIZE_PX, WORKSPACE_SETTINGS__GROUP_TOGGLE_TOP_MARGIN_PX, WORKSPACE_SETTINGS__HEADER_ACTIONS_GAP_PX, WORKSPACE_SETTINGS__HEADER_GAP_PX, WORKSPACE_SETTINGS__HEADER_HEIGHT_PX, WORKSPACE_SETTINGS__HEADER_TOP_MARGIN_PX, WORKSPACE_SETTINGS__HEADING_BOTTOM_PADDING_PX, WORKSPACE_SETTINGS__HEADING_HORIZONTAL_PADDING_PX, WORKSPACE_SETTINGS__HEADING_TEXT_SIZE_PX, WORKSPACE_SETTINGS__HEADING_TOP_PADDING_PX, WORKSPACE_SETTINGS__LABEL_HORIZONTAL_PADDING_PX, WORKSPACE_SETTINGS__LABEL_TEXT_SIZE_PX, WORKSPACE_SETTINGS__LABEL_TOP_PADDING_PX, WORKSPACE_SETTINGS__OPTIONS_ICON_SIZE_PX, WORKSPACE_SETTINGS__OPTIONS_POPUP_HEIGHT_PX, WORKSPACE_SETTINGS__OPTIONS_POPUP_WIDTH_PX, WORKSPACE_SETTINGS__OPTIONS_VIEW_PADDING_PX, WORKSPACE_SETTINGS__OPTIONS_VIEW_TEXT_SIZE_PX, WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY, WORKSPACE_SETTINGS__OPTION_MARK_TEXT_SIZE_PX, WORKSPACE_SETTINGS__OPTION_MARK_WIDTH_PX, WORKSPACE_SETTINGS__OPTION_ROW_BORDER_RADIUS_PX, WORKSPACE_SETTINGS__OPTION_ROW_GAP_PX, WORKSPACE_SETTINGS__OPTION_ROW_HEIGHT_PX, WORKSPACE_SETTINGS__OPTION_ROW_HORIZONTAL_PADDING_PX, WORKSPACE_SETTINGS__OPTION_ROW_LINE_HEIGHT_PX, WORKSPACE_SETTINGS__OPTION_ROW_TEXT_SIZE_PX, WORKSPACE_SETTINGS__OPTION_VALUE_MAX_WIDTH_PX, WORKSPACE_SETTINGS__OPTION_VALUE_TEXT_SIZE_PX, WORKSPACE_SETTINGS__ROOT_BOTTOM_PADDING_PX, WORKSPACE_SETTINGS__ROOT_GAP_PX, WORKSPACE_SETTINGS__ROOT_HORIZONTAL_PADDING_PX, WORKSPACE_SETTINGS__ROOT_TOP_PADDING_PX, WORKSPACE_SETTINGS__SEARCH_TRIGGER_BORDER_RADIUS_PX, WORKSPACE_SETTINGS__SEARCH_TRIGGER_GAP_PX, WORKSPACE_SETTINGS__SEARCH_TRIGGER_HEIGHT_PX, WORKSPACE_SETTINGS__SEARCH_TRIGGER_HORIZONTAL_PADDING_PX, WORKSPACE_SETTINGS__SEARCH_TRIGGER_ICON_SIZE_PX, WORKSPACE_SETTINGS__SEARCH_TRIGGER_TEXT_SIZE_PX, WORKSPACE_SETTINGS__SEPARATOR_HEIGHT_PX, WORKSPACE_SETTINGS__SEPARATOR_HORIZONTAL_MARGIN_PX, WORKSPACE_SETTINGS__SEPARATOR_VERTICAL_MARGIN_PX, WORKSPACE_SETTINGS__TITLE_LEFT_PADDING_PX, WORKSPACE_SETTINGS__TITLE_RIGHT_PADDING_PX, WORKSPACE_SETTINGS__TITLE_TEXT_SIZE_PX } from "./workspace-settings-layout.js";
import { IconButton } from "./icon-button.js";
import { themeColor } from "./theme-color.js";
import { SIDEBAR_ANIMATION__CONTENT_TRANSLATE_X_PX } from "./sidebar-animation.js";
import { SIDEBAR_PROJECTS_ALL_COLLAPSED_KEY, SIDEBAR_PROJECTS_COUNT_KEY, activeFilterCount, migrateLegacyProjectsShared, pickAndOpenWorkspaceForProjectFolder, readOptions, readProjectChoices, toggledVisibleHosts, workspaceHostChoices, workspaceMachineCount, writeOptions } from "./services/workspace-settings/workspace-options.js";
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, layout, openOverlay, props, run, shared, theme, window } from "herdr";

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
const SELF_MOD = MOD__ORCA_WORKSPACE_SETTINGS_ID;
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
	search: PRODUCT_ASSET__SEARCH_ORCA_RIGHT_SIDEBAR_AGENTS_SVG,
	chevronsUpDown: PRODUCT_ASSET__CHEVRONS_UP_DOWN_SVG,
	chevronsDownUp: PRODUCT_ASSET__CHEVRONS_DOWN_UP_SVG,
	slidersHorizontal: PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG,
	folderPlus: PRODUCT_ASSET__FOLDER_PLUS_ORCA_SIDEBAR_TOP_SVG,
	plus: PRODUCT_ASSET__PLUS_ORCA_SIDEBAR_TOP_SVG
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
const NON_NAV_KINDS =                 new Set([
	SETTINGS_ROW_KIND.separator,
	SETTINGS_ROW_KIND.label,
	SETTINGS_ROW_KIND.heading,
	SETTINGS_ROW_KIND.gap,
	SETTINGS_ROW_KIND.groupby
]);
const CHECK_KINDS =                 new Set([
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
		onActivate: () => run(allCollapsed ? "orca-sidebar-projects.expand-all" : "orca-sidebar-projects.collapse-all")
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
			run(`orca-sidebar-projects.${row.command}`);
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
