import { PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG, PRODUCT_ASSET__AIDER_SVG, PRODUCT_ASSET__CIRCLE_CHECK_SVG, PRODUCT_ASSET__CURSOR_PNG, PRODUCT_ASSET__DROID_SVG, PRODUCT_ASSET__DSH_PNG, PRODUCT_ASSET__GEMINI_PNG, PRODUCT_ASSET__GROK_PNG, PRODUCT_ASSET__HERMES_PNG, PRODUCT_ASSET__KILO_SVG, PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG, PRODUCT_ASSET__MINUS_ORCA_FLOAT_WORKSPACE_SVG, PRODUCT_ASSET__OMP_SVG, PRODUCT_ASSET__PLUS_ORCA_FLOAT_WORKSPACE_SVG, PRODUCT_ASSET__QODER_PNG, PRODUCT_ASSET__TERMINAL_SQUARE_SVG } from "./config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { MOD__ORCA_FLOATING_WORKSPACE_ID, MOD__ORCA_NEW_TAB_MENU_ID } from "./mod-ids.js";
import { FLOAT_WORKSPACE__AGENT_ID_PREFIX, FLOAT_WORKSPACE__HIDE_BUTTON_ID, FLOAT_WORKSPACE__START_AGENT_BUTTON_ID, FLOAT_WORKSPACE__WORKSPACE_LIST_ID } from "./float-workspace-ids.js";
import { AGENT } from "./agent-catalog.js";
import { IconButton } from "./icon-button.js";
import { themeColor } from "./theme-color.js";
import { FLOATING_WORKSPACE__AGENT_ICON_SIZE_PX, FLOATING_WORKSPACE__DEFAULT_HEIGHT_PX, FLOATING_WORKSPACE__DEFAULT_WIDTH_PX, FLOATING_WORKSPACE__EMPTY_HEADING_GAP_PX, FLOATING_WORKSPACE__EMPTY_HEADING_HEIGHT_PX, FLOATING_WORKSPACE__EMPTY_HEADING_ICON_SIZE_PX, FLOATING_WORKSPACE__EMPTY_HEADING_LINE_HEIGHT_PX, FLOATING_WORKSPACE__EMPTY_HEADING_PADDING_X_PX, FLOATING_WORKSPACE__EMPTY_HEADING_RADIUS_PX, FLOATING_WORKSPACE__EMPTY_HEADING_TEXT_SIZE_PX, FLOATING_WORKSPACE__EMPTY_ROW_CHORD_LINE_HEIGHT_PX, FLOATING_WORKSPACE__EMPTY_ROW_CHORD_TEXT_SIZE_PX, FLOATING_WORKSPACE__EMPTY_ROW_GAP_PX, FLOATING_WORKSPACE__EMPTY_ROW_HEIGHT_PX, FLOATING_WORKSPACE__EMPTY_ROW_ICON_OPACITY, FLOATING_WORKSPACE__EMPTY_ROW_ICON_SIZE_PX, FLOATING_WORKSPACE__EMPTY_ROW_LINE_HEIGHT_PX, FLOATING_WORKSPACE__EMPTY_ROW_PADDING_X_PX, FLOATING_WORKSPACE__EMPTY_ROW_RADIUS_PX, FLOATING_WORKSPACE__EMPTY_ROW_TEXT_SIZE_PX, FLOATING_WORKSPACE__EMPTY_STATE_GAP_PX, FLOATING_WORKSPACE__EMPTY_WIDTH_PX, FLOATING_WORKSPACE__HEADER_BORDER_WIDTH_PX, FLOATING_WORKSPACE__HEADER_BUTTON_RADIUS_PX, FLOATING_WORKSPACE__HEADER_BUTTON_SIZE_PX, FLOATING_WORKSPACE__HEADER_CLOSE_TEXT_SIZE_PX, FLOATING_WORKSPACE__HEADER_GAP_PX, FLOATING_WORKSPACE__HEADER_HEIGHT_PX, FLOATING_WORKSPACE__HEADER_ICON_SIZE_PX, FLOATING_WORKSPACE__HEADER_PADDING_X_PX, FLOATING_WORKSPACE__HEADER_SUBTITLE_TEXT_SIZE_PX, FLOATING_WORKSPACE__HEADER_TITLE_TEXT_SIZE_PX, FLOATING_WORKSPACE__HEIGHT_MARGIN_PX, FLOATING_WORKSPACE__IDLE_DOT_SIZE_PX, FLOATING_WORKSPACE__LIST_HEADER_BORDER_WIDTH_PX, FLOATING_WORKSPACE__LIST_HEADER_HEIGHT_PX, FLOATING_WORKSPACE__LIST_HEADER_PADDING_LEFT_PX, FLOATING_WORKSPACE__LIST_HEADER_PADDING_RIGHT_PX, FLOATING_WORKSPACE__LIST_HEADER_TEXT_SIZE_PX, FLOATING_WORKSPACE__MIN_HEIGHT_PX, FLOATING_WORKSPACE__MIN_WIDTH_PX, FLOATING_WORKSPACE__NEW_TAB_MENU_WIDTH_PX, FLOATING_WORKSPACE__ROW_GAP_PX, FLOATING_WORKSPACE__ROW_HEIGHT_PX, FLOATING_WORKSPACE__ROW_LINE_HEIGHT_PX, FLOATING_WORKSPACE__ROW_PADDING_LEFT_PX, FLOATING_WORKSPACE__ROW_PADDING_RIGHT_PX, FLOATING_WORKSPACE__ROW_TEXT_SIZE_PX, FLOATING_WORKSPACE__SPINNER_SIZE_PX, FLOATING_WORKSPACE__SPIN_INTERVAL_MS, FLOATING_WORKSPACE__STATE_DOT_SIZE_PX, FLOATING_WORKSPACE__STATUS_ICON_SIZE_PX, FLOATING_WORKSPACE__WIDTH_MARGIN_PX } from "./floating-workspace-layout.js";
import { FLOATING_WORKSPACE__POLL_INTERVAL_MS } from "./floating-workspace.js";
import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, keys, nextCommand, openOverlay, run, setShared, spaces, theme } from "herdr";

