import { View, div, image, svg } from "gpui-kit";
import { Button, h_flex, v_flex } from "gpui-base";
import { appHome, closeOverlay, layout, nextCommand, openOverlay, panes, props, readTextFile, run, setShared, settings, shared, spaces, terminals, theme, window, writeTextFile } from "herdr";

// src/config/definitions/app.ts
const APP_NAME = "Orca";
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__AIDER_SVG = `mods/${APP_PREFIX}-assets/aider.svg`;
const PRODUCT_ASSET__CHECK_SVG = `mods/${APP_PREFIX}-assets/check.svg`;
const PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG = `mods/${APP_PREFIX}-assets/chevron-left--header.svg`;
const PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG = `mods/${APP_PREFIX}-assets/chevron-right--header.svg`;
const PRODUCT_ASSET__CIRCLE_CHECK_SVG = `mods/${APP_PREFIX}-assets/circle-check.svg`;
const PRODUCT_ASSET__CLOSE_HEADER_SVG = `mods/${APP_PREFIX}-assets/close--header.svg`;
const PRODUCT_ASSET__CODEX_HEADER_SVG = `mods/${APP_PREFIX}-assets/codex--header.svg`;
const PRODUCT_ASSET__CURSOR_PNG = `mods/${APP_PREFIX}-assets/cursor.png`;
const PRODUCT_ASSET__DROID_SVG = `mods/${APP_PREFIX}-assets/droid.svg`;
const PRODUCT_ASSET__DSH_PNG = `mods/${APP_PREFIX}-assets/dsh.png`;
const PRODUCT_ASSET__FREEBUFF_HEADER_PNG = `mods/${APP_PREFIX}-assets/freebuff--header.png`;
const PRODUCT_ASSET__GEMINI_PNG = `mods/${APP_PREFIX}-assets/gemini.png`;
const PRODUCT_ASSET__GIT_BRANCH_HEADER_SVG = `mods/${APP_PREFIX}-assets/git-branch--header.svg`;
const PRODUCT_ASSET__GROK_PNG = `mods/${APP_PREFIX}-assets/grok.png`;
const PRODUCT_ASSET__HERMES_PNG = `mods/${APP_PREFIX}-assets/hermes.png`;
const PRODUCT_ASSET__KILO_SVG = `mods/${APP_PREFIX}-assets/kilo.svg`;
const PRODUCT_ASSET__MESSAGE_CIRCLE_QUESTION_SVG = `mods/${APP_PREFIX}-assets/message-circle-question.svg`;
const PRODUCT_ASSET__MINIMIZE_2_HEADER_SVG = `mods/${APP_PREFIX}-assets/minimize-2--header.svg`;
const PRODUCT_ASSET__OMP_SVG = `mods/${APP_PREFIX}-assets/omp.svg`;
const PRODUCT_ASSET__PANEL_RIGHT_CLOSE_RIGHT_SIDEBAR_HEADER_SVG = `mods/${APP_PREFIX}-assets/panel-right-close--right-sidebar-header.svg`;
const PRODUCT_ASSET__PANEL_RIGHT_OPEN_SVG = `mods/${APP_PREFIX}-assets/panel-right-open.svg`;
const PRODUCT_ASSET__PIN_SVG = `mods/${APP_PREFIX}-assets/pin.svg`;
const PRODUCT_ASSET__PLUS_HEADER_SVG = `mods/${APP_PREFIX}-assets/plus--header.svg`;
const PRODUCT_ASSET__QODER_PNG = `mods/${APP_PREFIX}-assets/qoder.png`;
const PRODUCT_ASSET__SPINNER_SVG = `mods/${APP_PREFIX}-assets/spinner.svg`;
const PRODUCT_ASSET__WIN_CLOSE_SVG = `mods/${APP_PREFIX}-assets/win-close.svg`;
const PRODUCT_ASSET__WIN_MAX_SVG = `mods/${APP_PREFIX}-assets/win-max.svg`;
const PRODUCT_ASSET__WIN_MIN_SVG = `mods/${APP_PREFIX}-assets/win-min.svg`;
const PRODUCT_ASSET__WIN_RESTORE_SVG = `mods/${APP_PREFIX}-assets/win-restore.svg`;
const PRODUCT_ASSET_SOURCE__HEADER__CHEVRON_LEFT_SVG = `mods/${APP_PREFIX}-header/chevron-left.svg`;
const PRODUCT_ASSET_SOURCE__HEADER__CHEVRON_RIGHT_SVG = `mods/${APP_PREFIX}-header/chevron-right.svg`;
const PRODUCT_ASSET_SOURCE__HEADER__CLOSE_SVG = `mods/${APP_PREFIX}-header/close.svg`;
const PRODUCT_ASSET_SOURCE__HEADER__GIT_BRANCH_SVG = `mods/${APP_PREFIX}-header/git-branch.svg`;
const PRODUCT_ASSET_SOURCE__HEADER__MINIMIZE_2_SVG = `mods/${APP_PREFIX}-header/minimize-2.svg`;
const PRODUCT_ASSET_SOURCE__HEADER__PLUS_SVG = `mods/${APP_PREFIX}-header/plus.svg`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_ASSET_PREFIX__HEADER = `mods/${APP_PREFIX}-header/`;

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

// src/config/system-settings/keyboard.ts
const KEYBOARD__ENTER_KEY = "enter";
const KEYBOARD__ESCAPE_KEY = "escape";

// src/config/definitions/ui-ids/header-ids.ts
const HEADER__NEW_TAB_MENU_TRIGGER_ID = "header--new-tab-menu-trigger";
const HEADER__TAB_BAR_LIST_ID = "header--tab-bar-list";
const HEADER__TAB_BAR_VIEWPORT_ID = "header--tab-bar-viewport";
const HEADER__TAB_DRAG_DROP_TARGET_ID_PREFIX = "header--tab-drag-drop-target-";
const HEADER__CLOSE_DIALOG_ID = "header--close-dialog";
const HEADER__UNIFIED_GAP_ID = "header--unified-gap";
const HEADER__LEFT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID = "header--left-sidebar-visibility-toggle-button";
const HEADER__RIGHT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID = "header--right-sidebar-visibility-toggle-button";
const HEADER__TAB_SCROLL_START_BUTTON_ID = "header--tab-scroll-start-button";
const HEADER__TAB_SCROLL_END_BUTTON_ID = "header--tab-scroll-end-button";
const HEADER__PANE_DROP_TAB_BAR_INDICATOR_ID = "header--pane-drop-tab-bar-indicator";
const HEADER__CLOSE_TAB_ID_PREFIX = "header--close-tab-";
const HEADER__CLOSE_TAB_CANCEL_BUTTON_ID = "header--close-tab-cancel-button";
const HEADER__CLOSE_TAB_CONFIRM_BUTTON_ID = "header--close-tab-confirm-button";
const HEADER__TAB_ACTIVE_ID_PREFIX = "header--tab-active-";
const HEADER__TAB_HOVER_ID_PREFIX = "header--tab-hover-";
const HEADER__TAB_ID_PREFIX = "header--tab-";
const HEADER__ACTIVE_TAB_BOTTOM_CURVE_ID_PREFIX = "header--active-tab-bottom-curve-";
const HEADER__TAB_COLLAPSE_BUTTON_ID_PREFIX = "header--tab-collapse-";
const HEADER__TITLEBAR_COLLAPSE_BUTTON_ID_PREFIX = "header--titlebar-collapse-button-";
const HEADER__MINIMIZE_WINDOW_BUTTON_ID = "header--minimize-window-button";
const HEADER__MAXIMIZE_WINDOW_BUTTON_ID = "header--maximize-window-button";
const HEADER__CLOSE_WINDOW_BUTTON_ID = "header--close-window-button";
const HEADER__STICKY_ACTIVE_TAB_ROOT_ID_PREFIX = "header--sticky-active-tab-root-";
const HEADER__STICKY_ACTIVE_TAB_ACTIVE_LAYER_ID_PREFIX = "header--sticky-active-tab-active-layer-";
const HEADER__STICKY_ACTIVE_TAB_HOVER_LAYER_ID_PREFIX = "header--sticky-active-tab-hover-layer-";
const HEADER__STICKY_ACTIVE_TAB_CLOSE_TAB_ID_PREFIX = "header--sticky-active-tab-close-tab-";
const HEADER__STICKY_ACTIVE_TAB_COLLAPSE_PANE_ID_PREFIX = "header--sticky-active-tab-collapse-pane-";
const HEADER__CLOSE_DIALOG_DONT_ASK_AGAIN_CHECKBOX_ID = "header--close-dialog-dont-ask-again-checkbox";
const HEADER__SETTINGS_MINIMIZE_WINDOW_BUTTON_ID = "header--settings-minimize-window-button";
const HEADER__SETTINGS_MAXIMIZE_WINDOW_BUTTON_ID = "header--settings-maximize-window-button";
const HEADER__SETTINGS_CLOSE_WINDOW_BUTTON_ID = "header--settings-close-window-button";

