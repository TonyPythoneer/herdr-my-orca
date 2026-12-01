import { PRODUCT_ASSET_PREFIX__ASSETS, PRODUCT_ASSET_PREFIX__HEADER, PRODUCT_ASSET__MINIMIZE_2_ORCA_HEADER_SVG, PRODUCT_ASSET__PANEL_RIGHT_CLOSE_ORCA_RIGHT_SIDEBAR_HEADER_SVG, PRODUCT_ASSET__PANEL_RIGHT_OPEN_SVG, PRODUCT_ASSET__PLUS_ORCA_HEADER_SVG, PRODUCT_ASSET__WIN_CLOSE_SVG, PRODUCT_ASSET__WIN_MIN_SVG } from "./../../config/definitions/product-assets.js";
import { HEADER_CONTROLS__SHARED_ASSET_PATHS } from "./../../header-controls-assets.js";
import { PANE__COMMAND_ID } from "./../../pane-commands.js";
import { HERDR__COMMAND_ID } from "./../../herdr-commands.js";
import { MOD__ORCA_NEW_TAB_MENU_ID } from "./../../mod-ids.js";
import { LAYOUT__RIGHT_SIDEBAR_ID } from "./../../layout-ids.js";
import { HEADER__ACTIVE_TAB_BOTTOM_CURVE_ID_PREFIX, HEADER__CLOSE_WINDOW_BUTTON_ID, HEADER__LEFT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID, HEADER__MAXIMIZE_WINDOW_BUTTON_ID, HEADER__MINIMIZE_WINDOW_BUTTON_ID, HEADER__NEW_TAB_MENU_TRIGGER_ID, HEADER__PANE_DROP_TAB_BAR_INDICATOR_ID, HEADER__RIGHT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID, HEADER__TAB_BAR_LIST_ID, HEADER__TAB_BAR_VIEWPORT_ID, HEADER__TAB_SCROLL_END_BUTTON_ID, HEADER__TAB_SCROLL_START_BUTTON_ID, HEADER__TITLEBAR_COLLAPSE_BUTTON_ID_PREFIX, HEADER__UNIFIED_GAP_ID } from "./../../header-ids.js";
import { IconButton } from "./../../icon-button.js";
import { find, layoutTree, toggleLeft, zoomOf } from "./../../composables/tab-bar/header-layout.js";
import { TAB_BAR__SLIDE_MS } from "./../../tab-bar.js";
import { handleMouseDown, renderTabItem, tint } from "./tab-item.js";
import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { openOverlay, panes, run } from "herdr";

