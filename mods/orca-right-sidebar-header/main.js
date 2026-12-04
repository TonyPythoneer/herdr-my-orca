import { exec, focused, layout, nextCommand, panes, run, spaces, theme } from "herdr";
import { View, div, svg } from "gpui-kit";
import { Button, h_flex } from "gpui-base";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__FILES_RIGHT_SIDEBAR_HEADER_SVG = `mods/${APP_PREFIX}-assets/files--right-sidebar-header.svg`;
const PRODUCT_ASSET__GIT_BRANCH_RIGHT_SIDEBAR_HEADER_SVG = `mods/${APP_PREFIX}-assets/git-branch--right-sidebar-header.svg`;
const PRODUCT_ASSET__LIST_CHECKS_RIGHT_SIDEBAR_HEADER_SVG = `mods/${APP_PREFIX}-assets/list-checks--right-sidebar-header.svg`;
const PRODUCT_ASSET__PANEL_RIGHT_CLOSE_RIGHT_SIDEBAR_HEADER_SVG = `mods/${APP_PREFIX}-assets/panel-right-close--right-sidebar-header.svg`;
const PRODUCT_ASSET__PLUG_RIGHT_SIDEBAR_HEADER_SVG = `mods/${APP_PREFIX}-assets/plug--right-sidebar-header.svg`;
const PRODUCT_ASSET__WORKFLOW_RIGHT_SIDEBAR_HEADER_SVG = `mods/${APP_PREFIX}-assets/workflow--right-sidebar-header.svg`;
const PRODUCT_ASSET_SOURCE__RIGHT_SIDEBAR_HEADER__FILES_SVG = `mods/${APP_PREFIX}-right-sidebar-header/files.svg`;
const PRODUCT_ASSET_SOURCE__RIGHT_SIDEBAR_HEADER__GIT_BRANCH_SVG = `mods/${APP_PREFIX}-right-sidebar-header/git-branch.svg`;
const PRODUCT_ASSET_SOURCE__RIGHT_SIDEBAR_HEADER__LIST_CHECKS_SVG = `mods/${APP_PREFIX}-right-sidebar-header/list-checks.svg`;
const PRODUCT_ASSET_SOURCE__RIGHT_SIDEBAR_HEADER__PANEL_RIGHT_CLOSE_SVG = `mods/${APP_PREFIX}-right-sidebar-header/panel-right-close.svg`;
const PRODUCT_ASSET_SOURCE__RIGHT_SIDEBAR_HEADER__PLUG_SVG = `mods/${APP_PREFIX}-right-sidebar-header/plug.svg`;
const PRODUCT_ASSET_SOURCE__RIGHT_SIDEBAR_HEADER__WORKFLOW_SVG = `mods/${APP_PREFIX}-right-sidebar-header/workflow.svg`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_ASSET_PREFIX__RIGHT_SIDEBAR_HEADER = `mods/${APP_PREFIX}-right-sidebar-header/`;

// src/services/source-control/git-options.ts
const NO_OPTIONAL_LOCKS = "--no-optional-locks";
const GIT_READ_CONFIG = [
	"-c",
	"core.fsmonitor=false",
	"-c",
	"diff.autoRefreshIndex=false"
];
const GIT_READ_OPTIONS = [NO_OPTIONAL_LOCKS, ...GIT_READ_CONFIG];
const GIT_OPTIONS = [
	NO_OPTIONAL_LOCKS,
	"--literal-pathspecs",
	...GIT_READ_CONFIG
];

// src/services/source-control/git-repository-check.ts
async function isGitWorkTree(location) {
	return (await exec("git", [
		...GIT_READ_OPTIONS,
		"rev-parse",
		"--show-toplevel"
	], location).catch(() => null))?.code === 0;
}