// src/config/definitions/ui-ids/left-sidebar-ids.ts
const LEFT_SIDEBAR__WIDTH_TRANSITION_DRIVER_ID = "left-sidebar--width-transition-driver";

// src/config/definitions/ui-ids/right-sidebar-ids.ts
const RIGHT_SIDEBAR__WIDTH_TRANSITION_DRIVER_ID = "right-sidebar--width-transition-driver";

// src/config/definitions/ui-ids/agent-settings-ids.ts
const AGENT_SETTINGS__EXIT_AGENT_SETTINGS_BUTTON_ID = "agent-settings--exit-agent-settings-button";

// src/config/definitions/layout-ids.ts
const LAYOUT__HEADER_TAB_BAR_ID = "header-tab-bar";
const LAYOUT__LEFT_SIDEBAR_NAVIGATION_ID = "left-sidebar-navigation";
const LAYOUT__MAIN_CONTENT_ID = "main-content";
const LAYOUT__TERMINAL_PAGE_ID = "terminal-page";
const LAYOUT__WELCOME_PAGE_ID = "welcome-page";
const LAYOUT__AGENT_SETTINGS_PAGE_ID = "agent-settings-page";
const LAYOUT__RIGHT_SIDEBAR_ID = "right-sidebar";
const LAYOUT__RIGHT_SIDEBAR_CONTENT_ID = "right-sidebar-content";
const LAYOUT__RIGHT_SIDEBAR_EXPLORER_ID = "right-sidebar-explorer";
const LAYOUT__RIGHT_SIDEBAR_AGENT_SESSIONS_ID = "right-sidebar-agent-sessions";
const LAYOUT__RIGHT_SIDEBAR_ATTACHED_WORKTREES_ID = "right-sidebar-attached-worktrees";
const LAYOUT__RIGHT_SIDEBAR_PR_CHECKS_ID = "right-sidebar-pr-checks";
const LAYOUT__RIGHT_SIDEBAR_SOURCE_CONTROL_ID = "right-sidebar-source-control";
const LAYOUT__RIGHT_SIDEBAR_CHECKS_ID = "right-sidebar-checks";
const LAYOUT__RIGHT_SIDEBAR_PORTS_ID = "right-sidebar-ports";

// src/services/tabs/tab-panes.ts
function selectTabPanes(panes) {
	const selected = /* @__PURE__ */ new Map();
	for (const pane of panes) {
		const current = selected.get(pane.tab);
		if (!current || !current.program?.agent && pane.program?.agent) selected.set(pane.tab, pane);
	}
	return selected;
}

// src/config/system-settings/tab-drag-policy.ts
const TAB_DRAG__EDGE_ZONE_RATIO = .2;

// src/composables/tab-drag/drop-zone.ts
function edgeZone(tabBarBox, point, tabBarHeight) {
	const tabBarBottom = tabBarBox.top + tabBarHeight;
	if (point.y < tabBarBottom) return null;
	const localX = point.x - tabBarBox.left;
	const horizontalEdge = tabBarBox.width * TAB_DRAG__EDGE_ZONE_RATIO;
	if (localX < horizontalEdge) return "left";
	if (localX > tabBarBox.width - horizontalEdge) return "right";
	const bodyHeight = Math.max(0, tabBarBox.height - tabBarHeight);
	if (bodyHeight <= 0) return null;
	const bodyLocalY = point.y - tabBarBottom;
	const verticalEdge = bodyHeight * TAB_DRAG__EDGE_ZONE_RATIO;
	if (bodyLocalY < verticalEdge) return "up";
	if (bodyLocalY > bodyHeight - verticalEdge) return "down";
	const toLeft = localX;
	const toRight = tabBarBox.width - localX;
	const toUp = bodyLocalY;
	const toDown = bodyHeight - bodyLocalY;
	if (Math.min(toLeft, toRight) <= Math.min(toUp, toDown)) return toLeft <= toRight ? "left" : "right";
	return toUp <= toDown ? "up" : "down";
}

// src/config/definitions/mod-ids.ts
const MOD__CONTEXT_MENU_ID = `${APP_PREFIX}-context-menu`;
const MOD__FILES_ID = `${APP_PREFIX}-files`;
const MOD__HEADER_ID = `${APP_PREFIX}-header`;
const MOD__NEW_TAB_MENU_ID = `${APP_PREFIX}-new-tab-menu`;

// src/composables/right-sidebar/right-sidebar-tool-views.ts
const LAYOUT_CHILD_BY_VIEW = {
	files: LAYOUT__RIGHT_SIDEBAR_EXPLORER_ID,
	agents: LAYOUT__RIGHT_SIDEBAR_AGENT_SESSIONS_ID,
	workspaces: LAYOUT__RIGHT_SIDEBAR_ATTACHED_WORKTREES_ID,
	"pr-checks-tab": LAYOUT__RIGHT_SIDEBAR_PR_CHECKS_ID,
	changes: LAYOUT__RIGHT_SIDEBAR_SOURCE_CONTROL_ID,
	checks: LAYOUT__RIGHT_SIDEBAR_CHECKS_ID,
	ports: LAYOUT__RIGHT_SIDEBAR_PORTS_ID
};
const VIEW_REVEALS = {
	files: {},
	search: { mod: `${MOD__FILES_ID}.search` },
	changes: {},
	ports: {}
};
function layoutChildForView(view) {
	if (view === "search") return LAYOUT_CHILD_BY_VIEW.files;
	return LAYOUT_CHILD_BY_VIEW[view] ?? null;
}
function viewForLayoutChild(child) {
	if (!child) return null;
	return Object.entries(LAYOUT_CHILD_BY_VIEW).find(([, layoutId]) => layoutId === child)?.[0] ?? null;
}

// src/composables/sidebar-visibility/right-sidebar-restore.ts
function storedRightSidebarTools() {
	try {
		const stored = JSON.parse(localStorage.getItem("panels") ?? "{}");
		return stored && typeof stored === "object" ? stored : {};
	} catch {
		return {};
	}
}
function planRightSidebarRestore(input) {
	const { stored, known, enabled, current, hidden, bodyId, rightSidebarId } = input;
	const remembered = stored ?? null;
	const want = enabled.includes(remembered) ? remembered : null;
	const child = want ? layoutChildForView(want) : null;
	const commands = [];
	if (child) {
		if (want !== current) commands.push([HERDR__COMMAND_ID.layoutSelect, {
			stack: bodyId,
			child
		}]);
		if (hidden) commands.push([HERDR__COMMAND_ID.layoutShow, { id: rightSidebarId }]);
		return {
			pendingWant: want !== current || hidden ? want : void 0,
			commands
		};
	}
	if (known && stored === null && !hidden) {
		commands.push([HERDR__COMMAND_ID.layoutHide, { id: rightSidebarId }]);
		return {
			pendingWant: null,
			commands
		};
	}
	return {
		pendingWant: void 0,
		commands
	};
}

// src/config/definitions/freebuff.ts
const FREEBUFF__APP_ID = "freebuff";
const FREEBUFF__TERMINAL_LABEL = "freebuff";

