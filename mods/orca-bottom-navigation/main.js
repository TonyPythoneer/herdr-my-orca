import { View, div, svg } from "gpui-kit";
import { Button, h_flex } from "gpui-base";
import { appHome, checking, exec, home, layout, nextCommand, notify, readTextFile, run, setShared, shared, theme, writeTextFile } from "herdr";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_ASSET_PREFIX__BOTTOM_NAVIGATION = `mods/${APP_PREFIX}-bottom-navigation/`;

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

// src/config/system-settings/usage-policy.ts
const USAGE__WEEKLY_WINDOW_MINUTES = 10080;

// src/config/definitions/mod-ids.ts
const MOD__HEADER_ID = `${APP_PREFIX}-header`;
const MOD__BOTTOM_NAVIGATION_ID = `${APP_PREFIX}-bottom-navigation`;

// src/config/system-settings/task-policy.ts
const TASK__RETRY_INTERVAL_MS = 12e4;
const TASK__SLOW_RETRY_INTERVAL_MS = 18e5;
const TASK__TIMEOUT_MS = 18e4;
const TASK__USAGE_RESET_CHECK_MAX_AGE_MS = 3e5;
const TASK__SCAN_COMMAND = `${MOD__BOTTOM_NAVIGATION_ID}.tasks-scan`;
const TASK__PING_PROMPT = "ping";
const TASK__CLAUDE_PING_ARGV = [
	AGENT.claude,
	"-p",
	TASK__PING_PROMPT,
	"--model",
	"haiku",
	"--effort",
	"low"
];
const TASK__CLAUDE_RESET_PING_ID = "claude-reset-ping";
const TASK__CLAUDE_RESET_PING_NAME = "Claude reset ping";
const TASK__CODEX_RESET_PING_ID = "codex-reset-ping";
const TASK__CODEX_RESET_PING_NAME = "Codex reset ping";
const TASK__DEFAULT_CODEX_MODEL = "gpt-5.6-luna";
const TASK__WINDOW_MINUTES = {
	h5: 300,
	wk: USAGE__WEEKLY_WINDOW_MINUTES
};

// src/config/definitions/tasks-storage.ts
const TASKS_FILE = "tasks.json";

