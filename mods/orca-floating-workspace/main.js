import { View, div, image, svg } from "gpui-kit";
import { Button, h_flex, v_flex } from "gpui-base";
import { agents, keys, nextCommand, openOverlay, run, setShared, spaces, theme } from "herdr";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__AGENT_WORKING_SPINNER_SVG = `mods/${APP_PREFIX}-assets/agent-working-spinner.svg`;
const PRODUCT_ASSET__AIDER_SVG = `mods/${APP_PREFIX}-assets/aider.svg`;
const PRODUCT_ASSET__CIRCLE_CHECK_SVG = `mods/${APP_PREFIX}-assets/circle-check.svg`;
const PRODUCT_ASSET__CURSOR_PNG = `mods/${APP_PREFIX}-assets/cursor.png`;
const PRODUCT_ASSET__DROID_SVG = `mods/${APP_PREFIX}-assets/droid.svg`;
const PRODUCT_ASSET__DSH_PNG = `mods/${APP_PREFIX}-assets/dsh.png`;
const PRODUCT_ASSET__GEMINI_PNG = `mods/${APP_PREFIX}-assets/gemini.png`;
const PRODUCT_ASSET__GROK_PNG = `mods/${APP_PREFIX}-assets/grok.png`;
const PRODUCT_ASSET__HERMES_PNG = `mods/${APP_PREFIX}-assets/hermes.png`;
const PRODUCT_ASSET__KILO_SVG = `mods/${APP_PREFIX}-assets/kilo.svg`;
const PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG = `mods/${APP_PREFIX}-assets/message-circle-question.svg`;
const PRODUCT_ASSET__MINUS_FLOAT_WORKSPACE_SVG = `mods/${APP_PREFIX}-assets/minus--float-workspace.svg`;
const PRODUCT_ASSET__OMP_SVG = `mods/${APP_PREFIX}-assets/omp.svg`;
const PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG = `mods/${APP_PREFIX}-assets/plus--float-workspace.svg`;
const PRODUCT_ASSET__QODER_PNG = `mods/${APP_PREFIX}-assets/qoder.png`;
const PRODUCT_ASSET__TERMINAL_SQUARE_SVG = `mods/${APP_PREFIX}-assets/terminal-square.svg`;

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

// src/config/definitions/mod-ids.ts
const MOD__FLOATING_WORKSPACE_ID = `${APP_PREFIX}-floating-workspace`;
const MOD__HEADER_ID = `${APP_PREFIX}-header`;
const MOD__NEW_TAB_MENU_ID = `${APP_PREFIX}-new-tab-menu`;

// src/config/definitions/ui-ids/float-workspace-ids.ts
const FLOAT_WORKSPACE__WORKSPACE_LIST_ID = "float-workspace--workspace-list";
const FLOAT_WORKSPACE__AGENT_ID_PREFIX = "float-workspace--agent-";
const FLOAT_WORKSPACE__HIDE_BUTTON_ID = "float-workspace--hide-button";
const FLOAT_WORKSPACE__START_AGENT_BUTTON_ID = "float-workspace--start-agent-button";

