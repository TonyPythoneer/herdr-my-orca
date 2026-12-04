import { View, div, image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { checking, exec, hc, home, keys, knownAgents, machines, nextCommand, notify, panes, run, setShared, shared, spaces, theme, updates, watchFolder } from "herdr";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__CODEX_STATUS_BAR_SVG = `mods/${APP_PREFIX}-assets/codex--status-bar.svg`;
const PRODUCT_ASSET__PANELS_TOP_LEFT_SVG = `mods/${APP_PREFIX}-assets/panels-top-left.svg`;
const PRODUCT_ASSET__REFRESH_CW_SVG = `mods/${APP_PREFIX}-assets/refresh-cw.svg`;
const PRODUCT_ASSET__TRIANGLE_ALERT_SVG = `mods/${APP_PREFIX}-assets/triangle-alert.svg`;
const PRODUCT_ASSET_SOURCE__BOTTOM_STATUS_BAR__CODEX_SVG = `mods/${APP_PREFIX}-bottom-status-bar/codex.svg`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR = `mods/${APP_PREFIX}-bottom-status-bar/`;

// src/config/definitions/bottom-status-bar-assets.ts
const BOTTOM_STATUS_BAR__SHARED_ASSET_PATHS = Object.freeze({ [PRODUCT_ASSET_SOURCE__BOTTOM_STATUS_BAR__CODEX_SVG]: PRODUCT_ASSET__CODEX_STATUS_BAR_SVG });

// src/config/definitions/ui-ids/bottom-status-bar-ids.ts
const BOTTOM_STATUS_BAR__FLOATING_WORKSPACE_TRIGGER_ID = "bottom-status-bar--floating-workspace-trigger";
const BOTTOM_STATUS_BAR__CORE_UPDATING_SEGMENT_ID = "bottom-status-bar--core-updating-segment";
const BOTTOM_STATUS_BAR__CORE_UPDATE_FAILED_SEGMENT_ID = "bottom-status-bar--core-update-failed-segment";
const BOTTOM_STATUS_BAR__APP_UPDATE_READY_SEGMENT_ID = "bottom-status-bar--app-update-ready-segment";
const BOTTOM_STATUS_BAR__HOSTS_SEGMENT_ID = "bottom-status-bar--hosts-segment";
const BOTTOM_STATUS_BAR__REFRESH_USAGE_BUTTON_ID = "bottom-status-bar--refresh-usage-button";

// src/declarative-ui/extensions/theme-color.ts
function themeColor(token) {
	return token;
}

// src/config/ui-settings/bottom-status-bar-layout.ts
const MAINTENANCE_SEGMENT__GAP_PX = 5;
const MAINTENANCE_SEGMENT__PADDING_X_PX = 3;
const MAINTENANCE_SEGMENT__PADDING_Y_PX = 2;
const MAINTENANCE_SEGMENT__RADIUS_PX = 3;
const MAINTENANCE_SEGMENT__TEXT_SIZE_PX = 9;
const INTERACTIVE_CONTROL__HOVER_COLOR = "#404040b3";
const MAINTENANCE_SEGMENT__ICON_SIZE_PX = 10;
const FLOATING_WORKSPACE_TRIGGER__SIZE_PX = 17;
const FLOATING_WORKSPACE_TRIGGER__RADIUS_PX = 3;
const FLOATING_WORKSPACE_TRIGGER__ICON_SIZE_PX = 14;
const FLOATING_WORKSPACE_ATTENTION_BADGE__TOP_PX = 2;
const FLOATING_WORKSPACE_ATTENTION_BADGE__RIGHT_PX = 2;
const FLOATING_WORKSPACE_ATTENTION_BADGE__SIZE_PX = 5;
const FLOATING_WORKSPACE_ATTENTION_BADGE__COLOR = "#f59e0b";
const PROVIDER_LOGO_ICON__IMAGE_RADIUS_PX = 2;
const PROVIDER_LOGO_ICON__INITIAL_TEXT_SIZE_PX = 9;
const USAGE_BAR__WIDTH_PX = 80;
const USAGE_BAR__HEIGHT_PX = 5;
const USAGE_BAR__SEGMENT_GAP_PX = 2;
const USAGE_BAR__SEGMENT_RADIUS_PX = 2;
const USAGE_BAR__SEGMENT_COUNT = 5;
const USAGE_PERCENT_BADGE__PADDING_X_PX = 5;
const USAGE_PERCENT_BADGE__PADDING_Y_PX = 1;
const USAGE_PERCENT_BADGE__LINE_HEIGHT_RATIO = 1.3;
const USAGE_PERCENT_BADGE__BACKGROUND_COLOR = "#ffffff";
const USAGE_PERCENT_BADGE__TEXT_COLOR = "#000000";
const USAGE_DETAIL_PART__GAP_PX = 4;
const USAGE_DETAIL_CHIP__GAP_PX = 7;
const USAGE_DETAIL_CHIP__PART_GAP_PX = 5;
const USAGE_CHIP__GAP_PX = 5;
const USAGE_ERROR_CHIP__GAP_PX = 3;
const USAGE_ERROR_CHIP__ICON_SIZE_PX = 9;
const USAGE_ERROR_CHIP__TEXT_SIZE_PX = 11;
const BOTTOM_STATUS_BAR__HEIGHT_PX = 20;
const BOTTOM_STATUS_BAR__PADDING_RIGHT_PX = 10;
const BOTTOM_STATUS_BAR__GAP_PX = 13;
const BOTTOM_STATUS_BAR__TOP_BORDER_PX = 1;
const BOTTOM_STATUS_BAR__TEXT_SIZE_PX = 10;
const USAGE_CLUSTER__GAP_PX = 10;
const USAGE_CLUSTER__ITEM_GAP_PX = 10;
const USAGE_CLUSTER__PADDING_X_PX = 3;
const USAGE_CLUSTER__PADDING_Y_PX = 2;
const USAGE_CLUSTER__RADIUS_PX = 3;
const USAGE_CLUSTER__TEXT_SIZE_PX = 9;
const USAGE_PENDING_CHIP__GAP_PX = 5;
const REFRESH_USAGE_BUTTON__PADDING_X_PX = 2.5;
const REFRESH_USAGE_BUTTON__PADDING_Y_PX = 2;
const REFRESH_USAGE_BUTTON__RADIUS_PX = 3;
const REFRESH_USAGE_BUTTON__ICON_SIZE_PX = 9;
const MAINTENANCE_GROUP__GAP_PX = 10;
const PROVIDER_LOGO_ICON__SIZE_PX = 11;

// src/config/ui-settings/primitives/ui-settings.ts
const SPINNER__PERIOD_MS = 1e3;

// src/config/definitions/status-bar-provider-logo-icons.ts
const STATUS_BAR_PROVIDER_LOGO_ICONS = {
	antigravity: {
		path: "antigravity.png",
		image: true
	},
	commandcode: { path: "command-code.svg" },
	"github-copilot": { path: "copilot.svg" },
	claude: { path: "claude.svg" },
	anthropic: { path: "claude.svg" },
	codex: { path: "codex.svg" },
	openai: { path: "codex.svg" },
	opencode: { path: "opencode.svg" },
	cursor: {
		path: "cursor.png",
		image: true
	},
	omp: {
		path: "omp.svg",
		image: true
	}
};
const PROVIDER_ORDER = [
	"antigravity",
	"claude",
	"anthropic",
	"codex",
	"openai",
	"opencode",
	"commandcode",
	"github-copilot",
	"cursor"
];

// src/config/system-settings/bottom-status-bar-policy.ts
const BOTTOM_STATUS_BAR__MIN_REFRESH_INTERVAL_MS = 2e3;
const BOTTOM_STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS = 3e5;
const BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_INTERVAL_MS = 3e3;
const BOTTOM_STATUS_BAR__WORKTREE_CHECKOUT_CACHE_TTL_MS = 6e4;
const BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_WAIT_MS = 4e3;
const BOTTOM_STATUS_BAR__WATCHED_USAGE_FOLDERS = (home) => [
	`${home}/.cache/herdr-usage`,
	`${home}/.codex/sessions`,
	`${home}/.local/share/opencode`
];

// src/config/system-settings/usage-policy.ts
const USAGE__CHECK_SCRIPT_TIMEOUT_MS = 2e4;
const USAGE__ANTIGRAVITY_CHECK_TIMEOUT_MS = 25e3;
const USAGE__OMP_CHECK_TIMEOUT_MS = 6e4;
const USAGE__WEEKLY_WINDOW_MINUTES = 10080;

// src/services/usage/usage.ts
const MINUTE_MS = 6e4;
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const field$1 = (value, key) => isRecord(value) ? value[key] : void 0;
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
	const window = raw(field$1(b, "window"), "");
	return {
		id: raw(field$1(b, "id"), ""),
		group,
		name: raw(field$1(b, "name"), ""),
		window,
		windowMinutes: windowMinutesFor(window) ?? 0,
		remainingFraction: fraction,
		usedPercent: clampUsedPercent((1 - fraction) * 100),
		resetTime: raw(field$1(b, "reset_time"), null)
	};
}
function antigravityGroupBuckets(group) {
	const name = field$1(group, "name");
	const buckets = field$1(group, "buckets");
	if (typeof name !== "string" || !Array.isArray(buckets)) return [];
	return buckets.flatMap((b) => {
		const fraction = field$1(b, "remaining_fraction");
		return typeof fraction === "number" ? [antigravityBucket(name, b, fraction)] : [];
	});
}
function parseAntigravityOutput(stdout) {
	if (!stdout || typeof stdout !== "string") return null;
	try {
		const groups = field$1(field$1(field$1(JSON.parse(stdout), "command"), "data"), "groups");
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
	const fraction = field$1(field$1(limit, "amount"), "usedFraction");
	if (typeof fraction !== "number" || !Number.isFinite(fraction)) return null;
	const window = field$1(limit, "window");
	const label = field$1(window, "label") ?? field$1(limit, "label");
	return {
		id: raw(field$1(limit, "id"), ""),
		name: raw(label, ""),
		windowMinutes: windowMinutesOf(field$1(window, "durationMs")),
		usedPercent: clampUsedPercent(fraction * 100),
		resetTime: raw(field$1(window, "resetsAt"), null)
	};
}
const isBucket = (bucket) => bucket !== null;
const isReading = (reading) => reading !== null;
function ompReading(report) {
	const provider = field$1(report, "provider");
	if (typeof provider !== "string") return null;
	const limits = field$1(report, "limits");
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
	const reports = field$1(parseOmpEnvelope(stdout), "reports");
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

// src/services/usage/local-usage.ts
const EPOCH_MS_FLOOR = 1e10;
const CLAUDE = `{ security find-generic-password -s "Claude Code-credentials" >/dev/null 2>&1 || [ -s "$HOME/.claude/.credentials.json" ]; } || exit 0
d="$HOME/.cache/herdr-usage"; mkdir -p "$d"
s="$d/claude-statusline.json"; c="$d/claude-oauth.json"
live=null
if [ -n "$(find "$s" -mmin -${5} 2>/dev/null)" ]; then
  v=$(cat "$s" 2>/dev/null); [ -n "$v" ] && live=$v
fi
if [ "$live" = "null" ] && [ -z "$(find "$c" -mmin -${15} 2>/dev/null)" ]; then
  tok=$(security find-generic-password -s "Claude Code-credentials" -w 2>/dev/null | jq -r '.claudeAiOauth.accessToken // empty' 2>/dev/null)
  [ -n "$tok" ] && printf 'Authorization: Bearer %s\\n' "$tok" | curl -q -sSf -m ${10} https://api.anthropic.com/api/oauth/usage -H @- -H "anthropic-beta: oauth-2025-04-20" > "$c.tmp" 2>/dev/null && mv "$c.tmp" "$c" || rm -f "$c.tmp" "$c"
fi
api=$(cat "$c" 2>/dev/null)
printf '{"live":%s,"api":%s}' "$live" "\${api:-null}"`;
const CODEX = `[ -s "$HOME/.codex/auth.json" ] || exit 0
ls -t "$HOME"/.codex/sessions/*/*/*/*.jsonl 2>/dev/null | while IFS= read -r f; do
  v=$(grep '"primary":{' "$f" | tail -n 1 | jq -c '.. | objects | select(has("rate_limits")) | .rate_limits | select(.primary) | {primary, secondary}' 2>/dev/null)
  if [ -n "$v" ]; then printf '%s\n' "$v"; break; fi
done`;
const OPENCODE_RESET_HOUR = 9;
const OPENCODE = `sqlite3 -readonly "$HOME/.local/share/opencode/opencode.db" "
with x(r) as (select time_created+json_extract(data,'$.error.retryAfterMs') from session_message
    where type='assistant' and json_extract(data,'$.error.type')='provider.free-limit'),
n(t) as (select strftime('%s','now')*1000),
b(r) as (select max(r) from x),
w(s) as (select coalesce(
    (select r+(case when r<=(select t from n) then ((select t from n)-r)/86400000
      else -(((r-(select t from n))+86399999)/86400000) end)*86400000 from b),
    strftime('%s', datetime('now','localtime','-${OPENCODE_RESET_HOUR} hours','start of day','+${OPENCODE_RESET_HOUR} hours','utc'))*1000) from n)
select coalesce(sum(json_extract(data,'$.tokens.input')+json_extract(data,'$.tokens.output')+json_extract(data,'$.tokens.reasoning')
    +coalesce(json_extract(data,'$.tokens.cache.read'),0)+coalesce(json_extract(data,'$.tokens.cache.write'),0)),0),
  (s+86400000)/1000,
  (select r is not null from b)
from session_message, w where type in ('assistant','compaction') and time_created >= s
  and json_extract(data,'$.model.providerID')='opencode' and json_extract(data,'$.model.id') like '%-free'" 2>/dev/null`;
const present = (value) => Boolean(value);
const field = (value, key) => isRecord(value) ? value[key] : void 0;
const formatTokens = (n) => {
	if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
	if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
	return `${n}`;
};
const sh = async (execFn, script) => {
	try {
		const r = await execFn("sh", ["-c", script], { timeout: USAGE__CHECK_SCRIPT_TIMEOUT_MS });
		return r.code === 0 ? r.stdout.trim() : "";
	} catch {
		return "";
	}
};
const json = (text) => {
	try {
		return text ? JSON.parse(text) : null;
	} catch {
		return null;
	}
};
const toSeconds = (epoch) => epoch > EPOCH_MS_FLOOR ? epoch / 1e3 : epoch;
const resetSeconds = (value) => {
	if (typeof value === "string") {
		const numeric = Number(value);
		if (value.trim() !== "" && Number.isFinite(numeric)) return toSeconds(numeric);
		const parsed = Date.parse(value);
		return Number.isFinite(parsed) ? parsed / 1e3 : null;
	}
	if (typeof value !== "number" || !Number.isFinite(value)) return null;
	return toSeconds(value);
};
const bucket = (id, windowMinutes, usedPercent, resetsAt, label) => {
	const at = resetSeconds(resetsAt);
	const over = at !== null && at <= Date.now() / 1e3;
	return {
		id,
		name: "",
		label,
		windowMinutes,
		usedPercent: over ? 0 : clampUsedPercent(usedPercent),
		resetTime: at === null || over ? null : (/* @__PURE__ */ new Date(at * 1e3)).toISOString(),
		...over ? { idleText: windowMinutes >= 10080 ? `${windowMinutes / 1440}d` : `${windowMinutes / 60}h` } : {}
	};
};
const reading = (provider, buckets) => buckets.length ? {
	provider,
	status: "ok",
	label: "",
	buckets
} : null;
const limitLabel = (limit) => {
	if (limit.kind === "session") return "5h";
	if (limit.kind === "weekly_all") return "wk";
	return limit.scope?.model?.display_name ?? limit.kind;
};
const fromUsageApi = (limits) => limits.map((l) => bucket(l.kind, l.kind === "session" ? 300 : USAGE__WEEKLY_WINDOW_MINUTES, l.percent, l.resets_at, limitLabel(l)));
const isLimitList = (value) => Array.isArray(value) && Boolean(value[0]?.kind);
const extraLabel = (key) => key.replace(/^seven_day_?/, "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) || "wk";
const extraClaude = (limits) => (typeof limits === "object" && limits !== null ? Object.entries(limits) : []).filter(([k, v]) => k !== "five_hour" && k !== "seven_day" && typeof field(v, "used_percentage") === "number").map(([k, v]) => bucket(k, USAGE__WEEKLY_WINDOW_MINUTES, field(v, "used_percentage"), field(v, "resets_at"), extraLabel(k)));
const fromApiSnapshot = (api) => {
	if (!api || api.api || api.bedrock) return null;
	if (isLimitList(api.limits)) return reading("claude", fromUsageApi(api.limits));
	return reading("claude", [
		api.five_hour && bucket("5h", 300, api.five_hour.used_percentage, api.five_hour.resets_at, "5h"),
		api.seven_day && bucket("7d", 10080, api.seven_day.used_percentage, api.seven_day.resets_at, "wk"),
		...extraClaude(api.limits)
	].filter(present));
};
const apiExtras = (api) => {
	if (!api || api.api || api.bedrock) return [];
	if (isLimitList(api.limits)) return fromUsageApi(api.limits).filter((b) => b.id !== "session" && b.id !== "weekly_all");
	return extraClaude(api.limits);
};
function parseClaudeStatusLine(rateLimits) {
	if (!rateLimits || typeof rateLimits !== "object") return null;
	const limits = rateLimits;
	const window = (id, minutes, label, w) => {
		if (!w || typeof w !== "object") return null;
		const pct = [w.used_percentage, w.utilization].find((v) => typeof v === "number") ?? null;
		if (pct === null) return null;
		return bucket(id, minutes, pct, w.resets_at, label);
	};
	const buckets = [window("5h", 300, "5h", limits.five_hour), window("7d", USAGE__WEEKLY_WINDOW_MINUTES, "wk", limits.seven_day)].filter(present);
	return buckets.length ? reading("claude", buckets) : null;
}
const codexWindowLabel = (minutes) => {
	if (minutes === 300) return "5h";
	if (minutes === 10080) return "wk";
	return `${minutes}m`;
};
async function checkLocalUsage(execFn, installed = null) {
	const [c, x, o] = await Promise.all([
		["claude", CLAUDE],
		["codex", CODEX],
		["opencode", OPENCODE]
	].map(([name, script]) => !installed || installed.has(name) ? sh(execFn, script) : ""));
	const claude = json(c);
	const codex = json(x);
	const live = parseClaudeStatusLine(claude?.live);
	const claudeReading = live ? {
		...live,
		buckets: [...live.buckets, ...apiExtras(claude?.api)]
	} : fromApiSnapshot(claude?.api);
	const [tokens, resetAt, fresh] = o.split("|").map(Number);
	const opencode = Number.isFinite(tokens) && Number.isFinite(resetAt) ? {
		provider: "opencode",
		status: "ok",
		label: "",
		buckets: [],
		text: fresh && !tokens ? "inactive" : `${formatTokens(tokens)} tokens`,
		resetTime: (/* @__PURE__ */ new Date(resetAt * 1e3)).toISOString()
	} : null;
	return [
		claudeReading,
		codex && reading("codex", [codex.primary, codex.secondary].filter(present).map((w) => bucket(String(w.window_minutes), w.window_minutes, w.used_percent, w.resets_at, codexWindowLabel(w.window_minutes)))),
		opencode
	].filter(present).map((r) => ({
		...r,
		detail: true
	}));
}

// src/services/usage/usage-sources.ts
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
	const pending = /* @__PURE__ */ new Set();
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
function visibleUsageReadings(readings) {
	return [...readings ?? []].filter((reading) => reading.text || reading.status === "error" && reading.provider !== "antigravity" || reading.status === "ok" && reading.buckets.length > 0).sort((a, b) => providerRank(a.provider) - providerRank(b.provider));
}

// src/composables/usage-refresh/refresh-gate.ts
function canStartUsageRefresh(gate, now, force) {
	if (gate.isRefreshing) return false;
	return force || now - gate.lastRefresh >= 2e3;
}

// src/composables/bottom-status-bar/status-polling.ts
function startStatusPolling(cx, handlers) {
	let active = true;
	const timers = [];
	handlers.refreshUsage(cx);
	const cancelWatches = watchUsageFolders(cx, (jobCx) => {
		if (active) handlers.refreshUsage(jobCx);
	});
	handlers.startFollow(cx);
	cx.spawn(async (jobCx) => {
		while (active) try {
			const command = await nextCommand();
			if (active && command === "refresh") handlers.refreshUsage(jobCx, true);
		} catch (error) {
			if (active) throw error;
			return;
		}
	});
	timers.push(cx.timer.every(BOTTOM_STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS, (tickCx) => {
		if (active) handlers.refreshUsage(tickCx);
	}));
	return () => {
		active = false;
		for (const timer of timers) if (timer && typeof timer === "object" && "cancel" in timer && typeof timer.cancel === "function") timer.cancel();
		cancelWatches();
	};
}
var StatusUsageCoordinator = class {
	readings = null;
	isRefreshing = false;
	lastRefresh = 0;
	generation = 0;
	active = true;
	stopPolling;
	start(cx, startFollow) {
		this.stop();
		this.active = true;
		this.readings = null;
		this.lastRefresh = 0;
		this.stopPolling = startStatusPolling(cx, {
			refreshUsage: (jobCx, force) => this.refreshUsage(jobCx, force),
			startFollow
		});
	}
	stop() {
		this.active = false;
		this.generation++;
		this.stopPolling?.();
		this.stopPolling = void 0;
		this.isRefreshing = false;
	}
	refreshUsage(cx, force = false) {
		const now = Date.now();
		if (!this.active || !canStartUsageRefresh(this, now, force)) return;
		this.isRefreshing = true;
		this.lastRefresh = now;
		const generation = this.generation;
		cx.notify();
		cx.spawn(async (jobCx) => {
			try {
				const readings = await readProviderUsage();
				if (generation === this.generation) this.readings = readings;
			} catch {} finally {
				if (generation === this.generation) {
					this.isRefreshing = false;
					jobCx.notify();
				}
			}
		});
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

// src/services/worktrees/wt-follow.ts
const FOLLOW_STATE_KEY = "wt-follow.moved";
function parseForegroundCwd(stdout) {
	const parsed = JSON.parse(stdout);
	const foreground = typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? parsed.foreground : null;
	return (typeof foreground === "object" && foreground !== null && !Array.isArray(foreground) ? foreground.cwd : null) ?? null;
}
async function till(cx, ok, pollMs, waitMs) {
	for (let i = 0; i < waitMs / pollMs; i++) {
		if (ok()) return true;
		await cx.sleep(pollMs);
	}
	return ok();
}
async function ensureTargetSpace(move, known, cx, pollMs, waitMs) {
	const existing = known.find((s) => s.checkout?.top === move.to);
	if (existing) return {
		target: existing,
		spareTab: null
	};
	run(HERDR__COMMAND_ID.spaceNew, {
		folder: move.to,
		focus: false
	});
	await till(cx, () => (spaces() ?? []).some((s) => s.folder === move.to), pollMs, waitMs);
	const target = (spaces() ?? []).find((s) => s.folder === move.to);
	if (!target) return null;
	return {
		target,
		spareTab: (target.tabs ?? [])[0]?.id ?? null
	};
}
function landedTab(move, target) {
	const tab = (panes() ?? []).find((p) => p.terminal === move.terminal)?.tab;
	const space = (spaces() ?? []).find((s) => s.id === target.id);
	return tab && (space?.tabs ?? []).some((t) => t.id === tab) ? tab : null;
}
async function moveTerminalInto(move, target, cx, pollMs, waitMs) {
	const source = (spaces() ?? []).find((s) => s.id === move.from.space);
	if (move.from.onlyTerminal && source) run(HERDR__COMMAND_ID.tabNew, {
		space: source.id,
		folder: source.folder,
		focus: false
	});
	run(HERDR__COMMAND_ID.spaceSelect, { id: target.id });
	await till(cx, () => (spaces() ?? []).find((s) => s.active)?.id === target.id, pollMs, waitMs);
	run(HERDR__COMMAND_ID.terminalPark, { terminal: move.terminal });
	await till(cx, () => !(panes() ?? []).some((p) => p.terminal === move.terminal), pollMs, waitMs);
	run(HERDR__COMMAND_ID.terminalKeep, {
		terminal: move.terminal,
		place: "tab"
	});
	const landed = () => landedTab(move, target);
	if (landed()) return landed();
	await till(cx, () => Boolean(landed()), pollMs, waitMs);
	return landed();
}
function finishMove(move, tabId, spareTab, before) {
	run(HERDR__COMMAND_ID.tabRename, {
		id: tabId,
		name: move.from.tabName || move.app
	});
	if (spareTab && spareTab !== tabId) run(PANE__COMMAND_ID.closeTab, { id: spareTab });
	setShared(FOLLOW_STATE_KEY, {
		...shared("wt-follow.moved") ?? {},
		[move.terminal]: move.to
	});
	if (!move.from.active && before) run(HERDR__COMMAND_ID.spaceSelect, { id: before });
	notify({
		title: `${move.app} is in ${move.branch || move.to.split("/").pop()}`,
		body: `Its tab moved to ${move.to}.`,
		level: "success"
	});
}
async function moveIntoWorktree(move, known, cx, pollMs, waitMs) {
	const before = (spaces() ?? []).find((s) => s.active)?.id ?? null;
	const found = await ensureTargetSpace(move, known, cx, pollMs, waitMs);
	if (!found) return;
	const tabId = await moveTerminalInto(move, found.target, cx, pollMs, waitMs);
	if (!tabId) {
		notify({
			title: `${move.app} lost its pane`,
			body: "It is still running without one; keep it from the Agents list.",
			level: "error"
		});
		return;
	}
	finishMove(move, tabId, found.spareTab, before);
}
function parseCheckout(out) {
	const lines = String(out ?? "").trim().split(/\r?\n/);
	if (lines.length < 3 || !lines[0]) return null;
	const [top, gitdir, common, branch] = lines;
	if (!gitdir) return null;
	return {
		top,
		gitdir,
		common: common || gitdir,
		branch: branch || null
	};
}
const isLinked = (checkout) => Boolean(checkout?.top && checkout.gitdir !== checkout.common);
async function readCheckout$1(folder, exec) {
	try {
		const result = await exec("git", [
			"-C",
			folder,
			"rev-parse",
			"--path-format=absolute",
			"--show-toplevel",
			"--git-dir",
			"--git-common-dir",
			"--abbrev-ref",
			"HEAD"
		]);
		return result.code === 0 ? parseCheckout(result.stdout) : null;
	} catch {
		return null;
	}
}
function linkedCheckoutOf(pane, cwds, cwdCheckouts) {
	if (!pane.terminal || !pane.program?.agent) return null;
	const cwd = cwds[pane.terminal];
	const there = cwd ? cwdCheckouts[cwd] : null;
	return isLinked(there) ? there : null;
}
function ownSpaceOf(pane, workspaceSpaces) {
	const space = workspaceSpaces.find((s) => (s.tabs ?? []).some((t) => t.id === pane.tab));
	return space && !space.machine ? space : null;
}
function moveFor(pane, terminal, there, space, paneRows) {
	const tab = (space.tabs ?? []).find((t) => t.id === pane.tab);
	return {
		terminal,
		app: pane.program?.name || pane.app || "Agent",
		to: there.top,
		branch: there.branch,
		from: {
			space: space.id,
			folder: space.folder,
			tab: pane.tab,
			active: Boolean(space.active),
			tabName: tab?.named ? tab.name : null,
			onlyTerminal: paneRows.filter((p) => p.terminal && (space.tabs ?? []).some((t) => t.id === p.tab)).length === 1
		}
	};
}
function planPane(pane, input) {
	const there = linkedCheckoutOf(pane, input.cwds, input.cwdCheckouts);
	if (!there || !pane.terminal) return null;
	const space = ownSpaceOf(pane, input.spaces);
	if (!space) return null;
	const from = space.checkout;
	if (!from?.top || from.common !== there.common) return null;
	if (there.top === from.top) return null;
	if (input.moved[pane.terminal] === there.top) return null;
	return moveFor(pane, pane.terminal, there, space, input.panes);
}
function planFollow({ spaces: workspaceSpaces = [], panes: paneRows = [], cwds = {}, cwdCheckouts = {}, moved = {} }) {
	for (const pane of paneRows) {
		const move = planPane(pane, {
			spaces: workspaceSpaces,
			panes: paneRows,
			cwds,
			cwdCheckouts,
			moved
		});
		if (move) return move;
	}
	return null;
}

// src/services/worktrees/checkout-query.ts
const isAgentPane = (pane) => Boolean(pane.terminal && pane.program?.agent);
async function readCheckout(folder, cache) {
	const hit = cache?.get(folder);
	if (hit && Date.now() - hit.at < 6e4) return hit.value;
	const value = await readCheckout$1(folder, exec);
	cache?.set(folder, {
		at: Date.now(),
		value
	});
	return value;
}
async function readAgentCwds(agentPanes) {
	const cwds = {};
	for (const pane of agentPanes) {
		cwds[pane.terminal] = typeof pane.cwd === "string" && pane.cwd ? pane.cwd : null;
		if (cwds[pane.terminal]) continue;
		try {
			const r = await hc([
				"get",
				pane.terminal,
				"--json"
			]);
			if (r.code === 0) cwds[pane.terminal] = parseForegroundCwd(r.stdout);
		} catch {}
	}
	return cwds;
}
async function withCheckouts(snapshot, checkouts, read) {
	const known = [];
	for (const space of snapshot) {
		if (!space.machine && !checkouts.has(space.folder)) checkouts.set(space.folder, await read(space.folder));
		known.push({
			...space,
			checkout: space.machine ? null : checkouts.get(space.folder) ?? null
		});
	}
	return known;
}

// src/services/worktrees/follow-terminal.ts
function movedState() {
	return shared("wt-follow.moved") ?? {};
}

// src/composables/bottom-status-bar/worktree-follow.ts
const isPresent = (value) => Boolean(value);
var WorktreeFollow = class {
	busy = false;
	checkouts;
	generation = 0;
	active = true;
	timer;
	start(cx) {
		this.stop();
		if (checking()) return;
		this.active = true;
		this.checkouts = /* @__PURE__ */ new Map();
		const generation = this.generation;
		this.timer = cx.timer.every(BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_INTERVAL_MS, (tickCx) => {
			if (generation === this.generation) this.tick(tickCx);
		});
	}
	stop() {
		this.active = false;
		this.generation++;
		if (this.timer && typeof this.timer === "object" && "cancel" in this.timer && typeof this.timer.cancel === "function") this.timer.cancel();
		this.timer = void 0;
	}
	checkout(folder) {
		return readCheckout(folder, this.checkouts);
	}
	agentCwds(agentPanes) {
		return readAgentCwds(agentPanes);
	}
	knownSpaces(snapshot, checkouts = /* @__PURE__ */ new Map()) {
		return withCheckouts(snapshot, checkouts, (folder) => this.checkout(folder));
	}
	tick(cx) {
		if (!this.active || this.busy) return;
		const agentPanes = (panes() ?? []).filter(isAgentPane);
		if (!agentPanes.length) return;
		this.busy = true;
		const generation = this.generation;
		cx.spawn(async (jobCx) => {
			try {
				const cwds = await this.agentCwds(agentPanes);
				const checkouts = /* @__PURE__ */ new Map();
				for (const cwd of new Set(Object.values(cwds).filter(isPresent))) checkouts.set(cwd, await this.checkout(cwd));
				const known = await this.knownSpaces(spaces() ?? [], checkouts);
				const move = planFollow({
					spaces: known,
					panes: agentPanes,
					cwds,
					cwdCheckouts: Object.fromEntries(checkouts),
					moved: movedState()
				});
				if (move && generation === this.generation) await this.move(move, known, jobCx);
			} finally {
				this.busy = false;
			}
		});
	}
	async move(move, known, cx) {
		await moveIntoWorktree(move, known, cx, 50, BOTTOM_STATUS_BAR__WORKTREE_FOLLOW_WAIT_MS);
	}
};

// src/config/definitions/mod-ids.ts
const MOD__FLOATING_WORKSPACE_ID = `${APP_PREFIX}-floating-workspace`;

// src/declarative-ui/definitions/bottom-status-bar/native-bottom-status-bar.ts
const letterFor = (provider) => (provider.trim()[0] ?? "?").toUpperCase();
function sharedAsset(path) {
	return BOTTOM_STATUS_BAR__SHARED_ASSET_PATHS[path] ?? `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`;
}
function hostSummary() {
	const hosts = (machines() ?? []).filter((machine) => machine.name !== null);
	return {
		connected: hosts.filter((machine) => machine.layout === "ready").length,
		known: hosts.length > 0 && !hosts.some((machine) => machine.layout === "loading")
	};
}
function statusTheme() {
	const t = theme();
	return {
		surface: themeColor(t.surface),
		border: themeColor(t.border),
		raised: themeColor(t.raised),
		hover: themeColor(t.hover),
		foreground: themeColor(t.foreground),
		muted: themeColor(t.muted),
		blocked: themeColor(t.blocked),
		done: themeColor(t.done)
	};
}
function maintenanceSegment(t, id, iconName, label, opts = {}) {
	return h_flex().id(id).gap(5).px(3).py(2).rounded(3).items_center().text_size(9).text_color(opts.muted ? t.muted : t.foreground).when(Boolean(opts.on), (el) => el.role("button").accessibility_label(label).tooltip(label).cursor_pointer().hover((s) => s.bg(INTERACTIVE_CONTROL__HOVER_COLOR).text_color(t.foreground)).on_click(() => opts.on?.())).child(svg(iconName === "refresh-cw" ? PRODUCT_ASSET__REFRESH_CW_SVG : sharedAsset(`${PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR}${iconName}.svg`)).size(10).flex_none().text_color(opts.iconColor ?? t.muted).when(Boolean(opts.spin), (el) => el.spin(SPINNER__PERIOD_MS))).child(label);
}
const openSettings = (section) => () => run("app.settings", { section });
function hostsSegment(t, hosts) {
	return maintenanceSegment(t, BOTTOM_STATUS_BAR__HOSTS_SEGMENT_ID, "server", `${hosts.connected} host${hosts.connected === 1 ? "" : "s"}`, {
		muted: true,
		on: openSettings("machines")
	});
}
function floatingWorkspaceTrigger(t) {
	const floatOpen = shared(`${MOD__FLOATING_WORKSPACE_ID}.open`) === true;
	const floatAttention = !floatOpen && shared(`${MOD__FLOATING_WORKSPACE_ID}.attention`) === true;
	const floatLabel = floatOpen ? "Minimize Floating Workspace" : "Show Floating Workspace";
	const floatChord = (keys() ?? []).find((k) => k.action === `${MOD__FLOATING_WORKSPACE_ID}.toggle`)?.keys ?? "";
	return div().id(BOTTOM_STATUS_BAR__FLOATING_WORKSPACE_TRIGGER_ID).relative().size(17).flex_none().flex().items_center().justify_center().rounded(3).border_1().border_color(t.border).bg(t.raised).text_color(t.foreground).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground)).role("button").accessibility_label(floatAttention ? `${floatLabel}, new activity` : floatLabel).tooltip(floatChord ? `${floatLabel} (${floatChord})` : floatLabel).on_click(() => run(`${MOD__FLOATING_WORKSPACE_ID}.toggle`)).child(svg(PRODUCT_ASSET__PANELS_TOP_LEFT_SVG).size(14).flex_none()).when(floatAttention, (el) => el.child(div().absolute().top(2).right(2).size(5).rounded_full().flex_none().bg(FLOATING_WORKSPACE_ATTENTION_BADGE__COLOR).border_1().border_color(t.raised)));
}
function providerLogoIcon(t, provider, size) {
	const m = STATUS_BAR_PROVIDER_LOGO_ICONS[provider];
	if (m?.image) return image(sharedAsset(`${PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR}${m.path}`)).w(size).h(size).flex_none().rounded(2);
	if (m) return svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR}${m.path}`)).size(size).flex_none();
	return div().size(size).flex_none().flex().items_center().justify_center().text_size(9).text_color(t.muted).child(letterFor(provider));
}
const usageBar = (t, usedPercent) => {
	const segmentPercent = 100 / 5;
	return h_flex().w(80).h(5).flex_none().gap(2).children(Array.from({ length: 5 }, (_, i) => div().flex_1().h(5).rounded(2).bg(t.raised).child(div().h(5).rounded(2).bg(t.foreground).w(`${Math.min(100, Math.max(0, (usedPercent - i * segmentPercent) * (100 / segmentPercent)))}%`))));
};
function detailPart([pct, rest]) {
	const badge = pct === null ? [] : [div().px(5).py(1).line_height(USAGE_PERCENT_BADGE__LINE_HEIGHT_RATIO).rounded_full().bg(USAGE_PERCENT_BADGE__BACKGROUND_COLOR).text_color(USAGE_PERCENT_BADGE__TEXT_COLOR).child(pct)];
	return h_flex().gap(4).items_center().children(badge).child(div().child(rest));
}
function usageDetailChip(t, reading) {
	const first = reading.buckets[0];
	const parts = formatUsageDetailParts(reading);
	return h_flex().gap(7).items_center().child(providerLogoIcon(t, reading.provider, 11)).children(first ? [usageBar(t, first.usedPercent)] : []).child(h_flex().gap(5).items_center().text_color(t.foreground).children(parts.flatMap((x, i) => i ? [div().text_color(t.muted).child("·"), detailPart(x)] : [detailPart(x)])));
}
function usageChip(t, reading) {
	if (reading.detail) {
		const view = usageDetailChip(t, reading);
		return reading.tooltip ? view.tooltip(reading.tooltip) : view;
	}
	const tightest = reading.status === "ok" ? getTightestUsageBucket(reading.buckets) : null;
	if (tightest) return h_flex().gap(5).items_center().child(providerLogoIcon(t, reading.provider, 11)).child(div().text_color(t.foreground).child(`${tightest.usedPercent}% ${formatBucketChipLabel(tightest)}`));
	return h_flex().gap(3).items_center().text_color(t.muted).child(providerLogoIcon(t, reading.provider, 11)).child(svg(PRODUCT_ASSET__TRIANGLE_ALERT_SVG).size(9).flex_none().text_color(t.muted)).child(div().text_size(11).child(reading.label));
}
var BottomStatusBar = class extends View {
	usage = new StatusUsageCoordinator();
	worktreeFollow = new WorktreeFollow();
	init(_props, cx) {
		this.usage.start(cx, (jobCx) => this.worktreeFollow.start(jobCx));
	}
	close() {
		this.usage.stop();
		this.worktreeFollow.stop();
	}
	render() {
		const t = statusTheme();
		const readings = this.usage.readings;
		const drawn = visibleUsageReadings(readings);
		return h_flex().w_full().h(20).min_h(20).flex_none().pl(0).pr(10).gap(13).items_center().bg(t.surface).border_t(1).border_color(t.border).text_size(10).text_color(t.foreground).child(this.usageCluster(t, readings, drawn)).child(this.maintenanceGroup(t));
	}
	usageCluster(t, readings, drawn) {
		return h_flex().flex_1().min_w(0).items_center().gap(10).child(h_flex().gap(10).items_center().px(3).py(2).rounded(3).text_size(9).role("button").cursor_pointer().hover((s) => s.bg(INTERACTIVE_CONTROL__HOVER_COLOR)).when(drawn.length > 0 || readings === null, (el) => el.child(div().text_color(t.muted).child("Used"))).when(readings === null, (el) => el.children(["antigravity", "omp"].map((p) => h_flex().gap(5).items_center().text_color(t.muted).child(providerLogoIcon(t, p, 11)).child(div().child("···"))))).children(drawn.map((reading) => usageChip(t, reading)))).child(this.refreshUsageButton(t));
	}
	refreshUsageButton(t) {
		return h_flex().id(BOTTOM_STATUS_BAR__REFRESH_USAGE_BUTTON_ID).px(REFRESH_USAGE_BUTTON__PADDING_X_PX).py(2).rounded(3).items_center().justify_center().role("button").accessibility_label("Refresh rate limits").tooltip("Refresh usage data").cursor_pointer().hover((s) => s.bg(INTERACTIVE_CONTROL__HOVER_COLOR)).on_click((_event, clickCx) => this.usage.refreshUsage(clickCx, true)).child(svg(PRODUCT_ASSET__REFRESH_CW_SVG).size(9).flex_none().text_color(t.muted).when(this.usage.isRefreshing, (el) => el.spin(SPINNER__PERIOD_MS).text_color(t.foreground)));
	}
	maintenanceGroup(t) {
		const up = updates();
		const hosts = hostSummary();
		return h_flex().gap(10).items_center().when(up.core.updating, (el) => el.child(maintenanceSegment(t, BOTTOM_STATUS_BAR__CORE_UPDATING_SEGMENT_ID, "refresh-cw", "Updating", {
			spin: true,
			on: openSettings("updates")
		}))).when(!up.core.updating && Boolean(up.core.error), (el) => el.child(maintenanceSegment(t, BOTTOM_STATUS_BAR__CORE_UPDATE_FAILED_SEGMENT_ID, "alert-circle", "1 server update failed", {
			iconColor: t.blocked,
			on: openSettings("updates")
		}))).when(Boolean(up.app.ready), (el) => el.child(maintenanceSegment(t, BOTTOM_STATUS_BAR__APP_UPDATE_READY_SEGMENT_ID, "circle-check", "Update ready", {
			iconColor: t.done,
			on: openSettings("updates")
		}))).when(hosts.known, (el) => el.child(hostsSegment(t, hosts))).child(floatingWorkspaceTrigger(t));
	}
};

export { BottomStatusBar as default };