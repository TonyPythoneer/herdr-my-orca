import { TASK__CLAUDE_PING_ARGV, TASK__CLAUDE_RESET_PING_ID, TASK__CLAUDE_RESET_PING_NAME, TASK__CODEX_RESET_PING_ID, TASK__CODEX_RESET_PING_NAME, TASK__DEFAULT_CODEX_MODEL, TASK__DEFAULT_DELAY_SECONDS, TASK__NEW_TASK_ID_PREFIX, TASK__NEW_TASK_NAME, TASK__NEW_TASK_TIME_OF_DAY, TASK__NOTE_MAX_LENGTH, TASK__PING_PROMPT, TASK__RETRY_INTERVAL_MS, TASK__SCAN_COMMAND, TASK__SLOW_RETRY_AFTER_COUNT, TASK__SLOW_RETRY_INTERVAL_MS, TASK__TIMEOUT_MS, TASK__WINDOW_MINUTES, TASK__WRITE_ATTEMPT_COUNT } from "./task-policy.js";
import { AGENT } from "./agent-catalog.js";
import { appHome, readTextFile, run, setShared, shared, writeTextFile } from "herdr";

                              
const TASKS_FILE = "tasks.json";
const TASKS_VERSION = 1;
const FILE = `${appHome()}/${TASKS_FILE}`;
const SHARED = {
	text: "tasks.text",
	config: "tasks.config",
	error: "tasks.error",
	resets: "tasks.resets",
	state: "tasks.state",
	request: "tasks.request"
};
const CHANGED_WHILE_SAVING = "tasks.json changed while saving; try again.";
const CHANGED_WHILE_EDITING = "tasks.json changed while saving; cancel and reopen the editor.";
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
function sharedText() {
	return shared(SHARED.text) ?? "";
}
const sharedTasksError = () => shared(SHARED.error) ?? "";
const sharedConfig = () => shared(SHARED.config) ?? null;
const sharedResets = () => shared(SHARED.resets) ?? {};
const sharedTaskState = () => shared(SHARED.state) ?? {};
async function adoptFreshText(expected) {
	const fresh = await readTextFile(FILE).catch(() => null);
	if (fresh === null || fresh === expected) return;
	const parsedFresh = parseTasks(fresh);
	setShared(SHARED.text, fresh);
	setShared(SHARED.config, parsedFresh.config);
	setShared(SHARED.error, parsedFresh.error ?? "");
}
async function commitTasks(text, expected, config) {
	await writeTextFile(FILE, text, expected === "" ? null : expected);
	setShared(SHARED.text, text);
	setShared(SHARED.config, config);
	setShared(SHARED.error, "");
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
	if (typeof reset === "number" && reset > now) return reset + pingDelayMs(trigger);
	const heldUntil = lastAt === null ? 0 : lastAt + windowMinutes(window) * MS_PER_MINUTE;
	return Math.max(now, heldUntil);
}
const isUnmetered = (trigger, reported) => prop(trigger, "window") === "h5" && prop(reported, "metered5h") === false;
function hasNoFiveHourLimit(task, resets) {
	const trigger = prop(task, "trigger");
	return prop(trigger, "type") === "reset" && isUnmetered(trigger, prop(resets, prop(trigger, "provider")));
}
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
	const [preferred, fallback] = code === 0 ? [prop(result, "stdout"), prop(result, "stderr")] : [prop(result, "stderr"), prop(result, "stdout")];
	return tail(preferred) || tail(fallback);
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
function messageOf(error) {
	return error?.message ?? error;
}
const NOT_LOADED_MESSAGE = "tasks.json has not loaded yet; try again.";
const isLoaded = () => shared(SHARED.text) != null;
function scanTasks() {
	try {
		run(TASK__SCAN_COMMAND);
	} catch {}
}
async function writeConfig(next, expected) {
	try {
		await commitTasks(serializeTasks(next), expected, next);
	} catch {
		return false;
	}
	scanTasks();
	return true;
}
async function saveTaskMutation(mutate) {
	if (!isLoaded()) return {
		status: "invalid",
		error: NOT_LOADED_MESSAGE
	};
	for (let attempt = 0; attempt < 2; attempt += 1) {
		const expected = sharedText();
		const parsed = parseTasks(expected);
		if (!parsed.config) return {
			status: "invalid",
			error: parsed.error
		};
		let next;
		try {
			next = mutate(parsed.config);
		} catch (error) {
			return {
				status: "invalid",
				error: String(messageOf(error))
			};
		}
		if (await writeConfig(next, expected)) return {
			status: "saved",
			config: next
		};
		await adoptFreshText(expected);
	}
	return {
		status: "conflict",
		error: CHANGED_WHILE_SAVING
	};
}
async function saveTasksText(value) {
	const parsed = parseTasks(value);
	if (!parsed.config) return {
		status: "invalid",
		error: parsed.error
	};
	if (!isLoaded()) return {
		status: "invalid",
		error: NOT_LOADED_MESSAGE
	};
	const text = value.endsWith("\n") ? value : `${value}\n`;
	const expected = sharedText();
	try {
		await commitTasks(text, expected, parsed.config);
	} catch {
		return {
			status: "conflict",
			error: CHANGED_WHILE_EDITING
		};
	}
	scanTasks();
	return { status: "saved" };
}
function requestTaskRun(id, at) {
	setShared(SHARED.request, {
		id,
		at
	});
	run(TASK__SCAN_COMMAND);
}
function rewriteTask(config, id, change) {
	return {
		...config,
		tasks: config.tasks.map((task) => task.id === id ? change(task) : task)
	};
}
function toggleTask(config, id) {
	return rewriteTask(config, id, (task) => ({
		...task,
		enabled: !task.enabled
	}));
}
function removeTask(config, id) {
	return {
		...config,
		tasks: config.tasks.filter((task) => task.id !== id)
	};
}
function addDefaultTask(config, now) {
	return {
		...config,
		tasks: [...config.tasks, {
			id: `${TASK__NEW_TASK_ID_PREFIX}${now.toString(36)}`,
			name: TASK__NEW_TASK_NAME,
			enabled: false,
			agent: AGENT.claude,
			trigger: {
				type: "daily",
				time: TASK__NEW_TASK_TIME_OF_DAY
			},
			argv: [...TASK__CLAUDE_PING_ARGV],
			cwd: null
		}]
	};
}
const editorFeedback = (outcome) => outcome.status === "saved" ? {
	saved: true,
	error: ""
} : {
	saved: false,
	error: outcome.error
};

export { CHANGED_WHILE_EDITING, CHANGED_WHILE_SAVING, RESET_SCRIPT, SHARED, TASKS_FILE, TASKS_VERSION, addDefaultTask, adoptFreshText, commitTasks, defaultTasks, editorFeedback, hasNoFiveHourLimit, isDue, latestDaily, nextDaily, nextRunAt, parseResets, parseTasks, recordRun, removeTask, requestTaskRun, resetMs, rewriteTask, runTask, saveTaskMutation, saveTasksText, serializeTasks, sharedConfig, sharedResets, sharedTaskState, sharedTasksError, sharedText, tail, toggleTask, windowMinutes };
