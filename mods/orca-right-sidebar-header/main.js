import { PRODUCT_ASSET_PREFIX__ASSETS, PRODUCT_ASSET_PREFIX__RIGHT_SIDEBAR_HEADER } from "./config/definitions/product-assets.js";
import { isGitWorkTree } from "./services/source-control/git-repository-check.js";
import { RIGHT_SIDEBAR_HEADER__SHARED_ASSET_PATHS } from "./config/definitions/right-sidebar-header-assets.js";
import { HERDR__COMMAND_ID } from "./config/definitions/herdr-commands.js";
import { RIGHT_SIDEBAR__VIEW_SWITCHER_ID } from "./config/definitions/ui-ids/right-sidebar-ids.js";
import { RIGHT_SIDEBAR_HEADER__PANEL_TOGGLE_BUTTON_ID_PREFIX } from "./config/definitions/ui-ids/right-sidebar-header-ids.js";
import { LAYOUT__RIGHT_SIDEBAR_CONTENT_ID } from "./config/definitions/layout-ids.js";
import { defaultVisibleTool, visibleTools } from "./composables/right-sidebar/right-sidebar-tool-gating.js";
import { layoutChildForView, viewCommands, viewForLayoutChild } from "./composables/right-sidebar/right-sidebar-tool-views.js";
import { RIGHT_SIDEBAR_HEADER__GIT_REPOSITORY_CHECK_TTL_MS } from "./config/system-settings/right-sidebar-header-policy.js";
import { RIGHT_SIDEBAR_HEADER__ACTIVE_TINT_OPACITY, RIGHT_SIDEBAR_HEADER__HOVER_TINT_OPACITY } from "./config/ui-settings/right-sidebar-header-layout.js";
import { View, div, svg } from "gpui-kit";
import { Button, h_flex } from "gpui-base";
import { focused, layout, nextCommand, panes, run, spaces, theme } from "herdr";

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
	return RIGHT_SIDEBAR_HEADER__SHARED_ASSET_PATHS[path] ?? `${"mods/orca-assets/"}${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { RightSidebarHeader as default };
