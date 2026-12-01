import { LAYOUT__AGENT_SETTINGS_PAGE_ID, LAYOUT__TERMINAL_PAGE_ID, LAYOUT__WELCOME_PAGE_ID } from "./layout-ids.js";
import { TAB_BAR__SETTINGS_BUTTON_WIDTH_PX, TAB_BAR__SIDEBAR_MIN_OPEN_PX } from "./tab-bar.js";

                                                         
const SETTINGS_SIDEBAR_PX = 76;
function settingsButtonLeft(viewportWidth, leftSidebarWidth, rightSidebarWidth, settingsButtonWidth = 112) {
	if (typeof viewportWidth !== "number" || !Number.isFinite(viewportWidth)) return null;
	const left = Math.max(0, leftSidebarWidth || 0);
	const right = Math.max(0, rightSidebarWidth || 0);
	const tabBarWidth = Math.max(0, viewportWidth - left - right);
	return Math.max(0, Math.min(Math.max(0, tabBarWidth - settingsButtonWidth), viewportWidth / 2 - left - settingsButtonWidth / 2));
}
function settingsReturnPage(previous, children, activeSpace) {
	const defaultReturnPage = activeSpace?.tabs?.length ? LAYOUT__TERMINAL_PAGE_ID : LAYOUT__WELCOME_PAGE_ID;
	if (!previous || previous === "agent-settings-page" || previous === "terminal-page" || previous === "welcome-page") return defaultReturnPage;
	return (children ?? []).some((child) => child.id === previous) ? previous : defaultReturnPage;
}
function collapsedPlan(prior) {
	return {
		flag: null,
		show: true,
		resize: prior.hidden ? 0 : prior.px ?? null
	};
}
function openedPx(sidebar, wide) {
	if (!sidebar) return null;
	const current = sidebar.size?.px;
	return (current ?? 0) >= 120 ? current ?? null : wide ?? null;
}
function isCollapsed(sidebar) {
	const current = sidebar?.size?.px;
	return Boolean(sidebar && (sidebar.hidden || current !== void 0 && current <= 2));
}
function resizeTo(sidebar, flag, collapsed, narrow) {
	return sidebar && (flag.px != null || collapsed) ? narrow : null;
}
function openedFlag(prior, sidebar, collapsed, wide) {
	if (prior && !(collapsed && prior.px == null && !prior.hidden)) return prior;
	return {
		px: openedPx(sidebar, wide),
		...collapsed ? { hidden: true } : {}
	};
}
function settingsSidebarPlan({ open, prior, sidebar, busy, zoom = 1, wide }) {
	if (busy) return null;
	if (!open) return prior == null ? null : collapsedPlan(prior);
	const narrow = Math.round(76 * zoom);
	const collapsed = isCollapsed(sidebar);
	const flag = openedFlag(prior, sidebar, collapsed, wide);
	const resize = resizeTo(sidebar, flag, collapsed, narrow);
	if (flag === prior && !collapsed && (resize == null || sidebar?.size?.px === resize)) return null;
	return {
		flag,
		show: false,
		resize
	};
}
function settingsHoldPx({ full, sidebar, rightSidebarWidth = 0 }) {
	if (!(full > 0)) return null;
	return Math.max(1, Math.round(full - sidebar - rightSidebarWidth));
}

export { SETTINGS_SIDEBAR_PX, isCollapsed, settingsButtonLeft, settingsHoldPx, settingsReturnPage, settingsSidebarPlan };
