import { USAGE__ANTIGRAVITY_CHECK_TIMEOUT_MS, USAGE__OMP_CHECK_TIMEOUT_MS, USAGE__SESSION_WINDOW_MINUTES, USAGE__WEEKLY_WINDOW_MINUTES } from "./usage-policy.js";

                              
const MINUTE_MS = 6e4;
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const field = (value, key) => isRecord(value) ? value[key] : void 0;
const raw = (value, defaultValue) => value ?? defaultValue;
function clampUsedPercent(pct) {
	if (typeof pct !== "number" || Number.isNaN(pct)) return 0;
	return Math.min(100, Math.max(0, Math.round(pct)));
}
function windowMinutesFor(window) {
	if (window === "weekly") return USAGE__WEEKLY_WINDOW_MINUTES;
	if (window === "5h") return 300;
	return null;
}
function shortenGroup(group) {
	if (!group || typeof group !== "string") return "";
	return group.replace(/\s+models$/i, "").replace(/\s+and\s+/gi, "/").trim() || group;
}
function formatWindowLabel(windowMinutes) {
	if (windowMinutes === 10080) return "wk";
	if (windowMinutes === 300) return "5h";
	if (windowMinutes === 60) return "1h";
	if (windowMinutes < 60) return `${windowMinutes}m`;
	if (windowMinutes % 10080 === 0) return `${windowMinutes / 10080}wk`;
	if (windowMinutes % 1440 === 0) return `${windowMinutes / 1440}d`;
	if (windowMinutes % 60 === 0) return `${windowMinutes / 60}h`;
	return `${windowMinutes}m`;
}
function formatPoolWindowName(bucket) {
	if (bucket.windowMinutes > 0) {
		if (bucket.windowMinutes === 10080) return "wk";
		return formatWindowLabel(bucket.windowMinutes);
	}
	return (bucket.name ?? "").replace(/\s*limit remaining$/i, "").trim();
}
function formatPoolShortLabel(groupName, bucket) {
	return `${shortenGroup(groupName)} ${formatPoolWindowName(bucket)}`.trim();
}
function antigravityBucket(group, b, fraction) {
	const window = raw(field(b, "window"), "");
	return {
		id: raw(field(b, "id"), ""),
		group,
		name: raw(field(b, "name"), ""),
		window,
		windowMinutes: windowMinutesFor(window) ?? 0,
		remainingFraction: fraction,
		usedPercent: clampUsedPercent((1 - fraction) * 100),
		resetTime: raw(field(b, "reset_time"), null)
	};
}
function antigravityGroupBuckets(group) {
	const name = field(group, "name");
	const buckets = field(group, "buckets");
	if (typeof name !== "string" || !Array.isArray(buckets)) return [];
	return buckets.flatMap((b) => {
		const fraction = field(b, "remaining_fraction");
		return typeof fraction === "number" ? [antigravityBucket(name, b, fraction)] : [];
	});
}
function parseAntigravityOutput(stdout) {
	if (!stdout || typeof stdout !== "string") return null;
	try {
		const groups = field(field(field(JSON.parse(stdout), "command"), "data"), "groups");
		if (!Array.isArray(groups) || groups.length === 0) return null;
		const buckets = groups.flatMap(antigravityGroupBuckets);
		return buckets.length > 0 ? { buckets } : null;
	} catch {
		return null;
	}
}
function getTightestUsageBucket(buckets) {
	if (!Array.isArray(buckets) || buckets.length === 0) return null;
	let tightest = null;
	for (const bucket of buckets) if (!tightest || bucket.usedPercent > tightest.usedPercent) tightest = bucket;
	return tightest;
}
function formatBucketChipLabel(bucket) {
	return bucket.group ? formatPoolShortLabel(bucket.group, bucket) : formatPoolWindowName(bucket);
}
function parseOmpEnvelope(stdout) {
	const start = stdout.indexOf("{");
	const end = stdout.lastIndexOf("}");
	if (start === -1 || end <= start) return null;
	try {
		return JSON.parse(stdout.slice(start, end + 1));
	} catch {
		return null;
	}
}
const windowMinutesOf = (durationMs) => typeof durationMs === "number" && durationMs > 0 ? Math.round(durationMs / MINUTE_MS) : 0;
function ompBucket(limit) {
	const fraction = field(field(limit, "amount"), "usedFraction");
	if (typeof fraction !== "number" || !Number.isFinite(fraction)) return null;
	const window = field(limit, "window");
	const label = field(window, "label") ?? field(limit, "label");
	return {
		id: raw(field(limit, "id"), ""),
		name: raw(label, ""),
		windowMinutes: windowMinutesOf(field(window, "durationMs")),
		usedPercent: clampUsedPercent(fraction * 100),
		resetTime: raw(field(window, "resetsAt"), null)
	};
}
const isBucket = (bucket) => bucket !== null;
const isReading = (reading) => reading !== null;
function ompReading(report) {
	const provider = field(report, "provider");
	if (typeof provider !== "string") return null;
	const limits = field(report, "limits");
	const buckets = (Array.isArray(limits) ? limits : []).map(ompBucket).filter(isBucket);
	return {
		provider,
		status: buckets.length > 0 ? "ok" : "unavailable",
		label: "",
		buckets
	};
}
function parseOmpUsage(stdout) {
	if (!stdout || typeof stdout !== "string") return null;
	const reports = field(parseOmpEnvelope(stdout), "reports");
	if (!Array.isArray(reports)) return null;
	const readings = reports.map(ompReading).filter(isReading);
	return readings.length > 0 ? readings : null;
}
const INSTALL_DIRS = [
	".bun/bin",
	".local/bin",
	".volta/bin",
	".asdf/shims",
	".local/share/mise/shims",
	".local/share/pnpm",
	".yarn/bin",
	"Library/pnpm"
];
async function runCommand(execFn, homeDir, command, args, timeout) {
	const programs = homeDir ? [command, ...INSTALL_DIRS.map((dir) => `${homeDir}/${dir}/${command}`)] : [command];
	let first;
	for (const program of programs) try {
		return await execFn(program, args, { timeout });
	} catch (error) {
		first ??= error;
	}
	throw first;
}
async function checkAntigravityUsage(execFn, homeDir = null) {
	try {
		const res = await runCommand(execFn, homeDir, "agy", [
			"-p",
			"/usage",
			"--output-format",
			"json",
			"--print-timeout",
			"20s"
		], USAGE__ANTIGRAVITY_CHECK_TIMEOUT_MS);
		if (res.code === 0 && res.stdout) {
			const parsed = parseAntigravityOutput(res.stdout);
			if (parsed) return {
				provider: "antigravity",
				status: "ok",
				label: "",
				buckets: parsed.buckets
			};
		}
	} catch {}
	return {
		provider: "antigravity",
		status: "error",
		label: "Refresh failed",
		buckets: []
	};
}
async function checkOmpUsage(execFn, homeDir = null) {
	try {
		const res = await runCommand(execFn, homeDir, "omp", ["usage", "--json"], USAGE__OMP_CHECK_TIMEOUT_MS);
		if (res.code === 0 && res.stdout) return parseOmpUsage(res.stdout) ?? [];
	} catch {}
	return [];
}
async function checkAllProviderUsage(deps) {
	const execFn = deps?.exec ?? (async () => ({
		code: 1,
		stdout: ""
	}));
	const homeDir = deps?.home ?? null;
	const [antigravity, omp] = await Promise.all([checkAntigravityUsage(execFn, homeDir), checkOmpUsage(execFn, homeDir)]);
	return { providers: [antigravity, ...omp] };
}

export { checkAllProviderUsage, checkAntigravityUsage, checkOmpUsage, clampUsedPercent, formatBucketChipLabel, formatPoolShortLabel, formatPoolWindowName, formatWindowLabel, getTightestUsageBucket, isRecord, parseAntigravityOutput, parseOmpUsage, shortenGroup, windowMinutesFor };