// src/config/definitions/unofficial-apps.ts
const UNOFFICIAL_APPS = [{
	key: FREEBUFF__APP_ID,
	name: FREEBUFF__TERMINAL_LABEL
}];
const SHELL_COMMAND_FLAG = /^-[a-z]*c[a-z]*$/i;
const MAX_COMMAND_WORDS_INPUT = 4096;
const COMMAND_SEPARATOR = /[\s"'`;|&()<>]/;
function base(word) {
	return String(word ?? "").split(/[\\/]/).pop() ?? "";
}
function commandWords(text, argumentIndex) {
	if (typeof text !== "string") return [];
	const truncated = text.length > MAX_COMMAND_WORDS_INPUT;
	const prefix = text.slice(0, MAX_COMMAND_WORDS_INPUT);
	const words = prefix.split(/[\s"'`;|&()<>]+/).filter(Boolean);
	if (truncated && !COMMAND_SEPARATOR.test(prefix[prefix.length - 1] ?? "") && !COMMAND_SEPARATOR.test(text[MAX_COMMAND_WORDS_INPUT])) words.pop();
	return words.map((word, wordIndex) => ({
		word,
		argumentIndex,
		wordIndex
	}));
}
function commandNextMatches(next, current) {
	return Boolean(next && (current.argumentIndex === next.argumentIndex && current.wordIndex > next.wordIndex || current.argumentIndex === next.argumentIndex + 1));
}
function commandNextExpired(next, current) {
	return Boolean(next && current.argumentIndex > next.argumentIndex + 1);
}
function executableWords(argv) {
	const flat = (Array.isArray(argv) ? argv : []).flatMap((item, argumentIndex) => commandWords(item, argumentIndex));
	if (!flat.length) return [];
	const words = [base(flat[0].word)];
	let commandNext = null;
	for (let i = 0; i < flat.length; i++) {
		const current = flat[i];
		const { word, argumentIndex, wordIndex } = current;
		if (commandNextMatches(commandNext, current)) {
			words.push(base(word));
			commandNext = null;
		}
		if (commandNextExpired(commandNext, current)) commandNext = null;
		if (SHELL_COMMAND_FLAG.test(word)) {
			commandNext = {
				argumentIndex,
				wordIndex
			};
			continue;
		}
		if (![
			"exec",
			"command",
			"env"
		].includes(word)) continue;
		let k = i + 1;
		while (flat[k] && /^[A-Za-z_][A-Za-z0-9_]*=/.test(flat[k].word)) k++;
		if (flat[k]) words.push(base(flat[k].word));
	}
	return words;
}
function matchUnofficialApp(argv, apps = UNOFFICIAL_APPS) {
	const words = executableWords(argv);
	return apps.find((a) => words.some((w) => w === a.key)) ?? null;
}
function unofficialByTerminal(list, apps = UNOFFICIAL_APPS) {
	const byTerminal = /* @__PURE__ */ new Map();
	for (const term of list ?? []) {
		const app = matchUnofficialApp(term?.argv, apps);
		if (app) byTerminal.set(term.address, app);
	}
	return byTerminal;
}

// src/services/tabs/tab-title.ts
const LEADING_AGENT_TITLE_DECORATION_RE = /^(?:[✳✦⏲◇✋▲⠀-⣿◐-◓]+|[.*]\s)\s*/;
function stripLeadingAgentTitleDecoration(title) {
	const stripped = String(title ?? "").replace(LEADING_AGENT_TITLE_DECORATION_RE, "").trimStart();
	return stripped.length > 0 ? stripped : title;
}

// src/services/tabs/tab-label.ts
function paneForLabel(tabId) {
	return (panes() ?? []).find((p) => p.tab === tabId && p.program?.agent) ?? (panes() ?? []).find((p) => p.tab === tabId);
}
function derivedTabName(raw, pane, unofficial) {
	return unofficial?.name || pane?.title || pane?.program?.name || raw || "Terminal";
}
function tabLabel(tab, pane, unofficial) {
	const raw = tab.name ?? "Terminal";
	const name = tab.named ? raw : derivedTabName(raw, pane, unofficial);
	return pane?.program?.agent ? stripLeadingAgentTitleDecoration(name) : name;
}
function unofficialAppOf(pane, byTerminal) {
	if (!pane) return null;
	const direct = UNOFFICIAL_APPS.find((a) => a.key === pane.app);
	if (direct) return direct;
	if (pane.program?.agent) return null;
	return (byTerminal ?? unofficialByTerminal(terminals() ?? [])).get(pane.terminal) ?? null;
}

// src/composables/tab-drag/tab-reorder.ts
function insertionSide(event, defaultWidth) {
	const width = event.bounds?.width ?? defaultWidth;
	return (event.local_position?.x ?? width / 2) < width / 2 ? "left" : "right";
}
function reorderedTabPosition(from, over, side) {
	if (from === over) return null;
	const rawInsertIndex = over + (side === "right" ? 1 : 0);
	const nextIndex = from < rawInsertIndex ? rawInsertIndex - 1 : rawInsertIndex;
	return from === nextIndex ? null : nextIndex + 1;
}

// src/services/tabs/new-tab.ts
function newTabArgs(space) {
	if (!space?.id) return {};
	return {
		space: space.id,
		...space.folder ? { folder: space.folder } : {}
	};
}
function openNewTabInActiveSpace() {
	run(HERDR__COMMAND_ID.tabNew, newTabArgs(spaces().find((space) => space.active)));
}

// src/composables/header-commands/header-commands.ts
function listenForHeaderCommands(cx, handlers) {
	let active = true;
	cx.spawn(async (taskCx) => {
		while (active) {
			const command = await nextCommand();
			if (!active) return;
			if (command === "new-tab") {
				openNewTabInActiveSpace();
				continue;
			}
			if (command === "agent-settings") {
				handlers.toggleAgentSettings(taskCx);
				continue;
			}
			if (command === "toggle-sidebar") handlers.requestSidebarToggle();
			if (command === "toggle-panel") handlers.requestRightSidebarToggle();
			if (command === "toggle-sidebar" || command === "toggle-panel") taskCx.notify();
		}
	});
	return () => {
		active = false;
	};
}

// src/config/ui-settings/header/tab-bar.ts
const TAB_BAR__RIGHT_SIDEBAR_RESTORE_TIMEOUT_MS = 1e3;
const TAB_BAR__DRAGGING_TAB_OPACITY = .8;
const TAB_BAR__INACTIVE_TAB_IDENTITY_OPACITY = .7;
const TAB_BAR__STEPPED_MOTION_DISTANCE_WEIGHT = .5;
const TAB_BAR__SCROLL_FRACTION = .75;

// src/composables/sidebar-visibility/sidebar-motion.ts
function sidebarEase(t) {
	return t * t * (3 - 2 * t);
}

// src/composables/sidebar-visibility/sidebar-plan.ts
const layoutSidebarEase = (() => {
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
function sidebarMotionMs(distance) {
	return (320 + 120 * distance) * (TAB_BAR__STEPPED_MOTION_DISTANCE_WEIGHT + TAB_BAR__STEPPED_MOTION_DISTANCE_WEIGHT * distance) + 60;
}
function sidebarPlan(controller, node) {
	const hidden = Boolean(node?.hidden);
	const open = controller.openPx > 0 ? controller.openPx : 259;
	if (controller.busy) return {
		open,
		target: controller.goal === 1 ? 0 : 1,
		from: controller.p
	};
	return {
		open,
		target: hidden ? 1 : 0,
		from: hidden ? 0 : Math.min(1, (node?.size?.px ?? open) / open)
	};
}
function settingsFrom(sidebar, restore) {
	return sidebar?.hidden ? 1 : sidebar?.size?.px ?? restore;
}
function settingsStabilized(resize, sidebar, from) {
	if (resize === 0 && sidebar?.hidden) return true;
	return !sidebar?.hidden && from === resize;
}

// src/composables/sidebar-visibility/sidebar-visibility-controller.ts
var SidebarVisibilityController = class {
	id;
	defaultOpen;
	pin;
	after;
	measure;
	busy = false;
	token = 0;
	goal = 0;
	openPx = 0;
	p = 1;
	active = false;
	finishing = false;
	lastPx = void 0;
	samples = null;
	start = 0;
	clockPx = 1;
	holdPx = void 0;
	afterMove = void 0;
	constructor(spec) {
		this.id = spec.id;
		this.defaultOpen = spec.defaultOpen;
		this.pin = spec.pin ?? (() => null);
		this.after = spec.after ?? (() => {});
		this.measure = spec.measure;
	}
	open(node) {
		const px = node?.size?.px;
		if (!this.busy && !this.openPx && px !== void 0 && px >= 120) this.openPx = px;
		return this.openPx || this.defaultOpen;
	}
	toggle(cx, env) {
		const node = env.find(env.layout(), this.id);
		this.move(cx, env, {
			node,
			open: this.open(node),
			target: this.nextGoal(node)
		});
	}
	move(cx, env, { node, open, target, before, after, pin }) {
		const wasHidden = Boolean(node?.hidden);
		const token = ++this.token;
		this.busy = true;
		this.goal = target;
		this.active = false;
		this.finishing = false;
		this.lastPx = void 0;
		this.afterMove = after;
		this.holdPx = pin;
		this.start = Date.now();
		this.samples = env.props()?.[this.measure] ? [] : null;
		cx.spawn(async (taskCx) => {
			await taskCx.sleep(1);
			if (token !== this.token) return;
			if (!await this.prepare(taskCx, env, {
				token,
				target,
				open,
				wasHidden,
				before
			})) return;
			this.active = true;
			this.clockPx = Math.max(1, Math.round(open * target)) / env.zoom();
			taskCx.notify();
			await taskCx.sleep(120);
			if (token !== this.token || !this.busy || this.finishing) return;
			if (this.lastPx === void 0) return this.stepByTimer(taskCx, env, token, target, open);
			await taskCx.sleep(650);
			if (token === this.token && this.busy && !this.finishing) this.size({ width: this.clockPx }, taskCx, env);
		});
	}
	nextGoal(node) {
		if (this.busy) return 1 - (this.goal ?? 0);
		return node?.hidden ? 1 : 0;
	}
	async prepare(cx, env, { token, target, open, wasHidden, before }) {
		const pin = this.holdPx !== void 0 ? this.holdPx : this.pin(open, wasHidden);
		if (pin != null) env.pin(pin);
		before?.();
		if (pin != null) {
			await cx.sleep(80);
			if (token !== this.token) return false;
		}
		if (target > 0 && env.find(env.layout(), this.id)?.hidden) {
			env.run(HERDR__COMMAND_ID.layoutResize, {
				id: this.id,
				px: 1
			});
			await cx.sleep(80);
			if (token !== this.token) return false;
			env.run(HERDR__COMMAND_ID.layoutShow, { id: this.id });
			await cx.sleep(50);
			if (token !== this.token) return false;
		}
		return true;
	}
	stepByTimer(cx, env, token, target, open) {
		const to = Math.max(1, Math.round(open * target));
		const current = Math.round(env.find(env.layout(), this.id)?.size?.px ?? to);
		const from = Math.max(1, Math.min(open, current));
		const ticks = Math.max(1, Math.round(500 / 16));
		cx.spawn(async (stepCx) => {
			for (let i = 1; i <= ticks; i++) {
				const k = i / ticks;
				const eased = k * k * (3 - 2 * k);
				const px = i === ticks ? to : from + (to - from) * eased;
				this.size({ width: px / env.zoom() }, stepCx, env);
				if (this.finishing) return;
				await stepCx.sleep(16);
				if (token !== this.token) return;
			}
		});
	}
	size(size, cx, env) {
		if (!this.busy || !this.active || this.finishing) return;
		const open = this.openPx || this.defaultOpen;
		const to = Math.max(1, Math.round(open * (this.goal ?? 0)));
		const width = Math.round(size.width * env.zoom());
		const px = Math.max(1, Math.min(Math.max(open, to), width));
		this.p = px / open;
		this.emitWidth(px, env);
		if ((this.goal ?? 0) > 0 && env.find(env.layout(), this.id)?.hidden) env.run(HERDR__COMMAND_ID.layoutShow, { id: this.id });
		if (px !== to) return;
		this.finishing = true;
		this.finish(cx, env, open);
	}
	emitWidth(px, env) {
		if (px === this.lastPx) return;
		this.lastPx = px;
		if (this.samples) this.samples.push({
			ms: Date.now() - this.start,
			px
		});
		env.run(HERDR__COMMAND_ID.layoutResize, {
			id: this.id,
			px
		});
	}
	finish(cx, env, open) {
		const token = this.token;
		const target = this.goal ?? 0;
		const start = this.start;
		const samples = this.samples;
		cx.spawn(async (finishCx) => {
			await finishCx.sleep(1);
			if (token !== this.token) return;
			if (samples) env.write(`/tmp/${this.id}-native-${start}.json`, JSON.stringify({
				target,
				open,
				samples
			})).catch(() => {});
			if (target === 0) {
				env.run(HERDR__COMMAND_ID.layoutHide, { id: this.id });
				await finishCx.sleep(80);
				if (token !== this.token) return;
			}
			if (target === 0 || target === 1) env.run(HERDR__COMMAND_ID.layoutResize, {
				id: this.id,
				px: open
			});
			this.after(target);
			this.busy = false;
			env.release();
			this.active = false;
			this.lastPx = void 0;
			const afterMove = this.afterMove;
			this.afterMove = void 0;
			afterMove?.();
			finishCx.notify();
		});
	}
	moveStepped(cx, env, plan, onFinish) {
		const token = ++this.token;
		this.busy = true;
		this.goal = plan.target;
		cx.spawn((taskCx) => this.runStepped(taskCx, env, token, plan, onFinish));
	}
	async runStepped(cx, env, token, plan, onFinish) {
		const { open, target } = plan;
		await cx.sleep(1);
		if (token !== this.token) return;
		if (!await this.showWhenHidden(cx, env, token, target)) return;
		const motion = this.steppedMotionOf(env, plan);
		if (!await this.stepThrough(cx, env, token, motion)) return;
		this.writeSteppedSamples(env, motion);
		if (target === 0) {
			env.run(HERDR__COMMAND_ID.layoutHide, { id: this.id });
			await cx.sleep(80);
			if (token !== this.token) return;
			if (onFinish) env.run(HERDR__COMMAND_ID.layoutResize, {
				id: this.id,
				px: open
			});
		}
		if (onFinish) onFinish();
		else {
			env.run(HERDR__COMMAND_ID.layoutResize, {
				id: this.id,
				px: open
			});
			this.after(target);
		}
		this.busy = false;
		this.goal = void 0;
		cx.notify();
	}
	async showWhenHidden(cx, env, token, target) {
		if (target <= 0 || !env.find(env.layout(), this.id)?.hidden) return true;
		env.run(HERDR__COMMAND_ID.layoutResize, {
			id: this.id,
			px: 1
		});
		await cx.sleep(80);
		if (token !== this.token) return false;
		env.run(HERDR__COMMAND_ID.layoutShow, { id: this.id });
		await cx.sleep(50);
		return token === this.token;
	}
	steppedMotionOf(env, plan) {
		const props = env.props();
		return {
			...plan,
			dur: sidebarMotionMs(Math.abs(plan.target - plan.from)),
			t0: Date.now(),
			kind: props?.motion === "layout" ? "layout" : "smooth",
			samples: props?.[this.measure] ? [] : null
		};
	}
	writeSteppedSamples(env, motion) {
		if (!motion.samples) return;
		env.write(`/tmp/sidebar-motion-${motion.t0}.json`, JSON.stringify({
			motion: motion.kind,
			open: motion.open,
			target: motion.target,
			dur: motion.dur,
			samples: motion.samples
		})).catch(() => {});
	}
	async stepThrough(cx, env, token, motion) {
		const { open, target, from, dur, t0, kind, samples } = motion;
		const ease = kind === "layout" ? layoutSidebarEase : sidebarEase;
		let lastPx = -1;
		for (;;) {
			const k = Math.min(1, (Date.now() - t0) / dur);
			this.p = from + (target - from) * ease(k);
			const px = Math.max(1, Math.round(open * this.p));
			if (px !== lastPx) {
				lastPx = px;
				if (samples) samples.push({
					ms: Date.now() - t0,
					px
				});
				env.run(HERDR__COMMAND_ID.layoutResize, {
					id: this.id,
					px
				});
				if (target > 0 && env.find(env.layout(), this.id)?.hidden) env.run(HERDR__COMMAND_ID.layoutShow, { id: this.id });
				cx.notify();
			}
			if (k >= 1) return true;
			await cx.sleep(16);
			if (token !== this.token) return false;
		}
	}
};

// src/composables/agent-settings/agent-settings-route.ts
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

// src/config/definitions/header-controls-assets.ts
const HEADER_CONTROLS__SHARED_ASSET_PATHS = Object.freeze({
	[PRODUCT_ASSET_SOURCE__HEADER__CHEVRON_LEFT_SVG]: PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG,
	[PRODUCT_ASSET_SOURCE__HEADER__CHEVRON_RIGHT_SVG]: PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG,
	[PRODUCT_ASSET_SOURCE__HEADER__CLOSE_SVG]: PRODUCT_ASSET__CLOSE_HEADER_SVG,
	[PRODUCT_ASSET_SOURCE__HEADER__GIT_BRANCH_SVG]: PRODUCT_ASSET__GIT_BRANCH_HEADER_SVG,
	[PRODUCT_ASSET_SOURCE__HEADER__MINIMIZE_2_SVG]: PRODUCT_ASSET__MINIMIZE_2_HEADER_SVG,
	[PRODUCT_ASSET_SOURCE__HEADER__PLUS_SVG]: PRODUCT_ASSET__PLUS_HEADER_SVG
});

// src/config/definitions/pane-commands.ts
const PANE__COMMAND_ID = {
	focus: "pane.focus",
	split: "pane.split",
	close: "pane.close",
	closeTab: "tab.close",
	zoom: "pane.zoom",
	swap: "pane.swap"
};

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

// src/composables/tab-bar/header-layout.ts
function layoutTree() {
	return layout();
}
function find(node, id) {
	if (node && node.id === id) return node;
	for (const child of node?.children ?? []) {
		const found = find(child, id);
		if (found) return found;
	}
	return null;
}
function scaledWidth(node, defaultPx, zoom) {
	return node?.hidden ? 0 : (node?.size?.px ?? defaultPx) / zoom;
}
function visibleSize(node, defaultPx) {
	return node?.hidden ? 0 : node?.size?.px ?? defaultPx;
}
function toggleLeft(w, leftPad = 0) {
	if (w.platform && w.platform !== "macos") return 6;
	return (w.fullscreen ? 8 : 75) - leftPad;
}
function zoomOf() {
	return settings()?.zoom || 1;
}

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

// src/declarative-ui/definitions/header/tab-item.ts
function tint(hex, alpha) {
	const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255).toString(16).padStart(2, "0");
	return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${a}` : hex;
}
const handleMouseDown = (_e, cx) => cx.stop_propagation();
const AGENTS_WITH_ORIGINAL_LOGO_COLORS = /* @__PURE__ */ new Set([
	"omp",
	"droid",
	"kilo"
]);
const TAB_AGENT_LOGO_ICON_PATHS = {
	[AGENT.codex]: PRODUCT_ASSET__CODEX_HEADER_SVG,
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
	freebuff: PRODUCT_ASSET__FREEBUFF_HEADER_PNG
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
			mod: MOD__CONTEXT_MENU_ID,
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
	return (identity ? statused.child(tab.active ? identity : identity.opacity(TAB_BAR__INACTIVE_TAB_IDENTITY_OPACITY)) : statused).when(Boolean(tab.settled), (el) => el.child(svg(PRODUCT_ASSET__PIN_SVG).size(12).flex_none().mr(4).text_color(t.muted))).child(div().flex_1().min_w(0).truncate().child(label)).when(tab.zoomed, (el) => el.child(collapseButton$1(view, t, tab, sticky))).when(!tab.settled, (el) => el.child(closeButton(view, t, tab, sticky)));
}
function collapseButton$1(view, t, tab, sticky) {
	return IconButton(`${sticky ? HEADER__STICKY_ACTIVE_TAB_COLLAPSE_PANE_ID_PREFIX : HEADER__TAB_COLLAPSE_BUTTON_ID_PREFIX}${tab.id}`, "Collapse pane", svg(PRODUCT_ASSET__MINIMIZE_2_HEADER_SVG).size(12), {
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
	}).child(svg(PRODUCT_ASSET__CLOSE_HEADER_SVG).size(12));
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

// src/declarative-ui/definitions/header/header-controls.ts
function sharedAsset(path) {
	return HEADER_CONTROLS__SHARED_ASSET_PATHS[path] ?? `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`;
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
	const tabNew = (action) => IconButton(HEADER__NEW_TAB_MENU_TRIGGER_ID, "New tab", svg(PRODUCT_ASSET__PLUS_HEADER_SVG).size(14).flex_none(), {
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
		mod: MOD__NEW_TAB_MENU_ID,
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
	return IconButton(`${HEADER__TITLEBAR_COLLAPSE_BUTTON_ID_PREFIX}${tab.id}`, "Collapse pane", svg(PRODUCT_ASSET__MINIMIZE_2_HEADER_SVG).size(14), {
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
	return IconButton(HEADER__RIGHT_SIDEBAR_VISIBILITY_TOGGLE_BUTTON_ID, rightSidebarLabel, svg(rightSidebarHidden ? PRODUCT_ASSET__PANEL_RIGHT_OPEN_SVG : PRODUCT_ASSET__PANEL_RIGHT_CLOSE_RIGHT_SIDEBAR_HEADER_SVG).size(16), {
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
	return [
		{
			id: HEADER__MINIMIZE_WINDOW_BUTTON_ID,
			label: "Minimize",
			icon: svg(PRODUCT_ASSET__WIN_MIN_SVG).size(10),
			action: () => run(HERDR__COMMAND_ID.windowMinimize),
			close: false
		},
		{
			id: HEADER__MAXIMIZE_WINDOW_BUTTON_ID,
			label: "Maximize",
			icon: svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__HEADER}${w.maximized ? "win-restore" : "win-max"}.svg`)).size(10),
			action: () => run(HERDR__COMMAND_ID.windowMaximize),
			close: false
		},
		{
			id: HEADER__CLOSE_WINDOW_BUTTON_ID,
			label: "Close window",
			icon: svg(PRODUCT_ASSET__WIN_CLOSE_SVG).size(10),
			action: () => run(HERDR__COMMAND_ID.windowClose),
			close: true
		}
	].reduce((row, { id, label, icon, action, close }) => row.child(IconButton(id, label, icon, {
		t,
		w: 46,
		h: "full",
		radius: null,
		tooltip: label,
		hoverBg: close ? "#c42b1c" : tint(t.foreground, .1),
		hoverFg: close ? "#ffffff" : t.foreground,
		onActivate: action
	}).on_mouse_down("left", handleMouseDown)), h_flex().h_full().items_center());
}