// src/services/tasks/tasks.ts
const FILE$1 = `${appHome()}/${TASKS_FILE}`;
const SHARED = {
	text: "tasks.text",
	config: "tasks.config",
	error: "tasks.error",
	resets: "tasks.resets",
	state: "tasks.state",
	request: "tasks.request"
};
const MS_PER_SECOND = 1e3;
const MS_PER_MINUTE = 60 * MS_PER_SECOND;
const PROVIDERS = {
	claude: true,
	codex: true
};
const NOT_RUN_CODE = -1;
const DAILY_TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const prop = (value, key) => value?.[key];
function defaultTasks(options = {}) {
	const codexModel = typeof options.codexModel === "string" && options.codexModel ? options.codexModel : TASK__DEFAULT_CODEX_MODEL;
	return {
		version: 1,
		tasks: [{
			id: TASK__CLAUDE_RESET_PING_ID,
			name: TASK__CLAUDE_RESET_PING_NAME,
			enabled: true,
			agent: "claude",
			trigger: {
				type: "reset",
				provider: "claude",
				window: "h5",
				delaySeconds: 5
			},
			argv: [...TASK__CLAUDE_PING_ARGV],
			cwd: null
		}, {
			id: TASK__CODEX_RESET_PING_ID,
			name: TASK__CODEX_RESET_PING_NAME,
			enabled: true,
			agent: "codex",
			trigger: {
				type: "reset",
				provider: "codex",
				window: "h5",
				delaySeconds: 5
			},
			argv: [
				"codex",
				"exec",
				"--skip-git-repo-check",
				"-m",
				codexModel,
				"-c",
				"model_reasoning_effort=low",
				TASK__PING_PROMPT
			],
			cwd: null
		}]
	};
}
function parseTasks(text) {
	if (text == null || String(text).trim() === "") return {
		config: defaultTasks(),
		error: null,
		seeded: true
	};
	let data;
	try {
		data = JSON.parse(String(text));
	} catch {
		return {
			config: null,
			error: "tasks.json is not valid JSON.",
			seeded: false
		};
	}
	if (!isObjectLike(data) || Array.isArray(data)) return {
		config: null,
		error: "tasks.json must contain a JSON object.",
		seeded: false
	};
	const taskValues = data.tasks;
	if (!Array.isArray(taskValues)) return {
		config: null,
		error: "tasks.json needs a `tasks` list.",
		seeded: false
	};
	const tasks = taskValues;
	for (const [index, task] of tasks.entries()) {
		const problem = taskProblem(task, index);
		if (problem) return {
			config: null,
			error: problem,
			seeded: false
		};
	}
	return {
		config: {
			...data,
			version: data.version ?? 1,
			tasks: tasks.map((task) => ({
				...task,
				enabled: task.enabled !== false
			}))
		},
		error: null,
		seeded: false
	};
}
const isNonEmptyString = (value) => typeof value === "string" && value !== "";
const isObjectLike = (value) => Boolean(value) && typeof value === "object";
const objectOrNull = (value) => isObjectLike(value) ? value : null;
const isArgvOfStrings = (argv) => Array.isArray(argv) && argv.length > 0 && argv.every((arg) => typeof arg === "string");
const hasOwn = (object, key) => Object.hasOwn(object, key);
function resetTriggerProblem(trigger, where) {
	if (!hasOwn(PROVIDERS, trigger.provider)) return `${where} needs trigger.provider "claude" or "codex".`;
	if (!hasOwn(TASK__WINDOW_MINUTES, trigger.window)) return `${where} needs trigger.window "h5" or "wk".`;
	return null;
}
function triggerProblem(trigger, where) {
	if (!isObjectLike(trigger)) return `${where} needs a trigger.`;
	if (trigger.type === "daily") return DAILY_TIME.test(String(trigger.time ?? "")) ? null : `${where} needs a trigger time as HH:MM.`;
	if (trigger.type === "reset") return resetTriggerProblem(trigger, where);
	return `${where} needs trigger.type "reset" or "daily".`;
}
function taskProblem(task, index) {
	const where = `Task ${index + 1}`;
	if (!isObjectLike(task)) return `${where} must be an object.`;
	if (!isNonEmptyString(task.id)) return `${where} needs an id.`;
	if (!isNonEmptyString(task.name)) return `${where} needs a name.`;
	if (!isArgvOfStrings(task.argv)) return `${where} needs a non-empty argv list of strings.`;
	return triggerProblem(task.trigger, where);
}
function serializeTasks(config) {
	return `${JSON.stringify({
		version: prop(config, "version") ?? 1,
		tasks: prop(config, "tasks") ?? []
	}, null, 2)}\n`;
}
function windowMinutes(window) {
	return hasOwn(TASK__WINDOW_MINUTES, window) ? TASK__WINDOW_MINUTES[window] : TASK__WINDOW_MINUTES.h5;
}
function nextRunAt(task, ctx = {}) {
	const now = ctx.now ?? Date.now();
	const trigger = prop(task, "trigger") ?? {};
	if (prop(trigger, "type") === "daily") return nextDailyRun(task, trigger, now);
	if (prop(trigger, "type") === "reset") return nextResetRun(task, trigger, ctx.resets, now);
	return null;
}
function nextDailyRun(task, trigger, now) {
	const owed = latestDaily(prop(trigger, "time"), now);
	const lastAt = prop(prop(task, "last"), "at");
	if (owed !== null && owed > (typeof lastAt === "number" ? lastAt : 0)) return owed;
	return nextDaily(prop(trigger, "time"), now);
}
function nextResetRun(task, trigger, resets, now) {
	const last = objectOrNull(prop(task, "last"));
	const lastAt = typeof last?.at === "number" ? last.at : null;
	if (lastAt !== null && last?.code !== 0) return retryAt(lastAt, last?.fails);
	const reported = prop(resets, prop(trigger, "provider"));
	if (isUnmetered(trigger, reported)) return null;
	const window = prop(trigger, "window");
	const reset = prop(reported, window);
	if (typeof reset === "number") {
		const deadline = reset + pingDelayMs(trigger);
		if (deadline > now) return deadline;
	}
	const heldUntil = lastAt === null ? 0 : lastAt + windowMinutes(window) * MS_PER_MINUTE;
	return Math.max(now, heldUntil);
}
const isUnmetered = (trigger, reported) => prop(trigger, "window") === "h5" && prop(reported, "metered5h") === false;
function retryAt(lastAt, fails) {
	return lastAt + (Number(fails ?? 1) < 4 ? TASK__RETRY_INTERVAL_MS : TASK__SLOW_RETRY_INTERVAL_MS);
}
const pingDelayMs = (trigger) => Math.max(0, Number(prop(trigger, "delaySeconds") ?? 5)) * MS_PER_SECOND;
function isDue(task, ctx = {}) {
	const next = nextRunAt(task, ctx);
	return typeof next === "number" && next <= (ctx.now ?? Date.now());
}
function nextDaily(time, now = Date.now()) {
	const at = dailyAt(time, now);
	if (at === null) return null;
	if (at <= now) {
		const next = new Date(now);
		next.setHours(new Date(at).getHours(), new Date(at).getMinutes(), 0, 0);
		next.setDate(next.getDate() + 1);
		return next.getTime();
	}
	return at;
}
function latestDaily(time, now = Date.now()) {
	const at = dailyAt(time, now);
	return at !== null && at <= now ? at : null;
}
function dailyAt(time, now) {
	const match = DAILY_TIME.exec(String(time ?? ""));
	if (!match) return null;
	const at = new Date(now);
	at.setHours(Number(match[1]), Number(match[2]), 0, 0);
	return at.getTime();
}
function recordRun(task, run) {
	const fails = run.code === 0 ? 0 : Number(prop(prop(task, "last"), "fails") ?? 0) + 1;
	return {
		at: run.at,
		code: run.code,
		note: run.note ?? "",
		fails
	};
}
function tail(text, max = 300) {
	const lines = String(text ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
	const line = lines.length ? lines[lines.length - 1] : "";
	return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}
async function runTask(execFn, task, options = {}) {
	const rawArgv = prop(task, "argv");
	const argv = Array.isArray(rawArgv) ? rawArgv.filter((arg) => typeof arg === "string") : [];
	if (argv.length === 0) return {
		at: Date.now(),
		code: NOT_RUN_CODE,
		note: "This task has no argv."
	};
	try {
		const result = await execFn(argv[0], argv.slice(1), execOptions(task, options));
		const exitCode = prop(result, "code");
		const code = typeof exitCode === "number" && Number.isFinite(exitCode) ? exitCode : 0;
		return {
			at: Date.now(),
			code,
			note: noteOf(result, code)
		};
	} catch (error) {
		return {
			at: Date.now(),
			code: NOT_RUN_CODE,
			note: tail(String(prop(error, "message") ?? error))
		};
	}
}
function execOptions(task, options) {
	const cwd = options.cwd ?? prop(task, "cwd");
	return {
		...cwd ? { cwd } : {},
		timeout: options.timeout ?? 18e4
	};
}
function noteOf(result, code) {
	const [preferred, alternate] = code === 0 ? [prop(result, "stdout"), prop(result, "stderr")] : [prop(result, "stderr"), prop(result, "stdout")];
	return tail(preferred) || tail(alternate);
}
const RESET_SCRIPT = `d="$HOME/.cache/herdr-usage"
live=null; api=null
if [ -s "$d/claude-statusline.json" ]; then live=$(cat "$d/claude-statusline.json" 2>/dev/null); fi
if [ -s "$d/claude-oauth.json" ]; then api=$(cat "$d/claude-oauth.json" 2>/dev/null); fi
[ -n "$live" ] || live=null
[ -n "$api" ] || api=null
codex=null
if [ -s "$HOME/.codex/auth.json" ]; then
  codex=$(ls -t "$HOME"/.codex/sessions/*/*/*/*.jsonl 2>/dev/null | while IFS= read -r f; do
    v=$(grep '"rate_limits"' "$f" 2>/dev/null | tail -n 1 | jq -c '.. | objects | select(has("rate_limits")) | .rate_limits | select(.primary != null or .secondary != null) | {primary, secondary}' 2>/dev/null)
    if [ -n "$v" ]; then printf '%s' "$v"; break; fi
  done)
  [ -n "$codex" ] || codex=null
fi
printf '{"claude":{"live":%s,"api":%s},"codex":%s}' "$live" "$api" "$codex"`;
function parseResets(text) {
	let data = null;
	try {
		data = JSON.parse(String(text ?? ""));
	} catch {
		data = null;
	}
	return {
		claude: claudeResets(prop(data, "claude")),
		codex: codexResets(prop(data, "codex"))
	};
}
function emptyResets() {
	return {
		h5: null,
		wk: null,
		metered5h: null
	};
}
function claudeResets(payload) {
	if (!isObjectLike(payload)) return emptyResets();
	const liveSource = payload.live;
	const live = prop(liveSource, "rate_limits") ?? liveSource ?? null;
	const api = payload.api ?? null;
	let h5 = resetMs(prop(prop(live, "five_hour"), "resets_at"));
	let wk = resetMs(prop(prop(live, "seven_day"), "resets_at"));
	const snapshot = apiResets(api);
	h5 = newest(h5, snapshot.h5);
	wk = newest(wk, snapshot.wk);
	return {
		h5,
		wk,
		metered5h: claudeMetersSession(live, api)
	};
}
function claudeMetersSession(live, api) {
	const liveWindows = isObjectLike(live) ? live : null;
	const apiWindows = isObjectLike(api) ? api : null;
	if (isKeyedSession(apiWindows)) return null;
	if (liveWindows && "five_hour" in liveWindows) return true;
	if (apiWindows && apiReportsSession(apiWindows)) return true;
	return liveWindows || apiWindows ? false : null;
}
const isKeyedSession = (api) => Boolean(api?.api || api?.bedrock);
function apiReportsSession(api) {
	return Array.isArray(api.limits) ? api.limits.some((limit) => prop(limit, "kind") === "session") : "five_hour" in api;
}
function apiResets(api) {
	if (!isObjectLike(api)) return emptyResets();
	if (Array.isArray(api.limits)) {
		let h5 = null;
		let wk = null;
		for (const limit of api.limits) {
			if (prop(limit, "kind") === "session") h5 = newest(h5, resetMs(prop(limit, "resets_at")));
			if (prop(limit, "kind") === "weekly_all") wk = newest(wk, resetMs(prop(limit, "resets_at")));
		}
		return {
			h5,
			wk
		};
	}
	return {
		h5: resetMs(prop(prop(api, "five_hour"), "resets_at")),
		wk: resetMs(prop(prop(api, "seven_day"), "resets_at"))
	};
}
function codexResets(payload) {
	if (!isObjectLike(payload)) return emptyResets();
	const out = emptyResets();
	const reported = [payload.primary, payload.secondary].find(isObjectLike);
	if (reported) out.metered5h = Number(reported.window_minutes) === TASK__WINDOW_MINUTES.h5;
	const windows = [["h5", payload.primary], ["wk", payload.secondary]];
	for (const [id, value] of windows) {
		const window = isObjectLike(value) ? value : null;
		if (!window) continue;
		const bucket = Number(window.window_minutes) === TASK__WINDOW_MINUTES.wk ? "wk" : id;
		out[bucket] = newest(out[bucket], resetMs(window.resets_at));
	}
	return out;
}
const EPOCH_MS_FLOOR = 1e10;
const toEpochMs = (numeric) => numeric > EPOCH_MS_FLOOR ? numeric : numeric * MS_PER_SECOND;
function resetMs(value) {
	if (typeof value === "string" && value.trim() !== "") {
		const numeric = Number(value);
		if (Number.isFinite(numeric)) return toEpochMs(numeric);
		const parsed = Date.parse(value);
		return Number.isFinite(parsed) ? parsed : null;
	}
	if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
	return toEpochMs(value);
}
function newest(a, b) {
	if (a === null || a === void 0) return b ?? null;
	if (b === null || b === void 0) return a;
	return Math.max(a, b);
}
function queuedTaskId() {
	const request = objectOrNull(shared(SHARED.request));
	return typeof request?.id === "string" && typeof request.at === "number" && Number.isFinite(request.at) ? request.id : null;
}

// src/config/system-settings/bottom-navigation-policy.ts
const BOTTOM_NAVIGATION__TICK_INTERVAL_MS = 1e4;
const BOTTOM_NAVIGATION__USAGE_CHECK_TIMEOUT_MS = 2e4;

// src/composables/bottom-navigation/scheduler.ts
const FILE = `${appHome()}/${TASKS_FILE}`;
const SHELL = "sh";
const SCAN_COMMAND = "tasks-scan";
const NOT_STARTED_NOTE = "Could not start.";
const NOT_STARTED_CODE = -1;
const WARNING_LEVEL = "warning";
function publish(key, value) {
	if (JSON.stringify(shared(key)) !== JSON.stringify(value)) setShared(key, value);
}
async function codexModel() {
	try {
		const models = JSON.parse(await readTextFile(`${appHome()}/agent-config.json`) ?? "{}")?.catalog?.codex?.models ?? [];
		const id = models[models.length - 1]?.id;
		if (typeof id === "string" && id) return id;
	} catch {}
	return null;
}
async function load(state) {
	const text = await readTextFile(FILE);
	if (text === null) {
		const seed = defaultTasks({ codexModel: await codexModel() });
		const seeded = serializeTasks(seed);
		await writeTextFile(FILE, seeded, null);
		adopt(state, seeded, seed, "");
		return;
	}
	if (text === state.text) return;
	const parsed = parseTasks(text);
	adopt(state, text, parsed.config, parsed.error ?? "");
}
function adopt(state, text, config, error) {
	state.text = text;
	state.config = config;
	state.error = error;
	publish(SHARED.text, text);
	publish(SHARED.config, config);
	publish(SHARED.error, error);
}
async function checkUsageResets(state) {
	state.checkedAt = Date.now();
	try {
		const { stdout } = await exec(SHELL, ["-c", RESET_SCRIPT], { timeout: BOTTOM_NAVIGATION__USAGE_CHECK_TIMEOUT_MS });
		state.resets = parseResets(stdout);
		publish(SHARED.resets, state.resets);
	} catch {}
}
function snapshot(state, now) {
	const out = {};
	for (const task of state.config?.tasks ?? []) {
		const last = state.runs.get(task.id) ?? null;
		out[task.id] = {
			last,
			running: state.running.has(task.id),
			nextAt: task.enabled !== false ? nextRunAt({
				...task,
				last
			}, {
				now,
				resets: state.resets
			}) : null
		};
	}
	return out;
}
function publishState(state, now = Date.now()) {
	publish(SHARED.state, snapshot(state, now));
}
async function fire(state, task) {
	state.running.add(task.id);
	publishState(state);
	const last = recordRun({ last: state.runs.get(task.id) ?? null }, await runTask(exec, task, { cwd: task.cwd || home() }));
	state.runs.set(task.id, last);
	state.running.delete(task.id);
	state.checkedAt = 0;
	publishState(state);
	if (last.code !== 0) notify({
		title: `${task.name} failed`,
		body: last.code === NOT_STARTED_CODE ? last.note || NOT_STARTED_NOTE : `Exit ${last.code}${last.note ? ` · ${last.note}` : ""}`,
		level: WARNING_LEVEL
	});
}
async function serveRunRequest(state) {
	const id = queuedTaskId();
	if (id === null || !state.config) return;
	setShared(SHARED.request, null);
	const asked = state.config.tasks.find((task) => task.id === id);
	if (asked) await fire(state, asked);
	else notify({
		title: "Queued task no longer exists",
		body: id,
		level: WARNING_LEVEL
	});
}
async function runDueTasks(state, now) {
	for (const task of state.config?.tasks ?? []) {
		const last = state.runs.get(task.id) ?? null;
		if (task.enabled !== false && !state.running.has(task.id) && isDue({
			...task,
			last
		}, {
			now,
			resets: state.resets
		})) await fire(state, task);
	}
}
async function runCycle(state) {
	await load(state);
	if (Date.now() - state.checkedAt > 3e5) await checkUsageResets(state);
	publish(SHARED.error, state.error || "");
	const now = Date.now();
	await serveRunRequest(state);
	await runDueTasks(state, now);
	publishState(state);
}
function startTaskRunner(cx) {
	if (checking()) return () => {};
	let active = true;
	const state = {
		text: void 0,
		config: null,
		error: "",
		resets: {},
		checkedAt: 0,
		busy: false,
		runs: /* @__PURE__ */ new Map(),
		running: /* @__PURE__ */ new Set()
	};
	const tick = (tickCx) => {
		if (!active || state.busy) return;
		state.busy = true;
		tickCx.spawn(async () => {
			try {
				await runCycle(state);
			} catch (error) {
				publish(SHARED.error, String(error?.message ?? error));
			} finally {
				state.busy = false;
			}
		});
	};
	const timer = cx.timer.every(BOTTOM_NAVIGATION__TICK_INTERVAL_MS, (timerCx) => tick(timerCx));
	cx.spawn(async (jobCx) => {
		while (active) {
			const command = await nextCommand();
			if (!active) return;
			if (command === SCAN_COMMAND) tick(jobCx);
		}
	});
	tick(cx);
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

// src/config/definitions/ui-ids/bottom-navigation-ids.ts
const BOTTOM_NAVIGATION__AGENTS_BUTTON_ID = "bottom-navigation--agents-button";
const BOTTOM_NAVIGATION__HELP_BUTTON_ID = "bottom-navigation--help-button";
const BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID = "bottom-navigation--settings-button";
const BOTTOM_NAVIGATION__TASKS_BUTTON_ID = "bottom-navigation--tasks-button";

// src/config/definitions/layout-ids.ts
const LAYOUT__MAIN_CONTENT_ID = "main-content";
const LAYOUT__AGENT_SETTINGS_PAGE_ID = "agent-settings-page";
const LAYOUT__TASKS_PAGE_ID = "tasks-page";

// src/declarative-ui/definitions/bottom-navigation/native-bottom-navigation.ts
const BOTTOM_NAVIGATION_ICON_DIR = PRODUCT_ASSET_PREFIX__BOTTOM_NAVIGATION;
const SHARED_ASSET_DIR = PRODUCT_ASSET_PREFIX__ASSETS;
const COMMAND = {
	selectLayout: HERDR__COMMAND_ID.layoutSelect,
	agentSettings: `${MOD__HEADER_ID}.agent-settings`,
	settings: "app.settings",
	palette: "app.palette"
};
const SHARED_ASSET_PATHS = Object.freeze({});
function find(node, id) {
	if (node?.id === id) return node;
	for (const child of node?.children ?? []) {
		const found = find(child, id);
		if (found) return found;
	}
	return null;
}
function tint(hex, alpha) {
	const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255).toString(16).padStart(2, "0");
	return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${a}` : hex;
}
function sharedAsset(path) {
	return SHARED_ASSET_PATHS[path] ?? `${SHARED_ASSET_DIR}${path.slice(path.lastIndexOf("/") + 1)}`;
}
var BottomNavigation = class extends View {
	stopTaskRunner;
	init(_props, cx) {
		this.stopTaskRunner = startTaskRunner(cx);
	}
	close() {
		this.stopTaskRunner?.();
		this.stopTaskRunner = void 0;
	}
	divider(t) {
		return div().w(1).h(12).flex_none().bg(tint(themeColor(t.muted), .5));
	}
	navigationButtons(t, agentsActive) {
		const row = (id, icon, label, action, active = false) => IconButton(id, label, svg(sharedAsset(`${BOTTOM_NAVIGATION_ICON_DIR}${icon}.svg`)).size(14), {
			t,
			size: 18,
			radius: 8,
			tooltip: label,
			active,
			onActivate: action
		});
		return h_flex().flex_1().items_center().justify_end().gap(8).child(row(BOTTOM_NAVIGATION__AGENTS_BUTTON_ID, "bot", "Agents", () => run(COMMAND.agentSettings), agentsActive)).child(row(BOTTOM_NAVIGATION__TASKS_BUTTON_ID, "clock", "Tasks", () => run(COMMAND.selectLayout, {
			stack: LAYOUT__MAIN_CONTENT_ID,
			child: LAYOUT__TASKS_PAGE_ID
		}))).child(row(BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID, "settings", "Settings", () => run(COMMAND.settings))).child(row(BOTTOM_NAVIGATION__HELP_BUTTON_ID, "circle-help", "Help", () => run(COMMAND.palette))).child(this.divider(t));
	}
	bottomNavigation(t) {
		const agentsActive = find(layout(), LAYOUT__MAIN_CONTENT_ID)?.active === LAYOUT__AGENT_SETTINGS_PAGE_ID;
		return h_flex().size_full().items_center().bg(themeColor(t.surface)).border_t(1).border_color(themeColor(t.border)).pl(8).pr(8).text_size(12).child(this.navigationButtons(t, agentsActive));
	}
	render() {
		return this.bottomNavigation(theme());
	}
};

export { BottomNavigation as default };