import { PRODUCT_ASSET__CHEVRON_LEFT_ORCA_HEADER_SVG, PRODUCT_ASSET__WIN_CLOSE_SVG, PRODUCT_ASSET__WIN_MAX_SVG, PRODUCT_ASSET__WIN_MIN_SVG, PRODUCT_ASSET__WIN_RESTORE_SVG } from "./config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { KEYBOARD__ESCAPE_KEY } from "./keyboard.js";
import { HEADER__SETTINGS_CLOSE_WINDOW_BUTTON_ID, HEADER__SETTINGS_MAXIMIZE_WINDOW_BUTTON_ID, HEADER__SETTINGS_MINIMIZE_WINDOW_BUTTON_ID, HEADER__TAB_DRAG_DROP_TARGET_ID_PREFIX } from "./header-ids.js";
import { LEFT_SIDEBAR__WIDTH_TRANSITION_DRIVER_ID } from "./left-sidebar-ids.js";
import { RIGHT_SIDEBAR__WIDTH_TRANSITION_DRIVER_ID } from "./right-sidebar-ids.js";
import { AGENT_SETTINGS__EXIT_AGENT_SETTINGS_BUTTON_ID } from "./agent-settings-ids.js";
import { LAYOUT__AGENT_SETTINGS_PAGE_ID, LAYOUT__HEADER_TAB_BAR_ID, LAYOUT__LEFT_SIDEBAR_NAVIGATION_ID, LAYOUT__MAIN_CONTENT_ID, LAYOUT__RIGHT_SIDEBAR_CONTENT_ID, LAYOUT__RIGHT_SIDEBAR_ID, LAYOUT__TERMINAL_PAGE_ID, LAYOUT__WELCOME_PAGE_ID } from "./layout-ids.js";
import { selectTabPanes } from "./services/tabs/tab-panes.js";
import { edgeZone } from "./composables/tab-drag/drop-zone.js";
import { planRightSidebarRestore, storedRightSidebarTools } from "./composables/sidebar-visibility/right-sidebar-restore.js";
import { viewForLayoutChild } from "./right-sidebar-tool-views.js";
import { paneForLabel, tabLabel, unofficialAppOf } from "./services/tabs/tab-label.js";
import { insertionSide, reorderedTabPosition } from "./composables/tab-drag/tab-reorder.js";
import { listenForHeaderCommands } from "./composables/header-commands/header-commands.js";
import { SidebarVisibilityController } from "./composables/sidebar-visibility/sidebar-visibility-controller.js";
import { isCollapsed, settingsButtonLeft, settingsHoldPx, settingsReturnPage, settingsSidebarPlan } from "./composables/agent-settings/agent-settings-route.js";
import { addEndControls, addSidebarToggle, addTabTrack } from "./components/header/header-controls.js";
import { find, layoutTree, scaledWidth, toggleLeft, visibleSize, zoomOf } from "./composables/tab-bar/header-layout.js";
import { renderCloseDialog } from "./components/header/close-dialog.js";
import { seedWindowState } from "./services/desktop/window-state.js";
import { migrateLayoutClickState } from "./layout-click-state-migration.js";
import { requestTabClose } from "./services/tabs/close-request.js";
import { unofficialByTerminal } from "./config/definitions/unofficial-apps.js";
import { clampTabBarScroll, revealTabBarSlot, tabBarActiveSlot, tabBarArrowState, tabBarContentWidth, tabBarOffset, tabBarScrollTarget } from "./composables/tab-bar/tab-bar-scroll.js";
import { headerTheme } from "./theme.js";
import { DROP_KEY, dragRecord, dropHalf, globalWindow, handOffToDropOverlay, moveTabToSplit, rightSidebarRect, setDragRecord, unsplitPaneToTab } from "./tab-drop.js";
import { TAB_BAR__DRAG_POLL_MS, TAB_BAR__HEIGHT_PX, TAB_BAR__NEW_SPLIT_LABEL_OFFSET_PX, TAB_BAR__NEW_SPLIT_LABEL_PADDING_X_PX, TAB_BAR__NEW_SPLIT_LABEL_PADDING_Y_PX, TAB_BAR__NEW_SPLIT_LABEL_RADIUS_PX, TAB_BAR__NEW_SPLIT_LABEL_TEXT_SIZE_PX, TAB_BAR__NEW_SPLIT_OVERLAY_RADIUS_PX, TAB_BAR__OVERLAY_CHECK_DELAY_MS, TAB_BAR__RIGHT_SIDEBAR_DEFAULT_OPEN_PX, TAB_BAR__RIGHT_SIDEBAR_RESTORE_TIMEOUT_MS, TAB_BAR__SETTINGS_BACK_GAP_PX, TAB_BAR__SETTINGS_BACK_ICON_SIZE_PX, TAB_BAR__SETTINGS_BACK_TEXT_SIZE_PX, TAB_BAR__SETTINGS_BUTTON_HEIGHT_PX, TAB_BAR__SETTINGS_BUTTON_OFFSET_PX, TAB_BAR__SETTINGS_BUTTON_WIDTH_PX, TAB_BAR__SIDEBAR_DEFAULT_OPEN_PX, TAB_BAR__SIDEBAR_MIN_OPEN_PX, TAB_BAR__SLIDE_GRACE_MS, TAB_BAR__SLIDE_MS, TAB_BAR__TAB_DEFAULT_WIDTH_PX, TAB_BAR__TAB_DRAG_DISTANCE_PX, TAB_BAR__TRAFFIC_LIGHT_RESERVED_WIDTH_PX, TAB_BAR__WINDOW_CONTROL_ICON_SIZE_PX, TAB_BAR__WINDOW_CONTROL_WIDTH_PX } from "./tab-bar.js";
import { SIDEBAR_ANIMATION__DURATION_MS } from "./sidebar-animation.js";
import { settingsFrom, settingsStabilized, sidebarPlan } from "./composables/sidebar-visibility/sidebar-plan.js";
import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { closeOverlay, panes, props, run, setShared, shared, spaces, terminals, window, writeTextFile } from "herdr";