// src/services/tabs/close-plan.ts
function closePlan(spaces, tabIds) {
	const closing = new Set(tabIds ?? []);
	if (closing.size === 0) return [];
	const fresh = [];
	const seen = /* @__PURE__ */ new Set();
	for (const space of spaces ?? []) {
		if (!space?.id || seen.has(space.id)) continue;
		const tabs = space.tabs ?? [];
		if (tabs.length === 0 || !tabs.every((t) => closing.has(t.id))) continue;
		seen.add(space.id);
		fresh.push([HERDR__COMMAND_ID.tabNew, {
			space: space.id,
			...space.folder ? { folder: space.folder } : {},
			focus: false
		}]);
	}
	return [...fresh, ...[...closing].map((id) => [PANE__COMMAND_ID.closeTab, { id }])];
}

// src/config/ui-settings/primitives/dialog-button-geometry.ts
const DIALOG_BUTTON__DISABLED_OPACITY = .4;

// src/declarative-ui/native/dialog-button.ts
function DialogButton(id, label, options) {
	const { name = label, tooltip = null, disabled = false, onActivate, icon = null } = options;
	const named = box(id, options).role("button").accessibility_label(name);
	const tipped = tooltip === null ? named : named.tooltip(tooltip);
	const content = icon === null ? label : div().flex().items_center().gap(options.gap ?? 6).child(icon).child(label);
	if (disabled) return tipped.opacity(DIALOG_BUTTON__DISABLED_OPACITY).child(content);
	return hoverable(tipped.cursor_pointer().on_click(onActivate), options).child(content);
}
function box(id, { t, h = 32, py = 0, px = 12, rounded = 6, size = 12, medium = false, bg = null, color = themeColor(t.foreground), border = null }) {
	return boxColor(boxShape(Button.new(id), h, py, px, rounded), {
		size,
		medium,
		bg,
		color,
		border
	});
}
function boxShape(element, h, py, px, rounded) {
	let out = element;
	if (h !== null) out = out.h(h);
	if (py > 0) out = out.py(py);
	out = out.px(px).flex_none().flex().items_center().justify_center();
	return rounded === null ? out : out.rounded(rounded);
}
function boxColor(element, { size, medium, bg, color, border }) {
	let out = element.text_size(size).text_color(color);
	if (medium) out = out.font_medium();
	if (bg !== null) out = out.bg(bg);
	return border === null ? out : out.border_1().border_color(border);
}
function hoverable(element, { hoverBg = null, hoverFg = null, hoverOpacity = null }) {
	if (hoverBg === null && hoverFg === null && hoverOpacity === null) return element;
	return element.hover((style) => hoverStyle(style, hoverBg, hoverFg, hoverOpacity));
}
function hoverStyle(element, bg, fg, opacity) {
	let out = element;
	if (bg !== null) out = out.bg(bg);
	if (fg !== null) out = out.text_color(fg);
	if (opacity !== null) out = out.opacity(opacity);
	return out;
}

