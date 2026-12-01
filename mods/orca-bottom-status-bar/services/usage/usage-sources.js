import { PROVIDER_ORDER } from "./../../config/definitions/status-bar-provider-logo-icons.js";
import { BOTTOM_STATUS_BAR__WATCHED_USAGE_FOLDERS } from "./../../config/system-settings/bottom-status-bar-policy.js";
import { checkLocalUsage } from "./local-usage.js";
import { checkAllProviderUsage } from "./usage.js";
import { exec, home, knownAgents, watchFolder } from "herdr";

async function readProviderUsage() {
	const { providers } = await checkAllProviderUsage({
		exec,
		home: home()
	});
	const installed = await knownAgents().then((agents) => new Set(agents.filter((agent) => agent.installed).map((agent) => agent.run[0]))).catch(() => null);
	return [...await checkLocalUsage(exec, installed), ...providers];
}
function watchUsageFolders(cx, onChange) {
	let active = true;
	const pending =                 new Set();
	for (const dir of BOTTOM_STATUS_BAR__WATCHED_USAGE_FOLDERS(home())) cx.spawn(async (jobCx) => {
		try {
			while (active) {
				const watch = watchFolder(dir);
				pending.add(watch);
				try {
					await watch;
				} finally {
					pending.delete(watch);
				}
				if (active) onChange(jobCx);
			}
		} catch {}
	});
	return () => {
		active = false;
		for (const watch of pending) try {
			watch.cancel();
		} catch {}
		pending.clear();
	};
}
const HOUR_SECONDS = 3600;
const DAY_SECONDS = 86400;
function formatResetTime(iso) {
	if (!iso) return "";
	const timestamp = Date.parse(iso);
	if (!Number.isFinite(timestamp)) return "";
	const seconds = Math.max(0, Math.round((timestamp - Date.now()) / 1e3));
	if (seconds < HOUR_SECONDS) return `${Math.floor(seconds / 60)}m`;
	if (seconds < DAY_SECONDS) return `${Math.floor(seconds / HOUR_SECONDS)}h ${Math.floor(seconds % HOUR_SECONDS / 60)}m`;
	return `${Math.floor(seconds / DAY_SECONDS)}d ${Math.floor(seconds % DAY_SECONDS / HOUR_SECONDS)}h`;
}
function formatUsageDetailParts(reading) {
	if (reading.text) return [[null, `${reading.text} ${formatResetTime(reading.resetTime)}`]];
	return reading.buckets.map((bucket) => [`${bucket.usedPercent}%`, bucket.idleText ?? (bucket.label === "5h" || bucket.label === "wk" ? formatResetTime(bucket.resetTime) : bucket.label)]);
}
function providerRank(provider) {
	const index = PROVIDER_ORDER.indexOf(provider);
	return index === -1 ? PROVIDER_ORDER.length : index;
}
function visibleUsageReadings(readings, gateway) {
	return [...readings ?? [], ...gateway].filter((reading) => reading.text || reading.status === "error" && reading.provider !== "antigravity" || reading.status === "ok" && reading.buckets.length > 0).sort((a, b) => providerRank(a.provider) - providerRank(b.provider));
}

export { formatUsageDetailParts, readProviderUsage, visibleUsageReadings, watchUsageFolders };
