import { isRecord } from "./usage.js";
import { GATEWAY_USAGE__COUNT_WINDOW_MS, GATEWAY_USAGE__KILO_FREE_ESTIMATE_LIMIT_COUNT } from "./status-bar-settings.js";
import { appHome, readTextFile } from "herdr";

                                      
const countWindowMinutes = GATEWAY_USAGE__COUNT_WINDOW_MS / 6e4;
const countWindowLabel = `${countWindowMinutes / 60}h`;
function parseGatewayEvent(line, now) {
	let event;
	try {
		event = JSON.parse(line);
	} catch {
		return null;
	}
	if (!isRecord(event) || event.version !== 1 || event.kind !== "attempt") return null;
	const { provider, model, timestamp } = event;
	if (typeof provider !== "string" || typeof model !== "string" || typeof timestamp !== "number" || !Number.isFinite(timestamp) || timestamp > now) return null;
	return {
		provider,
		model,
		timestamp,
		id: event.id,
		kilo: Boolean(event.kilo)
	};
}
function addGatewayEvent(byProvider, seen, event, now) {
	const id = JSON.stringify([
		event.provider,
		event.id,
		event.model
	]);
	if (seen.has(id)) return;
	seen.add(id);
	const key = event.kilo ? "kilo" : "gateway:" + event.provider;
	const current = byProvider.get(key) ?? {
		count: 0,
		free: 0,
		sawFree: false,
		kilo: event.kilo,
		name: event.provider
	};
	const free = event.kilo && /(?:\/free|:free)$/i.test(event.model);
	if (free) current.sawFree = true;
	if (event.timestamp > now - 36e5) {
		current.count++;
		if (free) current.free++;
	}
	byProvider.set(key, current);
}
function gatewayRow(key, row) {
	return {
		provider: row.kilo ? "kilo" : row.name,
		gatewayKey: key,
		status: "ok",
		label: "",
		detail: true,
		buckets: [],
		text: row.kilo ? `~${row.free}/${200} ${countWindowLabel}` : `${row.count} req ${countWindowLabel}`,
		tooltip: row.kilo ? `Estimated local free-model deployment attempts in the last ${countWindowMinutes} minutes; excludes other clients and may include failed attempts.` : `Local gateway deployment attempts in the last ${countWindowMinutes} minutes.`
	};
}
function gatewayReadings(texts, now = Date.now()) {
	const byProvider =                 new Map();
	const seen =                 new Set();
	for (const text of texts) for (const line of String(text ?? "").split("\n")) {
		const event = parseGatewayEvent(line, now);
		if (event) addGatewayEvent(byProvider, seen, event, now);
	}
	return [...byProvider.entries()].filter(([, row]) => !row.kilo || row.sawFree).map(([key, row]) => gatewayRow(key, row));
}
async function readGatewayUsage() {
	const root = `${appHome()}/litellm-gateway/events.jsonl`;
	const texts = await Promise.all([root + ".1", root].map((path) => readTextFile(path).catch(() => null)));
	return texts.every((text) => text === null) ? null : gatewayReadings(texts);
}

export { gatewayReadings, readGatewayUsage };
