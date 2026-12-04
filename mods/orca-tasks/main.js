import { View, div, svg } from "gpui-kit";
import { Button, Textarea, TextareaState, h_flex, v_flex } from "gpui-base";
import { appHome, layout, readTextFile, run, setShared, settings, shared, theme, writeTextFile } from "herdr";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__CHEVRON_LEFT_AGENT_SETTINGS_SVG = `mods/${APP_PREFIX}-assets/chevron-left--agent-settings.svg`;
const PRODUCT_ASSET__CLAUDE_SVG = `mods/${APP_PREFIX}-assets/claude.svg`;
const PRODUCT_ASSET__CLOCK_SVG = `mods/${APP_PREFIX}-assets/clock.svg`;
const PRODUCT_ASSET__CODEX_STATUS_BAR_SVG = `mods/${APP_PREFIX}-assets/codex--status-bar.svg`;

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

// src/config/definitions/ui-ids/tasks-ids.ts
const TASKS__PAGE_CONTENT_ID = "tasks--page-content";
const TASKS__TASK_EDITOR_FORM_ID = "tasks--task-editor-form";
const TASKS__PAGE_ROOT_ID = "tasks--page-root";
const TASKS__BACK_BUTTON_ID = "tasks--back-button";
const TASKS__TASK_ITEM_ID_PREFIX = "tasks--task-item-";
const TASKS__FIVE_HOUR_RESET_ROW_ID_PREFIX = "tasks--reset-h5-";
const TASKS__ADD_TASK_BUTTON_ID = "tasks--add-task-button";
const TASKS__TOGGLE_JSON_EDITOR_BUTTON_ID = "tasks--toggle-json-editor-button";
const TASKS__SAVE_JSON_BUTTON_ID = "tasks--save-json-button";
const TASKS__CANCEL_JSON_EDIT_BUTTON_ID = "tasks--cancel-json-edit-button";
const TASKS__RUN_TASK_BUTTON_ID_PREFIX = "tasks--run-task-button-";
const TASKS__DELETE_TASK_BUTTON_ID_PREFIX = "tasks--delete-task-button-";
const TASKS__TOGGLE_TASK_ENABLED_SWITCH_ID_PREFIX = "tasks--toggle-task-enabled-switch-";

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

// src/config/definitions/layout-ids.ts
const LAYOUT__MAIN_CONTENT_ID = "main-content";
const LAYOUT__TERMINAL_PAGE_ID = "terminal-page";
const LAYOUT__TASKS_PAGE_ID = "tasks-page";

// src/declarative-ui/extensions/theme-color.ts
function themeColor(token) {
	return token;
}

// src/config/ui-settings/primitives/dialog-button-geometry.ts
const DIALOG_BUTTON__DISABLED_OPACITY = .4;

// src/declarative-ui/native/dialog-button.ts
function DialogButton(id, label, options) {
	const { name = label, tooltip = null, disabled = false, onActivate, icon = null } = options;
	const named = box$1(id, options).role("button").accessibility_label(name);
	const tipped = tooltip === null ? named : named.tooltip(tooltip);
	const content = icon === null ? label : div().flex().items_center().gap(options.gap ?? 6).child(icon).child(label);
	if (disabled) return tipped.opacity(DIALOG_BUTTON__DISABLED_OPACITY).child(content);
	return hoverable(tipped.cursor_pointer().on_click(onActivate), options).child(content);
}
function box$1(id, { t, h = 32, py = 0, px = 12, rounded = 6, size = 12, medium = false, bg = null, color = themeColor(t.foreground), border = null }) {
	return boxColor(boxShape(Button.new(id), h, py, px, rounded), {
		size,
		medium,
		bg,
		color,
		border
	});
}
function boxShape(element, h, py, px, rounded) {
	let out = element;
	if (h !== null) out = out.h(h);
	if (py > 0) out = out.py(py);
	out = out.px(px).flex_none().flex().items_center().justify_center();
	return rounded === null ? out : out.rounded(rounded);
}
function boxColor(element, { size, medium, bg, color, border }) {
	let out = element.text_size(size).text_color(color);
	if (medium) out = out.font_medium();
	if (bg !== null) out = out.bg(bg);
	return border === null ? out : out.border_1().border_color(border);
}
function hoverable(element, { hoverBg = null, hoverFg = null, hoverOpacity = null }) {
	if (hoverBg === null && hoverFg === null && hoverOpacity === null) return element;
	return element.hover((style) => hoverStyle(style, hoverBg, hoverFg, hoverOpacity));
}
function hoverStyle(element, bg, fg, opacity) {
	let out = element;
	if (bg !== null) out = out.bg(bg);
	if (fg !== null) out = out.text_color(fg);
	if (opacity !== null) out = out.opacity(opacity);
	return out;
}

