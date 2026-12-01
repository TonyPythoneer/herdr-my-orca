import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { MOD__ORCA_AGENT_LAUNCH_OPTIONS_ID } from "./mod-ids.js";
import { KEYBOARD__ENTER_KEY, KEYBOARD__ESCAPE_KEY } from "./keyboard.js";
import { NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID, NEW_TAB_MENU__MODEL_PICKER_ID, NEW_TAB_MENU__MORE_AGENTS_BUTTON_ID, NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX, NEW_TAB_MENU__NEW_TERMINAL_TAB_ID, NEW_TAB_MENU__OPEN_AGENT_SETTINGS_ID, NEW_TAB_MENU__POPUP_ID, NEW_TAB_MENU__PREVIOUS_AGENTS_BUTTON_ID, NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX, NEW_TAB_MENU__TIP_ID_PREFIX } from "./new-tab-menu-ids.js";
import { NEW_TAB_MENU__ASSET_PATHS } from "./new-tab-menu-assets.js";
import { FREEBUFF__AGENT_NAME, FREEBUFF__APP_ID, FREEBUFF__TERMINAL_LABEL } from "./freebuff.js";
import { LAYOUT__AGENT_SETTINGS_PAGE_ID, LAYOUT__MAIN_CONTENT_ID } from "./layout-ids.js";
import { NEW_TAB_MENU__MODEL_SPECS } from "./models.js";
import { createNewTabMenuAgentCatalog } from "./new-tab-menu-agent-catalog.js";
import { createNewTabMenuModelSelection } from "./new-tab-menu-model-selection.js";
import { detectFreebuff } from "./catalog.js";
import { emptyAgentState, freebuffRun, freebuffVisible, installedEnabledAgents } from "./rows.js";
import { readManagerSettings } from "./manager-config.js";
import { buildLaunchArgv } from "./launch-args.js";
import { NEW_TAB_MENU__AGENT_ARROW_ICON_SIZE_PX, NEW_TAB_MENU__AGENT_ARROW_PX, NEW_TAB_MENU__AGENT_ARROW_RADIUS_PX, NEW_TAB_MENU__AGENT_BUTTON_RADIUS_PX, NEW_TAB_MENU__AGENT_CELL_WIDTH_PX, NEW_TAB_MENU__AGENT_FULL_VISIBLE_COUNT, NEW_TAB_MENU__AGENT_GAP_PX, NEW_TAB_MENU__AGENT_LAUNCH_OPTIONS_GAP_PX, NEW_TAB_MENU__AGENT_LAUNCH_OPTIONS_HEIGHT_PX, NEW_TAB_MENU__AGENT_LAUNCH_OPTIONS_WIDTH_PX, NEW_TAB_MENU__AGENT_LIST_TRANSITION_MS, NEW_TAB_MENU__AGENT_MENU_WIDTH_PX, NEW_TAB_MENU__AGENT_VIEW_PADDING_PX, NEW_TAB_MENU__DISABLED_AGENT_ARROW_OPACITY, NEW_TAB_MENU__FILTER_INPUT_TEXT_SIZE_PX, NEW_TAB_MENU__FILTER_ROW_GAP_PX, NEW_TAB_MENU__FILTER_ROW_HEIGHT_PX, NEW_TAB_MENU__FILTER_ROW_MARGIN_BOTTOM_PX, NEW_TAB_MENU__FILTER_ROW_PADDING_X_PX, NEW_TAB_MENU__FILTER_ROW_RADIUS_PX, NEW_TAB_MENU__HEADING_PADDING_BOTTOM_PX, NEW_TAB_MENU__HEADING_PADDING_TOP_PX, NEW_TAB_MENU__HEADING_PADDING_X_PX, NEW_TAB_MENU__HEADING_TEXT_SIZE_PX, NEW_TAB_MENU__HOVER_CARD_CLOSE_DELAY_MS, NEW_TAB_MENU__HOVER_CARD_OPEN_DELAY_MS, NEW_TAB_MENU__MENU_ROW_GAP_PX, NEW_TAB_MENU__MENU_ROW_HEIGHT_PX, NEW_TAB_MENU__MENU_ROW_HINT_MAX_WIDTH_PX, NEW_TAB_MENU__MENU_ROW_HINT_PADDING_LEFT_PX, NEW_TAB_MENU__MENU_ROW_ICON_SIZE_PX, NEW_TAB_MENU__MENU_ROW_PADDING_X_PX, NEW_TAB_MENU__MENU_ROW_RADIUS_PX, NEW_TAB_MENU__PADDING_PX, NEW_TAB_MENU__PANEL_GAP_PX, NEW_TAB_MENU__PANEL_RADIUS_PX, NEW_TAB_MENU__PANEL_SEPARATOR_HEIGHT_PX, NEW_TAB_MENU__PANEL_TEXT_SIZE_PX, NEW_TAB_MENU__PICKER_PADDING_PX, NEW_TAB_MENU__PROGRAM_IMAGE_RADIUS_PX, NEW_TAB_MENU__ROW_SEPARATOR_HEIGHT_PX, NEW_TAB_MENU__ROW_SEPARATOR_MARGIN_X_PX, NEW_TAB_MENU__ROW_SEPARATOR_MARGIN_Y_PX, NEW_TAB_MENU__SEARCH_ICON_SIZE_PX, NEW_TAB_MENU__TIP_ARROW_HEIGHT_PX, NEW_TAB_MENU__TIP_ARROW_PADDING_TOP_PX, NEW_TAB_MENU__TIP_ARROW_WIDTH_PX, NEW_TAB_MENU__TIP_BUTTON_ICON_SIZE_PX, NEW_TAB_MENU__TIP_GAP_PX, NEW_TAB_MENU__TIP_HEIGHT_PX, NEW_TAB_MENU__TIP_KEY_GAP_PX, NEW_TAB_MENU__TIP_KEY_RADIUS_PX, NEW_TAB_MENU__TIP_KEY_SIZE_PX, NEW_TAB_MENU__TIP_KEY_TEXT_SIZE_PX, NEW_TAB_MENU__TIP_LABEL_TEXT_SIZE_PX, NEW_TAB_MENU__TIP_MARGIN_TOP_PX, NEW_TAB_MENU__TIP_PADDING_X_PX, NEW_TAB_MENU__TIP_RADIUS_PX, NEW_TAB_MENU__VISIBLE_MODEL_COUNT, NEW_TAB_MENU__WINDOW_MARGIN_PX } from "./new-tab-menu.js";
import { View, div, image, svg } from "gpui-kit";
import { HoverCard, Input, InputState, h_flex, v_flex } from "gpui-base";
import { checking, closeOverlay, exec, keys, openOverlay, props, run, setShared, shared, spaces, theme, window } from "herdr";

                                                     
function uniqueModelRows(models) {
	const seen =                 new Set(["default"]);
	return models.filter(({ id }) => {
		if (seen.has(id)) return false;
		seen.add(id);
		return true;
	});
}
function hintCaps(hint) {
	if (!hint) return [];
	return hint.includes("+") ? hint.split("+") : [...hint];
}
const INVENTORY_KEY = "agent-manager.inventory";
let disabledAgents =                 new Set();
const MENU_BOUNDS_KEY = "orca-new-tab-menu.bounds";
const AGENT_VIEW = 5 * 36 + 5 * 4 + 18;
function launchTarget(agent, unofficial, state) {
	if (unofficial) return freebuffVisible(state.freebuff) ? agent : null;
	return installedEnabledAgents(state.agents, state.disabled).find((item) => item.key === agent.key) ?? null;
}
function agentLaunchOptionsX(left, right, windowWidth) {
	return Math.max(8, Math.min((left + right) / 2 - 480 / 2, windowWidth - 480 - 8));
}
function menuWidth(n) {
	if (n > 5) return 288;
	return 2 * 6 + Math.max(36, n * 36 + (n - 1) * 4);
}
function unofficialAgentGroupOrder(rows) {
	const saved = shared("rail.order");
	const order = Array.isArray(saved?.unofficial) ? saved?.unofficial : [];
	const rank = (row) => {
		const i = order.indexOf(row.tip ?? "");
		return i < 0 ? order.length : i;
	};
	return [...rows].sort((a, b) => rank(a) - rank(b));
}
function shortcut(name) {
	const k = keys().find((b) => b.section === "global" && b.action === name);
	if (!k?.keys.trim()) return "";
	const mac = window()?.platform === "macos";
	const names = mac ? {
		ctrl: "⌃",
		alt: "⌥",
		shift: "⇧",
		cmd: "⌘",
		fn: "fn"
	} : {
		ctrl: "Ctrl",
		alt: "Alt",
		shift: "Shift",
		cmd: "Super",
		fn: "Fn"
	};
	const alias = {
		secondary: mac ? "cmd" : "ctrl",
		super: "cmd",
		win: "cmd"
	};
	return k.keys.trim().split(/\s+/).map((stroke) => {
		const parts = stroke.split("-");
		let key = parts.pop() ?? "";
		if (key === "") {
			key = "-";
			parts.pop();
		}
		const held = new Set(parts.map((m) => alias[m.toLowerCase()] ?? m.toLowerCase()));
		if (/^[A-Z]$/.test(key)) held.add("shift");
		const label = key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1).toLowerCase();
		return [...Object.keys(names).filter((m) => held.has(m)).map((m) => names[m]), label].join(mac ? "" : "+");
	}).join(" ");
}
function resolveFreebuff(detected, inventory, disabled) {
	const found = detected === void 0 && typeof inventory?.freebuff === "boolean" ? inventory.freebuff : detected;
	return found === true && disabled.has("freebuff") ? false : found;
}
function firstPaintDisabled(machine, inventory) {
	if (machine) return                 new Set();
	return new Set(Array.isArray(inventory?.disabled) ? inventory.disabled : disabledAgents);
}
var NewTabMenu = class extends View {
	catalog = createNewTabMenuAgentCatalog();
	modelSelection = createNewTabMenuModelSelection();
	at = 0;
	selectedItemId = null;
	hoveredItemId = null;
	focusedTarget = null;
	closed = false;
	agentAt = 0;
	tipHot = null;
	handle;
	input;
	machine = null;
	disabled =                 new Set();
	disabledReady = false;
	herdrEnv = true;
	herdrEnvReady = false;
	freebuff;
	hoverAgent = null;
	menuEdge = null;
	rowEdge = null;
	get highlightedItemId() {
		return this.list()[this.at]?.id ?? null;
	}
	close() {
		this.closed = true;
	}
	init(_props, cx) {
		this.closed = false;
		this.at = 0;
		this.selectedItemId = null;
		this.hoveredItemId = null;
		this.agentAt = 0;
		this.tipHot = null;
		this.modelSelection.reset();
		this.handle = cx.focus_handle();
		this.focusedTarget = "menu";
		this.handle.focus();
		this.closeAgentLaunchOptions();
		this.input = InputState.new({ placeholder: "Search models…" });
		this.input.on("change", (_e, eventCx) => {
			this.modelSelection.state.filter = this.input.value();
			this.at = 0;
			eventCx.notify();
		});
		this.input.on("submit", (_e, eventCx) => this.choose(this.at, eventCx));
		const machine = spaces().find((s) => s.active)?.machine ?? null;
		this.machine = machine;
		const restored = this.catalog.restore(machine, machine ? null : shared(INVENTORY_KEY));
		const inventory = restored.inventory;
		this.restoreFirstPaint(machine, inventory);
		cx.spawn((taskCx) => this.loadManager(taskCx));
		if (!checking()) cx.spawn(async (taskCx) => {
			const freebuff = await detectFreebuff(exec, machine);
			if (this.closed) return;
			this.freebuff = freebuff;
			taskCx.notify();
		});
		cx.spawn(async (taskCx) => {
			if (await this.catalog.refresh(machine, inventory?.agents ?? restored.cached ?? null, () => this.machine === machine) && !this.closed) taskCx.notify();
		});
	}
	restoreFirstPaint(machine, inventory) {
		this.disabled = firstPaintDisabled(machine, inventory);
		this.disabledReady = Array.isArray(inventory?.disabled) || Boolean(machine);
		this.restoreInventoryOptions(inventory);
	}
	restoreInventoryOptions(inventory) {
		this.herdrEnvReady = typeof inventory?.herdrEnv === "boolean";
		this.herdrEnv = this.herdrEnvReady ? Boolean(inventory?.herdrEnv) : true;
		this.freebuff = typeof inventory?.freebuff === "boolean" ? inventory.freebuff : void 0;
	}
	async loadManager(taskCx) {
		const manager = await readManagerSettings();
		if (this.closed) return;
		this.disabled = this.machine ?                 new Set() : manager.disabled;
		this.herdrEnv = manager.herdrEnv;
		if (!this.machine) disabledAgents = new Set(this.disabled);
		this.disabledReady = true;
		this.herdrEnvReady = true;
		taskCx.notify();
	}
	machineChanged() {
		return (spaces().find((s) => s.active)?.machine ?? null) !== this.machine;
	}
	currentState() {
		const inventoryValue = this.machine ? null : shared(INVENTORY_KEY);
		const inventory = this.catalog.inventory(inventoryValue);
		const agents = this.catalog.current(inventoryValue);
		const disabled = new Set(Array.isArray(inventory?.disabled) ? inventory.disabled : this.disabled);
		return {
			agents,
			disabled,
			herdrEnv: typeof inventory?.herdrEnv === "boolean" ? inventory.herdrEnv : this.herdrEnv,
			freebuff: resolveFreebuff(this.freebuff, inventory, disabled),
			ready: this.disabledReady && this.herdrEnvReady && Boolean(agents)
		};
	}
	createRows() {
		const space = spaces().find((s) => s.active);
		return [{
			label: "New Terminal",
			icon: "square-terminal",
			hint: shortcut("orca-header.new-tab"),
			tip: "new-terminal",
			id: "new-terminal",
			run: () => run(HERDR__COMMAND_ID.tabNew, space ? {
				space: space.id,
				...space.folder ? { folder: space.folder } : {}
			} : {})
		}];
	}
	agentRows() {
		const state = this.currentState();
		if (!state.ready) return [];
		const official = installedEnabledAgents(state.agents, state.disabled);
		const showFreebuff = freebuffVisible(state.freebuff);
		if (!official.length && state.freebuff === void 0) return [];
		const rows = official.map((a) => ({
			label: a.name ?? a.key ?? "",
			program: a,
			hint: "",
			id: a.key,
			...this.agentAction(a)
		}));
		if (showFreebuff) {
			const freebuff = {
				key: FREEBUFF__APP_ID,
				name: FREEBUFF__AGENT_NAME,
				run: freebuffRun(state.agents)
			};
			rows.push({
				label: FREEBUFF__AGENT_NAME,
				hint: "",
				image: "freebuff.png",
				section: "Unofficial",
				tip: FREEBUFF__TERMINAL_LABEL,
				id: FREEBUFF__APP_ID,
				run: () => this.launch(freebuff, void 0, true)
			});
		}
		const settings = {
			label: "Agent Settings",
			icon: "bot",
			settings: true,
			id: "settings",
			run: () => run(HERDR__COMMAND_ID.layoutSelect, {
				stack: LAYOUT__MAIN_CONTENT_ID,
				child: LAYOUT__AGENT_SETTINGS_PAGE_ID
			})
		};
		if (emptyAgentState(official.length, showFreebuff)) return [settings];
		return [...rows, settings];
	}
	agentAction(agent) {
		const seed = NEW_TAB_MENU__MODEL_SPECS[agent.key ?? ""];
		if (seed?.launchOptions) return {
			run: () => this.launchConfigured(agent),
			config: agent
		};
		if (seed) return { stay: (cx) => this.pickModel(agent, cx) };
		return { run: () => this.launch(agent) };
	}
	modelRows() {
		const { agent, models, failed, filter } = this.modelSelection.state;
		if (!agent) return [];
		const modelRows = NEW_TAB_MENU__MODEL_SPECS[agent.key ?? ""]?.models ?? models;
		const rows = [{
			label: "Default",
			hint: "its own",
			id: `${agent.key}-default`,
			run: () => this.launch(agent)
		}];
		if (!modelRows) return [...rows, {
			label: failed ? "Could not list its models" : "Asking the agent…",
			disabled: true,
			id: `${agent.key}-error`
		}];
		const all = uniqueModelRows(modelRows);
		const q = filter.trim().toLowerCase();
		const matching = q ? all.filter((m) => `${m.label} ${m.id}`.toLowerCase().includes(q)) : all;
		return [
			...rows,
			...all.length ? matching.map((m) => ({
				label: m.label,
				hint: m.id,
				id: `${agent.key}-${m.id}`,
				run: () => this.launch(agent, m.id)
			})) : [{
				label: "No models listed",
				disabled: true,
				id: `${agent.key}-none`
			}],
			...all.length && q && !matching.length ? [{
				label: "No models match",
				disabled: true,
				id: `${agent.key}-no-match`
			}] : []
		];
	}
	list() {
		return this.modelSelection.state.agent ? this.modelRows() : [...this.createRows(), ...this.agentRows()];
	}
	wheel(rows) {
		const list = this.list();
		const start = Math.max(0, Math.min(this.at - rows + 1, list.length - rows));
		return {
			start,
			rows: list.slice(start, start + rows)
		};
	}
	move(dir) {
		const list = this.list();
		for (let n = 0, i = this.at; n < list.length; n++) {
			i = (i + dir + list.length) % list.length;
			if (!list[i].disabled) {
				this.at = i;
				return;
			}
		}
	}
	edge(toEnd) {
		const list = this.list();
		const i = toEnd ? list.map((r) => !r.disabled).lastIndexOf(true) : list.findIndex((r) => !r.disabled);
		if (i >= 0) this.at = i;
	}
	pickModel(agent, cx) {
		const request = this.modelSelection.select(agent, this.at);
		this.at = 0;
		this.input.set_value("");
		this.focusedTarget = "filter";
		this.input.focus();
		cx.timer.after(0, () => this.input.focus());
		if (request === null) return;
		cx.spawn(async (taskCx) => {
			await this.modelSelection.load(agent, request);
			if (!this.closed) taskCx.notify();
		});
	}
	back() {
		this.at = this.modelSelection.state.backAt;
		this.modelSelection.back();
		this.focusedTarget = "menu";
		this.handle.focus();
	}
	launchConfigured(agent) {
		const state = this.currentState();
		const current = installedEnabledAgents(state.agents, state.disabled).find((item) => item.key === agent.key);
		if (!state.ready || !current || this.machineChanged()) return;
		this.hoverConfig(current, true, true);
	}
	launch(agent, model, unofficial = false) {
		const state = this.currentState();
		if (!state.ready || this.machineChanged()) return;
		const target = launchTarget(agent, unofficial, state);
		if (!target) return;
		const space = spaces().find((s) => s.active);
		run(HERDR__COMMAND_ID.tabNew, {
			space: space?.id,
			...space?.folder ? { folder: space.folder } : {},
			argv: buildLaunchArgv(target, model, state.herdrEnv)
		});
	}
	choose(i, cx) {
		const row = this.list()[i];
		if (!row || row.disabled) return;
		this.selectedItemId = row.id;
		if (row.stay) {
			row.stay(cx);
			cx.notify();
			return;
		}
		this.closeMenu();
		row.run?.();
	}
	icon(row, size, t) {
		const p = row.program;
		if (p?.icon) return p.tint ? svg(String(p.icon)).size(size).flex_none().text_color(t.muted) : image(String(p.icon)).size(size).flex_none();
		if (row.image) return image(sharedAsset(`mods/orca-new-tab-menu/${row.image}`)).size(size).flex_none().rounded(4);
		if (row.icon) return svg(sharedAsset(`mods/orca-new-tab-menu/${row.icon}.svg`)).size(size).flex_none().text_color(t.muted);
		return div().w(size).flex_none();
	}
	heading(label, t) {
		return div().px(8).pt(8).pb(4).text_size(11).text_color(t.dim).child(label);
	}
	filterRow(t) {
		return h_flex().w_full().h(32).min_h(0).px(8).gap(6).items_center().rounded(8).mb(4).border_1().border_color(t.ring).bg(t.input).child(svg("mods/orca-assets/search--orca-tab-dropdown.svg").size(14).flex_none().text_color(t.muted)).child(Input.new(this.input).flex_1().min_w(0).text_size(12).text_color(t.foreground).bg("#00000000"));
	}
	hoverConfig(agent, hovered, launchNow = false) {
		if (!hovered) return;
		const open = shared("orca-agent-launch-options");
		if (open?.key === agent.key && !launchNow) return;
		if (open?.id) closeOverlay(open.id);
		const id = openOverlay({
			mod: MOD__ORCA_AGENT_LAUNCH_OPTIONS_ID,
			kind: "window",
			width: 480,
			at: this.agentLaunchOptionsAt(agent),
			props: {
				menu: props()?.overlay,
				space: spaces().find((s) => s.active)?.id,
				name: agent.name,
				key: agent.key,
				argv: agent.run,
				icon: agent.icon,
				tint: agent.tint,
				launchNow
			}
		});
		setShared("orca-agent-launch-options", {
			id,
			key: agent.key
		});
	}
	closeAgentLaunchOptions() {
		const open = shared("orca-agent-launch-options");
		if (!open) return;
		if (open.id) closeOverlay(open.id);
		setShared("orca-agent-launch-options", null);
	}
	closeMenu() {
		this.closeAgentLaunchOptions();
		const overlay = props()?.overlay;
		if (overlay) closeOverlay(overlay);
		setShared(MENU_BOUNDS_KEY, null);
	}
	trackBounds(e) {
		if (!e.local_position || !e.bounds) return;
		const left = e.position.x - e.local_position.x;
		const top = e.position.y - e.local_position.y;
		const bounds = {
			left,
			top,
			right: left + e.bounds.width,
			bottom: top + e.bounds.height
		};
		const previous = shared(MENU_BOUNDS_KEY);
		if (previous?.left === bounds.left && previous.top === bounds.top && previous.right === bounds.right && previous.bottom === bounds.bottom) return;
		setShared(MENU_BOUNDS_KEY, bounds);
	}
	trackMenu(e) {
		if (!e.local_position || !e.bounds) return;
		const left = e.position.x - e.local_position.x;
		this.menuEdge = {
			left,
			right: left + e.bounds.width,
			bottom: e.position.y - e.local_position.y + e.bounds.height + 6
		};
		this.openHover();
	}
	openHover() {
		if (!this.hoverAgent || !this.menuEdge) return;
		this.rowEdge = {
			key: String(this.hoverAgent.key),
			left: this.menuEdge.left,
			right: this.menuEdge.right,
			bottom: this.menuEdge.bottom
		};
		this.hoverConfig(this.hoverAgent, true);
	}
	agentLaunchOptionsAt(agent) {
		const r = this.rowEdge;
		if (!r || r.key !== agent.key) return "pointer";
		const vp = globalThis.window?.viewport_size?.() ?? null;
		const y = r.bottom + 6;
		if (!vp) return {
			x: agentLaunchOptionsX(r.left, r.right, Number.MAX_SAFE_INTEGER),
			y
		};
		return {
			x: agentLaunchOptionsX(r.left, r.right, vp.width),
			y: Math.max(8, Math.min(y, vp.height - 440 - 8))
		};
	}
	iconButton(row, i, t) {
		let id;
		if (row.id === "new-terminal") id = NEW_TAB_MENU__NEW_TERMINAL_TAB_ID;
		else if (row.settings) id = NEW_TAB_MENU__OPEN_AGENT_SETTINGS_ID;
		else id = `${NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX}${row.id}`;
		return h_flex().id(id).size(36).flex_none().items_center().justify_center().rounded(7).cursor_pointer().when(i === this.at, (el) => el.bg(t.selected)).hover((s) => s.bg(t.hover)).role("button").accessibility_label(row.label).when(!row.config && !row.tip, (el) => el.tooltip(row.hint ? `${row.label}  ${row.hint}` : row.label)).on_mouse_move((e, cx) => {
			if (!e.local_position || !e.bounds) return;
			if (!row.config) {
				this.hoverAgent = null;
				this.closeAgentLaunchOptions();
			} else {
				this.hoverAgent = row.config;
				this.openHover();
			}
			this.hoveredItemId = row.id;
			if (this.at !== i) {
				this.at = i;
				cx.notify();
			}
		}).on_hover((hovered, cx) => {
			if (hovered) this.hoveredItemId = row.id;
			else if (this.hoveredItemId === row.id) this.hoveredItemId = null;
			if (row.tip) {
				const next = hovered ? row.tip : null;
				if (this.tipHot !== next) {
					this.tipHot = next;
					cx.notify();
				}
			}
			if (!hovered && this.hoverAgent === (row.config ?? null)) this.hoverAgent = null;
		}).on_click((_e, cx) => this.choose(i, cx)).child(this.icon(row, 18, t));
	}
	operationBar(t) {
		const row = this.createRows()[0];
		return h_flex().items_center().child(this.tipButton(row, 0, t));
	}
	tipButton(row, i, t) {
		const button = this.iconButton(row, i, t);
		if (!row.tip) return button;
		return HoverCard.new(`${NEW_TAB_MENU__TIP_ID_PREFIX}${row.tip}`).flex_none().anchor("top_center").open_delay(150).close_delay(0).trigger(button).content(this.tipHot === row.tip ? this.terminalTip(row) : div());
	}
	terminalTip(row) {
		const caps = hintCaps(row.hint);
		const card = h_flex().h(34).px(10).gap(10).items_center().rounded(8).border_1().border_color("#e4e4e7").bg("#f4f4f5").shadow_md().child(div().text_size(13).font_medium().text_color("#18181b").child(row.label)).when(caps.length > 0, (el) => el.child(h_flex().gap(4).children(caps.map((key) => div().size(20).rounded(4).bg("#a1a1aa").flex().items_center().justify_center().text_size(12).text_color("#18181b").child(key)))));
		return div().relative().mt(4).pt(7).child(card).child(div().absolute().top(0).left(0).right(0).flex().justify_center().child(svg("mods/orca-assets/tip-arrow--orca-tab-dropdown.svg").w(14).h(8).flex_none()));
	}
	agentGroups() {
		const rows = this.agentRows();
		return {
			official: rows.filter((row) => !row.section && !row.settings),
			unofficial: unofficialAgentGroupOrder(rows.filter((row) => row.section === "Unofficial")),
			settings: rows.find((row) => row.settings)
		};
	}
	agentBar(t) {
		const groups = this.agentGroups();
		const rows = [
			...groups.official,
			...groups.unofficial,
			...groups.settings ? [groups.settings] : []
		];
		const last = Math.max(0, rows.length - 5);
		const at = Math.max(0, Math.min(this.agentAt, last));
		const overflow = rows.length > 5;
		const icons = h_flex().relative().flex_none().items_center().gap(4).left(-at * (36 + 4)).transition("left", {
			duration: 150,
			easing: "ease-out"
		}).children(rows.map((row, n) => this.tipButton(row, 1 + n, t)));
		const viewport = div().w(AGENT_VIEW).flex_none().overflow_x_hidden().child(icons);
		return h_flex().w_full().items_center().justify_center().gap(4).on_mouse_move((e) => this.trackMenu(e)).on_scroll_wheel((e, cx) => {
			if (!e.delta.y || !overflow) return;
			this.agentAt = Math.max(0, Math.min(this.agentAt + (e.delta.y > 0 ? 1 : -1), last));
			cx.stop_propagation();
			cx.notify();
		}).when(overflow, (el) => el.child(this.agentArrow(-1, at > 0, t)).child(viewport).child(this.agentArrow(1, at < last, t))).when(!overflow, (el) => el.child(h_flex().items_center().gap(4).children(rows.map((row, n) => this.tipButton(row, 1 + n, t)))));
	}
	agentArrow(dir, enabled, t) {
		return div().id(dir < 0 ? NEW_TAB_MENU__PREVIOUS_AGENTS_BUTTON_ID : NEW_TAB_MENU__MORE_AGENTS_BUTTON_ID).size(20).flex_none().flex().items_center().justify_center().rounded(5).role("button").accessibility_label(dir < 0 ? "Previous agents" : "More agents").on_hover((hovered) => {
			if (!hovered) return;
			this.hoverAgent = null;
			this.closeAgentLaunchOptions();
		}).when(enabled, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => {
			this.agentAt += dir;
			this.agentAt = Math.max(0, Math.min(this.agentAt, Math.max(0, this.agentRows().length - 5)));
			cx.notify();
		})).opacity(enabled ? 1 : NEW_TAB_MENU__DISABLED_AGENT_ARROW_OPACITY).child(svg(dir < 0 ? "mods/orca-assets/chevron-left--orca-header.svg" : "mods/orca-assets/chevron-right--orca-header.svg").size(14).flex_none().text_color(t.muted));
	}
	row(row, i, t, onActivate) {
		const id = row.id === "back" ? NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID : `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}${row.id}`;
		return v_flex().when(row.sep, (el) => el.child(div().mx(6).my(5).h(1).bg(t.border))).child(h_flex().id(id).h(32).px(8).gap(8).rounded(7).items_center().whitespace_nowrap().font_medium().text_color(row.disabled ? t.dim : t.foreground).when(i === this.at && !row.disabled, (el) => el.bg(t.selected)).when(!row.disabled, (el) => el.on_hover((hovered, cx) => {
			if (hovered) this.hoveredItemId = row.id;
			else if (this.hoveredItemId === row.id) this.hoveredItemId = null;
			if (!hovered || i < 0 || this.at === i) return;
			this.at = i;
			cx.notify();
		}).on_click((_e, cx) => onActivate ? onActivate(cx) : this.choose(i, cx))).child(this.icon(row, 16, t)).child(div().flex_1().min_w(0).truncate().child(row.label)).child(div().flex_none().pl(16).max_w(110).truncate().text_color(t.muted).child(row.hint ?? "")));
	}
	handleKeyDown(e, cx, picking) {
		if (e.key === "down" || e.key === "right") this.move(1);
		else if (e.key === "up" || e.key === "left") this.move(-1);
		else if (e.key === "home") this.edge(false);
		else if (e.key === "end") this.edge(true);
		else if (e.key === "enter" || e.key === "space") this.choose(this.at, cx);
		else if (e.key === "escape") {
			if (!picking) return this.closeMenu();
			this.back();
		} else return;
		cx.notify();
	}
	render() {
		const t = theme();
		return this.modelSelection.state.agent ? this.renderPicker(t) : this.renderPalette(t);
	}
	renderPalette(t) {
		return v_flex().id(NEW_TAB_MENU__POPUP_ID).track_focus(this.handle).w(menuWidth(this.agentRows().length)).p(6).gap(6).bg(t.popover).rounded(8).border_1().border_color(t.border).shadow_md().on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_mouse_move((e) => this.trackBounds(e)).on_mouse_down_out(() => {
			if (!shared("orca-agent-launch-options")) this.closeMenu();
		}).text_size(12).on_key_down((e, cx) => this.handleKeyDown(e, cx, null)).on_scroll_wheel((e, cx) => {
			if (!e.delta.y) return;
			this.move(e.delta.y > 0 ? 1 : -1);
			cx.notify();
		}).child(this.operationBar(t)).child(div().w_full().h(1).bg(t.border)).child(this.agentBar(t));
	}
	renderPicker(t) {
		const picking = this.modelSelection.state.agent;
		const page = this.wheel(11);
		return v_flex().id(NEW_TAB_MENU__MODEL_PICKER_ID).track_focus(this.handle).w_full().min_h(0).p(4).bg(t.popover).rounded(8).border_1().border_color(t.border).shadow_md().on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_mouse_move((e) => this.trackBounds(e)).on_mouse_down_out(() => {
			if (!shared("orca-agent-launch-options")) this.closeMenu();
		}).text_size(12).on_key_down((e, cx) => this.handleKeyDown(e, cx, picking)).on_scroll_wheel((e, cx) => {
			if (!e.delta.y) return;
			this.move(e.delta.y > 0 ? 1 : -1);
			cx.notify();
		}).child(this.heading(picking?.name ?? "", t)).child(this.filterRow(t)).children(page.rows.map((row, j) => this.row(row, page.start + j, t))).child(this.row({
			label: "Back",
			icon: "chevron-left",
			sep: true,
			id: "back"
		}, -1, t, (clickCx) => {
			this.back();
			clickCx.notify();
		}));
	}
};
function sharedAsset(path) {
	return NEW_TAB_MENU__ASSET_PATHS[path] ?? `mods/orca-assets/${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { NewTabMenu as default };