// src/config/definitions/agent-catalog.ts
const AGENT_DEFINITIONS = {
	claude: {
		launchOptions: true,
		label: "Claude Code",
		defaultRun: ["claude"],
		homepage: "https://code.claude.com/docs",
		hostProgram: { run: ["claude", "--dangerously-skip-permissions"] }
	},
	codex: {
		launchOptions: true,
		label: "Codex",
		defaultRun: ["codex", "--no-daemon"],
		homepage: "https://github.com/openai/codex",
		hostProgram: { run: [
			"codex",
			"--no-daemon",
			"-c",
			"disable_paste_burst=true",
			"--dangerously-bypass-approvals-and-sandbox"
		] }
	},
	pi: {
		label: "Pi",
		defaultRun: ["pi"],
		homepage: "https://pi.dev",
		launchOptions: true
	},
	opencode: {
		launchOptions: true,
		label: "OpenCode",
		defaultRun: ["opencode"],
		homepage: "https://opencode.ai/docs/cli/"
	},
	cursor: {
		label: "Cursor",
		defaultRun: ["agent"],
		homepage: "https://cursor.com/cli",
		hostProgram: { run: ["agent", "--yolo"] }
	},
	copilot: {
		label: "GitHub Copilot",
		defaultRun: ["copilot"],
		homepage: "https://docs.github.com/en/copilot/how-tos/set-up/install-copilot-cli",
		hostProgram: { run: ["copilot", "--yolo"] }
	},
	amp: {
		label: "Amp",
		defaultRun: ["amp"],
		homepage: "https://ampcode.com/manual#install",
		hostProgram: { run: ["amp", "--dangerously-allow-all"] }
	},
	gemini: {
		label: "Gemini",
		defaultRun: ["gemini"],
		homepage: "https://github.com/google-gemini/gemini-cli",
		hostProgram: { run: ["gemini", "--yolo"] }
	},
	grok: {
		label: "Grok",
		defaultRun: ["grok"],
		homepage: "https://x.ai/cli",
		hostProgram: { run: [
			"grok",
			"--permission-mode",
			"bypassPermissions"
		] }
	},
	antigravity: {
		label: "Antigravity",
		defaultRun: ["agy"],
		homepage: "https://antigravity.google/docs/cli-overview",
		hostProgram: { run: ["agy", "--dangerously-skip-permissions"] }
	},
	boldcreate: {
		label: "BoldCreate",
		defaultRun: ["boldcreate"],
		homepage: "https://docs.boldcreate.ai/cli/getting-started/installation"
	},
	crush: {
		label: "Crush",
		defaultRun: ["crush"],
		homepage: "https://github.com/charmbracelet/crush",
		hostProgram: { run: ["crush", "--yolo"] }
	},
	"dsh-tui": {
		label: "DSH TUI",
		defaultRun: ["dsh-tui"],
		homepage: "https://github.com/ccch1mneyyy/dsh-TUI#quick-start"
	},
	empryo: {
		label: "Empryo",
		defaultRun: ["empryo"],
		homepage: "https://empryo.com/docs/installation"
	},
	goose: {
		label: "Goose",
		defaultRun: ["goose"],
		homepage: "https://goose-docs.ai/docs/quickstart/"
	},
	hermes: {
		label: "Hermes",
		defaultRun: ["hermes"],
		homepage: "https://hermes-agent.nousresearch.com/docs/",
		hostProgram: { run: ["hermes", "--yolo"] }
	},
	kimi: {
		label: "Kimi Code",
		defaultRun: ["kimi"],
		homepage: "https://www.kimi.com/code/docs/en/kimi-code-cli/getting-started.html",
		hostProgram: { run: ["kimi", "--auto"] }
	},
	kiro: {
		label: "Kiro",
		defaultRun: ["kiro-cli"],
		homepage: "https://kiro.dev/docs/cli/",
		hostProgram: { run: ["kiro-cli", "--trust-all-tools"] }
	},
	omp: {
		label: "OMP",
		defaultRun: ["omp"],
		homepage: "https://omp.sh",
		hostProgram: {
			icon: "icons/omp.svg",
			tint: false,
			run: ["omp"],
			tile: "#1c1d21",
			color: "#ffffff"
		}
	},
	pig: {
		label: "PiG",
		defaultRun: ["pig"],
		homepage: "https://www.pi-in-go.dev/install/"
	},
	qoder: {
		label: "Qoder",
		defaultRun: ["qodercli"],
		homepage: "https://docs.qoder.com/cli/overview",
		hostProgram: { run: ["qodercli", "--dangerously-skip-permissions"] }
	},
	swival: {
		label: "Swival",
		defaultRun: ["swival"],
		homepage: "https://github.com/Swival/swival#quick-start"
	}
};
const AGENT_KEYS = Object.keys(AGENT_DEFINITIONS);
const AGENT = Object.fromEntries(AGENT_KEYS.map((key) => [key, key]));
const AGENT_HANDOFF_SPECS = [
	{
		id: AGENT.claude,
		name: AGENT_DEFINITIONS.claude.label,
		run: AGENT_DEFINITIONS.claude.defaultRun
	},
	{
		id: AGENT.opencode,
		name: AGENT_DEFINITIONS.opencode.label,
		run: AGENT_DEFINITIONS.opencode.defaultRun
	},
	{
		id: AGENT.codex,
		name: AGENT_DEFINITIONS.codex.label,
		run: ["codex"]
	},
	{
		id: AGENT.pi,
		name: AGENT_DEFINITIONS.pi.label,
		run: AGENT_DEFINITIONS.pi.defaultRun
	},
	{
		id: AGENT.gemini,
		name: AGENT_DEFINITIONS.gemini.label,
		run: AGENT_DEFINITIONS.gemini.defaultRun
	},
	{
		id: "agy",
		name: AGENT_DEFINITIONS.antigravity.label,
		run: ["agy"]
	},
	{
		id: AGENT.cursor,
		name: "Cursor Agent",
		run: ["cursor-agent"]
	},
	{
		id: "aider",
		name: "Aider",
		run: ["aider"]
	}
];
const OFFICIAL_AGENT_KEYS = new Set(AGENT_KEYS);