// src/declarative-ui/definitions/header/theme.ts
function headerTheme() {
	const raw = theme();
	return {
		surface: themeColor(raw.surface),
		background: themeColor(raw.background),
		foreground: themeColor(raw.foreground),
		muted: themeColor(raw.muted),
		dim: themeColor(raw.dim),
		popover: themeColor(raw.popover),
		border: themeColor(raw.border),
		solid: themeColor(raw.solid),
		solid_foreground: themeColor(raw.solid_foreground),
		input: themeColor(raw.input),
		raised: themeColor(raw.raised),
		hover: themeColor(raw.hover)
	};
}

// src/declarative-ui/definitions/header/close-dialog.ts
function dialogCopy(kind, cfg) {
	if (kind === "agent") return {
		title: "Stop this agent?",
		desc: "Closing this terminal will stop the agent's current work.",
		confirmLabel: "Stop Agent"
	};
	if (kind === "pinned") return {
		title: "Close pinned tab?",
		desc: "This tab is pinned. Are you sure you want to close it?",
		confirmLabel: "Close"
	};
	if (kind !== "bulk") return {
		title: "Stop running command?",
		desc: "Closing this terminal will stop the command running inside it.",
		confirmLabel: "Stop and Close"
	};
	return {
		...bulkCopy(cfg),
		confirmLabel: "Close tabs"
	};
}
function bulkCopy(cfg) {
	const title = bulkTitle(cfg.scope);
	const n = (cfg.tabIds ?? []).length;
	return {
		title,
		desc: `${n} ${n === 1 ? "tab" : "tabs"} will be closed. Pinned tabs will stay open.`
	};
}
function bulkTitle(scope) {
	if (scope === "others") return "Close other tabs?";
	if (scope === "right") return "Close tabs to the right?";
	if (scope === "left") return "Close tabs to the left?";
	return "Close tabs?";
}
function rememberChoice(kind) {
	try {
		if (kind === "pinned") localStorage.setItem("orca.confirmClosePinnedTab", "false");
		else if (kind === "agent" || kind === "command") localStorage.setItem("orca.skipCloseTerminalWithRunningProcessConfirm", "true");
	} catch {}
}
function closeTabs(view, p, cfg, kind) {
	if (view.dontAskAgain) rememberChoice(kind);
	closeOverlay(p.overlay);
	if (cfg.tabId) run(PANE__COMMAND_ID.closeTab, { id: cfg.tabId });
	else if (cfg.tabIds) for (const [command, args] of closePlan(spaces(), cfg.tabIds)) run(command, args);
}
function confirmCheckbox(view, t, isPinned) {
	const checkboxLabel = isPinned ? "Don't ask again for pinned tabs" : "Don't ask again for running terminals";
	return h_flex().id(HEADER__CLOSE_DIALOG_DONT_ASK_AGAIN_CHECKBOX_ID).role("check_box").accessibility_label(checkboxLabel).items_center().gap(8).cursor_pointer().on_click((_e, cx) => {
		view.dontAskAgain = !view.dontAskAgain;
		cx.notify();
	}).child(div().size(16).flex_none().rounded(4).border_1().border_color(view.dontAskAgain ? t.solid : t.input).bg(view.dontAskAgain ? t.solid : "#00000000").flex().items_center().justify_center().when(Boolean(view.dontAskAgain), (checkEl) => checkEl.child(svg(PRODUCT_ASSET__CHECK_SVG).size(12).text_color(t.solid_foreground)))).child(div().text_size(12).text_color(t.muted).child(checkboxLabel));
}
function dialogFooter(t, confirmLabel, cancel, confirm) {
	return h_flex().justify_end().gap(8).child(DialogButton(HEADER__CLOSE_TAB_CANCEL_BUTTON_ID, "Cancel", {
		t,
		medium: true,
		bg: t.raised,
		color: t.foreground,
		border: t.border,
		hoverBg: t.hover,
		onActivate: () => cancel()
	})).child(DialogButton(HEADER__CLOSE_TAB_CONFIRM_BUTTON_ID, confirmLabel, {
		t,
		medium: true,
		bg: "#dc2626",
		color: "#ffffff",
		hoverBg: "#b91c1c",
		onActivate: () => confirm()
	}));
}
function dialogHeader(t, copy, cfg) {
	return v_flex().gap(4).child(div().text_size(14).font_semibold().text_color(t.foreground).child(copy.title)).child(div().text_size(12).text_color(t.muted).child(copy.desc)).when(Boolean(cfg.detail), (el) => el.child(div().text_size(12).text_color(t.muted).child(cfg.detail)));
}
function renderCloseDialog(view, cx) {
	const t = headerTheme();
	const p = props() ?? {};
	const cfg = p.confirmClose ?? {};
	const kind = cfg.kind ?? "command";
	const isAgent = kind === "agent";
	const isPinned = kind === "pinned";
	const isBulk = kind === "bulk";
	if (!view.handle) {
		view.handle = cx.focus_handle();
		view.handle.focus();
	}
	const copy = dialogCopy(kind, cfg);
	const confirm = () => closeTabs(view, p, cfg, kind);
	const cancel = () => {
		closeOverlay(p.overlay);
	};
	return v_flex().id(HEADER__CLOSE_DIALOG_ID).track_focus(view.handle).on_key_down((e, keyCx) => {
		if (e.key === "enter") {
			keyCx.stop_propagation();
			confirm();
		} else if (e.key === "escape") {
			keyCx.stop_propagation();
			cancel();
		}
	}).size_full().p(24).gap(16).rounded(8).bg(t.popover).border_1().border_color(t.border).child(dialogHeader(t, copy, cfg)).when(isAgent, (el) => el.child(div().text_size(12).text_color(t.muted).child("This terminal will not resume automatically. Cancel and put the workspace to sleep to resume it later."))).when(Boolean(cfg.tabLabel), (el) => el.child(div().truncate().text_size(12).font_medium().text_color(t.foreground).child(cfg.tabLabel))).when(!isBulk, (el) => el.child(confirmCheckbox(view, t, isPinned))).child(dialogFooter(t, copy.confirmLabel, cancel, confirm));
}

