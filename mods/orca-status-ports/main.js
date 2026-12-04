import { View, div, svg } from "gpui-kit";
import { Button, h_flex, v_flex } from "gpui-base";
import { checking, closeOverlay, exec, nextCommand, notify, openOverlay, panes, props, run, setShared, settings, shared, spaces, theme, window } from "herdr";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG = `mods/${APP_PREFIX}-assets/chevron-right--agent-settings.svg`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;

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
const MOD__STATUS_PORTS_ID = `${APP_PREFIX}-status-ports`;

// src/config/ui-settings/bottom-ports-layout.ts
const BOTTOM_PORTS__BUTTON_SPINNER_INTERVAL_MS = 1e3;
const BOTTOM_PORTS__PANEL_DEFAULT_VIEWPORT_WIDTH_PX = 1440;

// src/config/definitions/ui-ids/bottom-ports-ids.ts
const BOTTOM_PORTS__PORTS_POPOVER_ID = "bottom-ports--ports-popover";
const BOTTOM_PORTS__PORTS_BUTTON_ID = "bottom-ports--ports-button";
const BOTTOM_PORTS__CLOSE_BUTTON_ID = "bottom-ports--close-button";
const BOTTOM_PORTS__GO_TO_WORKTREE_BUTTON_ID_PREFIX = "bottom-ports--go-to-worktree-button-";
const BOTTOM_PORTS__OPEN_PORT_BUTTON_ID_PREFIX = "bottom-ports--open-port-button-";
const BOTTOM_PORTS__COPY_PORT_ADDRESS_BUTTON_ID_PREFIX = "bottom-ports--copy-port-address-button-";
const BOTTOM_PORTS__STOP_PORT_PROCESS_BUTTON_ID_PREFIX = "bottom-ports--stop-port-process-button-";

// src/config/definitions/ui-ids/ports-ids.ts
const PORTS__EXTERNAL_PORTS_COLLAPSIBLE_TRIGGER_ID = "ports--external-ports-collapsible-trigger";
const PORTS__LIST_ITEM_ID_PREFIX = "ports--port-list-item-";

// src/config/system-settings/ports.ts
const PORTS__SCAN_INTERVAL_MS = 3e4;
const PORTS__CACHE_TTL_MS = 3e4;
const PORTS__SCAN_SHARED_KEY = `${MOD__STATUS_PORTS_ID}.scan`;
const PORTS__OVERLAY_SHARED_KEY = `${MOD__STATUS_PORTS_ID}.overlay`;

// src/services/desktop/clip.ts
const SHELL = "sh";
const SHELL_SCRIPT_FLAG = "-c";
const COPY_LABEL = "copy";
const COPY_SCRIPT = "if command -v wl-copy >/dev/null 2>&1; then printf %s \"$1\" | wl-copy -n >/dev/null 2>&1; elif command -v xclip >/dev/null 2>&1; then printf %s \"$1\" | xclip -selection clipboard >/dev/null 2>&1; elif command -v pbcopy >/dev/null 2>&1; then printf %s \"$1\" | pbcopy >/dev/null 2>&1; elif command -v powershell.exe >/dev/null 2>&1; then printf %s \"$1\" | powershell.exe -NoProfile -Command \"$input | Set-Clipboard\" >/dev/null 2>&1; fi";
function copyText(value, cx) {
	const text = typeof value === "string" ? value : String(value ?? "");
	if (!text) return;
	try {
		if (typeof cx?.write_to_clipboard === "function") {
			cx.write_to_clipboard(text);
			return;
		}
	} catch {}
	try {
		const writer = Reflect.get(globalThis, "__clipboard_write_text");
		if (typeof writer === "function") {
			writer.call(globalThis, text);
			return;
		}
	} catch {}
	exec(SHELL, [
		SHELL_SCRIPT_FLAG,
		COPY_SCRIPT,
		COPY_LABEL,
		text
	]).catch(() => {});
}