// src/config/definitions/right-sidebar-header-assets.ts
const RIGHT_SIDEBAR_HEADER__SHARED_ASSET_PATHS = Object.freeze({
	[PRODUCT_ASSET_SOURCE__RIGHT_SIDEBAR_HEADER__FILES_SVG]: PRODUCT_ASSET__FILES_RIGHT_SIDEBAR_HEADER_SVG,
	[PRODUCT_ASSET_SOURCE__RIGHT_SIDEBAR_HEADER__GIT_BRANCH_SVG]: PRODUCT_ASSET__GIT_BRANCH_RIGHT_SIDEBAR_HEADER_SVG,
	[PRODUCT_ASSET_SOURCE__RIGHT_SIDEBAR_HEADER__LIST_CHECKS_SVG]: PRODUCT_ASSET__LIST_CHECKS_RIGHT_SIDEBAR_HEADER_SVG,
	[PRODUCT_ASSET_SOURCE__RIGHT_SIDEBAR_HEADER__PANEL_RIGHT_CLOSE_SVG]: PRODUCT_ASSET__PANEL_RIGHT_CLOSE_RIGHT_SIDEBAR_HEADER_SVG,
	[PRODUCT_ASSET_SOURCE__RIGHT_SIDEBAR_HEADER__PLUG_SVG]: PRODUCT_ASSET__PLUG_RIGHT_SIDEBAR_HEADER_SVG,
	[PRODUCT_ASSET_SOURCE__RIGHT_SIDEBAR_HEADER__WORKFLOW_SVG]: PRODUCT_ASSET__WORKFLOW_RIGHT_SIDEBAR_HEADER_SVG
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

// src/config/definitions/ui-ids/right-sidebar-ids.ts
const RIGHT_SIDEBAR__VIEW_SWITCHER_ID = "right-sidebar--view-switcher";

// src/config/definitions/ui-ids/right-sidebar-header-ids.ts
const RIGHT_SIDEBAR_HEADER__PANEL_TOGGLE_BUTTON_ID_PREFIX = "right-sidebar-header--panel-toggle-button-";

// src/config/definitions/layout-ids.ts
const LAYOUT__RIGHT_SIDEBAR_ID = "right-sidebar";
const LAYOUT__RIGHT_SIDEBAR_CONTENT_ID = "right-sidebar-content";
const LAYOUT__RIGHT_SIDEBAR_EXPLORER_ID = "right-sidebar-explorer";
const LAYOUT__RIGHT_SIDEBAR_AGENT_SESSIONS_ID = "right-sidebar-agent-sessions";
const LAYOUT__RIGHT_SIDEBAR_ATTACHED_WORKTREES_ID = "right-sidebar-attached-worktrees";
const LAYOUT__RIGHT_SIDEBAR_PR_CHECKS_ID = "right-sidebar-pr-checks";
const LAYOUT__RIGHT_SIDEBAR_SOURCE_CONTROL_ID = "right-sidebar-source-control";
const LAYOUT__RIGHT_SIDEBAR_CHECKS_ID = "right-sidebar-checks";
const LAYOUT__RIGHT_SIDEBAR_PORTS_ID = "right-sidebar-ports";

// src/composables/right-sidebar/right-sidebar-tool-gating.ts
const GATES = {
	gitOnly: ({ isFolder }) => !isFolder,
	folderOnly: ({ isFolder }) => isFolder,
	sshOnly: ({ onSshHost }) => onSshHost
};
function visibleTools(items, state) {
	return items.filter(({ gating }) => !Object.hasOwn(GATES, gating ?? "") || GATES[gating ?? ""](state));
}
function defaultVisibleTool(visible, active) {
	if (!visible.length) return null;
	return visible.some((tool) => tool.id === active) ? active : visible[0].id;
}

// src/config/definitions/mod-ids.ts
const MOD__FILES_ID = `${APP_PREFIX}-files`;

// src/composables/right-sidebar/right-sidebar-tool-views.ts
const LAYOUT_CHILD_BY_VIEW = {
	files: LAYOUT__RIGHT_SIDEBAR_EXPLORER_ID,
	agents: LAYOUT__RIGHT_SIDEBAR_AGENT_SESSIONS_ID,
	workspaces: LAYOUT__RIGHT_SIDEBAR_ATTACHED_WORKTREES_ID,
	"pr-checks-tab": LAYOUT__RIGHT_SIDEBAR_PR_CHECKS_ID,
	changes: LAYOUT__RIGHT_SIDEBAR_SOURCE_CONTROL_ID,
	checks: LAYOUT__RIGHT_SIDEBAR_CHECKS_ID,
	ports: LAYOUT__RIGHT_SIDEBAR_PORTS_ID
};
const VIEW_REVEALS = {
	files: {},
	search: { mod: `${MOD__FILES_ID}.search` },
	changes: {},
	ports: {}
};
function layoutChildForView(view) {
	if (view === "search") return LAYOUT_CHILD_BY_VIEW.files;
	return LAYOUT_CHILD_BY_VIEW[view] ?? null;
}
function viewForLayoutChild(child) {
	if (!child) return null;
	return Object.entries(LAYOUT_CHILD_BY_VIEW).find(([, layoutId]) => layoutId === child)?.[0] ?? null;
}
function viewCommands(view) {
	const target = VIEW_REVEALS[view];
	const child = layoutChildForView(view);
	if (!target || !child) return null;
	const commands = [{
		name: HERDR__COMMAND_ID.layoutShow,
		args: { id: LAYOUT__RIGHT_SIDEBAR_ID }
	}, {
		name: HERDR__COMMAND_ID.layoutSelect,
		args: {
			stack: LAYOUT__RIGHT_SIDEBAR_CONTENT_ID,
			child
		}
	}];
	if (target.mod) commands.push({ name: target.mod });
	return commands;
}

// src/config/system-settings/right-sidebar-header-policy.ts
const RIGHT_SIDEBAR_HEADER__GIT_REPOSITORY_CHECK_TTL_MS = 5e3;

// src/config/ui-settings/right-sidebar-header-layout.ts
const RIGHT_SIDEBAR_HEADER__ACTIVE_TINT_OPACITY = .1;
const RIGHT_SIDEBAR_HEADER__HOVER_TINT_OPACITY = .06;

// src/declarative-ui/definitions/right-sidebar/native-right-sidebar-header.ts
function findNode(node, id) {
	if (!node) return null;
	if (node.id === id) return node;
	for (const child of node.children ?? []) {
		const hit = findNode(child, id);
		if (hit) return hit;
	}
	return null;
}
const INACTIVE_ICON = "#acacac99";
function tint(hex, alpha) {
	const alphaHex = Math.round(Math.max(0, Math.min(1, alpha)) * 255).toString(16).padStart(2, "0");
	return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${alphaHex}` : hex;
}
const activeSpace = () => (spaces() ?? []).find((space) => space.active);
const isInside = (path, folder) => path === folder || path.startsWith(`${folder}/`);
function hostOf(focus, space) {
	if (focus?.pane === null) return focus.terminal?.includes("/") ? focus.terminal.split("/")[0] : null;
	return space?.machine ?? null;
}
function scopeToProject(live, project) {
	if (live && project && !isInside(live, project)) return project;
	return live || project;
}
function location() {
	const space = activeSpace();
	const focus = focused();
	const live = (focus?.pane ? (panes() ?? []).find((item) => item.pane === focus.pane) : null)?.cwd || focus?.cwd;
	return {
		cwd: scopeToProject(live, space?.folder || live),
		on: hostOf(focus, space)
	};
}
const emptyGitCache = (resolved) => ({
	cwd: null,
	on: null,
	at: 0,
	ok: false,
	resolved,
	pending: false
});
let gitCache = emptyGitCache(false);
function refreshRepoState(cx, { cwd, on }) {
	if (!cwd) {
		gitCache = emptyGitCache(true);
		return;
	}
	const isSameTarget = gitCache.cwd === cwd && gitCache.on === on;
	const isExpired = Date.now() - gitCache.at > RIGHT_SIDEBAR_HEADER__GIT_REPOSITORY_CHECK_TTL_MS;
	if (isSameTarget && !(isExpired && !gitCache.pending)) return;
	gitCache = {
		cwd,
		on,
		at: Date.now(),
		ok: isSameTarget && gitCache.ok,
		resolved: isSameTarget && gitCache.resolved,
		pending: true
	};
	cx.spawn(async (spawnCx) => {
		const ok = await isGitWorkTree({
			cwd,
			on
		});
		if (gitCache.cwd !== cwd || gitCache.on !== on) return;
		gitCache.pending = false;
		const changed = !gitCache.resolved || gitCache.ok !== ok;
		gitCache.ok = ok;
		gitCache.resolved = true;
		if (changed) spawnCx.notify();
	});
}
const ITEMS = [
	{
		id: "files",
		icon: "files",
		title: "Explorer"
	},
	{
		id: "agents",
		icon: "agent-session-history",
		title: "Agents"
	},
	{
		id: "workspaces",
		icon: "workflow",
		title: "Attached worktrees",
		gating: "folderOnly"
	},
	{
		id: "pr-checks-tab",
		icon: "list-checks",
		title: "PR Checks",
		gating: "folderOnly"
	},
	{
		id: "changes",
		icon: "git-branch",
		title: "Source Control",
		gating: "gitOnly"
	},
	{
		id: "checks",
		icon: "list-checks",
		title: "Checks",
		gating: "gitOnly"
	},
	{
		id: "ports",
		icon: "plug",
		title: "Ports",
		gating: "sshOnly"
	}
];
function selectDefaultTool(cx, tools, active) {
	const target = defaultVisibleTool(tools, active);
	const child = target ? layoutChildForView(target) : null;
	if (target && child && target !== active) cx.spawn(() => {
		run(HERDR__COMMAND_ID.layoutSelect, {
			stack: LAYOUT__RIGHT_SIDEBAR_CONTENT_ID,
			child
		});
	});
}
function sidebarViewTrigger(t, { id, icon, title }, isActive) {
	return Button.new(`${RIGHT_SIDEBAR_HEADER__PANEL_TOGGLE_BUTTON_ID_PREFIX}${id}`).selected(isActive).h(24).flex_1().min_w(0).flex().items_center().justify_center().relative().rounded(6).text_color(isActive ? t.foreground : INACTIVE_ICON).when(isActive, (element) => element.bg(tint(t.foreground, RIGHT_SIDEBAR_HEADER__ACTIVE_TINT_OPACITY))).when(!isActive, (element) => element.hover((style) => style.bg(tint(t.foreground, RIGHT_SIDEBAR_HEADER__HOVER_TINT_OPACITY)).text_color(t.muted))).role("button").accessibility_label(title).tooltip(title).on_mouse_down("left", (_event, eventCx) => eventCx.stop_propagation()).on_click(() => {
		const child = layoutChildForView(id);
		if (child) run(HERDR__COMMAND_ID.layoutSelect, {
			stack: LAYOUT__RIGHT_SIDEBAR_CONTENT_ID,
			child
		});
	}).child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__RIGHT_SIDEBAR_HEADER}${icon}.svg`)).size(16));
}
function sidebarViewSwitcher(t, tools, active) {
	return div().id(RIGHT_SIDEBAR__VIEW_SWITCHER_ID).flex_1().min_w(0).flex().items_center().gap(1).p(1).rounded(8).bg(tint(t.foreground, .05)).children(tools.map((tool) => sidebarViewTrigger(t, tool, active === tool.id)));
}
var RightSidebarHeader = class extends View {
	closed = false;
	init(_props, cx) {
		this.closed = false;
		cx.spawn(async (spawnCx) => {
			while (!this.closed) {
				const command = await nextCommand();
				if (this.closed) return;
				if (!command) continue;
				const commands = viewCommands(command);
				if (commands) for (const { name, args } of commands) run(name, args);
				spawnCx.notify();
			}
		});
	}
	close() {
		this.closed = true;
	}
	render(cx) {
		const t = theme();
		const stack = findNode(layout(), LAYOUT__RIGHT_SIDEBAR_CONTENT_ID);
		const active = viewForLayoutChild(stack?.active) ?? "files";
		const currentLocation = location();
		refreshRepoState(cx, currentLocation);
		const isFolder = gitCache.resolved && !gitCache.ok;
		const onSshHost = Boolean(currentLocation.on || activeSpace()?.machine);
		const tools = visibleTools(ITEMS, {
			isFolder,
			onSshHost
		});
		selectDefaultTool(cx, tools, active);
		return h_flex().w_full().h_full().items_center().pl(8).pr(4).child(sidebarViewSwitcher(t, tools, active));
	}
};
function sharedAsset(path) {
	return RIGHT_SIDEBAR_HEADER__SHARED_ASSET_PATHS[path] ?? `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { RightSidebarHeader as default };