// src/services/desktop/window-state.ts
function seedWindowState(cx, current, onSeed) {
	let pending = null;
	const seed = (seedCx, tries) => {
		const w = window();
		if (w) {
			onSeed(w, seedCx);
			return;
		}
		if (tries > 0) pending = seedCx.timer.after(50, (retryCx) => seed(retryCx, tries - 1));
	};
	if (!current) pending = cx.timer.after(0, (firstCx) => seed(firstCx, 20));
	return {
		cancel: () => pending?.cancel(),
		is_done: () => pending?.is_done() ?? true
	};
}

// src/services/desktop/layout-click-state-migration.ts
const LEGACY_LAYOUT_ID = {
	header: "header-tab-bar",
	"sidebar-top": "left-sidebar-navigation",
	"sidebar-projects": "left-sidebar-projects",
	"center-stack": "main-content",
	terminals: "terminal-page",
	landing: "welcome-page",
	"agent-settings": "agent-settings-page",
	"model-providers": "model-providers-page",
	tasks: "tasks-page",
	"right-sidebar-body": "right-sidebar-content",
	files: "right-sidebar-explorer",
	agents: "right-sidebar-agent-sessions",
	workspaces: "right-sidebar-attached-worktrees",
	"pr-checks-tab": "right-sidebar-pr-checks",
	changes: "right-sidebar-source-control",
	checks: "right-sidebar-checks",
	ports: "right-sidebar-ports",
	"status-indicators": "bottom-status-bar",
	"ports-button": "bottom-ports"
};
const LEGACY_CHILD_ID = LEGACY_LAYOUT_ID;
const STATE_PATH = "/layouts/.state/orca.json";
function record(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value) ? value : null;
}
function node(root, id) {
	const value = record(root);
	if (!value) return null;
	if (value.id === id) return value;
	if (!Array.isArray(value.children)) return null;
	for (const child of value.children) {
		const found = node(child, id);
		if (found) return found;
	}
	return null;
}
function sizeArgs(value) {
	const size = record(value);
	if (!size) return null;
	if (typeof size.px === "number" && Number.isFinite(size.px)) return { px: size.px };
	if (typeof size.weight === "number" && Number.isFinite(size.weight)) return { weight: size.weight };
	return null;
}
function layoutClickStateMigrationCommands(state, currentLayout) {
	const nodes = record(record(state)?.nodes);
	if (!nodes) return [];
	const commands = [];
	for (const [oldId, newId] of Object.entries(LEGACY_LAYOUT_ID)) {
		const oldState = record(nodes[oldId]);
		const target = node(currentLayout, newId);
		if (!oldState || !target) continue;
		commands.push(...commandsForNode(oldState, record(nodes[newId]), target, newId));
	}
	return commands;
}
function commandsForNode(oldState, newState, target, id) {
	return [
		sizeCommand(oldState, newState, id),
		hiddenCommand(oldState, newState, id),
		activeCommand(oldState, newState, target, id)
	].filter((command) => command !== null);
}
function sizeCommand(oldState, newState, id) {
	if (Object.hasOwn(newState ?? {}, "size")) return null;
	const size = sizeArgs(oldState.size);
	return size ? {
		name: HERDR__COMMAND_ID.layoutResize,
		args: {
			id,
			...size
		}
	} : null;
}
function hiddenCommand(oldState, newState, id) {
	if (Object.hasOwn(newState ?? {}, "hidden") || typeof oldState.hidden !== "boolean") return null;
	return {
		name: oldState.hidden ? HERDR__COMMAND_ID.layoutHide : HERDR__COMMAND_ID.layoutShow,
		args: { id }
	};
}
function activeCommand(oldState, newState, target, id) {
	if (Object.hasOwn(newState ?? {}, "active") || typeof oldState.active !== "string") return null;
	const child = LEGACY_CHILD_ID[oldState.active] ?? oldState.active;
	return (Array.isArray(target.children) ? target.children : []).some((item) => record(item)?.id === child) ? {
		name: HERDR__COMMAND_ID.layoutSelect,
		args: {
			stack: id,
			child
		}
	} : null;
}
async function migrateLayoutClickState() {
	let text;
	try {
		text = await readTextFile(`${appHome()}${STATE_PATH}`);
	} catch (error) {
		console.error(`Could not read saved ${APP_NAME} layout click state for ID migration`, error);
		return;
	}
	if (!text) return;
	let state;
	try {
		state = JSON.parse(text);
	} catch (error) {
		console.error(`Could not parse saved ${APP_NAME} layout click state for ID migration`, error);
		return;
	}
	for (const command of layoutClickStateMigrationCommands(state, layout())) run(command.name, command.args);
}