// src/services/ports/scan.ts
const HTTPS_PORTS = /* @__PURE__ */ new Set([443, 8443]);
const HTTP_PORTS = /* @__PURE__ */ new Set([
	80,
	3e3,
	3001,
	4200,
	5e3,
	5173,
	5174,
	8e3,
	8080,
	8888
]);
const LINE_BREAK = "\n";
const UNKNOWN_PID = "unknown";
const LSOF_FIELD = {
	pid: "p",
	command: "c",
	name: "n"
};
const PROTOCOL = {
	http: "http",
	https: "https",
	unknown: "unknown"
};
const KIND = {
	workspace: "workspace",
	external: "external"
};
const ANY_HOST_BINDS = /* @__PURE__ */ new Set([
	"*",
	"0.0.0.0",
	"::"
]);
const LOCALHOST = "localhost";
const LISTENING_PROCESS_ARGS = [
	"-O",
	"-nP",
	"-iTCP",
	"-sTCP:LISTEN",
	"-Fpcn"
];
function splitLines(stdout) {
	return String(stdout ?? "").split(LINE_BREAK);
}
function parsePid(value) {
	const parsed = Number.parseInt(value, 10);
	return Number.isFinite(parsed) ? parsed : null;
}
function portKey(port) {
	return `${port.connectHost}:${port.port}:${port.pid ?? UNKNOWN_PID}`;
}
function connectHostForBindHost(host) {
	return ANY_HOST_BINDS.has(host) ? LOCALHOST : host;
}
function parseAddressWithPort(value) {
	const text = String(value ?? "").trim();
	const match = text.match(/^\[([^\]]+)\]:(\d+)$/) ?? text.match(/^(.+):(\d+)$/);
	if (!match) return null;
	const port = Number.parseInt(match[2], 10);
	if (!Number.isFinite(port) || port < 1 || port > 65535) return null;
	return {
		host: match[1],
		port
	};
}
function parseListeners(stdout) {
	const listeners = [];
	let pid = null;
	let processName = null;
	for (const line of splitLines(stdout)) {
		if (!line) continue;
		const tag = line[0];
		const value = line.slice(1);
		if (tag === LSOF_FIELD.pid) {
			pid = parsePid(value);
			processName = null;
		} else if (tag === LSOF_FIELD.command) processName = value || null;
		else if (tag === LSOF_FIELD.name) {
			const address = parseAddressWithPort(value);
			if (!address) continue;
			listeners.push({
				pid,
				processName,
				bindHost: address.host,
				connectHost: connectHostForBindHost(address.host),
				port: address.port
			});
		}
	}
	return listeners;
}
function parseCwds(stdout) {
	const cwds = /* @__PURE__ */ new Map();
	let pid = null;
	for (const line of splitLines(stdout)) {
		if (!line) continue;
		if (line[0] === LSOF_FIELD.pid) pid = parsePid(line.slice(1));
		else if (line[0] === LSOF_FIELD.name && pid !== null) cwds.set(pid, line.slice(1) || null);
	}
	return cwds;
}
function dedupePorts(ports) {
	const seen = /* @__PURE__ */ new Set();
	const kept = [];
	for (const port of ports) {
		const key = portKey(port);
		if (seen.has(key)) continue;
		seen.add(key);
		kept.push(port);
	}
	return kept;
}
function inferProtocol(port) {
	if (HTTPS_PORTS.has(port)) return PROTOCOL.https;
	if (HTTP_PORTS.has(port)) return PROTOCOL.http;
	return PROTOCOL.unknown;
}
function addressForPort(port) {
	return `${port.connectHost?.includes(":") ? `[${port.connectHost}]` : port.connectHost}:${port.port}`;
}
function browserUrlForPort(port) {
	return `${port.protocol === PROTOCOL.https ? PROTOCOL.https : PROTOCOL.http}://${addressForPort(port)}`;
}
function parseListeningResult(result) {
	if (result.code !== 0 && (result.code !== 1 || result.stderr?.trim())) throw new Error(result.stderr?.trim() || "Could not list listening ports.");
	return parseListeners(result.stdout);
}
async function scanListeningProcesses() {
	const listeners = parseListeningResult(await exec("lsof", LISTENING_PROCESS_ARGS));
	const pids = [...new Set(listeners.map((listener) => listener.pid).filter((pid) => pid !== null))];
	return {
		listeners,
		cwds: pids.length ? parseCwds((await exec("lsof", [
			"-O",
			"-a",
			"-p",
			pids.join(","),
			"-d",
			"cwd",
			"-Fn"
		])).stdout) : /* @__PURE__ */ new Map()
	};
}
const stripTrailingSlash = (path) => String(path ?? "").replace(/\/+$/, "");
const stripTrailingSlashAll = (path) => path === "/" ? path : stripTrailingSlash(path);
function knownSpaces(spaceList, paneList) {
	return (spaceList ?? []).filter((space) => space && !space.machine).map((space) => {
		const tabs = new Set((space.tabs ?? []).map((tab) => tab.id));
		const folders = [stripTrailingSlashAll(space.folder), ...(paneList ?? []).filter((pane) => pane && pane.cwd && tabs.has(pane.tab)).map((pane) => stripTrailingSlashAll(pane.cwd))].filter(Boolean);
		return {
			id: space.id,
			name: space.name ?? "",
			folders: [...new Set(folders)]
		};
	});
}
const contains = (path, folder) => path === folder || path.startsWith(`${folder}/`);
function attributeSpace(cwd, known) {
	const path = stripTrailingSlashAll(cwd);
	if (!path) return null;
	let best = null;
	for (const space of known) for (const folder of space.folders) {
		if (!contains(path, folder)) continue;
		if (!best || folder.length > best.folder.length) best = {
			id: space.id,
			folder
		};
	}
	return best?.id ?? null;
}
function buildPorts(listeners, cwds, known) {
	const byId = new Map((known ?? []).map((space) => [space.id, space]));
	const ports = [];
	for (const listener of listeners) {
		const ownerId = attributeSpace(cwds?.get(listener.pid) ?? null, known);
		const owner = ownerId ? byId.get(ownerId) : null;
		ports.push({
			id: portKey(listener),
			bindHost: listener.bindHost,
			connectHost: listener.connectHost,
			port: listener.port,
			pid: listener.pid,
			processName: listener.processName,
			protocol: inferProtocol(listener.port),
			kind: owner ? KIND.workspace : KIND.external,
			owner: owner ? {
				spaceId: owner.id,
				displayName: owner.name
			} : void 0
		});
	}
	return dedupePorts(ports).slice(0, 200);
}
const comparePorts = (a, b) => a.port - b.port || String(a.processName ?? "").localeCompare(String(b.processName ?? ""));
function sections(ports) {
	const groups = /* @__PURE__ */ new Map();
	const external = [];
	for (const port of ports ?? []) {
		if (port.kind !== KIND.workspace || !port.owner) {
			external.push(port);
			continue;
		}
		const current = groups.get(port.owner.spaceId) ?? {
			spaceId: port.owner.spaceId,
			displayName: port.owner.displayName,
			ports: []
		};
		current.ports.push(port);
		groups.set(port.owner.spaceId, current);
	}
	const ordered = [...groups.values()].map((group) => ({
		...group,
		ports: [...group.ports].sort(comparePorts)
	})).sort((a, b) => String(a.displayName).localeCompare(String(b.displayName)) || (a.ports[0]?.port ?? 0) - (b.ports[0]?.port ?? 0));
	const workspaceCount = ordered.reduce((count, group) => count + group.ports.length, 0);
	return {
		groups: ordered,
		external: [...external].sort(comparePorts),
		workspaceCount,
		externalCount: external.length
	};
}
function panelHeight(view, externalOpen) {
	const groups = view?.groups ?? [];
	const external = view?.external ?? [];
	const body = groups.reduce((height, group) => height + 34 + group.ports.length * 46, 0) + (groups.length === 0 ? 48 : 0) + 34 + (externalOpen ? external.length * 46 : 0);
	return 34 + Math.min(body, 448);
}
function panelAt(viewportWidth, viewportHeight, height) {
	return {
		x: Math.max(8, Math.round(viewportWidth - 384 - 8)),
		y: Math.max(8, Math.round(viewportHeight - 20 - 8 - height))
	};
}
const messageOf = (error) => error?.message;
const canStopPort = (port) => port.kind === KIND.workspace && Boolean(port.pid) && port.processName !== "Electron";
const portsSignature = (ports) => ports.map((port) => `${port.id}:${port.kind}`).join("|");
async function scanPorts() {
	const { listeners, cwds } = await scanListeningProcesses();
	return buildPorts(listeners, cwds, knownSpaces(spaces(), panes()));
}
function cachedPorts(now) {
	const saved = shared(PORTS__SCAN_SHARED_KEY);
	return saved && now - saved.at < 3e4 ? saved.ports : null;
}
function cachePorts(ports, now) {
	setShared(PORTS__SCAN_SHARED_KEY, {
		at: now,
		ports
	});
}
const savedPortsOverlay = () => shared(PORTS__OVERLAY_SHARED_KEY);
function savePortsOverlay(id) {
	setShared(PORTS__OVERLAY_SHARED_KEY, id);
}
async function openPortInBrowser(port, platform, cx) {
	const url = browserUrlForPort(port);
	try {
		if (typeof cx?.open_url === "function") cx.open_url(url);
		else await exec(platform === "macos" ? "open" : "xdg-open", [url]);
	} catch (error) {
		notify({
			title: "Failed to open browser",
			body: String(messageOf(error) ?? error),
			level: "error"
		});
	}
}
function copyPortAddress(port, cx) {
	const address = addressForPort(port);
	copyText(address, cx);
	notify({
		title: `Copied ${address}`,
		level: "success"
	});
}
async function stopPortProcess(port) {
	if (!canStopPort(port)) return false;
	try {
		const result = await exec("/bin/kill", ["-TERM", String(port.pid)]);
		if (result.code !== 0) throw new Error(result.stderr?.trim() || `kill exited with code ${result.code}.`);
	} catch (error) {
		notify({
			title: `Could not stop :${port.port}`,
			body: String(messageOf(error) ?? error),
			level: "error"
		});
		return false;
	}
	const listeners = await exec("lsof", LISTENING_PROCESS_ARGS).then(parseListeningResult).catch(() => null);
	if (!listeners || listeners.some((listener) => listener.pid === port.pid && listener.port === port.port)) notify({
		title: `Stop signal sent to :${port.port}`,
		body: listeners ? "The process is still listening." : "Could not verify that the listener stopped.",
		level: "warning"
	});
	else notify({
		title: `Listener stopped on :${port.port}`,
		level: "success"
	});
	return true;
}

