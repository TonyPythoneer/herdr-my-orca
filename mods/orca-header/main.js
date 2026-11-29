import { HEADER__PANEL_NATIVE_CLOCK_ID, HEADER__SIDEBAR_NATIVE_CLOCK_ID, HEADER__TAB_DRAG_DROP_TARGET_ID } from "./header-ids.js";
import { AGENT_SETTINGS__EXIT_AGENT_SETTINGS_BUTTON_ID } from "./agent-settings-ids.js";
import { LAYOUT__AGENT_SETTINGS_PAGE_ID, LAYOUT__CENTER_STACK_ID, LAYOUT__RIGHT_SIDEBAR_BODY_ID, LAYOUT__TERMINALS_PAGE_ID } from "./layout-ids.js";
import { selectTabPanes } from "./tab-panes.js";
import { edgeZone } from "./drop-zone.js";
import { sidebarEase } from "./sidebar-motion.js";
import { Drawer } from "./drawer.js";
import { isCollapsed, settingsHoldPx, settingsPillLeft, settingsReturnPage, settingsSidebarPlan } from "./agent-settings-route.js";
import { stripLeadingAgentTitleDecoration } from "./tab-title.js";
import { addEndControls, addSidebarToggle, addTabTrack } from "./header-controls.js";
import { find, layoutTree, scaledWidth, toggleLeft, visibleSize, zoomOf } from "./header-layout.js";
import { renderCloseDialog } from "./close-dialog.js";
import { newTabArgs } from "./new-tab.js";
import { UNOFFICIAL_APPS, unofficialByTerminal } from "./unofficial-apps.js";
import { clampTabStripScroll, revealTabStripSlot, tabStripActiveSlot, tabStripArrowState, tabStripContentWidth, tabStripOffset, tabStripScrollTarget } from "./tab-strip-scroll.js";
import { headerTheme } from "./theme.js";
import { DROP_KEY, currentDrop, dragRecord, dropHalf, dropTrace, globalWindow, moveTabToSplit, panelRect, pollDrop, setDragRecord, unsplitPaneToTab } from "./tab-drop.js";
import { TAB_STRIP_SLIDE_MS } from "./tab-item.js";
import { TAB_BAR__HEIGHT_PX } from "./tab-bar.js";
import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { closeOverlay, nextCommand, openOverlay, panes, props, run, setShared, shared, spaces, terminals, window, writeTextFile } from "herdr";

                                          
const SIDEBAR_STEP_MS = 16;
const SIDEBAR_RESIZE_SETTLE_MS = 80;
const SIDEBAR_SHOW_SETTLE_MS = 50;
const SIDEBAR_HIDE_SETTLE_MS = 80;
const LEAVE_RENDER_MS = 1;
const SIDEBAR_DEFAULT_OPEN = 259;
const DRAWER_MIN_OPEN_PX = 120;
const SETTINGS_BUTTON_INSET = 4;
const SETTINGS_BUTTON_HEIGHT = 32 - 8;
const TAB_DRAG_DISTANCE = 12;
const WINDOW_RETRY_MS = 50;
const PANEL_RESTORE_TIMEOUT_MS = 1e3;
const WINDOW_RETRIES = 20;
const OVERLAY_PROBE_MS = 300;
const SLIDE_GRACE_MS = 60;
const DRAG_POLL_MS = 16;
const DROP_REV = 13;
const drawerEase = (() => {
	const [x1, y1, x2, y2] = [
		.32,
		.72,
		0,
		1
	];
	const bx = (t) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
	const by = (t) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
	return (x) => {
		let lo = 0;
		let hi = 1;
		let t = x;
		for (let i = 0; i < 24; i++) {
			if (bx(t) < x) lo = t;
			else hi = t;
			t = (lo + hi) / 2;
		}
		return by(t);
	};
})();
function paneForLabel(tabId) {
	return (panes() ?? []).find((p) => p.tab === tabId && p.program?.agent) ?? (panes() ?? []).find((p) => p.tab === tabId);
}
function derivedTabName(raw, pane, unofficial) {
	return unofficial?.name || pane?.title || pane?.program?.name || raw || "Terminal";
}
function tabLabel(c, pane, unofficial) {
	const raw = c.name ?? "Terminal";
	const name = c.named ? raw : derivedTabName(raw, pane, unofficial);
	return pane?.program?.agent ? stripLeadingAgentTitleDecoration(name) : name;
}
function storedPanels() {
	try {
		const stored = JSON.parse(localStorage.getItem("panels") ?? "{}");
		return stored && typeof stored === "object" ? stored : {};
	} catch {
		return {};
	}
}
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
const sidebarHiddenNow = () => Boolean(find(layoutTree(), "left-sidebar")?.hidden);
function sidebarMotionMs(distance) {
	return (320 + 120 * distance) * (.5 + .5 * distance) + 60;
}
function sidebarPlan(drawer, node) {
	const hidden = Boolean(node?.hidden);
	const open = drawer.openPx > 0 ? drawer.openPx : SIDEBAR_DEFAULT_OPEN;
	if (drawer.busy) return {
		open,
		target: drawer.goal === 1 ? 0 : 1,
		from: drawer.p
	};
	return {
		open,
		target: hidden ? 1 : 0,
		from: hidden ? 0 : Math.min(1, (node?.size?.px ?? open) / open)
	};
}
function sidebarMotionOf(open, target, from) {
	return {
		open,
		target,
		from,
		dur: sidebarMotionMs(Math.abs(target - from)),
		t0: Date.now(),
		kind: props()?.motion === "layout" ? "layout" : "smooth",
		samples: props()?.measureSidebar ? [] : null
	};
}
function writeSidebarSamples(motion) {
	if (!motion.samples) return;
	writeTextFile(`/tmp/sidebar-motion-${motion.t0}.json`, JSON.stringify({
		motion: motion.kind,
		open: motion.open,
		target: motion.target,
		dur: motion.dur,
		samples: motion.samples
	}), null).catch(() => {});
}
function insertionSide(event) {
	const width = event.bounds?.width ?? 144;
	return (event.local_position?.x ?? width / 2) < width / 2 ? "left" : "right";
}
function settingsFrom(sidebar, restore) {
	return sidebar?.hidden ? 1 : sidebar?.size?.px ?? restore;
}
function settingsSettled(resize, sidebar, from) {
	if (resize === 0 && sidebar?.hidden) return true;
	return !sidebar?.hidden && from === resize;
}
function newSplitOverlay(half, t) {
	return div().absolute().left(half.left).top(half.top).w(half.width).h(half.height).bg("#3b82f633").border_2().border_color("#3b82f680").rounded(4).child(div().absolute().bottom(8).left(8).px(6).py(2).rounded(2).text_size(11).font_medium().text_color(t.solid_foreground).bg("#5b8def33").child("New split"));
}
var Tabs = class extends View {
	nativePinned;
	nativeHeaderWidth;
	drawers;
	pressed;
	overTab;
	overSide;
	hoveredTab;
	scrollX;
	viewportWidth;
	contentWidth;
	tabWidths;
	activeTabId;
	revealPending;
	animatedUntil;
	panels;
	pending;
	space;
	landing;
	navAsked;
	lastAppPage;
	settingsPageRequest;
	nativeRecovering;
	windowState;
	wantToggle;
	wantPanelToggle;
	dontAskAgain;
	handle;
	isDialog;
	isDropOverlay;
	zone;
	drag;
	plusBounds;
	stripBounds;
	pressAt;
	dragTab;
	dragTerminal;
	dragPane;
	constructor(...args) {
		super(...args);
		this.initDrawers();
	}
	initDrawers() {
		this.nativePinned = false;
		this.nativeHeaderWidth = 0;
		this.drawers = {
			sidebar: new Drawer({
				id: "left-sidebar",
				defaultOpen: 259,
				measure: "measureSidebar",
				pin: () => props()?.pinSidebarTerminal && !this.nativePinned && this.nativeHeaderWidth > 0 ? this.nativeHeaderWidth / zoomOf() : null,
				after: (target) => setShared("left-sidebar.collapsed", target === 0)
			}),
			panel: new Drawer({
				id: "right-sidebar",
				defaultOpen: 350,
				measure: "measurePanel",
				pin: (open) => {
					if (!(this.nativeHeaderWidth > 0)) return null;
					const root = layoutTree();
					const sidebarWidth = visibleSize(find(root, "left-sidebar"), 0);
					const panelWidth = visibleSize(find(root, "right-sidebar"), 0);
					return Math.max(1, this.nativeHeaderWidth / zoomOf() + panelWidth - open - sidebarWidth);
				}
			})
		};
	}
	init(_props, cx) {
		const p = _props?.confirmClose ? _props : props();
		dropTrace("load", {
			rev: DROP_REV,
			drop: Boolean(p?.drop),
			stale: Boolean(shared(DROP_KEY)),
			from: p?.drop ? "overlay" : "strip"
		});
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
		this.pressed = null;
		this.overTab = null;
		this.overSide = null;
		this.hoveredTab = null;
		this.scrollX = 0;
		this.viewportWidth = 0;
		this.contentWidth = 0;
		this.tabWidths =                 new Map();
		this.activeTabId = void 0;
		this.revealPending = false;
		this.animatedUntil = 0;
		this.panels = storedPanels();
		this.seedWindow(cx);
		this.listenForCommands(cx);
	}
	initDropOverlay(cx) {
		this.isDropOverlay = true;
		this.zone = null;
		this.handle = cx.focus_handle();
		this.handle.focus();
		cx.timer.after(OVERLAY_PROBE_MS, (probeCx) => {
			const seen = dragRecord();
			dropTrace("overlay-alive", {
				seesRecord: Boolean(seen),
				key: shared("orca-header.drop") ? "set" : "unset",
				zone: seen?.zone ?? null
			});
			probeCx.notify();
		});
		cx.timer.every(DRAG_POLL_MS, (tickCx) => {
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
		});
	}
	seedWindow(cx) {
		this.windowState = window();
		const seed = (seedCx, tries) => {
			const w = window();
			if (w) {
				this.windowState = w;
				seedCx.notify();
				return;
			}
			if (tries > 0) seedCx.timer.after(WINDOW_RETRY_MS, (retryCx) => seed(retryCx, tries - 1));
		};
		if (!this.windowState) cx.timer.after(0, (firstCx) => seed(firstCx, WINDOW_RETRIES));
	}
	listenForCommands(cx) {
		cx.spawn(async (taskCx) => {
			for (;;) {
				const command = await nextCommand();
				if (command === "new-tab") {
					run("tab.new", newTabArgs(spaces().find((s) => s.active)));
					continue;
				}
				if (command === "agent-settings") {
					if (find(layoutTree(), "center-stack")?.active === "agent-settings") this.returnToApp(taskCx);
					else this.requestSettingsPage(LAYOUT__AGENT_SETTINGS_PAGE_ID, taskCx);
					continue;
				}
				if (command === "toggle-sidebar") this.wantToggle = (this.wantToggle ?? 0) + 1;
				if (command === "toggle-panel") this.wantPanelToggle = (this.wantPanelToggle ?? 0) + 1;
				if (command === "toggle-sidebar" || command === "toggle-panel") taskCx.notify();
			}
		});
	}
	triggerSplit(box, at, cx) {
		if (this.pressed === null || dragRecord() || !this.pressAt) return false;
		if (((spaces() ?? []).find((s) => s.active)?.tabs ?? []).length <= 1) return false;
		const rect = box?.width ? panelRect(box.y, box.height) : null;
		if (!rect || at.y - this.pressAt.y < TAB_DRAG_DISTANCE) return false;
		const bodyTop = rect.top + rect.stripHeight;
		const bodyHeight = Math.max(1, rect.height - rect.stripHeight);
		const record = {
			tab: this.dragTab,
			terminal: this.dragTerminal,
			pane: this.dragPane,
			strip: {
				x: rect.left,
				y: rect.top,
				width: rect.width,
				height: rect.height,
				stripHeight: rect.stripHeight
			}
		};
		setDragRecord(record);
		this.pressed = null;
		this.overTab = null;
		this.overSide = null;
		dropTrace("handoff", {
			press: this.pressAt,
			at,
			rect
		});
		record.overlay = openOverlay({
			mod: "orca-header",
			kind: "popup",
			frame: "none",
			at: {
				x: rect.left,
				y: bodyTop
			},
			width: rect.width,
			height: bodyHeight,
			props: { drop: true }
		});
		setShared(DROP_KEY, { ...record });
		pollDrop(cx);
		cx.notify();
		return true;
	}
	newMenuAt() {
		const b = this.plusBounds;
		const vp = globalWindow()?.viewport_size();
		if (!b || !vp) return "pointer";
		const x = b.x + b.width / 2 - 24;
		return {
			x: Math.max(8, Math.min(x, vp.width - 288 - 8)),
			y: b.y + b.height + 4
		};
	}
	syncLanding(_cx) {
		if (find(layoutTree(), "center-stack")?.active === "agent-settings") return;
		const want = ((spaces() ?? []).find((s) => s.active)?.tabs?.length ?? 0) > 0 ? LAYOUT__TERMINALS_PAGE_ID : "landing";
		if (this.landing === void 0) {
			const stack = find(layoutTree(), LAYOUT__CENTER_STACK_ID);
			this.landing = stack && "active" in stack ? stack.active : null;
		}
		if (this.landing === want) return;
		this.landing = want;
		run("layout.select", {
			stack: LAYOUT__CENTER_STACK_ID,
			child: want
		});
	}
	syncPanel(space, panel, body, enabled) {
		if (!space || !panel) return;
		const now = panel.hidden ? null : body?.active ?? null;
		if (space.id !== this.space) this.restorePanel(space, panel, now, enabled);
		if (this.pending) {
			if (this.pending.want !== now && Date.now() < this.pending.until) return;
			this.pending = null;
		}
		if (this.panels[space.id] === now) return;
		this.panels[space.id] = now;
		localStorage.setItem("panels", JSON.stringify(this.panels));
	}
	restorePanel(space, panel, now, enabled) {
		this.space = space.id;
		this.pending = null;
		const stored = this.panels[space.id] ?? null;
		const want = enabled.includes(stored) ? stored : null;
		if (want) {
			if (want !== now || panel.hidden) this.pending = {
				want,
				until: Date.now() + PANEL_RESTORE_TIMEOUT_MS
			};
			if (want !== now) run("layout.select", {
				stack: LAYOUT__RIGHT_SIDEBAR_BODY_ID,
				child: want
			});
			if (panel.hidden) run("layout.show", { id: "right-sidebar" });
		} else if (space.id in this.panels && this.panels[space.id] === null && !panel.hidden) {
			this.pending = {
				want: null,
				until: Date.now() + PANEL_RESTORE_TIMEOUT_MS
			};
			run("layout.hide", { id: "right-sidebar" });
		}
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
	setStripScroll(x, cx) {
		const next = clampTabStripScroll(x, this.viewportWidth, this.contentWidth);
		if (next === this.scrollX) return;
		this.scrollX = next;
		cx.notify();
	}
	toggleSidebar(cx) {
		if (props()?.motion === "native") return this.toggleSidebarNative(cx);
		this.startSidebarMotion(cx, sidebarPlan(this.drawers.sidebar, find(layoutTree(), "left-sidebar")));
	}
	startSidebarMotion(cx, plan, onFinish) {
		const drawer = this.drawers.sidebar;
		const token = ++drawer.token;
		drawer.busy = true;
		drawer.goal = plan.target;
		cx.spawn((taskCx) => this.runSidebarMotion(taskCx, token, plan, onFinish));
	}
	async runSidebarMotion(cx, token, { open, target, from }, onFinish) {
		const drawer = this.drawers.sidebar;
		await cx.sleep(LEAVE_RENDER_MS);
		if (token !== drawer.token) return;
		if (!await this.showSidebarFromHidden(cx, token, target)) return;
		const motion = sidebarMotionOf(open, target, from);
		if (!await this.stepSidebar(cx, token, motion)) return;
		writeSidebarSamples(motion);
		if (target === 0) {
			run("layout.hide", { id: "left-sidebar" });
			await cx.sleep(SIDEBAR_HIDE_SETTLE_MS);
			if (token !== drawer.token) return;
			if (onFinish) run("layout.resize", {
				id: "left-sidebar",
				px: open
			});
		}
		if (onFinish) onFinish();
		else {
			run("layout.resize", {
				id: "left-sidebar",
				px: open
			});
			setShared("left-sidebar.collapsed", target === 0);
		}
		drawer.busy = false;
		drawer.goal = void 0;
		cx.notify();
	}
	async showSidebarFromHidden(cx, token, target) {
		if (target <= 0 || !sidebarHiddenNow()) return true;
		const drawer = this.drawers.sidebar;
		run("layout.resize", {
			id: "left-sidebar",
			px: 1
		});
		await cx.sleep(SIDEBAR_RESIZE_SETTLE_MS);
		if (token !== drawer.token) return false;
		run("layout.show", { id: "left-sidebar" });
		await cx.sleep(SIDEBAR_SHOW_SETTLE_MS);
		return token === drawer.token;
	}
	async stepSidebar(cx, token, { open, target, from, dur, t0, kind, samples }) {
		const drawer = this.drawers.sidebar;
		const ease = kind === "layout" ? drawerEase : sidebarEase;
		let lastPx = -1;
		for (;;) {
			const k = Math.min(1, (Date.now() - t0) / dur);
			drawer.p = from + (target - from) * ease(k);
			const px = Math.max(1, Math.round(open * drawer.p));
			if (px !== lastPx) {
				lastPx = px;
				if (samples) samples.push({
					ms: Date.now() - t0,
					px
				});
				run("layout.resize", {
					id: "left-sidebar",
					px
				});
				if (target > 0 && sidebarHiddenNow()) run("layout.show", { id: "left-sidebar" });
				cx.notify();
			}
			if (k >= 1) return true;
			await cx.sleep(SIDEBAR_STEP_MS);
			if (token !== drawer.token) return false;
		}
	}
	drawerEnv() {
		return {
			run,
			find,
			layout: layoutTree,
			props,
			zoom: () => zoomOf(),
			write: (path, text) => writeTextFile(path, text, null),
			pin: (px) => {
				this.nativePinned = true;
				run("layout.resize", {
					id: LAYOUT__CENTER_STACK_ID,
					px
				});
			},
			release: () => this.releaseNativePin()
		};
	}
	toggleSidebarNative(cx) {
		this.drawers.sidebar.toggle(cx, this.drawerEnv());
	}
	togglePanel(cx) {
		this.togglePanelNative(cx);
	}
	togglePanelNative(cx) {
		this.drawers.panel.toggle(cx, this.drawerEnv());
	}
	releaseNativePin() {
		if (this.nativePinned && !this.drawers.sidebar.busy && !this.drawers.panel.busy) {
			run("layout.resize", {
				id: LAYOUT__CENTER_STACK_ID,
				weight: 1
			});
			this.nativePinned = false;
		}
	}
	scrollTabStrip(direction, cx) {
		const to = tabStripScrollTarget(this.scrollX, this.viewportWidth, this.contentWidth, direction);
		if (to === this.scrollX) return;
		this.animatedUntil = Date.now() + 150 + SLIDE_GRACE_MS;
		this.setStripScroll(to, cx);
	}
	sliding() {
		return Boolean(this.animatedUntil) && Date.now() < this.animatedUntil;
	}
	wheelTabStrip(e, cx) {
		const dx = Math.abs(e.delta?.x ?? 0) >= Math.abs(e.delta?.y ?? 0) ? e.delta?.x ?? 0 : e.delta?.y ?? 0;
		if (!dx) return;
		this.stopSlide();
		this.setStripScroll(this.scrollX + dx, cx);
	}
	measuredWidths(ids) {
		for (const id of [...this.tabWidths.keys()]) if (!ids.includes(id)) this.tabWidths.delete(id);
		return ids.map((id) => this.tabWidths.get(id) ?? 0);
	}
	stripGeometry(shown) {
		const ids = shown.map((tab) => tab.id);
		const widths = this.measuredWidths(ids);
		const contentWidth = tabStripContentWidth(widths);
		this.contentWidth = contentWidth;
		const activeIndex = shown.findIndex((c) => c.active);
		const activeId = activeIndex >= 0 ? ids[activeIndex] : null;
		if (activeId !== this.activeTabId) {
			this.activeTabId = activeId;
			this.revealPending = activeId !== null;
		}
		const measured = this.viewportWidth > 0 && widths.every((w) => w > 0);
		if (this.revealPending && activeIndex >= 0 && measured) {
			this.scrollX = revealTabStripSlot(this.scrollX, this.viewportWidth, contentWidth, tabStripOffset(widths, activeIndex), widths[activeIndex]);
			this.revealPending = false;
		}
		this.scrollX = clampTabStripScroll(this.scrollX, this.viewportWidth, contentWidth);
		const activeWidth = activeIndex >= 0 ? widths[activeIndex] : 0;
		const slot = tabStripActiveSlot({
			scrollLeft: this.scrollX,
			viewportWidth: this.viewportWidth,
			contentWidth,
			activeOffset: activeIndex >= 0 ? tabStripOffset(widths, activeIndex) : 0,
			activeWidth
		});
		return {
			arrows: tabStripArrowState(this.scrollX, this.viewportWidth, contentWidth),
			slot,
			activeTab: activeIndex >= 0 ? shown[activeIndex] : null,
			activeIndex,
			activeWidth,
			docked: slot.docked && activeWidth > 0
		};
	}
	unofficialApp(pane, byTerminal) {
		if (!pane) return null;
		const direct = UNOFFICIAL_APPS.find((a) => a.key === pane.app);
		if (direct) return direct;
		if (pane.program?.agent) return null;
		return (byTerminal ?? unofficialByTerminal(terminals() ?? [])).get(pane.terminal) ?? null;
	}
	getTabLabel(c, pane = void 0, unofficial = void 0) {
		const resolvedPane = pane === void 0 ? paneForLabel(c.id) : pane;
		return tabLabel(c, resolvedPane, unofficial === void 0 ? this.unofficialApp(resolvedPane) : unofficial);
	}
	requestCloseTab(c) {
		const label = this.getTabLabel(c);
		if (c.settled) {
			let skipPinned = false;
			try {
				skipPinned = localStorage.getItem("orca.confirmClosePinnedTab") === "false";
			} catch {}
			if (!skipPinned) {
				openOverlay({
					mod: "orca-header",
					kind: "dialog",
					modal: true,
					width: 384,
					height: 200,
					props: { confirmClose: {
						kind: "pinned",
						tabId: c.id,
						tabLabel: label
					} }
				});
				return;
			}
			run("tab.close", { id: c.id });
			return;
		}
		run("tab.close", { id: c.id });
	}
	renderConfirmDialog(cx) {
		return renderCloseDialog(this, cx);
	}
	renderDrop() {
		const t = headerTheme();
		const drag = dragRecord() ?? this.drag;
		if (drag && this.zone !== drag.zone) this.zone = drag.zone;
		const box = drag?.strip;
		if (!box) return div().size_full();
		const bodyWidth = box.width;
		const bodyHeight = Math.max(1, box.height - box.stripHeight);
		const panel = {
			left: box.x,
			top: box.y,
			width: box.width,
			height: box.height
		};
		const half = dropHalf(this.zone, bodyWidth, bodyHeight);
		return div().id(HEADER__TAB_DRAG_DROP_TARGET_ID).track_focus(this.handle).w(bodyWidth).h(bodyHeight).relative().overflow_hidden().on_mouse_down("left", (_e, downCx) => downCx.stop_propagation()).on_mouse_move((e, moveCx) => this.moveDrop(panel, box.stripHeight, e.position, moveCx)).on_mouse_up("left", (e) => {
			dropTrace("drop-up", {
				at: e.position,
				zone: this.zone
			});
			this.drop();
		}).on_key_down((e, keyCx) => this.escapeDrop(e.key, keyCx)).when(Boolean(half), (el) => half ? el.child(newSplitOverlay(half, t)) : el);
	}
	moveDrop(panel, stripHeight, at, moveCx) {
		const next = edgeZone(panel, at, stripHeight || find(layoutTree(), "header")?.size?.px || 32);
		dropTrace("drop-move", {
			panel,
			at,
			zone: next
		});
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
		if (this.pressed !== null && this.pressAt) dropTrace("move", {
			i,
			pressed: this.pressed,
			dy: e.position.y - this.pressAt.y,
			busy: Boolean(currentDrop()),
			hasBounds: Boolean(e.bounds?.width)
		});
		if (this.triggerSplit(e.bounds ?? this.stripBounds, e.position, cx)) return;
		if (this.pressed === null) return;
		const side = insertionSide(e);
		if (this.overTab === tab.id && this.overSide === side) return;
		this.overTab = tab.id;
		this.overSide = side;
		cx.notify();
	}
	releaseTab(tab, i, shown, cx) {
		const from = this.pressed;
		const overSide = this.overSide;
		this.pressed = null;
		this.overTab = null;
		this.overSide = null;
		if (from === null) return;
		if (from !== i) {
			const oldIndex = from;
			const rawInsertIndex = i + (overSide === "right" ? 1 : 0);
			const nextIndex = oldIndex < rawInsertIndex ? rawInsertIndex - 1 : rawInsertIndex;
			if (oldIndex !== nextIndex) {
				run("tab.move", {
					id: shown[from].id,
					index: nextIndex + 1
				});
				cx.notify();
				return;
			}
		}
		run("tab.select", { id: tab.id });
		run("layout.select", {
			stack: LAYOUT__CENTER_STACK_ID,
			child: LAYOUT__TERMINALS_PAGE_ID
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
		if (!this.drawers.sidebar.busy && !this.drawers.panel.busy && !this.nativeRecovering && find(root, "center-stack")?.size?.px != null) {
			this.nativeRecovering = true;
			cx.spawn(async (taskCx) => {
				await taskCx.sleep(1);
				if (!this.drawers.sidebar.busy && !this.drawers.panel.busy && find(layoutTree(), "center-stack")?.size?.px != null) run("layout.resize", {
					id: LAYOUT__CENTER_STACK_ID,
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
		const drawer = this.drawers.sidebar;
		if (!drawer.busy && !sidebar?.hidden && px !== void 0 && px >= DRAWER_MIN_OPEN_PX && drawer.openPx !== px) {
			drawer.openPx = px;
			setShared("left-sidebar.openPx", drawer.openPx);
		}
	}
	syncPanelToggle(cx, panel, zoom) {
		if (takeToggle(this, "wantPanelToggle")) this.togglePanel(cx);
		if (this.drawers.panel.busy) return;
		if (shared("right-sidebar.openPx") === void 0 && shared("panel.openPx") !== void 0) setShared("right-sidebar.openPx", shared("panel.openPx"));
		this.rememberPanelWidth(panel);
		this.drawers.panel.clockPx = (panel?.hidden ? 1 : panel?.size?.px ?? 350) / zoom;
	}
	rememberPanelWidth(panel) {
		const px = panel?.size?.px;
		if (panel?.hidden || px === void 0 || px < DRAWER_MIN_OPEN_PX) return;
		this.drawers.panel.openPx = px;
		setShared("right-sidebar.openPx", this.drawers.panel.openPx);
	}
	releaseStrip(cx) {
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
		this.pressed = null;
		this.overTab = null;
		this.overSide = null;
		cx.notify();
	}
	headerSurface(header, { panel, zoomK }) {
		return header.relative().child(div().id(HEADER__PANEL_NATIVE_CLOCK_ID).absolute().left(0).top(0).h(1).w(this.drawers.panel.clockPx ?? (panel?.hidden ? 1 : panel?.size?.px ?? 350) / zoomK).transition("width", {
			duration: 500,
			easing: "ease-in-out"
		}).on_size_change((size, cx) => this.drawers.panel.size(size, cx, this.drawerEnv()))).on_mouse_move((e, cx) => {
			if (this.pressed !== null && this.stripBounds) this.triggerSplit(this.stripBounds, e.position, cx);
		}).on_mouse_up("left", (_e, cx) => this.releaseStrip(cx));
	}
	sidebarClock(header) {
		return header.when(Boolean(props()?.pinSidebarTerminal), (el) => el.on_size_change((size) => {
			this.nativeHeaderWidth = size.width;
		})).when(props()?.motion === "native", (el) => el.relative().child(div().id(HEADER__SIDEBAR_NATIVE_CLOCK_ID).absolute().left(0).top(0).h(1).w(this.drawers.sidebar.clockPx).transition("width", {
			duration: 500,
			easing: "ease-in-out"
		}).on_size_change((size, cx) => this.drawers.sidebar.size(size, cx, this.drawerEnv()))));
	}
	render(cx) {
		const overlay = this.renderOverlay(cx);
		if (overlay) return overlay;
		const currentPage = find(layoutTree(), LAYOUT__CENTER_STACK_ID)?.active;
		const requestedPage = this.settlePageRequest(currentPage);
		this.syncTabsHeight();
		this.syncSettingsSidebar(cx, requestedPage === LAYOUT__AGENT_SETTINGS_PAGE_ID);
		if (requestedPage === "agent-settings") this.closePanelForSettings(cx);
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
	settlePageRequest(currentPage) {
		if (this.settingsPageRequest?.page === currentPage) this.settingsPageRequest = null;
		return this.settingsPageRequest?.page ?? currentPage;
	}
	syncTabsHeight() {
		const tabs = find(layoutTree(), "header");
		if (tabs && tabs.size?.px !== 32) run("layout.resize", {
			id: "header",
			px: 32
		});
	}
	frameForPage(cx, currentPage) {
		if (currentPage === "agent-settings") {
			this.wantToggle = 0;
			this.wantPanelToggle = 0;
			return;
		}
		if (currentPage) this.lastAppPage = currentPage;
		this.applyTabAction(cx);
		return this.stripFrame(cx);
	}
	requestSettingsPage(page, cx) {
		this.settingsPageRequest = {
			page,
			sent: false
		};
		cx.notify();
	}
	closePanelForSettings(cx) {
		const panel = find(layoutTree(), "right-sidebar");
		if (!panel || panel.hidden || this.drawers.panel.busy) return;
		this.togglePanelNative(cx);
	}
	selectRequestedSettingsPage() {
		const request = this.settingsPageRequest;
		if (!request || request.sent) return;
		request.sent = true;
		run("layout.select", {
			stack: LAYOUT__CENTER_STACK_ID,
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
		const drawer = this.drawers.sidebar;
		const wide = shared("left-sidebar.openPx") || drawer.openPx || drawer.defaultOpen;
		const plan = settingsSidebarPlan({
			open,
			prior,
			sidebar,
			busy: drawer.busy,
			zoom: zoomOf(),
			wide
		});
		if (!plan) {
			if (!drawer.busy) this.idleSettingsSidebar(open, prior, sidebar);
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
		this.drawers.sidebar.openPx = restore;
		if (shared("left-sidebar.openPx") !== restore) setShared("left-sidebar.openPx", restore);
		const from = settingsFrom(sidebar, restore);
		if (settingsSettled(resize, sidebar, from)) return this.finishSettings(open);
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
		this.startSidebarMotion(cx, {
			open: restore,
			target,
			from: from / restore
		}, () => {
			setShared("left-sidebar.collapsed", target === 0);
			this.finishSettings(open);
		});
	}
	moveSettingsNative(cx, open, resize, { sidebar, restore, target, from }) {
		const drawer = this.drawers.sidebar;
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
		drawer.clockPx = from / zoom;
		drawer.move(cx, this.drawerEnv(), {
			node: sidebar,
			open: restore,
			target,
			pin: hold,
			before: open && this.settingsPageRequest ? () => this.selectRequestedSettingsPage() : void 0,
			after: () => this.finishSettings(open)
		});
	}
	showSettingsNav(show) {
		const nav = find(layoutTree(), "sidebar-top");
		if (!nav || Boolean(nav.hidden) !== show || this.navAsked === show) return;
		this.navAsked = show;
		run(show ? "layout.show" : "layout.hide", { id: nav.id });
	}
	settingsHeader(header) {
		const t = headerTheme();
		const desiredLeft = this.settingsPillPosition();
		const back = this.settingsBack(t);
		const w = window() ?? this.windowState ?? {};
		return header.relative().items_center().justify_center().bg(t.surface).child(desiredLeft == null ? back : div().absolute().left(desiredLeft).top(SETTINGS_BUTTON_INSET).child(back)).when(Boolean(w.platform && w.platform !== "macos"), (el) => el.child(this.settingsWindowControls(w, t)));
	}
	settingsPillPosition() {
		const root = layoutTree();
		const panel = find(root, "right-sidebar");
		const zoom = zoomOf();
		const vp = globalWindow()?.viewport_size();
		const left = 0;
		const right = panel ? this.settingsRailWidth(panel, 350, zoom) : 0;
		return settingsPillLeft(vp?.width, left, right, 112);
	}
	settingsRailWidth(rail, fallback, zoom) {
		if (rail.hidden) return 0;
		return (rail.size?.px ?? fallback) / zoom;
	}
	settingsBack(t) {
		return h_flex().id(AGENT_SETTINGS__EXIT_AGENT_SETTINGS_BUTTON_ID).h(SETTINGS_BUTTON_HEIGHT).w(112).flex_none().items_center().justify_center().gap(5).rounded_full().border_1().border_color(t.border).bg(t.raised).text_color(t.foreground).cursor_pointer().hover((s) => s.bg(t.hover)).role("button").accessibility_label("Back to app").on_mouse_down("left", (_e, eventCx) => eventCx.stop_propagation()).on_click((_e, eventCx) => {
			this.returnToApp(eventCx);
		}).child(svg("mods/orca-assets/chevron-left--orca-header.svg").size(13)).child(div().text_size(12).child("Back to app"));
	}
	returnToApp(cx) {
		const active = (spaces() ?? []).find((s) => s.active);
		const target = settingsReturnPage(this.lastAppPage, find(layoutTree(), LAYOUT__CENTER_STACK_ID)?.children, active);
		this.landing = active?.tabs?.length ? LAYOUT__TERMINALS_PAGE_ID : "landing";
		this.requestSettingsPage(target, cx);
	}
	settingsWindowControls(w, t) {
		const winControl = (id, label, glyph, action) => div().id(id).w(46).h_full().flex_none().flex().items_center().justify_center().text_color(t.muted).hover((s) => s.bg(t.hover)).role("button").accessibility_label(label).tooltip(label).on_mouse_down("left", (_e, eventCx) => eventCx.stop_propagation()).on_click(() => {
			action();
		}).child(svg(glyph).size(10));
		return h_flex().absolute().right(0).top(0).bottom(0).items_center().child(winControl("minimize", "Minimize", "mods/orca-assets/win-min.svg", () => run("window.minimize"))).child(winControl("maximize", "Maximize", w.maximized ? "mods/orca-assets/win-restore.svg" : "mods/orca-assets/win-max.svg", () => run("window.maximize"))).child(winControl("header--close-window-button", "Close window", "mods/orca-assets/win-close.svg", () => run("window.close")));
	}
	currentWindow() {
		const live = window();
		if (live) this.windowState = live;
		return live ?? this.windowState ?? {};
	}
	stripFrame(cx) {
		const t = headerTheme();
		const bar = t.surface;
		const space = (spaces() ?? []).find((candidate) => candidate.active);
		const shown = space?.tabs ?? [];
		const tabPanes = selectTabPanes(panes() ?? []);
		const unofficialPanes = unofficialByTerminal(terminals() ?? []);
		const geometry = this.stripGeometry(shown);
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
		const panel = find(root, "right-sidebar");
		this.syncChrome(cx, {
			space,
			sidebar,
			panel,
			body: find(root, LAYOUT__RIGHT_SIDEBAR_BODY_ID),
			zoomK
		});
		return {
			t,
			bar,
			leftPad,
			sidebar,
			panel,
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
	syncChrome(cx, { space, sidebar, panel, body, zoomK }) {
		this.syncSidebarToggle(cx, sidebar);
		this.syncPanelToggle(cx, panel, zoomK);
		const enabled = [...shared("workspace.panels") ?? ["files", "changes"]];
		this.syncPanel(space, panel, body, enabled);
		this.syncLanding(cx);
		if (!this.drawers.sidebar.busy) this.drawers.sidebar.clockPx = (sidebar?.hidden ? 1 : sidebar?.size?.px ?? 259) / zoomK;
	}
};

export { Tabs as default };
