import { View, div, image, svg } from "gpui-kit";
import { Button, h_flex, v_flex } from "gpui-base";
import { closeOverlay, openOverlay, panes, props, run, setShared, settings, spaces, terminals, theme } from "herdr";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/mod-ids.ts
const MOD__CONTEXT_MENU_ID = `${APP_PREFIX}-context-menu`;
const MOD__HEADER_ID = `${APP_PREFIX}-header`;
const MOD__PANE_HEADER_ID = `${APP_PREFIX}-pane-header`;

// src/config/definitions/ui-ids/pane-header-ids.ts
const PANE_HEADER__SHOW_PANE_AGENT_GROUP_ID_PREFIX = "pane-header--show-pane-agent-group-";
const PANE_HEADER__ROOT_ID_PREFIX = "pane-header--root-";
const PANE_HEADER__CLOSE_PANE_TITLE_ID_PREFIX = "pane-header--close-pane-title-";
const PANE_HEADER__CLOSE_PANE_ID_PREFIX = "pane-header--close-pane-";
const PANE_HEADER__CLOSE_TAB_FROM_PANE_TITLE_ID_PREFIX = "pane-header--close-tab-from-pane-title-";
const PANE_HEADER__CLOSE_TAB_FROM_PANE_ID_PREFIX = "pane-header--close-tab-from-pane-";
const PANE_HEADER__SPLIT_PANE_RIGHT_ID_PREFIX = "pane-header--split-pane-right-";
const PANE_HEADER__SPLIT_PANE_DOWN_ID_PREFIX = "pane-header--split-pane-down-";
const PANE_HEADER__SPLIT_PANE_RIGHT_FROM_TITLE_ID_PREFIX = "pane-header--split-pane-right-from-title-";
const PANE_HEADER__OPEN_PANE_COMMANDS_ID_PREFIX = "pane-header--open-pane-commands-";
const PANE_HEADER__OPEN_PANE_ACTIONS_BUTTON_ID_PREFIX = "pane-header--open-pane-actions-button-";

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
	const named = outline(corners(box$1(id, {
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
function box$1(id, { size, w, h }) {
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

// src/config/definitions/agent-status.ts
const AGENT_STATUS = {
	blocked: "blocked",
	working: "working",
	done: "done",
	idle: "idle"
};
const AGENT_STATUS_ORDER = [
	AGENT_STATUS.blocked,
	AGENT_STATUS.working,
	AGENT_STATUS.done,
	AGENT_STATUS.idle
];

// src/composables/agent-group/agent-group-membership.ts
const LIVE_STATE = "live";
function agentGroupMembershipOf(all, address) {
	if (!address) return {
		managing: [],
		managedBy: null
	};
	const managing = all.filter((t) => t.parent === address && t.state === LIVE_STATE && t.status);
	const parentAddr = all.find((t) => t.address === address)?.parent ?? null;
	return {
		managing,
		managedBy: parentAddr ? anyAgent(all, parentAddr) : null
	};
}
function anyAgent(all, address) {
	return all.find((t) => t.address === address && t.status) ?? null;
}
function agentGroupMembers(agentGroup) {
	const seen = /* @__PURE__ */ new Set();
	const members = [];
	for (const t of [...agentGroup.managing, ...agentGroup.managedBy ? [agentGroup.managedBy] : []]) {
		if (seen.has(t.address)) continue;
		seen.add(t.address);
		members.push(t);
	}
	return members;
}
function agentGroupSections(agentGroup) {
	const members = agentGroupMembers(agentGroup);
	const byStatus = /* @__PURE__ */ new Map();
	for (const t of members) {
		const status = t.status;
		if (!status) continue;
		const list = byStatus.get(status);
		if (list) list.push(t);
		else byStatus.set(status, [t]);
	}
	const groups = [];
	for (const status of AGENT_STATUS_ORDER) {
		const ms = byStatus.get(status);
		if (ms && ms.length) groups.push({
			status,
			members: ms
		});
	}
	return groups;
}
function agentGroupSignature(agentGroup) {
	return agentGroupMembers(agentGroup).map((t) => `${t.address}:${t.status}`).join(",");
}
const paneAddressOf = (paneList, pane) => paneList.find((candidate) => candidate.pane === pane)?.terminal ?? null;
function paneIsGone(paneList, spaceList, pane) {
	const found = paneList.find((candidate) => candidate.pane === pane);
	if (!found) return true;
	return !spaceList.find((candidate) => candidate.tabs.some((tab) => tab.id === found.tab))?.tabs.find((tab) => tab.id === found.tab)?.active;
}

// src/config/system-settings/pane-header-policy.ts
const PANE_HEADER__AGENT_GROUP_REFRESH_INTERVAL_MS = 1e3;
const PANE_HEADER__DRAG_SHARED_KEY = `${MOD__HEADER_ID}.pane-drag`;
const PANE_HEADER__ACTION_SHARED_KEY = `${MOD__HEADER_ID}.action`;
const PANE_HEADER__UNSPLIT_TO_TAB_ACTION_KIND = "unsplit-to-tab";

// src/config/ui-settings/pane-header.ts
const PANE_HEADER__INACTIVE_OPACITY = .95;
const PANE_HEADER__ACTION_INACTIVE_OPACITY = .6;
const PANE_HEADER__STATUS_ICON_SPINNER_INTERVAL_MS = 1e3;

// src/composables/pane-header/pane-drag.ts
const pointerAt = (defaultPoint = null) => typeof window === "undefined" ? defaultPoint : Reflect.apply(Reflect.get(window, "mouse_position"), window, []);
const tabBarBottom = () => 48 * Number(settings().zoom || 1);
function cancelQuietly(timer) {
	try {
		timer.cancel();
	} catch {}
}
var PaneDrag = class {
	dragStart = null;
	isDragging = false;
	pollTimer = null;
	lastPos = null;
	still = 0;
	reset() {
		this.dragStart = null;
		this.isDragging = false;
		this.pollTimer = null;
		this.lastPos = null;
		this.still = 0;
	}
	start(pos, pane, terminal, cx) {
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
		this.stopPolling();
		this.pollTimer = cx.timer.every(16, (tickCx) => this.poll(tickCx));
	}
	stopPolling() {
		if (!this.pollTimer) return;
		cancelQuietly(this.pollTimer);
		this.pollTimer = null;
	}
	abandon() {
		this.dragStart = null;
		this.stopPolling();
	}
	cancel() {
		this.abandon();
		this.reset();
		setShared(PANE_HEADER__DRAG_SHARED_KEY, null);
	}
	poll(cx) {
		if (!this.dragStart) {
			this.stopPolling();
			return;
		}
		const at = pointerAt();
		if (!at) return;
		const dist = Math.hypot(at.x - this.dragStart.x, at.y - this.dragStart.y);
		if (!this.isDragging && dist >= 8) this.isDragging = true;
		if (!this.isDragging) return;
		setShared(PANE_HEADER__DRAG_SHARED_KEY, {
			active: true,
			pane: this.dragStart.pane,
			terminal: this.dragStart.terminal,
			x: at.x,
			y: at.y,
			inTabBar: at.y <= tabBarBottom()
		});
		const moved = !this.lastPos || this.lastPos.x !== at.x || this.lastPos.y !== at.y;
		this.lastPos = {
			x: at.x,
			y: at.y
		};
		this.still = moved ? 0 : (this.still ?? 0) + 1;
		if (this.still >= 15) this.finish(at, cx);
	}
	finish(at, cx) {
		const drag = this.dragStart;
		this.dragStart = null;
		this.isDragging = false;
		this.still = 0;
		this.lastPos = null;
		this.stopPolling();
		setShared(PANE_HEADER__DRAG_SHARED_KEY, null);
		if (!drag) return;
		if (at.y <= tabBarBottom()) {
			setShared(PANE_HEADER__ACTION_SHARED_KEY, {
				kind: PANE_HEADER__UNSPLIT_TO_TAB_ACTION_KIND,
				terminal: drag.terminal,
				pane: drag.pane,
				dropX: at.x
			});
			cx.notify();
		}
	}
	end(pos, cx) {
		if (!this.dragStart) return false;
		const wasDragging = this.isDragging;
		this.finish(pointerAt(pos) ?? pos, cx);
		return !wasDragging;
	}
};

// src/config/definitions/pane-commands.ts
const PANE__COMMAND_ID = {
	focus: "pane.focus",
	split: "pane.split",
	close: "pane.close",
	closeTab: "tab.close",
	zoom: "pane.zoom",
	swap: "pane.swap"
};

// src/services/panes/pane-actions.ts
const focusPane = (pane) => {
	run(PANE__COMMAND_ID.focus, { pane });
};
const splitPane = (pane, direction) => {
	run(PANE__COMMAND_ID.split, {
		direction,
		pane
	});
};
function closePaneOrTab(pane, tab, paneCount) {
	if (paneCount > 1) run(PANE__COMMAND_ID.close, { pane });
	else run(PANE__COMMAND_ID.closeTab, { id: tab });
}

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

// src/services/agent-sessions/live-agent-discovery.ts
function focusLiveAgent(address) {
	run(HERDR__COMMAND_ID.agentFocus, { terminal: address });
}

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__WORKFLOW_PANE_HEADER_SVG = `mods/${APP_PREFIX}-assets/workflow--pane-header.svg`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_ASSET_PREFIX__PANE_HEADER = `mods/${APP_PREFIX}-pane-header/`;

// src/config/definitions/ui-ids/pane-agent-group-ids.ts
const PANE_AGENT_GROUP__POPUP_ID = "pane-agent-group--popup";
const PANE_AGENT_GROUP__MEMBER_ITEM_ID_PREFIX = "pane-agent-group--member-item-";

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

// src/config/ui-settings/agent-status-colors.ts
const AGENT_STATUS__COLORS = {
	[AGENT_STATUS.blocked]: "#ea580c",
	[AGENT_STATUS.working]: "#eab308",
	[AGENT_STATUS.done]: "#10b981",
	[AGENT_STATUS.idle]: "#73737366"
};

// src/declarative-ui/definitions/pane-header/status.ts
const ASSET_DIR = PRODUCT_ASSET_PREFIX__ASSETS;
const BLOCKED_ICON = `${ASSET_DIR}message-circle-question.svg`;
const WORKING_ICON = `${ASSET_DIR}agent-working-spinner.svg`;
const box = (size) => div().size(size).flex_none().flex().items_center().justify_center();
const dot = (size, inner, color) => box(size).child(div().size(inner).rounded_full().flex_none().bg(color));
function statusIcon(status, size = 12, colors = AGENT_STATUS__COLORS) {
	const c = colors ?? AGENT_STATUS__COLORS;
	if (status === AGENT_STATUS.blocked) return box(size).child(svg(BLOCKED_ICON).size(size).flex_none().text_color(c.blocked));
	if (status === AGENT_STATUS.working) return box(size).child(svg(WORKING_ICON).size(8).flex_none().text_color(c.working).spin(PANE_HEADER__STATUS_ICON_SPINNER_INTERVAL_MS));
	return dot(size, 8, status === AGENT_STATUS.done ? c.done : c.idle);
}
const THEME_TINTED_PROGRAM_LOGO = "mono";
const DROID = "droid";
const KILO = "kilo";
const AIDER = "aider";
const AGENTS_WITH_ORIGINAL_LOGO_COLORS = /* @__PURE__ */ new Set([
	AGENT.omp,
	DROID,
	KILO
]);
const AGENT_LOGO_ICONS = {
	[AGENT.codex]: THEME_TINTED_PROGRAM_LOGO,
	[AGENT.omp]: `${ASSET_DIR}omp.svg`,
	[AGENT.gemini]: `${ASSET_DIR}gemini.png`,
	[AGENT.cursor]: `${ASSET_DIR}cursor.png`,
	[AGENT.grok]: `${ASSET_DIR}grok.png`,
	[AGENT.qoder]: `${ASSET_DIR}qoder.png`,
	[AGENT.hermes]: `${ASSET_DIR}hermes.png`,
	[AGENT["dsh-tui"]]: `${ASSET_DIR}dsh.png`,
	[DROID]: `${ASSET_DIR}droid.svg`,
	[KILO]: `${ASSET_DIR}kilo.svg`,
	[AIDER]: `${ASSET_DIR}aider.svg`
};
const maskLogoIcon = (path, size, theme) => svg(path).size(size).flex_none().text_color(themeColor(theme.muted));
const imageLogoIcon = (path, size) => image(path).w(size).h(size).flex_none();
function catalogLogoIcon(app, icon, size, theme) {
	const catalog = AGENT_LOGO_ICONS[app];
	if (catalog === THEME_TINTED_PROGRAM_LOGO) return icon ? maskLogoIcon(icon, size, theme) : null;
	return AGENTS_WITH_ORIGINAL_LOGO_COLORS.has(app) || !catalog.endsWith(".svg") ? imageLogoIcon(catalog, size) : maskLogoIcon(catalog, size, theme);
}
function agentLogoIcon(term, size = 13, theme) {
	const app = term?.report?.app;
	const icon = term?.program?.icon;
	if (app && AGENT_LOGO_ICONS[app]) return catalogLogoIcon(app, icon, size, theme);
	if (!icon) return null;
	return term?.program?.tint ? maskLogoIcon(icon, size, theme) : imageLogoIcon(icon, size);
}

// src/declarative-ui/definitions/pane-header/agent-group-card.ts
const GROUP_WORD = {
	blocked: "need you",
	working: "working",
	done: "done",
	idle: "idle"
};
const BUTTON_ROLE$1 = "button";
const WORKFLOW_ICON = PRODUCT_ASSET__WORKFLOW_PANE_HEADER_SVG;
const titleOf = (m) => m.title?.trim() || m.report?.app || m.program?.name || m.address;
function agentGroupChip({ pane, agentGroup, t, palette, onOpen }) {
	const groups = agentGroupSections(agentGroup);
	const label = groups.map((g) => `${g.members.length} ${GROUP_WORD[g.status]}`).join(", ");
	return h_flex().id(`${PANE_HEADER__SHOW_PANE_AGENT_GROUP_ID_PREFIX}${pane}`).h(22).px(5).gap(4).items_center().flex_none().rounded(4).border_1().border_color(palette.ghost).bg(palette.chip).text_color(palette.muted).hover((s) => s.bg(palette.ghost).text_color(palette.white)).cursor_pointer().tooltip(`Orchestration: ${label}`).role(BUTTON_ROLE$1).accessibility_label(`Show orchestration: ${label}`).on_click((_e, cx) => {
		cx.stop_propagation();
		onOpen();
	}).child(svg(WORKFLOW_ICON).size(12).flex_none()).when(agentGroup.managing.length > 0, (el) => el.child(div().text_size(11).child(String(agentGroup.managing.length)))).children(groups.map((g) => h_flex().gap(2).items_center().flex_none().child(statusIcon(g.status, 12, t)).child(agentStack(g.members, t))));
}
function agentStack(members, t) {
	const shown = members.slice(0, 3);
	return h_flex().items_center().flex_none().children(shown.map((m, i) => {
		const logoIcon = agentLogoIcon(m, 13, t);
		const slot = div().size(16).rounded_full().flex().items_center().justify_center().bg(t.surface).when(i > 0, (el) => el.ml(-6));
		return logoIcon ? slot.child(logoIcon) : slot;
	})).when(members.length > shown.length, (el) => el.child(div().ml(2).text_size(10).text_color(t.muted).child(`+${members.length - shown.length}`)));
}
function agentGroupCardHeading(t) {
	return h_flex().h(36).flex_none().px(12).items_center().border_b(1).border_color(t.border).child(div().text_size(12).font_medium().child("Orchestration"));
}
function agentGroupCard({ agentGroup, t, palette, onSelectMember }) {
	const sections = [["Managing", agentGroup.managing], ["Managed by", agentGroup.managedBy ? [agentGroup.managedBy] : []]].filter(([, rows]) => rows.length > 0);
	return v_flex().id(PANE_AGENT_GROUP__POPUP_ID).w_full().bg(t.surface).text_color(t.foreground).child(agentGroupCardHeading(t)).children(sections.map(([title, rows]) => v_flex().pt(12).pb(6).child(h_flex().px(12).pb(6).gap(6).items_center().child(div().text_size(10).font_semibold().text_color(t.muted).child(title.toUpperCase())).child(div().text_size(10).font_semibold().text_color(t.muted).child(String(rows.length)))).children(rows.map((m) => agentGroupRow(m, t, palette, onSelectMember)))));
}
function agentGroupRow(m, t, palette, onSelectMember) {
	const logoIcon = agentLogoIcon(m, 13, t);
	const row = h_flex().id(`${PANE_AGENT_GROUP__MEMBER_ITEM_ID_PREFIX}${m.address}`).h(24).w_full().pl(12).pr(6).gap(4).items_center().cursor_pointer().hover((s) => s.bg(palette.rowHover)).role(BUTTON_ROLE$1).accessibility_label(`${titleOf(m)} - ${m.status}`).on_click((_e, cx) => {
		cx.stop_propagation();
		onSelectMember(m.address);
	}).child(statusIcon(m.status, 12, t));
	return (logoIcon ? row.child(logoIcon) : row).child(div().min_w(0).flex_1().truncate().text_size(12).child(titleOf(m)));
}

// src/declarative-ui/definitions/pane-header/native-pane-header.ts
const PANE_HEADER_DIR = PRODUCT_ASSET_PREFIX__PANE_HEADER;
const POPUP = "popup";
const BUTTON_ROLE = "button";
const SPLIT_RIGHT_LABEL = "Split terminal right";
const MOUSE = {
	left: "left",
	right: "right"
};
const PANE_HEADER_MOD = MOD__PANE_HEADER_ID;
const CONTEXT_MENU_MOD = MOD__CONTEXT_MENU_ID;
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
const AGENT_GROUP_PALETTE = {
	ghost: PALETTE.ghost,
	chip: PALETTE.chip,
	muted: PALETTE.muted,
	white: PALETTE.white,
	rowHover: PALETTE.agentGroupRowHover
};
const paneHeaderIcon = (name) => `${ASSET_DIR}${name}--pane-header.svg`;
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
	isHovered = false;
	drag = new PaneDrag();
	agentGroup = {
		managing: [],
		managedBy: null
	};
	agentGroupSeen = "";
	init(_props, cx) {
		this.isHovered = false;
		this.drag.reset();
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
		return paneAddressOf(panes(), this.agentGroupPaneId());
	}
	agentGroupPaneGone() {
		return paneIsGone(panes(), spaces(), this.agentGroupPaneId());
	}
	me() {
		return panes().find((p) => p.pane === paneProps().pane);
	}
	endPaneDrag(pos, pane, terminal, cx) {
		if (this.drag.end(pos, cx)) openOverlay(paneMenu(pane, terminal));
	}
	openPaneMenu(pane, terminal) {
		focusPane(pane);
		openOverlay(paneMenu(pane, terminal));
	}
	button(id, label, icon, action) {
		return IconButton(id, label, svg(sharedAsset(`${PANE_HEADER_DIR}${icon}.svg`)).size(12), {
			t: themeColors(),
			size: 24,
			radius: 6,
			tooltip: label,
			color: PALETTE.faint,
			hoverBg: null,
			hoverFg: PALETTE.soft,
			onActivate: (_e, cx) => {
				cx.stop_propagation();
				action(cx);
			}
		});
	}
	agentGroupChipFor(pane) {
		return agentGroupChip({
			pane,
			agentGroup: this.agentGroup,
			t: themeColors(),
			palette: AGENT_GROUP_PALETTE,
			onOpen: () => openOverlay({
				mod: PANE_HEADER_MOD,
				kind: POPUP,
				width: 300,
				props: { pane }
			})
		});
	}
	agentGroupOverlay() {
		if (this.agentGroupPaneGone()) {
			const overlay = paneProps().overlay;
			if (overlay) closeOverlay(overlay);
			return div();
		}
		return agentGroupCard({
			agentGroup: this.agentGroup,
			t: themeColors(),
			palette: AGENT_GROUP_PALETTE,
			onSelectMember: (address) => {
				focusLiveAgent(address);
				const overlay = paneProps().overlay;
				if (overlay) closeOverlay(overlay);
			}
		});
	}
	close() {
		for (const timer of this.timers) timer.cancel();
		this.drag.cancel();
	}
	render(_cx) {
		if (paneProps().overlay) return this.agentGroupOverlay();
		const p = this.me();
		if (!p) return div();
		const pane = p.pane;
		const tab = spaces().flatMap((s) => s.tabs).find((t) => t.id === p.tab);
		const tabTitle = tab && tab.named ? tab.name : p.title;
		const isFocused = Boolean(p.focused);
		const paneCount = panes().filter((x) => x.tab === p.tab).length;
		return h_flex().id(`${PANE_HEADER__ROOT_ID_PREFIX}${pane}`).size_full().h(32).px(6).items_center().relative().bg(PALETTE.header).border_b(1).border_color(isFocused ? PALETTE.focusedBorder : PALETTE.border).when(!isFocused, (el) => el.opacity(PANE_HEADER__INACTIVE_OPACITY)).text_size(12).font_family("JetBrains Mono").on_hover((isHovered, hoverCx) => {
			this.isHovered = isHovered;
			hoverCx.notify();
		}).on_click(() => focusPane(pane)).on_mouse_down(MOUSE.right, (_e, downCx) => {
			downCx.stop_propagation();
			this.openPaneMenu(pane, p.terminal);
		}).child(this.titleCluster(p, tabTitle, isFocused, paneCount)).child(this.dragHandle(p, paneCount)).child(this.actionCluster(p, isFocused, paneCount));
	}
	closeButton(p, paneCount, { id, size, radius, icon }) {
		const label = paneCount > 1 ? "Close pane" : "Close tab";
		return IconButton(id, label, svg(ICON.close).size(icon), {
			t: themeColors(),
			size,
			radius,
			tooltip: label,
			color: PALETTE.faint,
			hoverBg: PALETTE.ghost,
			hoverFg: PALETTE.danger,
			onActivate: (_e, clickCx) => {
				clickCx.stop_propagation();
				closePaneOrTab(p.pane, p.tab, paneCount);
			}
		});
	}
	titleCloseButton(p, paneCount) {
		return this.closeButton(p, paneCount, {
			id: `${paneCount > 1 ? PANE_HEADER__CLOSE_PANE_TITLE_ID_PREFIX : PANE_HEADER__CLOSE_TAB_FROM_PANE_TITLE_ID_PREFIX}${p.pane}`,
			size: 16,
			radius: 3,
			icon: 10
		});
	}
	titleCluster(p, tabTitle, isFocused, paneCount) {
		return h_flex().items_center().gap(4).child(h_flex().h(26).px(8).gap(6).items_center().rounded(4).bg(isFocused ? PALETTE.titleFocused : PALETTE.title).border_1().border_color(isFocused ? PALETTE.focusedBorder : PALETTE.titleBorder).cursor_pointer().child(div().text_size(11).text_color(PALETTE.caret).child(">")).child(div().max_w(180).truncate().text_size(12).font_medium().text_color(isFocused ? PALETTE.white : PALETTE.muted).child(tabTitle || "terminal")).child(this.titleCloseButton(p, paneCount))).child(div().id(`${PANE_HEADER__SPLIT_PANE_RIGHT_FROM_TITLE_ID_PREFIX}${p.pane}`).size(24).flex().items_center().justify_center().rounded(4).text_color(PALETTE.faint).hover((s) => s.text_color(PALETTE.soft).bg(PALETTE.ghost)).tooltip(SPLIT_RIGHT_LABEL).role(BUTTON_ROLE).accessibility_label(SPLIT_RIGHT_LABEL).on_click((_e, clickCx) => {
			clickCx.stop_propagation();
			splitPane(p.pane, "right");
		}).child(svg(ICON.plus).size(12)));
	}
	gripDots() {
		return div().flex().flex_col().gap(3).items_center().children(Array.from({ length: 2 }).map(() => div().flex().gap(3).children(Array.from({ length: 3 }).map(() => div().size(2).rounded_full().bg(PALETTE.grip)))));
	}
	dragHandle(p, paneCount) {
		const pane = p.pane;
		return div().flex_1().h_full().flex().items_center().justify_center().cursor_grab().active((s) => s.cursor_grabbing()).on_mouse_down(MOUSE.left, (e, downCx) => {
			this.drag.start(e.position, pane, p.terminal, downCx);
		}).on_mouse_up(MOUSE.left, (e, upCx) => {
			if (this.drag.isDragging) {
				upCx.stop_propagation();
				this.endPaneDrag(e.position, pane, p.terminal, upCx);
			} else this.drag.abandon();
		}).on_mouse_down(MOUSE.right, (_e, downCx) => {
			downCx.stop_propagation();
			this.openPaneMenu(pane, p.terminal);
		}).when(this.isHovered && paneCount > 1, (el) => el.child(this.gripDots()));
	}
	commandButton(p, isFocused) {
		return h_flex().id(`${PANE_HEADER__OPEN_PANE_COMMANDS_ID_PREFIX}${p.pane}`).h(22).px(6).gap(4).items_center().rounded(4).border_1().border_color(PALETTE.ghost).text_color(isFocused ? PALETTE.white : PALETTE.muted).hover((s) => s.bg(PALETTE.ghost).text_color(PALETTE.white)).tooltip("Open pane commands").role(BUTTON_ROLE).accessibility_label("Open pane commands").on_click((_e, clickCx) => {
			clickCx.stop_propagation();
			this.openPaneMenu(p.pane, p.terminal);
		}).child(div().text_size(9).text_color(PALETTE.muted).child("▷")).child(div().text_size(11).font_medium().child("Command"));
	}
	actionCluster(p, isFocused, paneCount) {
		const pane = p.pane;
		return h_flex().items_center().gap(2).when(!isFocused, (el) => el.opacity(PANE_HEADER__ACTION_INACTIVE_OPACITY).hover((s) => s.opacity(1))).when(agentGroupMembers(this.agentGroup).length > 0, (el) => el.child(this.agentGroupChipFor(pane))).child(this.commandButton(p, isFocused)).child(this.button(`${PANE_HEADER__OPEN_PANE_ACTIONS_BUTTON_ID_PREFIX}${pane}`, "Pane actions", "ellipsis", () => this.openPaneMenu(pane, p.terminal))).child(this.button(`${PANE_HEADER__SPLIT_PANE_RIGHT_ID_PREFIX}${pane}`, SPLIT_RIGHT_LABEL, "square-split-vertical", () => splitPane(pane, "right"))).child(this.button(`${PANE_HEADER__SPLIT_PANE_DOWN_ID_PREFIX}${pane}`, "Split terminal down", "split-down", () => splitPane(pane, "down"))).child(this.closeButton(p, paneCount, {
			id: `${paneCount > 1 ? PANE_HEADER__CLOSE_PANE_ID_PREFIX : PANE_HEADER__CLOSE_TAB_FROM_PANE_ID_PREFIX}${pane}`,
			size: 24,
			radius: 6,
			icon: 12
		}));
	}
};
const SHARED_ASSET_PATHS = Object.freeze({
	[`${PANE_HEADER_DIR}close.svg`]: paneHeaderIcon("close"),
	[`${PANE_HEADER_DIR}ellipsis.svg`]: paneHeaderIcon("ellipsis"),
	[`${PANE_HEADER_DIR}plus.svg`]: paneHeaderIcon("plus"),
	[`${PANE_HEADER_DIR}workflow.svg`]: paneHeaderIcon("workflow"),
	[`${PANE_HEADER_DIR}x.svg`]: paneHeaderIcon("x")
});
function sharedAsset(path) {
	return SHARED_ASSET_PATHS[path] ?? `${ASSET_DIR}${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { Pane as default };