// src/services/tabs/close-request.ts
const PINNED_TAB_CLOSE_CONFIRMATION_KEY = "orca.confirmClosePinnedTab";
function requestTabClose(tab, label) {
	if (!tab.settled) {
		run(PANE__COMMAND_ID.closeTab, { id: tab.id });
		return;
	}
	let skipConfirmation = false;
	try {
		skipConfirmation = localStorage.getItem(PINNED_TAB_CLOSE_CONFIRMATION_KEY) === "false";
	} catch {}
	if (skipConfirmation) {
		run(PANE__COMMAND_ID.closeTab, { id: tab.id });
		return;
	}
	openOverlay({
		mod: MOD__HEADER_ID,
		kind: "dialog",
		modal: true,
		width: 384,
		height: 200,
		props: { confirmClose: {
			kind: "pinned",
			tabId: tab.id,
			tabLabel: label
		} }
	});
}

// src/composables/tab-bar/tab-bar-scroll.ts
function tabBarContentWidth(widths) {
	let total = 0;
	for (const width of widths) total += width > 0 ? width : 0;
	return total;
}
function tabBarOffset(widths, index) {
	let left = 0;
	for (let i = 0; i < index && i < widths.length; i++) left += widths[i] > 0 ? widths[i] : 0;
	return left;
}
function tabBarMaxScroll(viewportWidth, contentWidth) {
	return Math.max(0, contentWidth - viewportWidth);
}
function clampTabBarScroll(scrollLeft, viewportWidth, contentWidth) {
	if (!Number.isFinite(scrollLeft)) return 0;
	return Math.min(Math.max(scrollLeft, 0), tabBarMaxScroll(viewportWidth, contentWidth));
}
function tabBarArrowState(scrollLeft, viewportWidth, contentWidth) {
	const maxScrollLeft = tabBarMaxScroll(viewportWidth, contentWidth);
	const hasOverflow = maxScrollLeft > 1;
	return {
		maxScrollLeft,
		hasOverflow,
		leftDisabled: !hasOverflow || scrollLeft <= 1,
		rightDisabled: !hasOverflow || scrollLeft >= maxScrollLeft - 1
	};
}
function tabBarScrollStep(viewportWidth) {
	return Math.max(120, viewportWidth * TAB_BAR__SCROLL_FRACTION);
}
function tabBarScrollTarget(scrollLeft, viewportWidth, contentWidth, direction) {
	const step = tabBarScrollStep(viewportWidth);
	return clampTabBarScroll(direction === "start" ? scrollLeft - step : scrollLeft + step, viewportWidth, contentWidth);
}
function tabBarCanStickActiveTab(viewportWidth, activeWidth) {
	return viewportWidth > 0 && activeWidth > 0 && viewportWidth >= activeWidth * 2;
}
function tabBarStickyActiveTabLeft(naturalLeft, viewportWidth, activeWidth) {
	if (!tabBarCanStickActiveTab(viewportWidth, activeWidth)) return naturalLeft;
	const maxLeft = Math.max(0, viewportWidth - activeWidth);
	return Math.min(Math.max(naturalLeft, 0), maxLeft);
}
function stickySide(stickyActiveTab, naturalLeft) {
	if (!stickyActiveTab) return null;
	return naturalLeft > 0 ? "end" : "start";
}
function tabBarActiveSlot({ scrollLeft, viewportWidth, contentWidth, activeOffset, activeWidth }) {
	const naturalLeft = activeOffset - scrollLeft;
	const visualLeft = tabBarStickyActiveTabLeft(naturalLeft, viewportWidth, activeWidth);
	const stickyActiveTab = tabBarCanStickActiveTab(viewportWidth, activeWidth) && Math.abs(visualLeft - naturalLeft) > .5;
	return {
		naturalLeft,
		visualLeft,
		stickyActiveTab,
		side: stickySide(stickyActiveTab, naturalLeft),
		viewportWidth,
		maxScrollLeft: tabBarMaxScroll(viewportWidth, contentWidth)
	};
}
function revealTabBarSlot(scrollLeft, viewportWidth, contentWidth, left, width) {
	let next = scrollLeft;
	if (width >= viewportWidth) next = left;
	else if (left < scrollLeft) next = left;
	else if (left + width > scrollLeft + viewportWidth) next = left + width - viewportWidth;
	return clampTabBarScroll(next, viewportWidth, contentWidth);
}