// src/composables/bottom-ports/port-refresh.ts
function startPortRefresh(cx, handlers) {
	let active = true;
	const timer = cx.timer.every(PORTS__SCAN_INTERVAL_MS, (tickCx) => {
		if (active) handlers.refresh(tickCx);
	});
	cx.spawn(async (jobCx) => {
		while (active) {
			const command = await nextCommand();
			if (!active) return;
			if (command === "open") handlers.openPanel();
			else if (command === "refresh") handlers.refresh(jobCx);
		}
	});
	return () => {
		active = false;
		timer.cancel();
	};
}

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

// src/declarative-ui/definitions/bottom-ports/native-bottom-ports.ts
const MOD = MOD__STATUS_PORTS_ID;
const ICON = PRODUCT_ASSET_PREFIX__ASSETS;
const PLUG_ICON = `${ICON}plug--right-sidebar-placeholders.svg`;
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
		const chevron = this.externalOpen ? `${ICON}chevron-down--files.svg` : PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG;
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
		const actions = [this.iconButton(`${BOTTOM_PORTS__OPEN_PORT_BUTTON_ID_PREFIX}${port.id}`, "external-link", "Open in Browser", (_event, cx) => openPortInBrowser(port, typeof cx?.open_url === "function" ? void 0 : window().platform, cx)), this.iconButton(`${BOTTOM_PORTS__COPY_PORT_ADDRESS_BUTTON_ID_PREFIX}${port.id}`, "copy", `Copy ${addressForPort(port)}`, (_event, cx) => copyPortAddress(port, cx))];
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