function sharedAsset(path) {
	return HEADER_CONTROLS__SHARED_ASSET_PATHS[path] ?? `${"mods/orca-assets/"}${path.slice(path.lastIndexOf("/") + 1)}`;
}
function addSidebarToggle(row, view, { t, sidebar, w, leftPad }) {
	const label = sidebar?.hidden ? "Expand sidebar" : "Collapse sidebar";
	const icon = svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__HEADER}panel-left-${sidebar?.hidden ? "open" : "close"}.svg`)).size(16);
	const toggle = IconButton(HEADER__LEFT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID, label, icon, {
		t,
		w: 32,
		h: 24,
		radius: 8,
		tooltip: label,
		hoverBg: tint(t.foreground, .1),
		onActivate: (_e, ecx) => {
			view.wantToggle = (view.wantToggle ?? 0) + 1;
			ecx.notify();
		}
	}).ml(toggleLeft(w, leftPad)).mr(4).on_mouse_down("left", handleMouseDown);
	return row.child(toggle).when(!sidebar?.hidden, (el) => {
		const zoom = zoomOf();
		const toggleRight = toggleLeft(w) + 36;
		return el.child(div().id(HEADER__UNIFIED_GAP_ID).w(Math.max(0, (sidebar?.size?.px ?? 0) / zoom - toggleRight)).h(1).flex_none());
	});
}
function tabScrollButton(view, t, direction, disabled) {
	const label = direction === "start" ? "Scroll tabs left" : "Scroll tabs right";
	const icon = sharedAsset(`${PRODUCT_ASSET_PREFIX__HEADER}chevron-${direction === "start" ? "left" : "right"}.svg`);
	return IconButton(direction === "start" ? HEADER__TAB_SCROLL_START_BUTTON_ID : HEADER__TAB_SCROLL_END_BUTTON_ID, label, svg(icon).size(14).flex_none(), {
		t,
		w: 20,
		h: 24,
		radius: 8,
		tooltip: label,
		disabled,
		hoverBg: tint(t.foreground, .1),
		onActivate: (_e, cx) => {
			if (!disabled) view.scrollTabBar(direction, cx);
		}
	}).when(direction === "start", (el) => el.ml(2).mr(16)).when(direction === "end", (el) => el.ml(16).mr(2)).when(!disabled, (el) => el.on_mouse_down("left", handleMouseDown));
}
function tabBarList(view, frame) {
	const { geometry, shown } = frame;
	return h_flex().id(HEADER__TAB_BAR_LIST_ID).relative().left(-view.scrollX).h_full().items_center().gap(0).flex_none().when(view.sliding(), (el) => el.transition("left", {
		duration: 150,
		easing: "ease-out"
	})).children(shown.map((tab, index) => renderTabItem(view, frame, tab, index, { hidden: geometry.stickyActiveTab && index === geometry.activeIndex })));
}
function tabBarViewport(view, frame) {
	const { geometry } = frame;
	const item = (tab, index, mode) => renderTabItem(view, frame, tab, index, mode);
	return div().id(HEADER__TAB_BAR_VIEWPORT_ID).relative().flex_shrink(1).min_w(0).h_full().overflow_hidden().on_size_change((size, cx) => {
		if (Math.abs(size.width - view.viewportWidth) < .5) return;
		view.viewportWidth = size.width;
		cx.notify();
	}).on_scroll_wheel((e, cx) => view.wheelTabBar(e, cx)).child(tabBarList(view, frame)).when(geometry.stickyActiveTab, (el) => el.child(item(geometry.activeTab, geometry.activeIndex, {
		overlay: {
			...geometry.slot,
			width: geometry.activeWidth
		},
		sliding: view.sliding()
	})));
}
function activeTabBottomCurve(side, tab, t) {
	return div().id(`${HEADER__ACTIVE_TAB_BOTTOM_CURVE_ID_PREFIX}${side}-${tab.id}`).w(14).h_full().flex_none().relative().when(side === "left", (el) => el.ml(-14)).when(side === "right", (el) => el.mr(-14)).child(div().absolute().bottom(0).size(14).overflow_hidden().child(div().absolute().top(-28).when(side === "left", (el) => el.left(-28)).when(side === "right", (el) => el.left(-14)).size(56).rounded_full().border(14).border_color(t.background)));
}
function addTabTrack(row, view, frame) {
	const { t, geometry } = frame;
	const hasLeftActiveTabBottomCurve = geometry.arrows.hasOverflow && Boolean(geometry.activeTab) && geometry.slot.visualLeft <= 1;
	const hasRightActiveTabBottomCurve = Boolean(geometry.activeTab) && geometry.slot.visualLeft + geometry.activeWidth >= geometry.slot.viewportWidth - 1;
	return row.when(geometry.arrows.hasOverflow, (el) => el.child(tabScrollButton(view, t, "start", geometry.arrows.leftDisabled).id(HEADER__TAB_SCROLL_START_BUTTON_ID).relative())).when(hasLeftActiveTabBottomCurve, (el) => el.child(activeTabBottomCurve("left", geometry.activeTab, t))).child(tabBarViewport(view, frame)).when(hasRightActiveTabBottomCurve, (el) => el.child(activeTabBottomCurve("right", geometry.activeTab, t))).when(geometry.arrows.hasOverflow, (el) => el.child(tabScrollButton(view, t, "end", geometry.arrows.rightDisabled).id(HEADER__TAB_SCROLL_END_BUTTON_ID).relative()));
}
function addEndControls(row, view, { t, paneDrag, shown, w }) {
	const tabNew = (action) => IconButton(HEADER__NEW_TAB_MENU_TRIGGER_ID, "New tab", svg(PRODUCT_ASSET__PLUS_ORCA_HEADER_SVG).size(14).flex_none(), {
		t,
		size: 28,
		radius: "full",
		tooltip: "New tab",
		hoverBg: tint(t.foreground, .1),
		onActivate: action
	}).ml(8).on_mouse_down("left", (e, cx) => {
		view.plusBounds = e.bounds;
		handleMouseDown(e, cx);
	});
	return row.when(Boolean(paneDrag?.inTabBar), (el) => el.child(dropIndicator(t))).child(tabNew(() => openOverlay({
		mod: MOD__ORCA_NEW_TAB_MENU_ID,
		kind: "popup",
		frame: "none",
		width: 288,
		at: view.newTabMenuAt()
	})).relative()).child(div().flex_1()).when(shown.length === 1 && shown[0].zoomed, (el) => el.child(collapseButton(t, shown[0]))).child(rightSidebarToggle(view, t)).when(w.platform !== "macos", (el) => el.child(windowControls(t, w)));
}
function dropIndicator(t) {
	return h_flex().id(HEADER__PANE_DROP_TAB_BAR_INDICATOR_ID).h(28).px(8).ml(4).items_center().justify_center().rounded(6).border_2().border_color("#3b82f6").bg("#3b82f626").child(div().text_size(12).font_medium().text_color(t.foreground).child("+ Move to Tab"));
}
function collapseButton(t, tab) {
	return IconButton(`${HEADER__TITLEBAR_COLLAPSE_BUTTON_ID_PREFIX}${tab.id}`, "Collapse pane", svg(PRODUCT_ASSET__MINIMIZE_2_ORCA_HEADER_SVG).size(14), {
		t,
		size: 22,
		radius: "full",
		tooltip: "Collapse pane",
		hoverBg: tint(t.foreground, .1),
		onActivate: () => {
			const z = (panes() ?? []).find((p) => p.tab === tab.id && p.zoomed);
			if (z) run(PANE__COMMAND_ID.zoom, { pane: z.pane });
		}
	}).mr(8).on_mouse_down("left", handleMouseDown);
}
function rightSidebarToggle(view, t) {
	const rightSidebarHidden = Boolean(find(layoutTree(), LAYOUT__RIGHT_SIDEBAR_ID)?.hidden);
	const rightSidebarLabel = rightSidebarHidden ? "Expand right sidebar" : "Collapse right sidebar";
	return IconButton(HEADER__RIGHT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID, rightSidebarLabel, svg(rightSidebarHidden ? PRODUCT_ASSET__PANEL_RIGHT_OPEN_SVG : PRODUCT_ASSET__PANEL_RIGHT_CLOSE_ORCA_RIGHT_SIDEBAR_HEADER_SVG).size(16), {
		t,
		w: 32,
		h: 24,
		radius: 8,
		tooltip: rightSidebarLabel,
		hoverBg: tint(t.foreground, .1),
		onActivate: (_e, cx) => {
			view.wantRightSidebarToggle = (view.wantRightSidebarToggle ?? 0) + 1;
			cx.notify();
		}
	}).mr(8).on_mouse_down("left", handleMouseDown);
}
function windowControls(t, w) {
	return h_flex().h_full().items_center().child(windowControlButton(t, {
		id: HEADER__MINIMIZE_WINDOW_BUTTON_ID,
		label: "Minimize",
		icon: svg(PRODUCT_ASSET__WIN_MIN_SVG).size(10),
		action: () => run(HERDR__COMMAND_ID.windowMinimize),
		close: false
	})).child(windowControlButton(t, {
		id: HEADER__MAXIMIZE_WINDOW_BUTTON_ID,
		label: "Maximize",
		icon: svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__HEADER}${w.maximized ? "win-restore" : "win-max"}.svg`)).size(10),
		action: () => run(HERDR__COMMAND_ID.windowMaximize),
		close: false
	})).child(windowControlButton(t, {
		id: HEADER__CLOSE_WINDOW_BUTTON_ID,
		label: "Close window",
		icon: svg(PRODUCT_ASSET__WIN_CLOSE_SVG).size(10),
		action: () => run(HERDR__COMMAND_ID.windowClose),
		close: true
	}));
}
function windowControlButton(t, { id, label, icon, action, close }) {
	return IconButton(id, label, icon, {
		t,
		w: 46,
		h: "full",
		radius: null,
		tooltip: label,
		hoverBg: close ? "#c42b1c" : tint(t.foreground, .1),
		hoverFg: close ? "#ffffff" : t.foreground,
		onActivate: action
	}).on_mouse_down("left", handleMouseDown);
}

export { addEndControls, addSidebarToggle, addTabTrack };
