import { PORTS__CACHE_TTL_MS, PORTS__MAX_COUNT, PORTS__OVERLAY_SHARED_KEY, PORTS__SCAN_SHARED_KEY } from "./ports.js";
import { BOTTOM_PORTS__PANEL_BAR_HEIGHT_PX, BOTTOM_PORTS__PANEL_EMPTY_HEIGHT_PX, BOTTOM_PORTS__PANEL_GROUP_HEIGHT_PX, BOTTOM_PORTS__PANEL_HEADER_HEIGHT_PX, BOTTOM_PORTS__PANEL_MARGIN_PX, BOTTOM_PORTS__PANEL_MAX_BODY_HEIGHT_PX, BOTTOM_PORTS__PANEL_ROW_HEIGHT_PX, BOTTOM_PORTS__PANEL_WIDTH_PX } from "./bottom-ports-layout.js";
import { copyText } from "./clip.js";
import { exec, notify, panes, setShared, shared, spaces } from "herdr";

                             
const HTTPS_PORTS =                 new Set([443, 8443]);
const HTTP_PORTS =                 new Set([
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
const ANY_HOST_BINDS =                 new Set([
	"*",
	"0.0.0.0",
	"::"
]);
const LOCALHOST = "localhost";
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
	const cwds =                 new Map();
	let pid = null;
	for (const line of splitLines(stdout)) {
		if (!line) continue;
		if (line[0] === LSOF_FIELD.pid) pid = parsePid(line.slice(1));
		else if (line[0] === LSOF_FIELD.name && pid !== null) cwds.set(pid, line.slice(1) || null);
	}
	return cwds;
}
function dedupePorts(ports) {
	const seen =                 new Set();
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
async function scanListeningProcesses() {
	const listeners = parseListeners((await exec("lsof", [
		"-O",
		"-nP",
		"-iTCP",
		"-sTCP:LISTEN",
		"-Fpcn"
	])).stdout);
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
		])).stdout) :                 new Map()
	};
}
function openPortUrlInBrowser(url, platform) {
	return exec(platform === "macos" ? "open" : "xdg-open", [url]);
}
function terminatePortProcess(pid) {
	return exec("/bin/kill", ["-TERM", String(pid)]);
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
	const groups =                 new Map();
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
async function openPortInBrowser(port, platform) {
	try {
		await openPortUrlInBrowser(browserUrlForPort(port), platform);
	} catch (error) {
		notify({
			title: "Failed to open browser",
			body: String(messageOf(error) ?? error),
			level: "error"
		});
	}
}
function copyPortAddress(port, cx) {
	copyText(addressForPort(port), cx);
	notify({
		title: `Copied ${addressForPort(port)}`,
		level: "success"
	});
}
async function stopPortProcess(port) {
	if (!canStopPort(port)) return false;
	try {
		await terminatePortProcess(port.pid);
		notify({
			title: `Stopped process on :${port.port}`,
			level: "success"
		});
		return true;
	} catch (error) {
		notify({
			title: `Could not stop :${port.port}`,
			body: String(messageOf(error) ?? error),
			level: "error"
		});
		return false;
	}
}

export { addressForPort, attributeSpace, browserUrlForPort, buildPorts, cachePorts, cachedPorts, canStopPort, connectHostForBindHost, copyPortAddress, dedupePorts, inferProtocol, knownSpaces, messageOf, openPortInBrowser, openPortUrlInBrowser, panelAt, panelHeight, parseAddressWithPort, parseCwds, parseListeners, portsSignature, savePortsOverlay, savedPortsOverlay, scanListeningProcesses, scanPorts, sections, stopPortProcess, terminatePortProcess };
