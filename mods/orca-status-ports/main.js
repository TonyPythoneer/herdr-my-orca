import { PRODUCT_ASSET_PREFIX__ASSETS, PRODUCT_ASSET__CHEVRON_RIGHT_ORCA_AGENT_SETTINGS_SVG } from "./config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { MOD__ORCA_STATUS_PORTS_ID } from "./mod-ids.js";
import { BOTTOM_PORTS__BAR_PADDING_RIGHT_PX, BOTTOM_PORTS__BUTTON_BORDER_RADIUS_PX, BOTTOM_PORTS__BUTTON_COUNT_TEXT_SIZE_PX, BOTTOM_PORTS__BUTTON_GAP_PX, BOTTOM_PORTS__BUTTON_HORIZONTAL_PADDING_PX, BOTTOM_PORTS__BUTTON_ICON_SIZE_PX, BOTTOM_PORTS__BUTTON_SPINNER_INTERVAL_MS, BOTTOM_PORTS__BUTTON_VERTICAL_PADDING_PX, BOTTOM_PORTS__PANEL_BAR_HEIGHT_PX, BOTTOM_PORTS__PANEL_CLOSE_BUTTON_RADIUS_PX, BOTTOM_PORTS__PANEL_CLOSE_BUTTON_SIZE_PX, BOTTOM_PORTS__PANEL_CLOSE_BUTTON_TEXT_SIZE_PX, BOTTOM_PORTS__PANEL_COUNT_TEXT_SIZE_PX, BOTTOM_PORTS__PANEL_DEFAULT_VIEWPORT_HEIGHT_PX, BOTTOM_PORTS__PANEL_DEFAULT_VIEWPORT_WIDTH_PX, BOTTOM_PORTS__PANEL_EMPTY_VERTICAL_PADDING_PX, BOTTOM_PORTS__PANEL_ERROR_VERTICAL_PADDING_PX, BOTTOM_PORTS__PANEL_EXTERNAL_EMPTY_VERTICAL_PADDING_PX, BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_COUNT_TEXT_SIZE_PX, BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_GAP_PX, BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_HORIZONTAL_PADDING_PX, BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_ICON_SIZE_PX, BOTTOM_PORTS__PANEL_EXTERNAL_TRIGGER_LABEL_TEXT_SIZE_PX, BOTTOM_PORTS__PANEL_GROUP_ACTIONS_GAP_PX, BOTTOM_PORTS__PANEL_GROUP_COUNT_TEXT_SIZE_PX, BOTTOM_PORTS__PANEL_GROUP_GAP_PX, BOTTOM_PORTS__PANEL_GROUP_HEIGHT_PX, BOTTOM_PORTS__PANEL_GROUP_HORIZONTAL_PADDING_PX, BOTTOM_PORTS__PANEL_GROUP_NAME_TEXT_SIZE_PX, BOTTOM_PORTS__PANEL_HEADER_ACTIONS_GAP_PX, BOTTOM_PORTS__PANEL_HEADER_GAP_PX, BOTTOM_PORTS__PANEL_HEADER_HEIGHT_PX, BOTTOM_PORTS__PANEL_HEADER_HORIZONTAL_PADDING_PX, BOTTOM_PORTS__PANEL_MARGIN_PX, BOTTOM_PORTS__PANEL_MAX_BODY_HEIGHT_PX, BOTTOM_PORTS__PANEL_MESSAGE_HORIZONTAL_PADDING_PX, BOTTOM_PORTS__PANEL_MESSAGE_TEXT_SIZE_PX, BOTTOM_PORTS__PANEL_PORT_NUMBER_TEXT_SIZE_PX, BOTTOM_PORTS__PANEL_PORT_NUMBER_TOP_PADDING_PX, BOTTOM_PORTS__PANEL_PORT_NUMBER_WIDTH_PX, BOTTOM_PORTS__PANEL_ROW_ACTIONS_GAP_PX, BOTTOM_PORTS__PANEL_ROW_ACTIONS_HORIZONTAL_PADDING_PX, BOTTOM_PORTS__PANEL_ROW_ACTIONS_RADIUS_PX, BOTTOM_PORTS__PANEL_ROW_ADDRESS_TEXT_SIZE_PX, BOTTOM_PORTS__PANEL_ROW_DETAIL_GAP_PX, BOTTOM_PORTS__PANEL_ROW_GAP_PX, BOTTOM_PORTS__PANEL_ROW_HEIGHT_PX, BOTTOM_PORTS__PANEL_ROW_HORIZONTAL_PADDING_PX, BOTTOM_PORTS__PANEL_ROW_NAME_HEIGHT_PX, BOTTOM_PORTS__PANEL_ROW_NAME_TEXT_SIZE_PX, BOTTOM_PORTS__PANEL_ROW_RADIUS_PX, BOTTOM_PORTS__PANEL_ROW_VERTICAL_PADDING_PX, BOTTOM_PORTS__PANEL_TITLE_GAP_PX, BOTTOM_PORTS__PANEL_TITLE_ICON_SIZE_PX, BOTTOM_PORTS__PANEL_TITLE_TEXT_SIZE_PX, BOTTOM_PORTS__PANEL_WIDTH_PX, BOTTOM_PORTS__ROW_ACTION_BUTTON_BORDER_RADIUS_PX, BOTTOM_PORTS__ROW_ACTION_BUTTON_SIZE_PX, BOTTOM_PORTS__ROW_ACTION_ICON_SIZE_PX } from "./bottom-ports-layout.js";
import { BOTTOM_PORTS__CLOSE_BUTTON_ID, BOTTOM_PORTS__COPY_PORT_ADDRESS_BUTTON_ID_PREFIX, BOTTOM_PORTS__GO_TO_WORKTREE_BUTTON_ID_PREFIX, BOTTOM_PORTS__OPEN_PORT_BUTTON_ID_PREFIX, BOTTOM_PORTS__PORTS_BUTTON_ID, BOTTOM_PORTS__PORTS_POPOVER_ID, BOTTOM_PORTS__STOP_PORT_PROCESS_BUTTON_ID_PREFIX } from "./bottom-ports-ids.js";
import { PORTS__EXTERNAL_PORTS_COLLAPSIBLE_TRIGGER_ID, PORTS__LIST_ITEM_ID_PREFIX } from "./ports-ids.js";
import { addressForPort, cachePorts, cachedPorts, canStopPort, messageOf, openPortInBrowser, panelAt, panelHeight, portsSignature, savePortsOverlay, savedPortsOverlay, scanPorts, sections, stopPortProcess } from "./scan.js";
import { copyText } from "./clip.js";
import { startPortRefresh } from "./port-refresh.js";
import { IconButton } from "./icon-button.js";
import { themeColor } from "./theme-color.js";
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { checking, closeOverlay, notify, openOverlay, props, run, settings, theme, window } from "herdr";

