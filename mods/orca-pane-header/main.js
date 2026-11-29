import { PANE_HEADER__CLOSE_PANE_ID_PREFIX, PANE_HEADER__CLOSE_PANE_TITLE_ID_PREFIX, PANE_HEADER__CLOSE_TAB_FROM_PANE_ID_PREFIX, PANE_HEADER__OPEN_PANE_ACTIONS_BUTTON_ID_PREFIX, PANE_HEADER__OPEN_PANE_COMMANDS_ID_PREFIX, PANE_HEADER__ROOT_ID_PREFIX, PANE_HEADER__SHOW_PANE_AGENT_GROUP_ID_PREFIX, PANE_HEADER__SPLIT_PANE_DOWN_ID_PREFIX, PANE_HEADER__SPLIT_PANE_RIGHT_FROM_TITLE_ID_PREFIX, PANE_HEADER__SPLIT_PANE_RIGHT_ID_PREFIX } from "./pane-header-ids.js";
import { PANE_AGENT_GROUP__MEMBER_ITEM_ID_PREFIX, PANE_AGENT_GROUP__POPUP_ID } from "./pane-agent-group-ids.js";
import { IconButton } from "./icon-button.js";
import { agentGroupMembers, agentGroupMembershipOf, agentGroupSections, agentGroupSignature } from "./agent-group-membership.js";
import { ASSET_DIR, agentMark, statusMark } from "./status.js";
import { themeColor } from "./theme-color.js";
import { PANE_HEADER__ACTION_ACTIVE_OPACITY, PANE_HEADER__ACTION_BUTTON_RADIUS_PX, PANE_HEADER__ACTION_BUTTON_SIZE_PX, PANE_HEADER__ACTION_CLUSTER_GAP_PX, PANE_HEADER__ACTION_INACTIVE_OPACITY, PANE_HEADER__AGENT_GROUP_CARD_HEADER_HEIGHT_PX, PANE_HEADER__AGENT_GROUP_CARD_HEADER_PADDING_PX, PANE_HEADER__AGENT_GROUP_CARD_TITLE_TEXT_SIZE_PX, PANE_HEADER__AGENT_GROUP_CHIP_GAP_PX, PANE_HEADER__AGENT_GROUP_CHIP_HEIGHT_PX, PANE_HEADER__AGENT_GROUP_CHIP_HORIZONTAL_PADDING_PX, PANE_HEADER__AGENT_GROUP_CHIP_RADIUS_PX, PANE_HEADER__AGENT_GROUP_COUNT_TEXT_SIZE_PX, PANE_HEADER__AGENT_GROUP_MARK_SIZE_PX, PANE_HEADER__AGENT_GROUP_OVERFLOW_MARGIN_PX, PANE_HEADER__AGENT_GROUP_OVERFLOW_TEXT_SIZE_PX, PANE_HEADER__AGENT_GROUP_POPUP_WIDTH_PX, PANE_HEADER__AGENT_GROUP_ROW_GAP_PX, PANE_HEADER__AGENT_GROUP_ROW_HEIGHT_PX, PANE_HEADER__AGENT_GROUP_ROW_LEFT_PADDING_PX, PANE_HEADER__AGENT_GROUP_ROW_RIGHT_PADDING_PX, PANE_HEADER__AGENT_GROUP_ROW_TEXT_SIZE_PX, PANE_HEADER__AGENT_GROUP_SECTION_BOTTOM_PADDING_PX, PANE_HEADER__AGENT_GROUP_SECTION_GAP_PX, PANE_HEADER__AGENT_GROUP_SECTION_LABEL_TEXT_SIZE_PX, PANE_HEADER__AGENT_GROUP_SECTION_TOP_PADDING_PX, PANE_HEADER__AGENT_GROUP_SLOT_OVERLAP_PX, PANE_HEADER__AGENT_GROUP_SLOT_SIZE_PX, PANE_HEADER__AGENT_GROUP_STACK_GAP_PX, PANE_HEADER__AGENT_GROUP_STACK_VISIBLE_COUNT, PANE_HEADER__BORDER_WIDTH_PX, PANE_HEADER__BREADCRUMB_TEXT_SIZE_PX, PANE_HEADER__CLOSE_BUTTON_GLYPH_SIZE_PX, PANE_HEADER__CLOSE_BUTTON_RADIUS_PX, PANE_HEADER__CLOSE_BUTTON_SIZE_PX, PANE_HEADER__COMMAND_BUTTON_GAP_PX, PANE_HEADER__COMMAND_BUTTON_HEIGHT_PX, PANE_HEADER__COMMAND_BUTTON_HORIZONTAL_PADDING_PX, PANE_HEADER__COMMAND_BUTTON_RADIUS_PX, PANE_HEADER__COMMAND_ICON_TEXT_SIZE_PX, PANE_HEADER__COMMAND_LABEL_TEXT_SIZE_PX, PANE_HEADER__DRAG_START_DISTANCE_PX, PANE_HEADER__DRAG_STILL_TICK_COUNT, PANE_HEADER__GRIP_COLUMN_COUNT, PANE_HEADER__GRIP_DOT_SIZE_PX, PANE_HEADER__GRIP_GAP_PX, PANE_HEADER__GRIP_ROW_COUNT, PANE_HEADER__HEIGHT_PX, PANE_HEADER__HORIZONTAL_PADDING_PX, PANE_HEADER__ICON_SIZE_PX, PANE_HEADER__INACTIVE_OPACITY, PANE_HEADER__MENU_WIDTH_PX, PANE_HEADER__SPLIT_BUTTON_RADIUS_PX, PANE_HEADER__SPLIT_BUTTON_SIZE_PX, PANE_HEADER__TAB_STRIP_HEIGHT_PX, PANE_HEADER__TEXT_SIZE_PX, PANE_HEADER__TITLE_CLOSE_GLYPH_SIZE_PX, PANE_HEADER__TITLE_CLOSE_RADIUS_PX, PANE_HEADER__TITLE_CLOSE_SIZE_PX, PANE_HEADER__TITLE_CONTENT_GAP_PX, PANE_HEADER__TITLE_GAP_PX, PANE_HEADER__TITLE_HEIGHT_PX, PANE_HEADER__TITLE_HORIZONTAL_PADDING_PX, PANE_HEADER__TITLE_MAX_WIDTH_PX, PANE_HEADER__TITLE_RADIUS_PX, PANE_HEADER__TITLE_TEXT_SIZE_PX } from "./pane-header.js";
import { PANE_HEADER__AGENT_GROUP_REFRESH_INTERVAL_MS, PANE_HEADER__DRAG_POLL_INTERVAL_MS } from "./pane-header-policy.js";
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, openOverlay, panes, props, run, setShared, settings, spaces, terminals, theme } from "herdr";

                                                   
const pointerOf = (host) => Reflect.apply(Reflect.get(host, "mouse_position"), host, []);
const GROUP_WORD = {
	blocked: "need you",
	working: "working",
	done: "done",
	idle: "idle"
};
const titleOf = (m) => m.title?.trim() || m.report?.app || m.program?.name || m.address;
const PANE_HEADER_DIR = "mods/orca-pane-header";
const POPUP = "popup";
const BUTTON_ROLE = "button";
const SPLIT_RIGHT_LABEL = "Split terminal right";
const MOUSE = {
	left: "left",
	right: "right"
};
const DIRECTION = {
	right: "right",
	down: "down"
};
const PANE_HEADER_MOD = "orca-pane-header";
const CONTEXT_MENU_MOD = "orca-context-menu";
const DRAG_STATE_KEY = "orca-header.pane-drag";
const ACTION_KEY = "orca-header.action";
const UNSPLIT_TO_TAB = "unsplit-to-tab";
const RUN = {
	focusPane: "pane.focus",
	splitPane: "pane.split",
	closePane: "pane.close",
	closeTab: "tab.close",
	focusAgent: "agent.focus"
};
const PALETTE = {
	header: "#141416",
	focusedBorder: "#ffffff24",
	border: "#ffffff0f",
	titleFocused: "#222226",
	title: "#19191c",
	titleBorder: "#ffffff0d",
	caret: "#8a8a93",
	faint: "#ffffff4d",
	soft: "#ffffffcc",
	ghost: "#ffffff14",
	chip: "#ffffff0a",
	white: "#ffffff",
	muted: "#a1a1aa",
	danger: "#ef4444",
	grip: "#ffffff66",
	agentGroupRowHover: "#4040402e"
};
const paneHeaderIcon = (name) => `${ASSET_DIR}/${name}--orca-pane-header.svg`;
const ICON = {
	workflow: paneHeaderIcon("workflow"),
	close: paneHeaderIcon("x"),
	plus: paneHeaderIcon("plus")
};
const paneProps = () => props() ?? {};
const themeColors = () => {
	const t = theme();
	return {
		blocked: themeColor(t.blocked),
		working: themeColor(t.working),
		done: themeColor(t.done),
		idle: themeColor(t.idle),
		surface: themeColor(t.surface),
		background: themeColor(t.background),
		foreground: themeColor(t.foreground),
		border: themeColor(t.border),
		hover: themeColor(t.hover),
		dim: themeColor(t.dim),
		muted: themeColor(t.muted)
	};
};
const zoomLevel = () => Number(settings().zoom || 1);
function cancelQuietly(timer) {
	try {
		timer.cancel();
	} catch {}
}
function pointerAt(fallback = null) {
	return typeof window !== "undefined" ? pointerOf(window) : fallback;
}
const stripBottom = () => 48 * zoomLevel();
const paneMenu = (pane, terminal) => ({
	mod: CONTEXT_MENU_MOD,
	kind: POPUP,
	width: 240,
	props: {
		tab: "pane",
		target: {
			pane,
			terminal
		}
	}
});
const terminalList = () => terminals();
var Pane = class extends View {
	timers = [];
	hovered = false;
	dragStart = null;
	isDragging = false;
	pollTimer = null;
	lastPos = null;
	still = 0;
	agentGroup = {
		managing: [],
		managedBy: null
	};
	agentGroupSeen = "";
	init(_props, cx) {
		this.hovered = false;
		this.dragStart = null;
		this.isDragging = false;
		this.pollTimer = null;
		this.lastPos = null;
		this.still = 0;
		this.agentGroup = {
			managing: [],
			managedBy: null
		};
		this.agentGroupSeen = "";
		const read = () => {
			this.agentGroup = agentGroupMembershipOf(terminalList(), this.agentGroupAddress());
		};
		read();
		this.agentGroupSeen = agentGroupSignature(this.agentGroup);
		this.timers.push(cx.timer.every(PANE_HEADER__AGENT_GROUP_REFRESH_INTERVAL_MS, (tickCx) => {
			const before = this.agentGroupSeen;
			read();
			this.agentGroupSeen = agentGroupSignature(this.agentGroup);
			if (this.agentGroupSeen !== before) tickCx.notify();
		}));
		if (paneProps().overlay) this.timers.push(cx.timer.every(PANE_HEADER__AGENT_GROUP_REFRESH_INTERVAL_MS, () => {
			const overlay = paneProps().overlay;
			if (this.agentGroupPaneGone() && overlay) closeOverlay(overlay);
		}));
	}
	agentGroupPaneId() {
		return paneProps().pane ?? panes().find((x) => x.focused)?.pane;
	}
	agentGroupAddress() {
		return panes().find((x) => x.pane === this.agentGroupPaneId())?.terminal ?? null;
	}
	agentGroupPaneGone() {
		const p = panes().find((x) => x.pane === this.agentGroupPaneId());
		if (!p) return true;
		return !spaces().find((s) => s.tabs.some((t) => t.id === p.tab))?.tabs.find((t) => t.id === p.tab)?.active;
	}
	me() {
		return panes().find((p) => p.pane === paneProps().pane);
	}
	startPaneDrag(pos, pane, terminal, cx) {
		this.dragStart = {
			x: pos.x,
			y: pos.y,
			pane,
			terminal,
			time: Date.now()
		};
		this.isDragging = false;
		this.still = 0;
		this.lastPos = {
			x: pos.x,
			y: pos.y
		};
		this.stopPollTimer();
		this.pollTimer = cx.timer.every(16, (tickCx) => this.pollPaneDrag(tickCx));
	}
	stopPollTimer() {
		if (!this.pollTimer) return;
		cancelQuietly(this.pollTimer);
		this.pollTimer = null;
	}
	pollPaneDrag(cx) {
		if (!this.dragStart) {
			this.stopPollTimer();
			return;
		}
		const at = pointerAt();
		if (!at) return;
		const dist = Math.hypot(at.x - this.dragStart.x, at.y - this.dragStart.y);
		if (!this.isDragging && dist >= 8) this.isDragging = true;
		if (!this.isDragging) return;
		setShared(DRAG_STATE_KEY, {
			active: true,
			pane: this.dragStart.pane,
			terminal: this.dragStart.terminal,
			x: at.x,
			y: at.y,
			inTabStrip: at.y <= stripBottom()
		});
		const moved = !this.lastPos || this.lastPos.x !== at.x || this.lastPos.y !== at.y;
		this.lastPos = {
			x: at.x,
			y: at.y
		};
		this.still = moved ? 0 : (this.still ?? 0) + 1;
		if (this.still >= 15) this.finishPaneDrag(at, cx);
	}
	finishPaneDrag(at, cx) {
		const drag = this.dragStart;
		this.dragStart = null;
		this.isDragging = false;
		this.still = 0;
		this.lastPos = null;
		this.stopPollTimer();
		setShared(DRAG_STATE_KEY, null);
		if (!drag) return;
		if (at.y <= stripBottom()) {
			setShared(ACTION_KEY, {
				kind: UNSPLIT_TO_TAB,
				terminal: drag.terminal,
				pane: drag.pane,
				dropX: at.x
			});
			cx.notify();
		}
	}
	endPaneDrag(pos, pane, terminal, cx) {
		if (!this.dragStart) return;
		const wasDragging = this.isDragging;
		this.finishPaneDrag(pointerAt(pos), cx);
		if (!wasDragging) openOverlay(paneMenu(pane, terminal));
	}
	openPaneMenu(pane, terminal) {
		run(RUN.focusPane, { pane });
		openOverlay(paneMenu(pane, terminal));
	}
	button(id, label, icon, action, args) {
		return IconButton(id, label, svg(sharedAsset(`${PANE_HEADER_DIR}/${icon}.svg`)).size(12), {
			t: themeColors(),
			size: 24,
			radius: 6,
			tooltip: label,
			color: PALETTE.faint,
			hoverBg: null,
			hoverFg: PALETTE.soft,
			onActivate: (_e, cx) => {
				cx.stop_propagation();
				if (typeof action === "function") action(cx);
				else run(action, args);
			}
		});
	}
	agentGroupChip(pane, t) {
		const groups = agentGroupSections(this.agentGroup);
		const label = groups.map((g) => `${g.members.length} ${GROUP_WORD[g.status]}`).join(", ");
		return h_flex().id(`${PANE_HEADER__SHOW_PANE_AGENT_GROUP_ID_PREFIX}${pane}`).h(22).px(5).gap(4).items_center().flex_none().rounded(4).border_1().border_color(PALETTE.ghost).bg(PALETTE.chip).text_color(PALETTE.muted).hover((s) => s.bg(PALETTE.ghost).text_color(PALETTE.white)).cursor_pointer().tooltip(`Orchestration: ${label}`).role(BUTTON_ROLE).accessibility_label(`Show orchestration: ${label}`).on_click((_e, cx) => {
			cx.stop_propagation();
			openOverlay({
				mod: PANE_HEADER_MOD,
				kind: POPUP,
				width: 300,
				props: { pane }
			});
		}).child(svg(ICON.workflow).size(12).flex_none()).when(this.agentGroup.managing.length > 0, (el) => el.child(div().text_size(11).child(String(this.agentGroup.managing.length)))).children(groups.map((g) => h_flex().gap(2).items_center().flex_none().child(statusMark(g.status, 12, t)).child(this.agentStack(g.members, t))));
	}
	agentStack(members, t) {
		const shown = members.slice(0, 3);
		return h_flex().items_center().flex_none().children(shown.map((m, i) => {
			const mark = agentMark(m, 13, t);
			const slot = div().size(16).rounded_full().flex().items_center().justify_center().bg(t.surface).when(i > 0, (el) => el.ml(-6));
			return mark ? slot.child(mark) : slot;
		})).when(members.length > shown.length, (el) => el.child(div().ml(2).text_size(10).text_color(t.muted).child(`+${members.length - shown.length}`)));
	}
	agentGroupCardHeading(t) {
		return h_flex().h(36).flex_none().px(12).items_center().border_b(1).border_color(t.border).child(div().text_size(12).font_medium().child("Orchestration"));
	}
	agentGroupCard() {
		if (this.agentGroupPaneGone()) {
			const overlay = paneProps().overlay;
			if (overlay) closeOverlay(overlay);
			return div();
		}
		const t = themeColors();
		const agentGroup = this.agentGroup;
		const sections = [["Managing", agentGroup.managing], ["Managed by", agentGroup.managedBy ? [agentGroup.managedBy] : []]].filter(([, rows]) => rows.length > 0);
		return v_flex().id(PANE_AGENT_GROUP__POPUP_ID).w_full().bg(t.surface).text_color(t.foreground).child(this.agentGroupCardHeading(t)).children(sections.map(([title, rows]) => v_flex().pt(12).pb(6).child(h_flex().px(12).pb(6).gap(6).items_center().child(div().text_size(10).font_semibold().text_color(t.muted).child(title.toUpperCase())).child(div().text_size(10).font_semibold().text_color(t.muted).child(String(rows.length)))).children(rows.map((m) => this.agentGroupRow(m, t)))));
	}
	agentGroupRow(m, t) {
		const mark = agentMark(m, 13, t);
		const row = h_flex().id(`${PANE_AGENT_GROUP__MEMBER_ITEM_ID_PREFIX}${m.address}`).h(24).w_full().pl(12).pr(6).gap(4).items_center().cursor_pointer().hover((s) => s.bg(PALETTE.agentGroupRowHover)).role(BUTTON_ROLE).accessibility_label(`${titleOf(m)} - ${m.status}`).on_click((_e, cx) => {
			cx.stop_propagation();
			run(RUN.focusAgent, { terminal: m.address });
			const overlay = paneProps().overlay;
			if (overlay) closeOverlay(overlay);
		}).child(statusMark(m.status, 12, t));
		return (mark ? row.child(mark) : row).child(div().min_w(0).flex_1().truncate().text_size(12).child(titleOf(m)));
	}
	close() {
		for (const timer of [...this.timers, this.pollTimer]) timer?.cancel();
	}
	render(_cx) {
		if (paneProps().overlay) return this.agentGroupCard();
		const p = this.me();
		if (!p) return div();
		const pane = p.pane;
		const tab = spaces().flatMap((s) => s.tabs).find((t) => t.id === p.tab);
		const tabTitle = tab && tab.named ? tab.name : p.title;
		const isFocused = Boolean(p.focused);
		const paneCount = panes().filter((x) => x.tab === p.tab).length;
		return h_flex().id(`${PANE_HEADER__ROOT_ID_PREFIX}${pane}`).size_full().h(32).px(6).items_center().relative().bg(PALETTE.header).border_b(1).border_color(isFocused ? PALETTE.focusedBorder : PALETTE.border).when(!isFocused, (el) => el.opacity(PANE_HEADER__INACTIVE_OPACITY)).text_size(12).font_family("JetBrains Mono").on_hover((hovered, hoverCx) => {
			this.hovered = hovered;
			hoverCx.notify();
		}).on_click(() => run(RUN.focusPane, { pane })).on_mouse_down(MOUSE.right, (_e, downCx) => {
			downCx.stop_propagation();
			this.openPaneMenu(pane, p.terminal);
		}).child(this.titleCluster(p, tabTitle, isFocused, paneCount)).child(this.dragHandle(p, paneCount)).child(this.actionCluster(p, isFocused, paneCount));
	}
	closeButton(p, paneCount, { id, size, radius, glyph }) {
		const label = paneCount > 1 ? "Close pane" : "Close tab";
		return IconButton(id, label, svg(ICON.close).size(glyph), {
			t: themeColors(),
			size,
			radius,
			tooltip: label,
			color: PALETTE.faint,
			hoverBg: PALETTE.ghost,
			hoverFg: PALETTE.danger,
			onActivate: (_e, clickCx) => {
				clickCx.stop_propagation();
				run(paneCount > 1 ? RUN.closePane : RUN.closeTab, paneCount > 1 ? { pane: p.pane } : { id: p.tab });
			}
		});
	}
	titleCloseButton(p, paneCount) {
		return this.closeButton(p, paneCount, {
			id: `${PANE_HEADER__CLOSE_PANE_TITLE_ID_PREFIX}${p.pane}`,
			size: 16,
			radius: 3,
			glyph: 10
		});
	}
	titleCluster(p, tabTitle, isFocused, paneCount) {
		return h_flex().items_center().gap(4).child(h_flex().h(26).px(8).gap(6).items_center().rounded(4).bg(isFocused ? PALETTE.titleFocused : PALETTE.title).border_1().border_color(isFocused ? PALETTE.focusedBorder : PALETTE.titleBorder).cursor_pointer().child(div().text_size(11).text_color(PALETTE.caret).child(">")).child(div().max_w(180).truncate().text_size(12).font_medium().text_color(isFocused ? PALETTE.white : PALETTE.muted).child(tabTitle || "terminal")).child(this.titleCloseButton(p, paneCount))).child(div().id(`${PANE_HEADER__SPLIT_PANE_RIGHT_FROM_TITLE_ID_PREFIX}${p.pane}`).size(24).flex().items_center().justify_center().rounded(4).text_color(PALETTE.faint).hover((s) => s.text_color(PALETTE.soft).bg(PALETTE.ghost)).tooltip(SPLIT_RIGHT_LABEL).role(BUTTON_ROLE).accessibility_label(SPLIT_RIGHT_LABEL).on_click((_e, clickCx) => {
			clickCx.stop_propagation();
			run(RUN.splitPane, {
				direction: DIRECTION.right,
				pane: p.pane
			});
		}).child(svg(ICON.plus).size(12)));
	}
	gripDots() {
		return div().flex().flex_col().gap(3).items_center().children(Array.from({ length: 2 }).map(() => div().flex().gap(3).children(Array.from({ length: 3 }).map(() => div().size(2).rounded_full().bg(PALETTE.grip)))));
	}
	dragHandle(p, paneCount) {
		const pane = p.pane;
		return div().flex_1().h_full().flex().items_center().justify_center().cursor_grab().active((s) => s.cursor_grabbing()).on_mouse_down(MOUSE.left, (e, downCx) => {
			this.startPaneDrag(e.position, pane, p.terminal, downCx);
		}).on_mouse_up(MOUSE.left, (e, upCx) => {
			if (this.isDragging) {
				upCx.stop_propagation();
				this.endPaneDrag(e.position, pane, p.terminal, upCx);
			} else {
				this.dragStart = null;
				this.stopPollTimer();
			}
		}).on_mouse_down(MOUSE.right, (_e, downCx) => {
			downCx.stop_propagation();
			this.openPaneMenu(pane, p.terminal);
		}).when(this.hovered && paneCount > 1, (el) => el.child(this.gripDots()));
	}
	commandButton(p, isFocused) {
		return h_flex().id(`${PANE_HEADER__OPEN_PANE_COMMANDS_ID_PREFIX}${p.pane}`).h(22).px(6).gap(4).items_center().rounded(4).border_1().border_color(PALETTE.ghost).text_color(isFocused ? PALETTE.white : PALETTE.muted).hover((s) => s.bg(PALETTE.ghost).text_color(PALETTE.white)).tooltip("Open pane commands").role(BUTTON_ROLE).accessibility_label("Open pane commands").on_click((_e, clickCx) => {
			clickCx.stop_propagation();
			this.openPaneMenu(p.pane, p.terminal);
		}).child(div().text_size(9).text_color(PALETTE.muted).child("▷")).child(div().text_size(11).font_medium().child("Command"));
	}
	actionCluster(p, isFocused, paneCount) {
		const pane = p.pane;
		return h_flex().items_center().gap(2).when(!isFocused, (el) => el.opacity(PANE_HEADER__ACTION_INACTIVE_OPACITY).hover((s) => s.opacity(1))).when(agentGroupMembers(this.agentGroup).length > 0, (el) => el.child(this.agentGroupChip(pane, themeColors()))).child(this.commandButton(p, isFocused)).child(this.button(`${PANE_HEADER__OPEN_PANE_ACTIONS_BUTTON_ID_PREFIX}${pane}`, "Pane actions", "ellipsis", () => this.openPaneMenu(pane, p.terminal))).child(this.button(`${PANE_HEADER__SPLIT_PANE_RIGHT_ID_PREFIX}${pane}`, SPLIT_RIGHT_LABEL, "square-split-vertical", RUN.splitPane, {
			direction: DIRECTION.right,
			pane
		})).child(this.button(`${PANE_HEADER__SPLIT_PANE_DOWN_ID_PREFIX}${pane}`, "Split terminal down", "split-down", RUN.splitPane, {
			direction: DIRECTION.down,
			pane
		})).child(this.closeButton(p, paneCount, {
			id: `${paneCount > 1 ? PANE_HEADER__CLOSE_PANE_ID_PREFIX : PANE_HEADER__CLOSE_TAB_FROM_PANE_ID_PREFIX}${pane}`,
			size: 24,
			radius: 6,
			glyph: 12
		}));
	}
};
const SHARED_ASSET_PATHS = Object.freeze({
	[`${PANE_HEADER_DIR}/close.svg`]: paneHeaderIcon("close"),
	[`${PANE_HEADER_DIR}/ellipsis.svg`]: paneHeaderIcon("ellipsis"),
	[`${PANE_HEADER_DIR}/plus.svg`]: paneHeaderIcon("plus"),
	[`${PANE_HEADER_DIR}/workflow.svg`]: paneHeaderIcon("workflow"),
	[`${PANE_HEADER_DIR}/x.svg`]: paneHeaderIcon("x")
});
function sharedAsset(path) {
	return SHARED_ASSET_PATHS[path] ?? `${"mods/orca-assets"}/${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { Pane as default };