function takeToggle(view, field) {
	const count = view[field];
	if (!count) return false;
	view[field] = 0;
	return count % 2 === 1;
}
function lightsOverlap(w, lights) {
	return w.platform === "macos" && w.titlebar === "none" && !w.fullscreen && Boolean(lights?.length);
}
function trafficLightPadding(root, w) {
	const lights = root?.traffic_lights;
	return lightsOverlap(w, lights) && lights ? Math.max(0, (lights[0] + 64) / zoomOf()) : 0;
}
function newSplitOverlay(half, t) {
	return div().absolute().left(half.left).top(half.top).w(half.width).h(half.height).bg("#3b82f633").border_2().border_color("#3b82f680").rounded(4).child(div().absolute().bottom(8).left(8).px(6).py(2).rounded(2).text_size(11).font_medium().text_color(t.solid_foreground).bg("#5b8def33").child("New split"));
}
var Tabs = class extends View {
	closed = false;
	timers = [];
	stopHeaderCommands;
	nativePinned;
	nativeHeaderWidth;
	visibilityControllers;
	pressedTabIndex;
	dropTargetTabId;
	dropTargetSide;
	hoveredTabId;
	scrollX;
	viewportWidth;
	contentWidth;
	tabWidths;
	activeTabId;
	revealPending;
	animatedUntil;
	rightSidebarTools;
	pending;
	space;
	welcomePage;
	navAsked;
	lastAppPage;
	settingsPageRequest;
	nativeRecovering;
	windowState;
	wantToggle;
	wantRightSidebarToggle;
	dontAskAgain;
	handle;
	isDialog;
	isDropOverlay;
	zone;
	drag;
	plusBounds;
	tabBarBounds;
	pressAt;
	draggedTabId;
	dragTerminal;
	dragPane;
	constructor(...args) {
		super(...args);
		this.initSidebarVisibilityControllers();
	}
	initSidebarVisibilityControllers() {
		this.nativePinned = false;
		this.nativeHeaderWidth = 0;
		this.visibilityControllers = {
			sidebar: new SidebarVisibilityController({
				id: "left-sidebar",
				defaultOpen: 259,
				measure: "measureSidebar",
				pin: () => props()?.pinSidebarTerminal && !this.nativePinned && this.nativeHeaderWidth > 0 ? this.nativeHeaderWidth / zoomOf() : null,
				after: (target) => setShared("left-sidebar.collapsed", target === 0)
			}),
			rightSidebar: new SidebarVisibilityController({
				id: LAYOUT__RIGHT_SIDEBAR_ID,
				defaultOpen: 350,
				measure: "measurePanel",
				pin: (open) => {
					if (!(this.nativeHeaderWidth > 0)) return null;
					const root = layoutTree();
					const sidebarWidth = visibleSize(find(root, "left-sidebar"), 0);
					const rightSidebarWidthPx = visibleSize(find(root, LAYOUT__RIGHT_SIDEBAR_ID), 0);
					return Math.max(1, this.nativeHeaderWidth / zoomOf() + rightSidebarWidthPx - open - sidebarWidth);
				}
			})
		};
	}
	init(_props, cx) {
		this.closed = false;
		this.timers = [];
		const p = _props?.confirmClose ? _props : props();
		if (p?.confirmClose) {
			this.isDialog = true;
			this.dontAskAgain = false;
			this.handle = cx.focus_handle();
			this.handle.focus();
			return;
		}
		if (p?.drop) {
			this.initDropOverlay(cx);
			return;
		}
		this.pressedTabIndex = null;
		this.dropTargetTabId = null;
		this.dropTargetSide = null;
		this.hoveredTabId = null;
		this.scrollX = 0;
		this.viewportWidth = 0;
		this.contentWidth = 0;
		this.tabWidths =                 new Map();
		this.activeTabId = void 0;
		this.revealPending = false;
		this.animatedUntil = 0;
		this.rightSidebarTools = storedRightSidebarTools();
		migrateLayoutClickState();
		this.seedWindow(cx);
		this.listenForCommands(cx);
	}
	initDropOverlay(cx) {
		this.isDropOverlay = true;
		this.zone = null;
		this.handle = cx.focus_handle();
		this.handle.focus();
		this.timers.push(cx.timer.after(300, (overlayCx) => {
			if (!this.closed) overlayCx.notify();
		}));
		this.timers.push(cx.timer.every(16, (tickCx) => {
			if (this.closed) return;
			const drag = dragRecord();
			if (!drag) {
				if (this.zone !== null) {
					this.zone = null;
					tickCx.notify();
				}
				return;
			}
			if (drag.zone === this.zone) return;
			this.zone = drag.zone;
			tickCx.notify();
		}));
	}
	seedWindow(cx) {
		this.windowState = window();
		this.timers.push(seedWindowState(cx, this.windowState, (state, seedCx) => {
			this.windowState = state;
			seedCx.notify();
		}));
	}
	listenForCommands(cx) {
		this.stopHeaderCommands = listenForHeaderCommands(cx, {
			toggleAgentSettings: (taskCx) => {
				if (find(layoutTree(), "main-content")?.active === "agent-settings-page") this.returnToApp(taskCx);
				else this.requestSettingsPage(LAYOUT__AGENT_SETTINGS_PAGE_ID, taskCx);
			},
			requestSidebarToggle: () => {
				this.wantToggle = (this.wantToggle ?? 0) + 1;
			},
			requestRightSidebarToggle: () => {
				this.wantRightSidebarToggle = (this.wantRightSidebarToggle ?? 0) + 1;
			}
		});
	}
	close() {
		this.closed = true;
		this.stopHeaderCommands?.();
		this.stopHeaderCommands = void 0;
		for (const timer of this.timers) timer.cancel();
		this.timers = [];
	}
	triggerSplit(box, at, cx) {
		if (this.pressedTabIndex === null || dragRecord() || !this.pressAt) return false;
		if (((spaces() ?? []).find((s) => s.active)?.tabs ?? []).length <= 1) return false;
		const rect = box?.width ? rightSidebarRect(box.y, box.height) : null;
		if (!rect || at.y - this.pressAt.y < 12) return false;
		this.pressedTabIndex = null;
		this.dropTargetTabId = null;
		this.dropTargetSide = null;
		handOffToDropOverlay({
			rect,
			tab: this.draggedTabId,
			terminal: this.dragTerminal,
			pane: this.dragPane
		}, cx);
		cx.notify();
		return true;
	}
	newTabMenuAt() {
		const b = this.plusBounds;
		const vp = globalWindow()?.viewport_size();
		if (!b || !vp) return "pointer";
		const x = b.x + b.width / 2 - 24;
		return {
			x: Math.max(8, Math.min(x, vp.width - 288 - 8)),
			y: b.y + b.height + 4
		};
	}
	syncWelcomePage(_cx) {
		if (find(layoutTree(), "main-content")?.active === "agent-settings-page") return;
		const want = ((spaces() ?? []).find((s) => s.active)?.tabs?.length ?? 0) > 0 ? LAYOUT__TERMINAL_PAGE_ID : LAYOUT__WELCOME_PAGE_ID;
		if (this.welcomePage === void 0) {
			const stack = find(layoutTree(), LAYOUT__MAIN_CONTENT_ID);
			this.welcomePage = stack && "active" in stack ? stack.active : null;
		}
		if (this.welcomePage === want) return;
		this.welcomePage = want;
		run(HERDR__COMMAND_ID.layoutSelect, {
			stack: LAYOUT__MAIN_CONTENT_ID,
			child: want
		});
	}
	syncRightSidebar(space, rightSidebar, body, enabled) {
		if (!space || !rightSidebar) return;
		const now = rightSidebar.hidden ? null : viewForLayoutChild(body?.active);
		if (space.id !== this.space) this.restoreRightSidebar(space, rightSidebar, now, enabled);
		if (this.pending) {
			if (this.pending.want !== now && Date.now() < this.pending.until) return;
			this.pending = null;
		}
		if (this.rightSidebarTools[space.id] === now) return;
		this.rightSidebarTools[space.id] = now;
		localStorage.setItem("panels", JSON.stringify(this.rightSidebarTools));
	}
	restoreRightSidebar(space, rightSidebar, now, enabled) {
		this.space = space.id;
		this.pending = null;
		const plan = planRightSidebarRestore({
			stored: this.rightSidebarTools[space.id],
			known: space.id in this.rightSidebarTools,
			enabled,
			current: now,
			hidden: Boolean(rightSidebar.hidden),
			bodyId: LAYOUT__RIGHT_SIDEBAR_CONTENT_ID,
			rightSidebarId: LAYOUT__RIGHT_SIDEBAR_ID
		});
		if (plan.pendingWant !== void 0) this.pending = {
			want: plan.pendingWant,
			until: Date.now() + TAB_BAR__RIGHT_SIDEBAR_RESTORE_TIMEOUT_MS
		};
		for (const [name, args] of plan.commands) run(name, args);
	}
	measureTabWidth(id, width, cx) {
		const known = this.tabWidths.get(id);
		if (known !== void 0 && Math.abs(known - width) < .5) return;
		this.tabWidths.set(id, width);
		cx.notify();
	}
	stopSlide() {
		this.animatedUntil = 0;
	}
	setTabBarScroll(x, cx) {
		const next = clampTabBarScroll(x, this.viewportWidth, this.contentWidth);
		if (next === this.scrollX) return;
		this.scrollX = next;
		cx.notify();
	}
	toggleSidebar(cx) {
		if (props()?.motion === "native") return this.toggleSidebarNative(cx);
		this.visibilityControllers.sidebar.moveStepped(cx, this.sidebarVisibilityEnv(), sidebarPlan(this.visibilityControllers.sidebar, find(layoutTree(), "left-sidebar")));
	}
	sidebarVisibilityEnv() {
		return {
			run,
			find,
			layout: layoutTree,
			props,
			zoom: () => zoomOf(),
			write: (path, text) => writeTextFile(path, text, null),
			pin: (px) => {
				this.nativePinned = true;
				run(HERDR__COMMAND_ID.layoutResize, {
					id: LAYOUT__MAIN_CONTENT_ID,
					px
				});
			},
			release: () => this.releaseNativePin()
		};
	}
	toggleSidebarNative(cx) {
		this.visibilityControllers.sidebar.toggle(cx, this.sidebarVisibilityEnv());
	}
	toggleRightSidebar(cx) {
		this.toggleRightSidebarNative(cx);
	}
	toggleRightSidebarNative(cx) {
		this.visibilityControllers.rightSidebar.toggle(cx, this.sidebarVisibilityEnv());
	}
	releaseNativePin() {
		if (this.nativePinned && !this.visibilityControllers.sidebar.busy && !this.visibilityControllers.rightSidebar.busy) {
			run(HERDR__COMMAND_ID.layoutResize, {
				id: LAYOUT__MAIN_CONTENT_ID,
				weight: 1
			});
			this.nativePinned = false;
		}
	}
	scrollTabBar(direction, cx) {
		const to = tabBarScrollTarget(this.scrollX, this.viewportWidth, this.contentWidth, direction);
		if (to === this.scrollX) return;
		this.animatedUntil = Date.now() + 150 + 60;
		this.setTabBarScroll(to, cx);
	}
	sliding() {
		return Boolean(this.animatedUntil) && Date.now() < this.animatedUntil;
	}
	wheelTabBar(e, cx) {
		const dx = Math.abs(e.delta?.x ?? 0) >= Math.abs(e.delta?.y ?? 0) ? e.delta?.x ?? 0 : e.delta?.y ?? 0;
		if (!dx) return;
		this.stopSlide();
		this.setTabBarScroll(this.scrollX + dx, cx);
	}
	measuredWidths(ids) {
		for (const id of [...this.tabWidths.keys()]) if (!ids.includes(id)) this.tabWidths.delete(id);
		return ids.map((id) => this.tabWidths.get(id) ?? 0);
	}
	tabBarGeometry(shown) {
		const ids = shown.map((tab) => tab.id);
		const widths = this.measuredWidths(ids);
		const contentWidth = tabBarContentWidth(widths);
		this.contentWidth = contentWidth;
		const activeIndex = shown.findIndex((c) => c.active);
		const activeId = activeIndex >= 0 ? ids[activeIndex] : null;
		if (activeId !== this.activeTabId) {
			this.activeTabId = activeId;
			this.revealPending = activeId !== null;
		}
		const measured = this.viewportWidth > 0 && widths.every((w) => w > 0);
		if (this.revealPending && activeIndex >= 0 && measured) {
			this.scrollX = revealTabBarSlot(this.scrollX, this.viewportWidth, contentWidth, tabBarOffset(widths, activeIndex), widths[activeIndex]);
			this.revealPending = false;
		}
		this.scrollX = clampTabBarScroll(this.scrollX, this.viewportWidth, contentWidth);
		const activeWidth = activeIndex >= 0 ? widths[activeIndex] : 0;
		const slot = tabBarActiveSlot({
			scrollLeft: this.scrollX,
			viewportWidth: this.viewportWidth,
			contentWidth,
			activeOffset: activeIndex >= 0 ? tabBarOffset(widths, activeIndex) : 0,
			activeWidth
		});
		return {
			arrows: tabBarArrowState(this.scrollX, this.viewportWidth, contentWidth),
			slot,
			activeTab: activeIndex >= 0 ? shown[activeIndex] : null,
			activeIndex,
			activeWidth,
			stickyActiveTab: slot.stickyActiveTab && activeWidth > 0
		};
	}
	unofficialApp(pane, byTerminal) {
		return unofficialAppOf(pane, byTerminal);
	}
	getTabLabel(c, pane = void 0, unofficial = void 0) {
		const resolvedPane = pane === void 0 ? paneForLabel(c.id) : pane;
		const resolvedUnofficial = unofficial === void 0 ? this.unofficialApp(resolvedPane) : unofficial;
		return tabLabel(c, resolvedPane, resolvedUnofficial);
	}
	requestCloseTab(c) {
		requestTabClose(c, this.getTabLabel(c));
	}
	renderConfirmDialog(cx) {
		return renderCloseDialog(this, cx);
	}
	renderDrop() {
		const t = headerTheme();
		const drag = dragRecord() ?? this.drag;
		if (drag && this.zone !== drag.zone) this.zone = drag.zone;
		const box = drag?.tabBar;
		if (!box || !drag?.tab) return div().size_full();
		const bodyWidth = box.width;
		const bodyHeight = Math.max(1, box.height - box.tabBarHeight);
		const tabBarBox = {
			left: box.x,
			top: box.y,
			width: box.width,
			height: box.height
		};
		const half = dropHalf(this.zone, bodyWidth, bodyHeight);
		return div().id(`${HEADER__TAB_DRAG_DROP_TARGET_ID_PREFIX}${drag.tab}`).track_focus(this.handle).w(bodyWidth).h(bodyHeight).relative().overflow_hidden().on_mouse_down("left", (_e, downCx) => downCx.stop_propagation()).on_mouse_move((e, moveCx) => this.moveDrop(tabBarBox, box.tabBarHeight, e.position, moveCx)).on_mouse_up("left", (e) => {
			this.drop();
		}).on_key_down((e, keyCx) => this.escapeDrop(e.key, keyCx)).when(Boolean(half), (el) => half ? el.child(newSplitOverlay(half, t)) : el);
	}
	moveDrop(tabBarBox, tabBarHeight, at, moveCx) {
		const next = edgeZone(tabBarBox, at, tabBarHeight || find(layoutTree(), "header-tab-bar")?.size?.px || 32);
		if (next === this.zone) return;
		this.zone = next;
		moveCx.notify();
	}
	escapeDrop(key, keyCx) {
		if (key !== "escape") return;
		setDragRecord(null);
		closeOverlay(props()?.overlay);
		keyCx.notify();
	}
	drop() {
		const zone = this.zone;
		const drag = dragRecord();
		if (drag && zone) {
			drag.released = zone;
			setShared(DROP_KEY, { ...drag });
		} else {
			setDragRecord(null);
			closeOverlay(props()?.overlay);
		}
	}
	moveOverTab(tab, i, e, cx) {
		if (this.triggerSplit(e.bounds ?? this.tabBarBounds, e.position, cx)) return;
		if (this.pressedTabIndex === null) return;
		const side = insertionSide(e, 144);
		if (this.dropTargetTabId === tab.id && this.dropTargetSide === side) return;
		this.dropTargetTabId = tab.id;
		this.dropTargetSide = side;
		cx.notify();
	}
	releaseTab(tab, i, shown, cx) {
		const from = this.pressedTabIndex;
		const dropTargetSide = this.dropTargetSide;
		this.pressedTabIndex = null;
		this.dropTargetTabId = null;
		this.dropTargetSide = null;
		if (from === null) return;
		const position = reorderedTabPosition(from, i, dropTargetSide);
		if (position !== null) {
			run("tab.move", {
				id: shown[from].id,
				index: position
			});
			cx.notify();
			return;
		}
		run("tab.select", { id: tab.id });
		run(HERDR__COMMAND_ID.layoutSelect, {
			stack: LAYOUT__MAIN_CONTENT_ID,
			child: LAYOUT__TERMINAL_PAGE_ID
		});
		cx.notify();
	}
	applyTabAction(cx) {
		const action = shared("orca-header.action");
		if (action && typeof action === "object") {
			setShared("orca-header.action", null);
			if (action.kind === "move-tab-split" && action.tab && action.direction) moveTabToSplit(action.tab, action.direction, cx, void 0);
			else if (action.kind === "unsplit-to-tab" && (action.terminal || action.pane)) unsplitPaneToTab(action.terminal, cx, action.pane);
		}
	}
	recoverMainWidth(root, cx) {
		if (!this.visibilityControllers.sidebar.busy && !this.visibilityControllers.rightSidebar.busy && !this.nativeRecovering && find(root, "main-content")?.size?.px != null) {
			this.nativeRecovering = true;
			cx.spawn(async (taskCx) => {
				await taskCx.sleep(1);
				if (!this.visibilityControllers.sidebar.busy && !this.visibilityControllers.rightSidebar.busy && find(layoutTree(), "main-content")?.size?.px != null) run(HERDR__COMMAND_ID.layoutResize, {
					id: LAYOUT__MAIN_CONTENT_ID,
					weight: 1
				});
				this.nativeRecovering = false;
			});
		}
	}
	syncSidebarToggle(cx, sidebar) {
		if (shared("left-sidebar.settingsPrior")) return;
		if (takeToggle(this, "wantToggle")) this.toggleSidebar(cx);
		const px = sidebar?.size?.px;
		const controller = this.visibilityControllers.sidebar;
		if (!controller.busy && !sidebar?.hidden && px !== void 0 && px >= 120 && controller.openPx !== px) {
			controller.openPx = px;
			setShared("left-sidebar.openPx", controller.openPx);
		}
	}
	syncRightSidebarToggle(cx, rightSidebar, zoom) {
		if (takeToggle(this, "wantRightSidebarToggle")) this.toggleRightSidebar(cx);
		if (this.visibilityControllers.rightSidebar.busy) return;
		if (shared("right-sidebar.openPx") === void 0 && shared("panel.openPx") !== void 0) setShared("right-sidebar.openPx", shared("panel.openPx"));
		this.rememberRightSidebarWidth(rightSidebar);
		this.visibilityControllers.rightSidebar.clockPx = (rightSidebar?.hidden ? 1 : rightSidebar?.size?.px ?? 350) / zoom;
	}
	rememberRightSidebarWidth(rightSidebar) {
		const px = rightSidebar?.size?.px;
		if (rightSidebar?.hidden || px === void 0 || px < 120) return;
		this.visibilityControllers.rightSidebar.openPx = px;
		setShared("right-sidebar.openPx", this.visibilityControllers.rightSidebar.openPx);
	}
	releaseTabBar(cx) {
		const paneDrag = shared("orca-header.pane-drag");
		if (paneDrag?.active) {
			setShared("orca-header.pane-drag", null);
			unsplitPaneToTab(paneDrag.terminal, cx, paneDrag.pane);
			cx.notify();
			return;
		}
		const live = dragRecord();
		if (live?.overlay) closeOverlay(live.overlay);
		setDragRecord(null);
		this.pressedTabIndex = null;
		this.dropTargetTabId = null;
		this.dropTargetSide = null;
		cx.notify();
	}
	headerSurface(header, { rightSidebar, zoomK }) {
		return header.relative().child(div().id(RIGHT_SIDEBAR__WIDTH_TRANSITION_DRIVER_ID).absolute().left(0).top(0).h(1).w(this.visibilityControllers.rightSidebar.clockPx ?? (rightSidebar?.hidden ? 1 : rightSidebar?.size?.px ?? 350) / zoomK).transition("width", {
			duration: 500,
			easing: "ease-in-out"
		}).on_size_change((size, cx) => this.visibilityControllers.rightSidebar.size(size, cx, this.sidebarVisibilityEnv()))).on_mouse_move((e, cx) => {
			if (this.pressedTabIndex !== null && this.tabBarBounds) this.triggerSplit(this.tabBarBounds, e.position, cx);
		}).on_mouse_up("left", (_e, cx) => this.releaseTabBar(cx));
	}
	sidebarClock(header) {
		return header.when(Boolean(props()?.pinSidebarTerminal), (el) => el.on_size_change((size) => {
			this.nativeHeaderWidth = size.width;
		})).when(props()?.motion === "native", (el) => el.relative().child(div().id(LEFT_SIDEBAR__WIDTH_TRANSITION_DRIVER_ID).absolute().left(0).top(0).h(1).w(this.visibilityControllers.sidebar.clockPx).transition("width", {
			duration: 500,
			easing: "ease-in-out"
		}).on_size_change((size, cx) => this.visibilityControllers.sidebar.size(size, cx, this.sidebarVisibilityEnv()))));
	}
	render(cx) {
		const overlay = this.renderOverlay(cx);
		if (overlay) return overlay;
		const currentPage = find(layoutTree(), LAYOUT__MAIN_CONTENT_ID)?.active;
		const requestedPage = this.stabilizePageRequest(currentPage);
		this.syncTabsHeight();
		this.syncSettingsSidebar(cx, requestedPage === LAYOUT__AGENT_SETTINGS_PAGE_ID);
		if (requestedPage === "agent-settings-page") this.closeRightSidebarForSettings(cx);
		const frame = this.frameForPage(cx, currentPage);
		const base = h_flex().size_full().min_w(0);
		if (frame) base.pl(frame.leftPad).gap(0).items_center().bg(frame.bar);
		const header = this.sidebarClock(base);
		if (!frame) return this.settingsHeader(header);
		const row = addSidebarToggle(this.headerSurface(header, frame), this, frame);
		return addEndControls(addTabTrack(row, this, frame), this, frame);
	}
	renderOverlay(cx) {
		const p = props();
		if (this.isDialog || p?.confirmClose) return this.renderConfirmDialog(cx);
		if (this.isDropOverlay || p?.drop) return this.renderDrop();
		return null;
	}
	stabilizePageRequest(currentPage) {
		if (this.settingsPageRequest?.page === currentPage) this.settingsPageRequest = null;
		return this.settingsPageRequest?.page ?? currentPage;
	}
	syncTabsHeight() {
		const tabs = find(layoutTree(), LAYOUT__HEADER_TAB_BAR_ID);
		if (tabs && tabs.size?.px !== 32) run(HERDR__COMMAND_ID.layoutResize, {
			id: LAYOUT__HEADER_TAB_BAR_ID,
			px: 32
		});
	}
	frameForPage(cx, currentPage) {
		if (currentPage === "agent-settings-page") {
			this.wantToggle = 0;
			this.wantRightSidebarToggle = 0;
			return;
		}
		if (currentPage) this.lastAppPage = currentPage;
		this.applyTabAction(cx);
		return this.tabBarFrame(cx);
	}
	requestSettingsPage(page, cx) {
		this.settingsPageRequest = {
			page,
			sent: false
		};
		cx.notify();
	}
	closeRightSidebarForSettings(cx) {
		const rightSidebar = find(layoutTree(), LAYOUT__RIGHT_SIDEBAR_ID);
		if (!rightSidebar || rightSidebar.hidden || this.visibilityControllers.rightSidebar.busy) return;
		this.toggleRightSidebarNative(cx);
	}
	selectRequestedSettingsPage() {
		const request = this.settingsPageRequest;
		if (!request || request.sent) return;
		request.sent = true;
		run(HERDR__COMMAND_ID.layoutSelect, {
			stack: LAYOUT__MAIN_CONTENT_ID,
			child: request.page
		});
	}
	finishSettings(open) {
		if (open) this.showSettingsNav(false);
		else setShared("left-sidebar.settingsPrior", null);
		this.selectRequestedSettingsPage();
		if (shared("left-sidebar.settingsAnchor")) setShared("left-sidebar.settingsAnchor", null);
	}
	syncSettingsSidebar(cx, open) {
		const sidebar = find(layoutTree(), "left-sidebar");
		const prior = shared("left-sidebar.settingsPrior");
		const controller = this.visibilityControllers.sidebar;
		const wide = shared("left-sidebar.openPx") || controller.openPx || controller.defaultOpen;
		const plan = settingsSidebarPlan({
			open,
			prior,
			sidebar,
			busy: controller.busy,
			zoom: zoomOf(),
			wide
		});
		if (!plan) {
			if (!controller.busy) this.idleSettingsSidebar(open, prior, sidebar);
			return;
		}
		if (open && plan.flag !== prior) setShared("left-sidebar.settingsPrior", plan.flag);
		const collapsed = isCollapsed(sidebar);
		if (!open || collapsed) this.showSettingsNav(!open);
		if (plan.resize == null) {
			this.finishSettings(open);
			return;
		}
		this.moveSettingsSidebar(cx, open, plan, plan.resize, {
			sidebar,
			prior,
			wide
		});
	}
	idleSettingsSidebar(open, prior, sidebar) {
		if (open && prior && !sidebar?.hidden) this.showSettingsNav(false);
		this.selectRequestedSettingsPage();
		if (shared("left-sidebar.settingsAnchor")) setShared("left-sidebar.settingsAnchor", null);
	}
	moveSettingsSidebar(cx, open, plan, resize, { sidebar, prior, wide }) {
		const restore = (open ? plan.flag?.px : prior?.px) ?? wide;
		this.visibilityControllers.sidebar.openPx = restore;
		if (shared("left-sidebar.openPx") !== restore) setShared("left-sidebar.openPx", restore);
		const from = settingsFrom(sidebar, restore);
		if (settingsStabilized(resize, sidebar, from)) return this.finishSettings(open);
		const target = resize / restore;
		if (props()?.motion === "native") {
			this.moveSettingsNative(cx, open, resize, {
				sidebar,
				restore,
				target,
				from
			});
			return;
		}
		this.visibilityControllers.sidebar.moveStepped(cx, this.sidebarVisibilityEnv(), {
			open: restore,
			target,
			from: from / restore
		}, () => {
			setShared("left-sidebar.collapsed", target === 0);
			this.finishSettings(open);
		});
	}
	moveSettingsNative(cx, open, resize, { sidebar, restore, target, from }) {
		const controller = this.visibilityControllers.sidebar;
		const zoom = zoomOf();
		const full = this.nativeHeaderWidth / zoom;
		const current = visibleSize(sidebar, 0);
		const left = open ? resize : current;
		const width = settingsHoldPx({
			full,
			sidebar: left
		});
		if (width != null) setShared("left-sidebar.settingsAnchor", {
			left,
			width
		});
		const hold = props()?.pinSidebarTerminal && !this.nativePinned ? settingsHoldPx({
			full,
			sidebar: open ? left : Math.min(current, resize)
		}) : null;
		controller.clockPx = from / zoom;
		controller.move(cx, this.sidebarVisibilityEnv(), {
			node: sidebar,
			open: restore,
			target,
			pin: hold,
			before: open && this.settingsPageRequest ? () => this.selectRequestedSettingsPage() : void 0,
			after: () => this.finishSettings(open)
		});
	}
	showSettingsNav(show) {
		const nav = find(layoutTree(), LAYOUT__LEFT_SIDEBAR_NAVIGATION_ID);
		if (!nav || Boolean(nav.hidden) !== show || this.navAsked === show) return;
		this.navAsked = show;
		run(show ? HERDR__COMMAND_ID.layoutShow : HERDR__COMMAND_ID.layoutHide, { id: nav.id });
	}
	settingsHeader(header) {
		const t = headerTheme();
		const desiredLeft = this.settingsButtonPosition();
		const back = this.settingsBack(t);
		const w = window() ?? this.windowState ?? {};
		return header.relative().items_center().justify_center().bg(t.surface).child(desiredLeft == null ? back : div().absolute().left(desiredLeft).top(4).child(back)).when(Boolean(w.platform && w.platform !== "macos"), (el) => el.child(this.settingsWindowControls(w, t)));
	}
	settingsButtonPosition() {
		const root = layoutTree();
		const rightSidebar = find(root, LAYOUT__RIGHT_SIDEBAR_ID);
		const zoom = zoomOf();
		const vp = globalWindow()?.viewport_size();
		const left = 0;
		const right = rightSidebar ? this.rightSidebarWidth(rightSidebar, 350, zoom) : 0;
		return settingsButtonLeft(vp?.width, left, right, 112);
	}
	rightSidebarWidth(rightSidebar, defaultPx, zoom) {
		if (rightSidebar.hidden) return 0;
		return (rightSidebar.size?.px ?? defaultPx) / zoom;
	}
	settingsBack(t) {
		return h_flex().id(AGENT_SETTINGS__EXIT_AGENT_SETTINGS_BUTTON_ID).h(24).w(112).flex_none().items_center().justify_center().gap(5).rounded_full().border_1().border_color(t.border).bg(t.raised).text_color(t.foreground).cursor_pointer().hover((s) => s.bg(t.hover)).role("button").accessibility_label("Back to app").on_mouse_down("left", (_e, eventCx) => eventCx.stop_propagation()).on_click((_e, eventCx) => {
			this.returnToApp(eventCx);
		}).child(svg(PRODUCT_ASSET__CHEVRON_LEFT_ORCA_HEADER_SVG).size(13)).child(div().text_size(12).child("Back to app"));
	}
	returnToApp(cx) {
		const active = (spaces() ?? []).find((s) => s.active);
		const target = settingsReturnPage(this.lastAppPage, find(layoutTree(), LAYOUT__MAIN_CONTENT_ID)?.children, active);
		this.welcomePage = active?.tabs?.length ? LAYOUT__TERMINAL_PAGE_ID : LAYOUT__WELCOME_PAGE_ID;
		this.requestSettingsPage(target, cx);
	}
	settingsWindowControls(w, t) {
		const winControl = (id, label, icon, action) => div().id(id).w(46).h_full().flex_none().flex().items_center().justify_center().text_color(t.muted).hover((s) => s.bg(t.hover)).role("button").accessibility_label(label).tooltip(label).on_mouse_down("left", (_e, eventCx) => eventCx.stop_propagation()).on_click(() => {
			action();
		}).child(svg(icon).size(10));
		return h_flex().absolute().right(0).top(0).bottom(0).items_center().child(winControl(HEADER__SETTINGS_MINIMIZE_WINDOW_BUTTON_ID, "Minimize", PRODUCT_ASSET__WIN_MIN_SVG, () => run(HERDR__COMMAND_ID.windowMinimize))).child(winControl(HEADER__SETTINGS_MAXIMIZE_WINDOW_BUTTON_ID, "Maximize", w.maximized ? PRODUCT_ASSET__WIN_RESTORE_SVG : PRODUCT_ASSET__WIN_MAX_SVG, () => run(HERDR__COMMAND_ID.windowMaximize))).child(winControl(HEADER__SETTINGS_CLOSE_WINDOW_BUTTON_ID, "Close window", PRODUCT_ASSET__WIN_CLOSE_SVG, () => run(HERDR__COMMAND_ID.windowClose)));
	}
	currentWindow() {
		const live = window();
		if (live) this.windowState = live;
		return live ?? this.windowState ?? {};
	}
	tabBarFrame(cx) {
		const t = headerTheme();
		const bar = t.surface;
		const space = (spaces() ?? []).find((candidate) => candidate.active);
		const shown = space?.tabs ?? [];
		const tabPanes = selectTabPanes(panes() ?? []);
		const unofficialPanes = unofficialByTerminal(terminals() ?? []);
		const geometry = this.tabBarGeometry(shown);
		const root = layoutTree();
		const sidebar = find(root, "left-sidebar");
		this.recoverMainWidth(root, cx);
		const w = this.currentWindow();
		const leftPad = trafficLightPadding(root, w);
		const zoomK = zoomOf();
		const toggleRightX = toggleLeft(w) + 36;
		const sbPx = scaledWidth(sidebar, 0, zoomK);
		const gapToCard = Math.max(sbPx, toggleRightX) - sbPx;
		const flushable = (c, i) => c.active && i === 0 && !geometry.arrows.hasOverflow && this.scrollX <= 0;
		const rightSidebar = find(root, LAYOUT__RIGHT_SIDEBAR_ID);
		this.syncWindowChrome(cx, {
			space,
			sidebar,
			rightSidebar,
			body: find(root, LAYOUT__RIGHT_SIDEBAR_CONTENT_ID),
			zoomK
		});
		return {
			t,
			bar,
			leftPad,
			sidebar,
			rightSidebar,
			zoomK,
			w,
			paneDrag: shared("orca-header.pane-drag"),
			shown,
			space,
			geometry,
			tabPanes,
			unofficialPanes,
			gapToCard,
			flushable
		};
	}
	syncWindowChrome(cx, { space, sidebar, rightSidebar, body, zoomK }) {
		this.syncSidebarToggle(cx, sidebar);
		this.syncRightSidebarToggle(cx, rightSidebar, zoomK);
		const enabled = [...shared("workspace.panels") ?? ["files", "changes"]];
		this.syncRightSidebar(space, rightSidebar, body, enabled);
		this.syncWelcomePage(cx);
		if (!this.visibilityControllers.sidebar.busy) this.visibilityControllers.sidebar.clockPx = (sidebar?.hidden ? 1 : sidebar?.size?.px ?? 259) / zoomK;
	}
};

export { Tabs as default };