// src/composables/tab-drag/tab-drop.ts
const DROP_KEY = `${MOD__HEADER_ID}.drop`;
let dropDrag = null;
let pollTimer = null;
function globalWindow() {
	return globalThis.window;
}
function dragRecord() {
	const s = shared(DROP_KEY);
	return dropDrag ?? (s?.tab ? s : null);
}
function cancelTimer(timer) {
	try {
		timer.cancel();
	} catch {}
}
function stopDropPoll() {
	if (!pollTimer) return;
	cancelTimer(pollTimer);
	pollTimer = null;
}
function setDragRecord(value) {
	dropDrag = value;
	if (!value) stopDropPoll();
	setShared(DROP_KEY, value ?? null);
}
function dropHalf(zone, width, height) {
	if (!zone) return null;
	const halfWidth = Math.round(width / 2);
	const halfHeight = Math.round(height / 2);
	if (zone === "up") return {
		left: 0,
		top: 0,
		width,
		height: halfHeight
	};
	if (zone === "down") return {
		left: 0,
		top: halfHeight,
		width,
		height: height - halfHeight
	};
	if (zone === "left") return {
		left: 0,
		top: 0,
		width: halfWidth,
		height
	};
	return {
		left: halfWidth,
		top: 0,
		width: width - halfWidth,
		height
	};
}
function containsPointer(tabBarBox, at) {
	return at.x >= tabBarBox.left && at.x <= tabBarBox.left + tabBarBox.width && at.y >= tabBarBox.top && at.y <= tabBarBox.top + tabBarBox.height;
}
function releasedBelowTabBar(record, at, tabBar) {
	return (record.still ?? 0) >= 20 && at.y > tabBar.y + tabBar.tabBarHeight;
}
function trackPointer(record, at) {
	const moved = !record.lastPos || record.lastPos.x !== at.x || record.lastPos.y !== at.y;
	record.lastPos = {
		x: at.x,
		y: at.y
	};
	record.still = moved ? 0 : (record.still ?? 0) + 1;
}
function pollDrop(cx) {
	const poll = { lastZone: null };
	stopDropPoll();
	pollTimer = cx.timer.every(16, (tickCx) => {
		const record = dropDrag;
		if (!record || !shared(DROP_KEY)) {
			dropDrag = null;
			stopDropPoll();
			return;
		}
		const sharedDrag = shared(DROP_KEY);
		const releasedZone = record.released || sharedDrag?.released;
		if (releasedZone) {
			dropResolve(releasedZone, tickCx);
			return;
		}
		const at = globalWindow()?.mouse_position() ?? null;
		if (!at) return;
		const tabBar = record.tabBar;
		const zone = sampleDrop(record, at, tabBar, poll);
		if (releasedBelowTabBar(record, at, tabBar)) {
			record.still = 0;
			dropResolve(zone, tickCx);
		}
	});
}
function sampleDrop(record, at, tabBar, poll) {
	const tabBarBox = {
		left: tabBar.x,
		top: tabBar.y,
		width: tabBar.width,
		height: tabBar.height
	};
	const zone = containsPointer(tabBarBox, at) ? edgeZone(tabBarBox, at, tabBar.tabBarHeight) : null;
	trackPointer(record, at);
	if (zone !== poll.lastZone) {
		poll.lastZone = zone;
		record.zone = zone;
		setShared(DROP_KEY, { ...record });
	}
	return zone;
}
function keepTerminal(args) {
	return run(HERDR__COMMAND_ID.terminalKeep, args);
}
function whenParked(cx, terminal, keep) {
	let ticks = 0;
	const timer = cx.timer.every(16, (tickCx) => {
		ticks++;
		const attached = (panes() ?? []).some((p) => p.terminal === terminal);
		if (attached && ticks < 60) return;
		cancelTimer(timer);
		if (!attached) keep(tickCx);
	});
}
function swapWhenMounted(cx, terminal, direction, targetPane) {
	let ticks = 0;
	const timer = cx.timer.every(16, () => {
		ticks++;
		const current = panes() ?? [];
		const mounted = targetPane ? current.some((p) => p.pane === targetPane) : current.some((p) => p.terminal === terminal);
		if (!mounted && ticks < 60) return;
		cancelTimer(timer);
		if (!mounted) return;
		const pane = targetPane ?? current.find((p) => p.terminal === terminal)?.pane;
		if (pane) run(PANE__COMMAND_ID.swap, {
			direction,
			pane
		});
	});
}
function sourceTerminal(tabId, allPanes) {
	return allPanes.find((p) => p.tab === tabId && p.focused)?.terminal ?? allPanes.find((p) => p.tab === tabId)?.terminal;
}
function moveTabToSplit(fromTabId, zone, cx, fromTerminalHint) {
	if (((spaces() ?? []).find((s) => s.active)?.tabs ?? []).length <= 1) return;
	const allPanes = panes() ?? [];
	const fromTerminal = fromTerminalHint ?? sourceTerminal(fromTabId, allPanes);
	if (!fromTerminal) return;
	run(HERDR__COMMAND_ID.terminalPark, { terminal: fromTerminal });
	if (!cx) return;
	const place = zone === "left" || zone === "right" ? "right" : "down";
	whenParked(cx, fromTerminal, (tickCx) => {
		const res = keepTerminal({
			terminal: fromTerminal,
			place
		});
		if (zone === "left" || zone === "up") swapWhenMounted(tickCx, fromTerminal, zone, res?.pane);
	});
}
function unsplitPaneToTab(terminal, cx, paneId) {
	const allPanes = panes() ?? [];
	const targetTerminal = terminal ?? allPanes.find((p) => p.pane === paneId)?.terminal;
	if (!targetTerminal) return;
	run(HERDR__COMMAND_ID.terminalPark, { terminal: targetTerminal });
	if (!cx) return;
	whenParked(cx, targetTerminal, () => {
		keepTerminal({
			terminal: targetTerminal,
			place: "tab"
		});
	});
}
function dropResolve(zone, cx) {
	const drag = dropDrag ?? shared(DROP_KEY);
	if (!drag) return;
	const overlay = drag.overlay;
	const fromTabId = drag.tab;
	const fromTerminal = drag.terminal;
	setDragRecord(null);
	if (overlay) closeOverlay(overlay);
	if (!zone || !fromTabId) return;
	moveTabToSplit(fromTabId, zone, cx, fromTerminal);
}
function rightSidebarRect(top, tabBarHeight) {
	const vp = globalWindow()?.viewport_size() ?? null;
	if (!vp) return null;
	const root = layoutTree();
	const sidebar = find(root, "left-sidebar");
	const rightSidebar = find(root, LAYOUT__RIGHT_SIDEBAR_ID);
	const zoom = zoomOf();
	const left = scaledWidth(sidebar, 280, zoom);
	const right = scaledWidth(rightSidebar, 350, zoom);
	const status = find(root, "bottom-bar");
	const bottom = visibleSize(status, 24) / zoom;
	return {
		left,
		top,
		width: Math.max(0, vp.width - left - right),
		height: Math.max(0, vp.height - top - bottom),
		tabBarHeight
	};
}
function handOffToDropOverlay(input, cx) {
	const { rect } = input;
	const record = {
		tab: input.tab,
		terminal: input.terminal,
		pane: input.pane,
		tabBar: {
			x: rect.left,
			y: rect.top,
			width: rect.width,
			height: rect.height,
			tabBarHeight: rect.tabBarHeight
		}
	};
	setDragRecord(record);
	const bodyTop = rect.top + rect.tabBarHeight;
	const bodyHeight = Math.max(1, rect.height - rect.tabBarHeight);
	record.overlay = openOverlay({
		mod: MOD__HEADER_ID,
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
}

// src/declarative-ui/definitions/header/native-tab-bar.ts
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
		this.tabWidths = /* @__PURE__ */ new Map();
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
		const action = shared(`${MOD__HEADER_ID}.action`);
		if (action && typeof action === "object") {
			setShared(`${MOD__HEADER_ID}.action`, null);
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
		const paneDrag = shared(`${MOD__HEADER_ID}.pane-drag`);
		if (paneDrag?.active) {
			setShared(`${MOD__HEADER_ID}.pane-drag`, null);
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
		}).child(svg(PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG).size(13)).child(div().text_size(12).child("Back to app"));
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
			paneDrag: shared(`${MOD__HEADER_ID}.pane-drag`),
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