// src/config/definitions/tasks-storage.ts
const TASKS_FILE = "tasks.json";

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

// src/config/system-settings/usage-policy.ts
const USAGE__WEEKLY_WINDOW_MINUTES = 10080;

// src/config/definitions/mod-ids.ts
const MOD__BOTTOM_NAVIGATION_ID = `${APP_PREFIX}-bottom-navigation`;

// src/config/system-settings/task-policy.ts
const TASK__REFRESH_INTERVAL_MS = 3e4;
const TASK__SCAN_COMMAND = `${MOD__BOTTOM_NAVIGATION_ID}.tasks-scan`;
const TASK__PING_PROMPT = "ping";
const TASK__NEW_TASK_ID_PREFIX = "task-";
const TASK__NEW_TASK_NAME = "New task";
const TASK__NEW_TASK_TIME_OF_DAY = "09:00";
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

// src/services/tasks/tasks.ts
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
const PROVIDERS$1 = {
	claude: true,
	codex: true
};
const DAILY_TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const prop$1 = (value, key) => value?.[key];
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
	if (!hasOwn(PROVIDERS$1, trigger.provider)) return `${where} needs trigger.provider "claude" or "codex".`;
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
		version: prop$1(config, "version") ?? 1,
		tasks: prop$1(config, "tasks") ?? []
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
const isUnmetered = (trigger, reported) => prop$1(trigger, "window") === "h5" && prop$1(reported, "metered5h") === false;
function hasNoFiveHourLimit(task, resets) {
	const trigger = prop$1(task, "trigger");
	return prop$1(trigger, "type") === "reset" && isUnmetered(trigger, prop$1(resets, prop$1(trigger, "provider")));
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
function queuedTaskId() {
	const request = objectOrNull(shared(SHARED.request));
	return typeof request?.id === "string" && typeof request.at === "number" && Number.isFinite(request.at) ? request.id : null;
}
function requestTaskRun(id, at) {
	if (queuedTaskId() !== null) return false;
	setShared(SHARED.request, {
		id,
		at
	});
	scanTasks();
	return true;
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

// src/config/definitions/task-providers.ts
const TASK_PROVIDERS = [AGENT.claude, AGENT.codex];
const TASK_WINDOW_LABELS = {
	h5: "5h",
	wk: "weekly"
};
const TASK_PROVIDER_LABELS = {
	claude: "Claude",
	codex: "Codex"
};

// src/config/ui-settings/task-layout.ts
const TASKS__ROW_DISABLED_OPACITY = .55;

// src/declarative-ui/definitions/tasks/native-tasks.ts
const PROVIDERS = TASK_PROVIDERS;
const FIVE_HOUR = "h5";
const WINDOW_LABEL = TASK_WINDOW_LABELS;
const PROVIDER_LABEL = TASK_PROVIDER_LABELS;
const TASK_AGENT_LOGO_ICON_PATHS = {
	[AGENT.claude]: PRODUCT_ASSET__CLAUDE_SVG,
	[AGENT.codex]: PRODUCT_ASSET__CODEX_STATUS_BAR_SVG
};
const CLOCK_ICON_PATH = PRODUCT_ASSET__CLOCK_SVG;
const DEFAULT_MONO_FONT = "JetBrains Mono";
const TRANSPARENT = "#00000000";
const NO_5H_LIMIT = "no 5h limit on this plan";
const NO_WINDOW = "no window reported";
const NO_NEXT_RUN = "no next run";
const NEVER_RAN = "Never ran.";
const PAUSED = "paused";
const NO_FIVE_HOUR_LIMIT_BADGE = "Disabled";
const NO_FIVE_HOUR_LIMIT_RUN = `Disabled: ${NO_5H_LIMIT}`;
const TURN_ON = "Turn on";
const TURN_OFF = "Turn off";
const EDIT_JSON = "Edit JSON";
const CLOSE_JSON = "Close JSON";
const NEW_TASK_NAME = "New task";
const WAITING = "Waiting for the task runner…";
const NO_TASKS = "No tasks. New task adds a disabled template; Edit JSON writes the file directly.";
const prop = (value, key) => value?.[key];
function windowLabel(window) {
	return Object.hasOwn(WINDOW_LABEL, window) ? WINDOW_LABEL[window] : String(window ?? "");
}
function providerLabel(provider) {
	return Object.hasOwn(PROVIDER_LABEL, provider) ? PROVIDER_LABEL[provider] : String(provider ?? "");
}
function describeTrigger(task) {
	const trigger = prop(task, "trigger") ?? {};
	if (prop(trigger, "type") === "daily") return `Every day at ${prop(trigger, "time")}`;
	if (prop(trigger, "type") === "reset") return `At ${providerLabel(prop(trigger, "provider"))} ${windowLabel(prop(trigger, "window"))} reset`;
	return "No trigger";
}
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_DAY = 24 * SECONDS_PER_HOUR;
function formatCountdown(ms) {
	const left = Math.round(Number(ms) / 1e3);
	if (!Number.isFinite(left) || left <= 0) return "now";
	if (left < SECONDS_PER_MINUTE) return `in ${left}s`;
	if (left < SECONDS_PER_HOUR) return `in ${Math.floor(left / SECONDS_PER_MINUTE)}m`;
	if (left < SECONDS_PER_DAY) return `in ${Math.floor(left / SECONDS_PER_HOUR)}h ${Math.floor(left % SECONDS_PER_HOUR / SECONDS_PER_MINUTE)}m`;
	return `in ${Math.floor(left / SECONDS_PER_DAY)}d ${Math.floor(left % SECONDS_PER_DAY / SECONDS_PER_HOUR)}h`;
}
function formatClock(ms) {
	const at = new Date(ms);
	return `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
}
function find(node, id) {
	if (node?.id === id) return node;
	for (const child of node?.children ?? []) {
		const found = find(child, id);
		if (found) return found;
	}
	return null;
}
function resetText(noFiveHourLimit, at, now) {
	if (noFiveHourLimit) return NO_5H_LIMIT;
	if (at) return `${formatClock(at)} · ${formatCountdown(at - now)}`;
	return NO_WINDOW;
}
function lastRunText(last) {
	if (!last) return NEVER_RAN;
	const outcome = last.code === 0 ? "ok" : `exit ${last.code}`;
	const note = last.note ? ` · ${last.note}` : "";
	const fails = last.code !== 0 && (last.fails ?? 0) >= 1 ? ` · ${last.fails}×` : "";
	return `Last ${formatClock(last.at)} · ${outcome}${note}${fails}`;
}
function lastRunColor(last, t) {
	if (!last) return t.dim;
	return last.code === 0 ? t.done : t.blocked;
}
function scheduleText(task, noFiveHourLimit, next) {
	if (noFiveHourLimit) return `${describeTrigger(task)} · ${NO_5H_LIMIT}`;
	if (!task.enabled) return `${describeTrigger(task)} · ${PAUSED}`;
	return `${describeTrigger(task)} · ${next ? formatCountdown(next - Date.now()) : NO_NEXT_RUN}`;
}
const taskText = (task) => Array.isArray(task.argv) ? task.argv.join(" ") : "";
function hasTaskAgentLogoIcon(agent) {
	return Object.hasOwn(TASK_AGENT_LOGO_ICON_PATHS, agent);
}
function tasksTheme() {
	const palette = theme();
	return {
		background: themeColor(palette.background),
		surface: themeColor(palette.surface),
		border: themeColor(palette.border),
		dim: themeColor(palette.dim),
		muted: themeColor(palette.muted),
		foreground: themeColor(palette.foreground),
		hover: themeColor(palette.hover),
		accent: themeColor(palette.accent),
		input: themeColor(palette.input),
		done: themeColor(palette.done),
		blocked: themeColor(palette.blocked),
		raised: themeColor(palette.raised),
		accent_foreground: themeColor(palette.accent_foreground)
	};
}
function monoFamily() {
	return settings()?.font_family ?? DEFAULT_MONO_FONT;
}
var Tasks = class extends View {
	timers = [];
	editing = false;
	editor = null;
	error = "";
	saved = false;
	init(_props, cx) {
		this.timers.push(cx.timer.every(TASK__REFRESH_INTERVAL_MS, (tickCx) => {
			if (find(layout(), "main-content")?.active === "tasks-page") tickCx.notify();
		}));
	}
	close() {
		for (const timer of this.timers) timer.cancel();
	}
	async apply(cx, mutate, options = {}) {
		this.error = "";
		this.saved = false;
		const outcome = await saveTaskMutation(mutate);
		if (outcome.status !== "saved") return this.fail(cx, outcome.error);
		this.saved = Boolean(options.saved);
		cx.notify();
	}
	fail(cx, message) {
		this.error = message;
		cx.notify();
	}
	toggle(cx, task) {
		return this.apply(cx, (config) => toggleTask(config, task.id));
	}
	remove(cx, task) {
		return this.apply(cx, (config) => removeTask(config, task.id));
	}
	add(cx) {
		const now = Date.now();
		return this.apply(cx, (config) => addDefaultTask(config, now), { saved: true });
	}
	runNow(cx, task) {
		this.error = requestTaskRun(task.id, Date.now()) ? "" : "A task run is already queued.";
		cx.notify();
	}
	openEditor(cx) {
		this.error = "";
		this.editor = TextareaState.new({
			value: sharedText(),
			rows: 8
		});
		this.editor.set_soft_wrap(false);
		this.editor.on("change", (_event, changeCx) => {
			this.saved = false;
			changeCx.notify();
		});
		this.editing = true;
		cx.notify();
	}
	closeEditor(cx) {
		this.editing = false;
		this.editor = null;
		this.error = "";
		cx.notify();
	}
	async saveEditor(cx) {
		const feedback = editorFeedback(await saveTasksText(this.editor?.value() ?? ""));
		this.error = feedback.error;
		if (feedback.saved) this.saved = true;
		cx.notify();
	}
	button(id, label, t, action, options = {}) {
		return DialogButton(id, label, {
			t,
			name: options.label ?? label,
			tooltip: options.label ?? label,
			h: options.height ?? 26,
			px: options.px ?? 9,
			size: options.size ?? 11,
			color: options.color ?? t.muted,
			border: options.border ?? t.border,
			hoverBg: t.hover,
			hoverFg: t.foreground,
			disabled: Boolean(options.disabled),
			onActivate: action
		});
	}
	taskEnabledSwitch(id, enabled, t, action) {
		const label = enabled ? TURN_OFF : TURN_ON;
		return div().id(id).h(20).px(7).flex_none().flex().items_center().rounded(10).cursor_pointer().bg(enabled ? t.accent : t.raised).text_color(enabled ? t.accent_foreground : t.muted).text_size(10).font_medium().role("switch").checked(enabled).accessibility_label(label).tooltip(label).on_click(action).child(enabled ? "On" : "Off");
	}
	taskNoFiveHourLimitBadge(t) {
		return div().h(20).px(7).flex_none().flex().items_center().rounded(10).border_1().border_color(t.border).text_size(10).text_color(t.dim).child(NO_FIVE_HOUR_LIMIT_BADGE);
	}
	taskAgentLogoIcon(agent, t) {
		return svg(TASK_AGENT_LOGO_ICON_PATHS[agent]).size(14).flex_none().text_color(t.muted);
	}
	taskScheduleIcon(t) {
		return svg(CLOCK_ICON_PATH).size(14).flex_none().text_color(t.muted);
	}
	sectionHead(title, t, note, extra) {
		return h_flex().w_full().items_center().gap(8).child(div().text_size(11).font_semibold().text_color(t.dim).child(title)).children(note ? [div().text_size(11).text_color(t.dim).child(note)] : []).child(div().flex_1()).children(extra ? [extra] : []);
	}
	render() {
		const t = tasksTheme();
		return v_flex().id(TASKS__PAGE_ROOT_ID).size_full().min_h(0).overflow_hidden().bg(t.background).text_size(12).child(this.pageHeader(t)).child(v_flex().id(TASKS__PAGE_CONTENT_ID).w_full().min_h(0).flex_1().overflow_y_scrollbar().child(v_flex().w_full().max_w(760).mx_auto().px(24).pb(24).gap(16).child(div().text_size(11).text_color(t.dim).child("Schedules run while Herdr is open. Times are local; the last run of each task is kept by Herdr.")).when(!this.editing, (el) => el.child(this.resetCard(t))).child(this.taskSection(t))));
	}
	pageHeader(t) {
		return h_flex().w_full().max_w(760).mx_auto().px(24).pt(20).pb(12).items_center().gap(8).child(IconButton(TASKS__BACK_BUTTON_ID, "Back to terminals", svg(PRODUCT_ASSET__CHEVRON_LEFT_AGENT_SETTINGS_SVG).size(16), {
			t,
			size: 28,
			radius: 6,
			tooltip: "Back to terminals",
			onActivate: () => run(HERDR__COMMAND_ID.layoutSelect, {
				stack: LAYOUT__MAIN_CONTENT_ID,
				child: LAYOUT__TERMINAL_PAGE_ID
			})
		})).child(div().text_size(20).font_semibold().text_color(t.foreground).child("Task management")).child(div().flex_1()).child(this.button(TASKS__ADD_TASK_BUTTON_ID, NEW_TASK_NAME, t, (_event, eventCx) => eventCx.spawn((taskCx) => this.add(taskCx))));
	}
	tasksHead(t, count) {
		return this.sectionHead("TASKS", t, count, h_flex().items_center().gap(8).when(this.saved, (el) => el.child(div().text_size(11).text_color(t.done).child("Saved."))).child(this.button(TASKS__TOGGLE_JSON_EDITOR_BUTTON_ID, this.editing ? CLOSE_JSON : EDIT_JSON, t, (_event, eventCx) => this.editing ? this.closeEditor(eventCx) : this.openEditor(eventCx))));
	}
	errorBanner(t, error) {
		return div().w_full().p(10).rounded(8).border_1().border_color(t.blocked).text_size(11).text_color(t.blocked).child(error);
	}
	taskRows(t, tasks) {
		return tasks.length ? tasks.map((task) => this.taskCard(task, t)) : [div().p(16).rounded(8).border_1().border_color(t.border).border_dashed().text_size(12).text_color(t.muted).child(NO_TASKS)];
	}
	taskSection(t) {
		const config = sharedConfig();
		const error = this.error || sharedTasksError();
		const tasks = config?.tasks ?? [];
		return v_flex().w_full().gap(8).child(this.tasksHead(t, `${tasks.length}`)).when(error, (el) => el.child(this.errorBanner(t, error))).when(!config && !error, (el) => el.child(div().p(16).text_size(12).text_color(t.muted).child(WAITING))).children(this.editing ? [this.editorCard(t)] : this.taskRows(t, tasks));
	}
	resetCard(t) {
		const now = Date.now();
		const row = (provider) => {
			const entry = sharedResets()[provider] ?? {};
			const noFiveHourLimit = entry.metered5h === false;
			const at = typeof entry.h5 === "number" && entry.h5 > now ? entry.h5 : null;
			return h_flex().id(`${TASKS__FIVE_HOUR_RESET_ROW_ID_PREFIX}${provider}`).w_full().items_center().gap(8).child(div().w(64).flex_none().text_size(11).text_color(t.muted).child(providerLabel(provider))).child(div().w(52).flex_none().text_size(11).text_color(t.dim).child(windowLabel(FIVE_HOUR))).child(div().flex_1().min_w(0).text_size(11).text_color(at ? t.foreground : t.dim).child(resetText(noFiveHourLimit, at, now)));
		};
		return v_flex().w_full().gap(8).child(this.sectionHead("RESET WINDOWS", t, windowLabel(FIVE_HOUR), null)).child(v_flex().w_full().p(12).gap(6).rounded(8).border_1().border_color(t.border).bg(t.surface).children(PROVIDERS.map((provider) => row(provider))));
	}
	taskCard(task, t) {
		const live = sharedTaskState()[task.id] ?? {};
		const noFiveHourLimit = hasNoFiveHourLimit(task, sharedResets());
		const agent = String(task.agent);
		const icon = hasTaskAgentLogoIcon(agent) ? this.taskAgentLogoIcon(agent, t) : this.taskScheduleIcon(t);
		return v_flex().id(`${TASKS__TASK_ITEM_ID_PREFIX}${task.id}`).w_full().p(12).gap(6).rounded(8).border_1().border_color(live.running ? t.accent : t.border).bg(t.surface).opacity(noFiveHourLimit ? TASKS__ROW_DISABLED_OPACITY : 1).child(h_flex().w_full().items_center().gap(8).child(icon).child(this.taskSummary(task, t, live, noFiveHourLimit)).child(this.button(`${TASKS__RUN_TASK_BUTTON_ID_PREFIX}${task.id}`, live.running ? "…" : "Run", t, (_event, eventCx) => this.runNow(eventCx, task), {
			label: noFiveHourLimit ? NO_FIVE_HOUR_LIMIT_RUN : "Run now",
			disabled: noFiveHourLimit || live.running
		})).child(this.button(`${TASKS__DELETE_TASK_BUTTON_ID_PREFIX}${task.id}`, "Delete", t, (_event, eventCx) => eventCx.spawn((taskCx) => this.remove(taskCx, task)), {
			label: `Delete ${task.name}`,
			color: t.dim
		}))).child(div().text_size(11).text_color(lastRunColor(live.last ?? null, t)).truncate().child(lastRunText(live.last ?? null)));
	}
	taskSummary(task, t, live, noFiveHourLimit) {
		return v_flex().flex_1().min_w(0).gap(3).child(h_flex().items_center().gap(6).child(div().text_size(13).font_semibold().text_color(t.foreground).truncate().child(task.name)).when(noFiveHourLimit, (el) => el.child(this.taskNoFiveHourLimitBadge(t))).when(!noFiveHourLimit, (el) => el.child(this.taskEnabledSwitch(`${TASKS__TOGGLE_TASK_ENABLED_SWITCH_ID_PREFIX}${task.id}`, task.enabled, t, (_event, eventCx) => eventCx.spawn((taskCx) => this.toggle(taskCx, task))))).when(live.running, (el) => el.child(div().text_size(10).text_color(t.accent).child("running…")))).child(div().text_size(11).text_color(t.muted).child(scheduleText(task, noFiveHourLimit, live.nextAt ?? null))).child(div().text_size(11).text_color(t.dim).font_family(monoFamily()).truncate().child(taskText(task)));
	}
	editorCard(t) {
		return v_flex().id(TASKS__TASK_EDITOR_FORM_ID).w_full().gap(8).p(12).rounded(8).border_1().border_color(t.input).bg(t.background).child(div().text_size(11).text_color(t.dim).child(`tasks.json · a task needs id, name, argv and trigger (reset or daily). version ${1}.`)).child(div().w_full().rounded(6).border_1().border_color(t.input).bg(t.background).px(8).py(6).child(Textarea.new(this.editor).w_full().font_family(monoFamily()).text_size(11).text_color(t.foreground).bg(TRANSPARENT))).child(h_flex().w_full().gap(8).items_center().child(this.button(TASKS__SAVE_JSON_BUTTON_ID, "Save", t, (_event, eventCx) => eventCx.spawn((taskCx) => this.saveEditor(taskCx)), {
			border: t.accent,
			color: t.foreground
		})).child(this.button(TASKS__CANCEL_JSON_EDIT_BUTTON_ID, "Cancel", t, (_event, eventCx) => this.closeEditor(eventCx))).child(div().flex_1()));
	}
};

export { Tasks as default, describeTrigger, formatClock, formatCountdown, providerLabel, windowLabel };