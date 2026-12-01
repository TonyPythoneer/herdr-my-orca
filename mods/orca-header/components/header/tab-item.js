import { PRODUCT_ASSET__AIDER_SVG, PRODUCT_ASSET__CIRCLE_CHECK_SVG, PRODUCT_ASSET__CLOSE_ORCA_HEADER_SVG, PRODUCT_ASSET__CODEX_ORCA_HEADER_SVG, PRODUCT_ASSET__CURSOR_PNG, PRODUCT_ASSET__DROID_SVG, PRODUCT_ASSET__DSH_PNG, PRODUCT_ASSET__FREEBUFF_ORCA_HEADER_PNG, PRODUCT_ASSET__GEMINI_PNG, PRODUCT_ASSET__GROK_PNG, PRODUCT_ASSET__HERMES_PNG, PRODUCT_ASSET__KILO_SVG, PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG, PRODUCT_ASSET__MINIMIZE_2_ORCA_HEADER_SVG, PRODUCT_ASSET__OMP_SVG, PRODUCT_ASSET__PIN_SVG, PRODUCT_ASSET__QODER_PNG, PRODUCT_ASSET__SPINNER_SVG } from "./../../config/definitions/product-assets.js";
import { PANE__COMMAND_ID } from "./../../pane-commands.js";
import { HERDR__COMMAND_ID } from "./../../herdr-commands.js";
import { MOD__ORCA_CONTEXT_MENU_ID } from "./../../mod-ids.js";
import { HEADER__CLOSE_TAB_ID_PREFIX, HEADER__STICKY_ACTIVE_TAB_ACTIVE_LAYER_ID_PREFIX, HEADER__STICKY_ACTIVE_TAB_CLOSE_TAB_ID_PREFIX, HEADER__STICKY_ACTIVE_TAB_COLLAPSE_PANE_ID_PREFIX, HEADER__STICKY_ACTIVE_TAB_HOVER_LAYER_ID_PREFIX, HEADER__STICKY_ACTIVE_TAB_ROOT_ID_PREFIX, HEADER__TAB_ACTIVE_ID_PREFIX, HEADER__TAB_COLLAPSE_BUTTON_ID_PREFIX, HEADER__TAB_HOVER_ID_PREFIX, HEADER__TAB_ID_PREFIX } from "./../../header-ids.js";
import { IconButton } from "./../../icon-button.js";
import { AGENT } from "./../../agent-catalog.js";
import { TAB_BAR__DIVIDER_HEIGHT_PX, TAB_BAR__DIVIDER_WIDTH_PX, TAB_BAR__DRAGGING_TAB_OPACITY, TAB_BAR__DROP_LINE_WIDTH_PX, TAB_BAR__HOVER_FADE_MS, TAB_BAR__HOVER_LAYER_OFFSET_PX, TAB_BAR__HOVER_LAYER_RADIUS_PX, TAB_BAR__IDLE_STATUS_DOT_SIZE_PX, TAB_BAR__INACTIVE_TAB_IDENTITY_OPACITY, TAB_BAR__PINNED_ICON_MARGIN_RIGHT_PX, TAB_BAR__SLIDE_MS, TAB_BAR__TAB_BUTTON_RADIUS_PX, TAB_BAR__TAB_BUTTON_SIZE_PX, TAB_BAR__TAB_CONTENT_GAP_PX, TAB_BAR__TAB_CONTENT_PADDING_X_PX, TAB_BAR__TAB_ICON_SIZE_PX, TAB_BAR__TAB_MAX_WIDTH_PX, TAB_BAR__TAB_MIN_WIDTH_PX, TAB_BAR__TAB_ROOT_PADDING_X_PX, TAB_BAR__TAB_STATUS_SLOT_SIZE_PX, TAB_BAR__TAB_TEXT_SIZE_PX } from "./../../tab-bar.js";
import { div, image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { openOverlay, panes, run } from "herdr";

function tint(hex, alpha) {
	const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255).toString(16).padStart(2, "0");
	return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${a}` : hex;
}
const handleMouseDown = (_e, cx) => cx.stop_propagation();
const AGENTS_WITH_ORIGINAL_LOGO_COLORS =                 new Set([
	"omp",
	"droid",
	"kilo"
]);
const TAB_AGENT_LOGO_ICON_PATHS = {
	[AGENT.codex]: PRODUCT_ASSET__CODEX_ORCA_HEADER_SVG,
	[AGENT.omp]: PRODUCT_ASSET__OMP_SVG,
	[AGENT.gemini]: PRODUCT_ASSET__GEMINI_PNG,
	[AGENT.cursor]: PRODUCT_ASSET__CURSOR_PNG,
	[AGENT.grok]: PRODUCT_ASSET__GROK_PNG,
	[AGENT.qoder]: PRODUCT_ASSET__QODER_PNG,
	[AGENT.hermes]: PRODUCT_ASSET__HERMES_PNG,
	[AGENT["dsh-tui"]]: PRODUCT_ASSET__DSH_PNG,
	droid: PRODUCT_ASSET__DROID_SVG,
	kilo: PRODUCT_ASSET__KILO_SVG,
	aider: PRODUCT_ASSET__AIDER_SVG,
	freebuff: PRODUCT_ASSET__FREEBUFF_ORCA_HEADER_PNG
};
function agentIcon(app, program, t) {
	const logoIcon = app ? TAB_AGENT_LOGO_ICON_PATHS[app] : void 0;
	if (logoIcon) return AGENTS_WITH_ORIGINAL_LOGO_COLORS.has(app ?? "") || !logoIcon.endsWith(".svg") ? image(logoIcon).size(12) : svg(logoIcon).size(12).text_color(t.muted);
	if (!program?.icon) return null;
	return program.tint ? svg(program.icon).size(12).text_color(t.muted) : image(program.icon).size(12);
}
function ActiveTabBottomCurve(side, t, flare) {
	return div().absolute().bottom(0).size(14).overflow_hidden().when(side === "left", (el) => el.left(-14).opacity(flare)).when(side === "right", (el) => el.right(-14)).child(div().absolute().top(-28).size(56).rounded_full().border(14).border_color(t.background).when(side === "left", (el) => el.left(-28)).when(side === "right", (el) => el.left(-14)));
}
function tabSurface(view, { t, gapToCard, flushable }, { tab, index, sticky }) {
	const flush = flushable(tab, index);
	const flare = flush ? Math.min(1, gapToCard / 14) : 1;
	const fade = {
		duration: 160,
		easing: "ease-out"
	};
	const activeLayer = div().id(`${sticky ? HEADER__STICKY_ACTIVE_TAB_ACTIVE_LAYER_ID_PREFIX : HEADER__TAB_ACTIVE_ID_PREFIX}${tab.id}`).absolute().top(0).bottom(0).left(flush && gapToCard <= 0 ? -2 : 0).right(0).rounded_t(14).bg(t.background).opacity(tab.active ? 1 : 0).child(ActiveTabBottomCurve("left", t, flare)).child(ActiveTabBottomCurve("right", t, flare));
	const hoverLayer = div().id(`${sticky ? HEADER__STICKY_ACTIVE_TAB_HOVER_LAYER_ID_PREFIX : HEADER__TAB_HOVER_ID_PREFIX}${tab.id}`).absolute().top(4).bottom(4).left(0).right(0).rounded(10).bg(tint(t.foreground, .08)).opacity(!tab.active && view.hoveredTabId === tab.id ? 1 : 0).transition("opacity", fade);
	return h_flex().w_full().h_full().min_w(0).px(10).gap(4).relative().items_center().text_size(12).child(hoverLayer).child(activeLayer).text_color(tab.active ? t.foreground : t.muted).when(!tab.active, (el) => el.hover((s) => s.text_color(t.foreground)));
}
function tabPressEvents(tabRoot, view, { tab, index, pane }, shown, space) {
	return tabRoot.on_mouse_down("left", (e, cx) => {
		cx.stop_propagation();
		view.pressedTabIndex = index;
		view.dropTargetTabId = tab.id;
		view.dropTargetSide = null;
		view.tabBarBounds = e.bounds;
		view.pressAt = e.position;
		view.draggedTabId = tab.id;
		view.dragTerminal = pane?.terminal ?? null;
		view.dragPane = pane?.pane ?? null;
		if (e.click_count === 2) run(HERDR__COMMAND_ID.tabRename, { id: tab.id });
		cx.notify();
	}).on_mouse_move((e, cx) => view.moveOverTab(tab, index, e, cx)).on_mouse_up("left", (_e, cx) => view.releaseTab(tab, index, shown, cx)).on_mouse_down("right", (_e, cx) => {
		cx.stop_propagation();
		openOverlay({
			mod: MOD__ORCA_CONTEXT_MENU_ID,
			kind: "popup",
			width: 272,
			props: {
				tab: "tab",
				target: {
					id: tab.id,
					space: space.id
				}
			}
		});
	});
}
function dropLine(view, tab, index) {
	return div().absolute().top(0).bottom(0).w(2).bg("#3b82f6").when(view.dropTargetSide === "left", (line) => line.left(0)).when(view.dropTargetSide === "right", (line) => line.right(0));
}
function tabEvents(tabRoot, view, frame, item) {
	const { tab, index } = item;
	return tabPressEvents(tabRoot.on_hover((hoveredNow, cx) => {
		if (!hoveredNow && view.hoveredTabId !== tab.id) return;
		const next = hoveredNow ? tab.id : null;
		if (next === view.hoveredTabId) return;
		view.hoveredTabId = next;
		cx.notify();
	}).cursor_pointer().when(view.pressedTabIndex === index && view.dropTargetTabId !== null && view.dropTargetTabId !== tab.id, (el) => el.cursor_grabbing().opacity(TAB_BAR__DRAGGING_TAB_OPACITY)).on_mouse_down("middle", (_e, cx) => {
		cx.stop_propagation();
		view.requestCloseTab(tab);
	}).when(view.pressedTabIndex !== null && view.dropTargetTabId === tab.id && view.pressedTabIndex !== index, (el) => el.child(dropLine(view, tab, index))), view, item, frame.shown, frame.space);
}
function statusMark(status) {
	switch (status) {
		case "working": return svg(PRODUCT_ASSET__SPINNER_SVG).size(12).flex_none().text_color("#eab308").spin(1e3);
		case "done": return svg(PRODUCT_ASSET__CIRCLE_CHECK_SVG).size(12).flex_none().text_color("#10b981");
		case "blocked": return svg(PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG).size(12).flex_none().text_color("#ea580c");
		case "idle": return div().size(12).flex_none().flex().items_center().justify_center().child(div().size(8).rounded(4).bg("#73737366"));
	}
}
function tabContent(tabRoot, view, t, item) {
	const { tab, sticky, identity, label } = item;
	const statused = tab.status === null ? tabRoot : tabRoot.child(statusMark(tab.status));
	return (identity ? statused.child(tab.active ? identity : identity.opacity(TAB_BAR__INACTIVE_TAB_IDENTITY_OPACITY)) : statused).when(Boolean(tab.settled), (el) => el.child(svg(PRODUCT_ASSET__PIN_SVG).size(12).flex_none().mr(4).text_color(t.muted))).child(div().flex_1().min_w(0).truncate().child(label)).when(tab.zoomed, (el) => el.child(collapseButton(view, t, tab, sticky))).when(!tab.settled, (el) => el.child(closeButton(view, t, tab, sticky)));
}
function collapseButton(view, t, tab, sticky) {
	return IconButton(`${sticky ? HEADER__STICKY_ACTIVE_TAB_COLLAPSE_PANE_ID_PREFIX : HEADER__TAB_COLLAPSE_BUTTON_ID_PREFIX}${tab.id}`, "Collapse pane", svg(PRODUCT_ASSET__MINIMIZE_2_ORCA_HEADER_SVG).size(12), {
		t,
		size: 16,
		radius: 8,
		tooltip: "Collapse pane",
		color: tab.active || view.hoveredTabId === tab.id ? t.muted : t.dim,
		hoverBg: tint(t.foreground, .14),
		onActivate: (_e, cx) => {
			cx.stop_propagation();
			const z = (panes() ?? []).find((p) => p.tab === tab.id && p.zoomed);
			if (z) run(PANE__COMMAND_ID.zoom, { pane: z.pane });
		}
	}).on_mouse_down("left", handleMouseDown);
}
function closeButton(view, t, tab, sticky) {
	return div().id(`${sticky ? HEADER__STICKY_ACTIVE_TAB_CLOSE_TAB_ID_PREFIX : HEADER__CLOSE_TAB_ID_PREFIX}${tab.id}`).size(16).flex_none().flex().items_center().justify_center().rounded(8).text_color(tab.active || view.hoveredTabId === tab.id ? t.muted : t.dim).hover((s) => s.text_color(t.foreground).bg(tint(t.foreground, .14))).on_mouse_down("left", handleMouseDown).accessibility_label("Close").tooltip("Close").on_click((_e, cx) => {
		cx.stop_propagation();
		view.requestCloseTab(tab);
	}).child(svg(PRODUCT_ASSET__CLOSE_ORCA_HEADER_SVG).size(12));
}
function showsDivider(view, shown, tab, index, mode) {
	if (tab.active || mode.overlay || index >= shown.length - 1) return false;
	const next = shown[index + 1];
	return !next.active && view.hoveredTabId !== tab.id && view.hoveredTabId !== next.id;
}
function divider(t) {
	return div().absolute().right(0).top(0).bottom(0).flex().items_center().child(div().w(1).h(14).bg(tint(t.foreground, .14)));
}
function renderTabItem(view, tabBar, tab, index, mode) {
	const { t, shown, tabPanes, unofficialPanes } = tabBar;
	const pane = tabPanes.get(tab.id) ?? null;
	const program = pane?.program;
	const unofficial = view.unofficialApp(pane, unofficialPanes);
	const label = view.getTabLabel(tab, pane, unofficial);
	const sticky = Boolean(mode.overlay);
	const item = {
		tab,
		index,
		pane,
		sticky,
		identity: agentIcon(unofficial?.key ?? pane?.app, program, t),
		label
	};
	const tabRoot = tabContent(tabEvents(tabSurface(view, tabBar, item), view, tabBar, item), view, t, item);
	return h_flex().id(`${sticky ? HEADER__STICKY_ACTIVE_TAB_ROOT_ID_PREFIX : HEADER__TAB_ID_PREFIX}${tab.id}`).h_full().px(2).relative().items_center().flex_none().min_w(144).max_w(300).when(!mode.overlay, (el) => el.on_size_change((size, cx) => view.measureTabWidth(tab.id, size.width, cx))).when(mode.overlay !== void 0, (el) => mode.overlay ? el.absolute().top(0).left(mode.overlay.visualLeft).w(mode.overlay.width) : el).when(Boolean(mode.overlay) && Boolean(mode.sliding), (el) => el.transition("left", {
		duration: 150,
		easing: "ease-out"
	})).when(Boolean(mode.hidden), (el) => el.opacity(0)).child(tabRoot).when(showsDivider(view, shown, tab, index, mode), (el) => el.child(divider(t)));
}

export { handleMouseDown, renderTabItem, tint };