const MOD = MOD__ORCA_FLOATING_WORKSPACE_ID;
const IDLE_ALPHA = "66";
const LIST_BAR_ALPHA = "99";
const ROW_HOVER = "#4040402e";
const COMMAND_TOGGLE = "toggle";
const ACTION_TOGGLE = `${MOD}.toggle`;
const CHORD_ACTION_NEW_TAB = "orca-header.new-tab";
const SHARED_OPEN = `${MOD}.open`;
const SHARED_ATTENTION = `${MOD}.attention`;
const NEW_TAB_MENU_MOD = MOD__ORCA_NEW_TAB_MENU_ID;
const TERMINAL_ICON = PRODUCT_ASSET__TERMINAL_SQUARE_SVG;
const MINIMIZE_ICON = PRODUCT_ASSET__MINUS_ORCA_FLOAT_WORKSPACE_SVG;
const PLUS_ICON = PRODUCT_ASSET__PLUS_ORCA_FLOAT_WORKSPACE_SVG;
const THEME_TINTED_PROGRAM_LOGO = "mono";
const SVG_EXTENSION = ".svg";
const DROID = "droid";
const KILO = "kilo";
const AIDER = "aider";
const OWN_FILL_APPS =                 new Set([
	AGENT.omp,
	DROID,
	KILO
]);
const FLOATING_WORKSPACE_AGENT_LOGO_ICON_PATHS = {
	[AGENT.codex]: THEME_TINTED_PROGRAM_LOGO,
	[AGENT.omp]: PRODUCT_ASSET__OMP_SVG,
	[AGENT.gemini]: PRODUCT_ASSET__GEMINI_PNG,
	[AGENT.cursor]: PRODUCT_ASSET__CURSOR_PNG,
	[AGENT.grok]: PRODUCT_ASSET__GROK_PNG,
	[AGENT.qoder]: PRODUCT_ASSET__QODER_PNG,
	[AGENT.hermes]: PRODUCT_ASSET__HERMES_PNG,
	[AGENT["dsh-tui"]]: PRODUCT_ASSET__DSH_PNG,
	[DROID]: PRODUCT_ASSET__DROID_SVG,
	[KILO]: PRODUCT_ASSET__KILO_SVG,
	[AIDER]: PRODUCT_ASSET__AIDER_SVG
};
const withAlpha = (color, alpha) => `${color}${alpha}`;
function floatTheme(raw) {
	return {
		foreground: themeColor(raw.foreground),
		muted: themeColor(raw.muted),
		border: themeColor(raw.border),
		raised: themeColor(raw.raised),
		hover: themeColor(raw.hover),
		working: themeColor(raw.working),
		blocked: themeColor(raw.blocked),
		done: themeColor(raw.done),
		idle: themeColor(raw.idle),
		background: themeColor(raw.background),
		dim: themeColor(raw.dim)
	};
}
function panelSize({ width, height }) {
	return {
		width: Math.min(920, Math.max(420, width - 48)),
		height: Math.min(560, Math.max(280, height - 96))
	};
}
function chordOf(action) {
	return (keys() ?? []).find((k) => k.action === action)?.keys ?? "";
}
function stateDot(status, t) {
	const box = div().size(10).flex_none().flex().items_center().justify_center();
	if (status === "working") return box.child(svg(PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG).size(6).flex_none().text_color(t.working).spin(FLOATING_WORKSPACE__SPIN_INTERVAL_MS));
	if (status === "blocked") return box.child(svg(PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG).size(10).flex_none().text_color(t.blocked));
	if (status === "done") return box.child(svg(PRODUCT_ASSET__CIRCLE_CHECK_SVG).size(10).flex_none().text_color(t.done));
	return box.child(div().size(6).rounded_full().flex_none().bg(withAlpha(t.idle, IDLE_ALPHA)));
}
function agentLogoIcon(a, t) {
	const program = a.program;
	const app = a.app ?? "";
	const override = FLOATING_WORKSPACE_AGENT_LOGO_ICON_PATHS[app];
	if (override === THEME_TINTED_PROGRAM_LOGO) return program?.icon ? svg(program.icon).size(13).flex_none().text_color(t.muted) : null;
	if (override) return OWN_FILL_APPS.has(app) || !override.endsWith(SVG_EXTENSION) ? image(override).w(13).h(13).flex_none() : svg(override).size(13).flex_none().text_color(t.muted);
	if (!program?.icon) return null;
	return program.tint ? svg(program.icon).size(13).flex_none().text_color(t.muted) : image(program.icon).w(13).h(13).flex_none();
}
const title = (a) => a.title?.trim() || a.app || a.program?.name || "Agent";
function rowLabel(a) {
	return `${title(a)} — ${a.status} — ${a.app || a.program?.name || "agent"}, ${a.space_name || a.space || "space"}, ${a.tab_name || `tab ${a.tab_index}`}`;
}
function emptyStateAction(t, { id, icon, label, a11y, chord, onActivate }) {
	return h_flex().id(id).h(32).w_full().px(12).gap(10).rounded(6).items_center().cursor_pointer().hover((s) => s.bg(t.hover)).role("button").accessibility_label(a11y).on_click(onActivate).child(div().flex_none().opacity(FLOATING_WORKSPACE__EMPTY_ROW_ICON_OPACITY).text_color(t.foreground).child(svg(icon).size(14))).child(div().flex_1().min_w(0).truncate().text_size(14).line_height(`${14}px`).text_color(t.foreground).child(label)).when(Boolean(chord), (el) => el.child(div().flex_none().text_size(10).line_height(`${12}px`).opacity(FLOATING_WORKSPACE__EMPTY_ROW_ICON_OPACITY).text_color(t.foreground).child(chord)));
}
function openNewTerminal(hide, cx) {
	const space = spaces().find((s) => s.active);
	run(HERDR__COMMAND_ID.tabNew, space ? {
		space: space.id,
		...space.folder ? { folder: space.folder } : {}
	} : {});
	hide(cx);
}
function emptyHeading(t) {
	return h_flex().h(32).w_full().px(12).gap(10).rounded(6).items_center().child(div().flex_none().opacity(.9).text_color(t.foreground).child(svg(TERMINAL_ICON).size(14))).child(div().min_w(0).truncate().text_size(14).line_height(`${14}px`).text_color(t.foreground).child("No live agent sessions"));
}
function emptyState(t, chords, hide) {
	return v_flex().size_full().items_center().justify_center().child(v_flex().w(360).items_center().gap(6).child(emptyHeading(t)).child(emptyStateAction(t, {
		id: "orca-float-new",
		icon: TERMINAL_ICON,
		label: "New Terminal",
		a11y: "New terminal",
		chord: chords.newTab,
		onActivate: (_e, cx) => openNewTerminal(hide, cx)
	})).child(emptyStateAction(t, {
		id: "orca-float-minimize",
		icon: MINIMIZE_ICON,
		label: "Minimize",
		a11y: "Minimize floating workspace",
		chord: chords.toggle,
		onActivate: (_e, cx) => hide(cx)
	})));
}
function headerButton(t) {
	return {
		t,
		size: 24,
		radius: 6,
		border: t.border,
		bg: t.raised,
		color: t.foreground
	};
}
function header(t, hide) {
	return h_flex().h(36).flex_none().px(12).gap(6).items_center().border_b(1).border_color(t.border).child(v_flex().flex_1().min_w(0).child(div().truncate().text_size(12).font_semibold().child("Floating Workspace")).child(div().truncate().text_size(11).text_color(t.muted).child("Live agent sessions"))).child(IconButton(FLOAT_WORKSPACE__START_AGENT_BUTTON_ID, "Start an agent", svg(PLUS_ICON).size(14).flex_none(), {
		...headerButton(t),
		onActivate: () => openOverlay({
			mod: NEW_TAB_MENU_MOD,
			kind: "popup",
			frame: "none",
			width: 288
		})
	})).child(IconButton(FLOAT_WORKSPACE__HIDE_BUTTON_ID, "Hide floating workspace", "×", {
		...headerButton(t),
		textSize: 14,
		onActivate: (_e, cx) => hide(cx)
	}));
}
function agentListHeader(count, t) {
	return h_flex().h(32).flex_none().items_center().pl(12).pr(6).border_b(1).border_color(t.border).bg(withAlpha(t.raised, LIST_BAR_ALPHA)).child(div().flex_1().min_w(0).truncate().text_size(12).font_semibold().child(`${count} agent${count === 1 ? "" : "s"}`));
}
var FloatingWorkspace = class extends View {
	timers = [];
	closed = false;
	open = false;
	published = {
		open: null,
		attention: null
	};
	seen = "";
	init(_props, cx) {
		this.closed = false;
		cx.spawn(async (taskCx) => {
			while (!this.closed) {
				const cmd = await nextCommand();
				if (this.closed) return;
				if (cmd === COMMAND_TOGGLE) this.setOpen(!this.open, taskCx);
				taskCx.notify();
			}
		});
		this.timers.push(cx.timer.every(FLOATING_WORKSPACE__POLL_INTERVAL_MS, (tickCx) => {
			if (this.closed) return;
			this.publish();
			const now = agents().map((a) => `${a.address}:${a.status}`).join(",");
			if (now === this.seen) return;
			this.seen = now;
			tickCx.notify();
		}));
	}
	close() {
		this.closed = true;
		for (const timer of this.timers) timer.cancel();
		this.timers = [];
	}
	setOpen(open, cx) {
		if (this.open === open) return;
		this.open = open;
		this.publish();
		cx?.notify();
	}
	publish() {
		const attention = agents().some((a) => a.status === "blocked");
		if (this.published.open === this.open && this.published.attention === attention) return;
		this.published = {
			open: this.open,
			attention
		};
		setShared(SHARED_OPEN, this.open);
		setShared(SHARED_ATTENTION, attention);
	}
	row(a, t) {
		const logoIcon = agentLogoIcon(a, t);
		return h_flex().id(`${FLOAT_WORKSPACE__AGENT_ID_PREFIX}${a.address}`).h(24).w_full().min_w(0).flex_none().pl(12).pr(6).gap(4).items_center().text_size(11).line_height(`${11}px`).text_color(t.muted).cursor_pointer().hover((s) => s.bg(ROW_HOVER)).role("button").accessibility_label(rowLabel(a)).on_click(() => run(HERDR__COMMAND_ID.agentFocus, { terminal: a.address })).child(stateDot(a.status, t)).when(logoIcon !== null, (el) => logoIcon ? el.child(logoIcon) : el).child(div().min_w(0).flex_1().truncate().child(title(a)));
	}
	render() {
		if (!this.open) return div();
		const t = floatTheme(theme());
		const list = agents();
		const { width, height } = panelSize(window.viewport_size());
		const hide = (cx) => this.setOpen(false, cx);
		const chords = {
			newTab: chordOf(CHORD_ACTION_NEW_TAB),
			toggle: chordOf(ACTION_TOGGLE)
		};
		return v_flex().id(MOD).w(width).h(height).min_h(0).overflow_hidden().text_color(t.foreground).child(header(t, hide)).child(v_flex().flex_1().min_h(0).when(list.length > 0, (el) => el.child(agentListHeader(list.length, t)).child(v_flex().id(FLOAT_WORKSPACE__WORKSPACE_LIST_ID).flex_1().min_h(0).overflow_y_scrollbar().children(list.map((a) => this.row(a, t))))).when(list.length === 0, (el) => el.child(emptyState(t, chords, hide))));
	}
};

export { FloatingWorkspace as default };