const MOD = MOD__ORCA_STATUS_PORTS_ID;
const ICON = PRODUCT_ASSET_PREFIX__ASSETS;
const PLUG_ICON = `${ICON}plug--orca-right-sidebar-placeholders.svg`;
function panelProps() {
	return props();
}
function portTheme() {
	const raw = theme();
	return {
		surface: themeColor(raw.surface),
		border: themeColor(raw.border),
		hover: themeColor(raw.hover),
		muted: themeColor(raw.muted),
		foreground: themeColor(raw.foreground),
		raised: themeColor(raw.raised),
		dim: themeColor(raw.dim),
		popover: themeColor(raw.popover),
		background: themeColor(raw.background)
	};
}
function fade(hex, alpha) {
	const value = String(hex ?? "");
	if (!/^#[0-9a-f]{6}$/i.test(value)) return value;
	return `${value}${Math.round(Math.max(0, Math.min(1, alpha)) * 255).toString(16).padStart(2, "0")}`;
}
var Ports = class extends View {
	stopRefresh;
	init(_props, cx) {
		this.hoveredPortId = null;
		this.scanError = null;
		this.scanning = false;
		this.externalOpen = panelProps()?.externalOpen === true;
		this.scanned = cachedPorts(Date.now());
		if (checking()) return;
		this.refresh(cx);
		if (this.isPanel()) return;
		this.stopRefresh = startPortRefresh(cx, {
			refresh: (refreshCx) => this.refresh(refreshCx),
			openPanel: () => this.openPanel()
		});
	}
	isPanel() {
		return panelProps()?.panel === true;
	}
	get ports() {
		return this.scanned ?? [];
	}
	async refresh(cx) {
		if (this.scanning) return;
		this.scanning = true;
		this.scanError = null;
		cx.notify();
		try {
			this.scanned = await scanPorts();
			const signature = portsSignature(this.scanned);
			if (signature !== this.lastSignature) {
				this.lastSignature = signature;
				cachePorts(this.scanned, Date.now());
			}
		} catch (error) {
			this.scanError = String(messageOf(error) ?? error ?? "port scan failed");
		} finally {
			this.scanning = false;
			cx.notify();
		}
	}
	renderButton(cx) {
		const t = portTheme();
		const view = sections(this.ports);
		const label = view.externalCount > 0 ? `Ports — ${view.workspaceCount} workspace port${view.workspaceCount === 1 ? "" : "s"} · ${view.externalCount} external` : `Ports — ${view.workspaceCount} workspace port${view.workspaceCount === 1 ? "" : "s"}`;
		return h_flex().w_full().h_full().items_center().justify_center().pr(10).bg(t.surface).border_t(1).border_color(t.border).child(h_flex().id(BOTTOM_PORTS__PORTS_BUTTON_ID).items_center().gap(5).px(4).py(2).rounded(4).role("button").cursor_pointer().accessibility_label(`Ports, ${view.workspaceCount} workspace port${view.workspaceCount === 1 ? "" : "s"}`).tooltip(label).hover((style) => style.bg(t.hover)).on_click(() => this.openPanel()).child(this.scanning ? svg(`${ICON}loader-circle.svg`).size(11).flex_none().text_color(t.muted).spin(BOTTOM_PORTS__BUTTON_SPINNER_INTERVAL_MS) : svg(PLUG_ICON).size(11).flex_none().text_color(t.muted)).child(div().text_size(10).text_color(t.muted).child(String(view.workspaceCount))));
	}
	openPanel() {
		const open = savedPortsOverlay();
		if (open) closeOverlay(open);
		const size = globalThis.window?.viewport_size?.() ?? null;
		const height = panelHeight(sections(this.ports), false);
		const at = panelAt(size?.width ?? 1440, size?.height ?? 900, height);
		const id = openOverlay({
			mod: MOD,
			kind: "popup",
			width: 384,
			height,
			at,
			props: {
				panel: true,
				externalOpen: false,
				anchor: {
					x: at.x,
					bottom: (size?.height ?? 900) - 20 - 8
				}
			}
		});
		savePortsOverlay(id);
	}
	toggleExternal() {
		const overlay = panelProps()?.overlay;
		const anchor = panelProps()?.anchor;
		this.externalOpen = !this.externalOpen;
		if (!overlay) return;
		closeOverlay(overlay);
		const height = panelHeight(sections(this.ports), this.externalOpen);
		openOverlay({
			mod: MOD,
			kind: "popup",
			width: 384,
			height,
			at: anchor ? {
				x: anchor.x,
				y: Math.max(8, anchor.bottom - height)
			} : "pointer",
			props: {
				panel: true,
				externalOpen: this.externalOpen,
				anchor
			}
		});
	}
	closePanel() {
		closeOverlay(panelProps()?.overlay);
	}
	goToSpace(spaceId) {
		run(HERDR__COMMAND_ID.spaceSelect, { id: spaceId });
		this.closePanel();
	}
	stop(port, cx) {
		stopPortProcess(port).then((stopped) => {
			if (stopped) return this.refresh(cx);
		});
	}
	mono() {
		return settings()?.font_family ?? "JetBrains Mono";
	}
	iconButton(id, icon, label, onActivate) {
		return IconButton(id, label, svg(`${ICON}${icon}.svg`).size(12).flex_none(), {
			t: portTheme(),
			size: 20,
			radius: 4,
			tooltip: label,
			onActivate
		});
	}
	header(t, view) {
		return h_flex().w_full().h(34).flex_none().items_center().justify_between().gap(8).px(12).border_b(1).border_color(t.border).child(h_flex().items_center().gap(6).min_w(0).child(svg(PLUG_ICON).size(12).flex_none().text_color(t.muted)).child(div().min_w(0).truncate().text_size(11).font_medium().text_color(t.foreground).child("Ports"))).child(h_flex().flex_none().items_center().gap(8).child(div().text_size(11).text_color(t.muted).child(`${view.workspaceCount} workspace · ${view.externalCount} external`)).child(IconButton(BOTTOM_PORTS__CLOSE_BUTTON_ID, "Close", "×", {
			t,
			size: 24,
			radius: 6,
			border: t.border,
			bg: t.raised,
			color: t.foreground,
			textSize: 14,
			tooltip: "Close",
			onActivate: () => this.closePanel()
		})));
	}
	groupHeader(t, group, first) {
		return h_flex().w_full().h(34).flex_none().items_center().justify_between().gap(8).px(12).border_b(1).border_color(fade(t.border, .4)).when(!first, (element) => element.border_t(1).border_color(fade(t.border, .4))).child(div().min_w(0).truncate().text_size(12).font_medium().text_color(t.foreground).child(group.displayName || "Workspace")).child(h_flex().flex_none().items_center().gap(6).child(this.iconButton(`${BOTTOM_PORTS__GO_TO_WORKTREE_BUTTON_ID_PREFIX}${group.spaceId}`, "folder-open", "Go to Worktree", () => this.goToSpace(group.spaceId))).child(div().font_family(this.mono()).text_size(10).text_color(t.dim).child(String(group.ports.length))));
	}
	ExternalPortsCollapsibleTrigger(t, view) {
		const chevron = this.externalOpen ? `${ICON}chevron-down--orca-files.svg` : PRODUCT_ASSET__CHEVRON_RIGHT_ORCA_AGENT_SETTINGS_SVG;
		return h_flex().id(PORTS__EXTERNAL_PORTS_COLLAPSIBLE_TRIGGER_ID).w_full().h(34).flex_none().items_center().gap(6).px(12).border_t(1).border_color(fade(t.border, .6)).role("button").cursor_pointer().hover((style) => style.bg(t.hover)).on_click(() => this.toggleExternal()).child(svg(chevron).size(12).flex_none().text_color(t.muted)).child(div().text_size(11).font_medium().text_color(t.muted).child("EXTERNAL PORTS")).child(div().flex_1()).child(div().flex_none().font_family(this.mono()).text_size(10).text_color(t.dim).child(String(view.externalCount)));
	}
	portListItem(t, port, external) {
		const hovered = this.hoveredPortId === port.id;
		return h_flex().id(`${PORTS__LIST_ITEM_ID_PREFIX}${port.id}`).w_full().h(46).flex_none().items_start().gap(8).px(8).py(5).rounded(6).when(hovered, (element) => element.bg(t.hover)).on_hover((isHovered, cx) => {
			let next = this.hoveredPortId;
			if (isHovered) next = port.id;
			else if (this.hoveredPortId === port.id) next = null;
			if (next !== this.hoveredPortId) {
				this.hoveredPortId = next;
				cx.notify();
			}
		}).child(div().w(72).flex_none().pt(1).font_family(this.mono()).text_size(12).font_semibold().text_color(t.foreground).child(String(port.port))).child(this.portDetails(t, port, external, hovered));
	}
	portDetails(t, port, external, hovered) {
		const name = port.processName ?? (port.pid ? `PID ${port.pid}` : "Unknown process");
		return v_flex().flex_1().min_w(0).gap(2).child(h_flex().relative().w_full().h(18).items_center().child(div().min_w(0).truncate().text_size(11).text_color(t.muted).child(name)).when(hovered, (element) => element.child(this.rowActions(t, port)))).child(div().min_w(0).truncate().text_size(10).text_color(t.dim).child(external ? port.kind : addressForPort(port)));
	}
	rowActions(t, port) {
		const actions = [this.iconButton(`${BOTTOM_PORTS__OPEN_PORT_BUTTON_ID_PREFIX}${port.id}`, "external-link", "Open in Browser", () => openPortInBrowser(port, window().platform)), this.iconButton(`${BOTTOM_PORTS__COPY_PORT_ADDRESS_BUTTON_ID_PREFIX}${port.id}`, "copy", `Copy ${addressForPort(port)}`, (event, cx) => {
			copyText(addressForPort(port), cx);
			notify({
				title: `Copied ${addressForPort(port)}`,
				level: "success"
			});
		})];
		if (canStopPort(port)) actions.push(this.iconButton(`${BOTTOM_PORTS__STOP_PORT_PROCESS_BUTTON_ID_PREFIX}${port.id}`, "trash", "Stop Process", (event, cx) => this.stop(port, cx)));
		return h_flex().absolute().right(0).top(0).bottom(0).items_center().gap(1).px(2).rounded(6).border_1().border_color(fade(t.border, .4)).bg(t.popover).children(actions);
	}
	emptyBody(t, view) {
		if (this.scanError) return div().px(12).py(12).text_size(11).text_color(t.muted).child(`Port scan unavailable: ${this.scanError}`);
		if (view.groups.length > 0) return null;
		return div().px(12).py(16).w_full().text_size(11).text_center().text_color(t.muted).child(this.scanning || this.scanned === null ? "Scanning for workspace ports..." : "No workspace ports detected");
	}
	renderPanel(cx) {
		const t = portTheme();
		const view = sections(this.ports);
		const empty = this.emptyBody(t, view);
		const rows = [];
		for (const [index, group] of view.groups.entries()) {
			rows.push(this.groupHeader(t, group, index === 0));
			for (const port of group.ports) rows.push(this.portListItem(t, port, false));
		}
		const externalRows = () => {
			if (!this.externalOpen) return [];
			if (view.external.length === 0) return [div().px(12).py(8).text_size(11).text_color(t.muted).child("No external ports detected")];
			return view.external.map((port) => this.portListItem(t, port, true));
		};
		const body = [
			...empty ? [empty] : [],
			...rows,
			this.ExternalPortsCollapsibleTrigger(t, view),
			...externalRows()
		];
		return v_flex().id(BOTTOM_PORTS__PORTS_POPOVER_ID).w(384).child(this.header(t, view)).child(v_flex().max_h(448).overflow_y_scrollbar().children(body));
	}
	close() {
		this.stopRefresh?.();
		this.stopRefresh = void 0;
	}
	render(cx) {
		return this.isPanel() ? this.renderPanel(cx) : this.renderButton(cx);
	}
};

export { Ports as default };