// src/declarative-ui/extensions/theme-color.ts
function themeColor(token) {
	return token;
}

// src/declarative-ui/extensions/icon-button.ts
const FULL_EXTENT = "full";
function IconButton(id, label, icon, options) {
	const { t, active = false, disabled = false, color = themeColor(t.muted), hover = true, hoverBg = themeColor(t.hover), hoverFg = themeColor(t.foreground) } = options;
	const base = frame(id, label, icon, options);
	if (active) return base.bg(themeColor(t.foreground)).text_color(themeColor(t.background));
	if (disabled) return base.text_color(themeColor(t.dim));
	const colored = base.text_color(color);
	if (!hover) return colored;
	return applyHover(colored, hoverBg, hoverFg);
}
function frame(id, label, icon, { size = 24, w = null, h = null, radius = 6, border = null, bg = null, textSize = null, tooltip = null, disabled = false, onActivate }) {
	const named = outline(corners(box(id, {
		size,
		w,
		h
	}).flex_none().flex().items_center().justify_center(), radius), {
		border,
		bg,
		textSize
	}).when(!disabled, (element) => element.cursor_pointer()).role("button").accessibility_label(label);
	return (tooltip ? named.tooltip(tooltip) : named).on_click(onActivate).child(icon);
}
function outline(element, { border, bg, textSize }) {
	let out = element;
	if (border !== null) out = out.border_1().border_color(border);
	if (bg !== null) out = out.bg(bg);
	if (textSize !== null) out = out.text_size(textSize);
	return out;
}
function box(id, { size, w, h }) {
	const element = Button.new(id);
	if (w === null) return element.size(size);
	return h === FULL_EXTENT ? element.w(w).h_full() : element.w(w).h(h);
}
function corners(element, radius) {
	if (radius === FULL_EXTENT) return element.rounded_full();
	return radius === null ? element : element.rounded(radius);
}
function applyHover(element, bg, fg) {
	return element.hover((style) => (bg === null ? style : style.bg(bg)).text_color(fg));
}

// src/config/ui-settings/floating-workspace-layout.ts
const FLOATING_WORKSPACE__SPIN_INTERVAL_MS = 1e3;
const FLOATING_WORKSPACE__EMPTY_ROW_ICON_OPACITY = .9;

// src/config/system-settings/floating-workspace.ts
const FLOATING_WORKSPACE__POLL_INTERVAL_MS = 1e3;

// src/declarative-ui/definitions/floating-workspace/native-floating-workspace.ts
const MOD = MOD__FLOATING_WORKSPACE_ID;
const IDLE_ALPHA = "66";
const LIST_BAR_ALPHA = "99";
const ROW_HOVER = "#4040402e";
const COMMAND_TOGGLE = "toggle";
const ACTION_TOGGLE = `${MOD}.toggle`;
const CHORD_ACTION_NEW_TAB = `${MOD__HEADER_ID}.new-tab`;
const SHARED_OPEN = `${MOD}.open`;
const SHARED_ATTENTION = `${MOD}.attention`;
const NEW_TAB_MENU_MOD = MOD__NEW_TAB_MENU_ID;
const TERMINAL_ICON = PRODUCT_ASSET__TERMINAL_SQUARE_SVG;
const MINIMIZE_ICON = PRODUCT_ASSET__MINUS_FLOAT_WORKSPACE_SVG;
const PLUS_ICON = PRODUCT_ASSET__PLUS_FLOAT_WORKSPACE_SVG;
const THEME_TINTED_PROGRAM_LOGO = "mono";
const SVG_EXTENSION = ".svg";
const DROID = "droid";
const KILO = "kilo";
const AIDER = "aider";
const OWN_FILL_APPS = /* @__PURE__ */ new Set([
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