import { View, div, image, svg } from "gpui-kit";
import { HoverCard, Input, InputState, h_flex, v_flex } from "gpui-base";
import { appHome, checking, closeOverlay, exec, home, keys, knownAgents, openOverlay, props, readTextFile, run, setShared, shared, spaces, theme, window } from "herdr";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__CHEVRON_LEFT_AGENT_SETTINGS_SVG = `mods/${APP_PREFIX}-assets/chevron-left--agent-settings.svg`;
const PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG = `mods/${APP_PREFIX}-assets/chevron-left--header.svg`;
const PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG = `mods/${APP_PREFIX}-assets/chevron-right--agent-settings.svg`;
const PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG = `mods/${APP_PREFIX}-assets/chevron-right--header.svg`;
const PRODUCT_ASSET__FREEBUFF_TAB_DROPDOWN_PNG = `mods/${APP_PREFIX}-assets/freebuff--tab-dropdown.png`;
const PRODUCT_ASSET__GIT_BRANCH_PLUS_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/git-branch-plus--context-menu.svg`;
const PRODUCT_ASSET__SEARCH_TAB_DROPDOWN_SVG = `mods/${APP_PREFIX}-assets/search--tab-dropdown.svg`;
const PRODUCT_ASSET__SQUARE_TERMINAL_AGENT_FLYOUT_SVG = `mods/${APP_PREFIX}-assets/square-terminal--agent-flyout.svg`;
const PRODUCT_ASSET__TIP_ARROW_TAB_DROPDOWN_SVG = `mods/${APP_PREFIX}-assets/tip-arrow--tab-dropdown.svg`;
const PRODUCT_ASSET__WORKFLOW_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/workflow--context-menu.svg`;
const PRODUCT_ASSET_SOURCE__NEW_TAB_MENU__CHEVRON_LEFT_SVG = `mods/${APP_PREFIX}-new-tab-menu/chevron-left.svg`;
const PRODUCT_ASSET_SOURCE__NEW_TAB_MENU__CHEVRON_RIGHT_SVG = `mods/${APP_PREFIX}-new-tab-menu/chevron-right.svg`;
const PRODUCT_ASSET_SOURCE__NEW_TAB_MENU__FREEBUFF_PNG = `mods/${APP_PREFIX}-new-tab-menu/freebuff.png`;
const PRODUCT_ASSET_SOURCE__NEW_TAB_MENU__GIT_BRANCH_PLUS_SVG = `mods/${APP_PREFIX}-new-tab-menu/git-branch-plus.svg`;
const PRODUCT_ASSET_SOURCE__NEW_TAB_MENU__SEARCH_SVG = `mods/${APP_PREFIX}-new-tab-menu/search.svg`;
const PRODUCT_ASSET_SOURCE__NEW_TAB_MENU__SQUARE_TERMINAL_SVG = `mods/${APP_PREFIX}-new-tab-menu/square-terminal.svg`;
const PRODUCT_ASSET_SOURCE__NEW_TAB_MENU__WORKFLOW_SVG = `mods/${APP_PREFIX}-new-tab-menu/workflow.svg`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_ASSET_PREFIX__NEW_TAB_MENU = `mods/${APP_PREFIX}-new-tab-menu/`;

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
const MOD__AGENT_LAUNCH_OPTIONS_ID = `${APP_PREFIX}-agent-launch-options`;
const MOD__HEADER_ID = `${APP_PREFIX}-header`;
const MOD__NEW_TAB_MENU_ID = `${APP_PREFIX}-new-tab-menu`;

// src/config/system-settings/keyboard.ts
const KEYBOARD__ENTER_KEY = "enter";
const KEYBOARD__ESCAPE_KEY = "escape";

// src/config/definitions/ui-ids/new-tab-menu-ids.ts
const NEW_TAB_MENU__POPUP_ID = "new-tab-menu--popup";
const NEW_TAB_MENU__MODEL_PICKER_ID = "new-tab-menu--model-picker";
const NEW_TAB_MENU__TIP_ID_PREFIX = "new-tab-menu--tip-";
const NEW_TAB_MENU__NEW_TERMINAL_TAB_ID = "new-tab-menu--new-terminal-tab";
const NEW_TAB_MENU__OPEN_AGENT_SETTINGS_ID = "new-tab-menu--open-agent-settings";
const NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID = "new-tab-menu--back-to-agent-list";
const NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX = "new-tab-menu--new-agent-tab-";
const NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX = "new-tab-menu--select-model-";
const NEW_TAB_MENU__PREVIOUS_AGENTS_BUTTON_ID = "new-tab-menu--previous-agents-button";
const NEW_TAB_MENU__MORE_AGENTS_BUTTON_ID = "new-tab-menu--more-agents-button";

// src/config/definitions/new-tab-menu-assets.ts
const NEW_TAB_MENU__ASSET_PATHS = Object.freeze({
	[PRODUCT_ASSET_SOURCE__NEW_TAB_MENU__CHEVRON_LEFT_SVG]: PRODUCT_ASSET__CHEVRON_LEFT_AGENT_SETTINGS_SVG,
	[PRODUCT_ASSET_SOURCE__NEW_TAB_MENU__CHEVRON_RIGHT_SVG]: PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
	[PRODUCT_ASSET_SOURCE__NEW_TAB_MENU__FREEBUFF_PNG]: PRODUCT_ASSET__FREEBUFF_TAB_DROPDOWN_PNG,
	[PRODUCT_ASSET_SOURCE__NEW_TAB_MENU__GIT_BRANCH_PLUS_SVG]: PRODUCT_ASSET__GIT_BRANCH_PLUS_CONTEXT_MENU_SVG,
	[PRODUCT_ASSET_SOURCE__NEW_TAB_MENU__SEARCH_SVG]: PRODUCT_ASSET__SEARCH_TAB_DROPDOWN_SVG,
	[PRODUCT_ASSET_SOURCE__NEW_TAB_MENU__SQUARE_TERMINAL_SVG]: PRODUCT_ASSET__SQUARE_TERMINAL_AGENT_FLYOUT_SVG,
	[PRODUCT_ASSET_SOURCE__NEW_TAB_MENU__WORKFLOW_SVG]: PRODUCT_ASSET__WORKFLOW_CONTEXT_MENU_SVG
});

// src/config/definitions/freebuff.ts
const FREEBUFF__APP_ID = "freebuff";
const FREEBUFF__AGENT_NAME = "FreeBuff CLI";
const FREEBUFF__TERMINAL_LABEL = "freebuff";
const FREEBUFF__RUN = [
	"zsh",
	"-lic",
	"exec freebuff"
];

// src/config/definitions/layout-ids.ts
const LAYOUT__MAIN_CONTENT_ID = "main-content";
const LAYOUT__AGENT_SETTINGS_PAGE_ID = "agent-settings-page";

// src/config/definitions/new-tab-models.ts
const NEW_TAB_MENU__MODEL_SPECS = {
	gemini: {
		flag: "-m",
		models: [
			{
				id: "gemini-3-pro-preview",
				label: "Gemini 3 Pro Preview"
			},
			{
				id: "gemini-3-flash-preview",
				label: "Gemini 3 Flash Preview"
			},
			{
				id: "gemini-2.5-pro",
				label: "Gemini 2.5 Pro"
			},
			{
				id: "gemini-2.5-flash",
				label: "Gemini 2.5 Flash"
			}
		]
	},
	grok: {
		flag: "-m",
		models: [
			{
				id: "grok-4.7",
				label: "Grok 4.7"
			},
			{
				id: "grok-4.6",
				label: "Grok 4.6"
			},
			{
				id: "grok-4.5",
				label: "Grok 4.5"
			}
		]
	},
	antigravity: {
		flag: "--model",
		check: "agy"
	},
	omp: {
		flag: "--model",
		check: "omp"
	}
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
const isAgentKey = (value) => typeof value === "string" && Object.hasOwn(AGENT_DEFINITIONS, value);
const hasAgentLaunchOptions = (key) => isAgentKey(key) && "launchOptions" in AGENT_DEFINITIONS[key];

// src/config/system-settings/new-tab-menu-policy.ts
const NEW_TAB_MENU__MODEL_CACHE_TTL_MS = 6e5;
const NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS = 12e4;
const NEW_TAB_MENU__AGENT_DISCOVERY_TIMEOUT_MS = 1e4;

// src/config/definitions/agent-launch-storage.ts
const AGENT_MANAGER_FILE = "agent-manager.json";

// src/services/agent-launch/manager-config.ts
const MANAGER_FILE = `${appHome()}/${AGENT_MANAGER_FILE}`;
function parseManagerSettings(text) {
	try {
		const saved = JSON.parse(text ?? "{}");
		return {
			disabled: new Set(Array.isArray(saved.disabled) ? saved.disabled.filter((key) => typeof key === "string") : []),
			herdrEnv: saved.herdrEnv !== false
		};
	} catch {
		return {
			disabled: /* @__PURE__ */ new Set(),
			herdrEnv: true
		};
	}
}
async function readManagerSettings() {
	return parseManagerSettings(await readTextFile(MANAGER_FILE).catch(() => null));
}
function withHerdrEnvArgv(argv, herdrEnv) {
	return herdrEnv ? [
		"env",
		"HERDR_ENV=1",
		...argv
	] : argv;
}
async function withLocalProgramRuns(agents) {
	const text = await readTextFile(`${appHome()}/programs.json`).catch(() => void 0);
	if (text === void 0 || text === null) return agents ?? [];
	let root;
	try {
		root = JSON.parse(text);
	} catch {
		return agents ?? [];
	}
	return (agents ?? []).map((agent) => {
		const override = root?.programs?.[agent.key ?? ""]?.run;
		if (Array.isArray(override) && override.length && override.every((part) => typeof part === "string")) return {
			...agent,
			run: [...override]
		};
		return agent;
	});
}

// src/services/agent-discovery/catalog.ts
const agentsByMachine = /* @__PURE__ */ new Map();
const agentsFailedByMachine = /* @__PURE__ */ new Set();
const catalogRequests = /* @__PURE__ */ new Map();
const machineKey = (machine) => JSON.stringify(machine);
async function fetchAgentCatalog(machine) {
	const agents = await knownAgents({ on: machine });
	return machine ? agents : withLocalProgramRuns(agents);
}
function agentCatalogSnapshot(machine) {
	const key = machineKey(machine);
	return {
		agents: agentsByMachine.get(key) ?? null,
		failed: agentsFailedByMachine.has(key)
	};
}
function refreshAgentCatalog(machine) {
	const key = machineKey(machine);
	const running = catalogRequests.get(key);
	if (running) return running;
	const request = fetchAgentCatalog(machine).then((agents) => {
		agentsByMachine.set(key, agents);
		agentsFailedByMachine.delete(key);
		return {
			agents,
			failed: false
		};
	}).catch(() => {
		agentsFailedByMachine.add(key);
		return {
			agents: agentsByMachine.get(key) ?? null,
			failed: true
		};
	}).finally(() => catalogRequests.delete(key));
	catalogRequests.set(key, request);
	return request;
}
function currentInventory(inventory, now = Date.now()) {
	const value = inventory;
	return value && Array.isArray(value.agents) && now - Number(value.at) < 12e4 ? value : null;
}
function mergeInventory(known, inventory) {
	if (!Array.isArray(inventory) || inventory.length === 0) return known ?? [];
	if (!Array.isArray(known) || known.length === 0) return inventory;
	const fresh = new Map(inventory.filter((agent) => agent?.key).map((agent) => [agent.key, agent]));
	return known.map((agent) => {
		const current = fresh.get(agent.key);
		if (!current) return agent;
		const run = Array.isArray(current.run) && current.run.length ? [...current.run] : agent.run;
		return {
			...agent,
			installed: Boolean(current.installed),
			run
		};
	});
}
function freebuffCheckArgs() {
	return ["-lic", "command -v -- freebuff >/dev/null 2>&1"];
}
async function detectFreebuff(exec, machine = null) {
	try {
		return (await exec("zsh", freebuffCheckArgs(), {
			timeout: NEW_TAB_MENU__AGENT_DISCOVERY_TIMEOUT_MS,
			...machine ? { on: machine } : {}
		})).code === 0;
	} catch {
		return false;
	}
}

// src/composables/new-tab-menu/new-tab-menu-agent-catalog.ts
function createNewTabMenuAgentCatalog() {
	const state = {
		agents: null,
		failed: false,
		loading: false
	};
	let generation = 0;
	return {
		state,
		restore(machine, value) {
			const inventory = currentInventory(value);
			const cached = agentCatalogSnapshot(machine);
			state.agents = cached.agents?.length ? mergeInventory(cached.agents, inventory?.agents) : inventory?.agents ?? cached.agents;
			state.failed = cached.failed;
			return {
				inventory,
				cached: cached.agents ?? void 0
			};
		},
		current(value) {
			const inventory = this.inventory(value);
			return inventory?.agents ? mergeInventory(state.agents ?? [], inventory.agents) : state.agents;
		},
		inventory(value) {
			return currentInventory(value);
		},
		async refresh(machine, defaultAgents, isCurrent) {
			const request = ++generation;
			state.loading = true;
			const result = await refreshAgentCatalog(machine);
			if (request !== generation) return false;
			if (!isCurrent()) {
				state.loading = false;
				return false;
			}
			state.agents = result.agents ?? state.agents ?? defaultAgents;
			state.failed = result.failed;
			state.loading = false;
			return true;
		}
	};
}

// src/config/system-settings/agent-launch-policy.ts
const AGENT_CLI__TIMEOUT_MS = 6e4;

// src/services/new-tab-menu/model-cache.ts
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
const MODEL_CACHE_STORAGE_KEY = "new-menu.models.v1";
function cachedModels(key) {
	try {
		const hit = JSON.parse(localStorage.getItem(MODEL_CACHE_STORAGE_KEY) ?? "{}")[key];
		return hit && Date.now() - hit.at < 6e5 ? hit.models : null;
	} catch {
		return null;
	}
}
function rememberModels(key, models) {
	try {
		const all = JSON.parse(localStorage.getItem(MODEL_CACHE_STORAGE_KEY) ?? "{}");
		all[key] = {
			at: Date.now(),
			models
		};
		localStorage.setItem(MODEL_CACHE_STORAGE_KEY, JSON.stringify(all));
	} catch {}
}
const checksInFlight = /* @__PURE__ */ new Map();
async function agentExec(command, args) {
	let first;
	for (const program of [command, ...INSTALL_DIRS.map((dir) => `${home()}/${dir}/${command}`)]) try {
		return await exec(program, args, { timeout: AGENT_CLI__TIMEOUT_MS });
	} catch (error) {
		first ??= error;
	}
	throw first;
}
async function checkOmpModels() {
	const { stdout } = await agentExec("omp", ["models", "--json"]);
	const start = stdout.indexOf("{");
	const end = stdout.lastIndexOf("}");
	if (start === -1 || end <= start) return [];
	const rows = JSON.parse(stdout.slice(start, end + 1)).models;
	if (!Array.isArray(rows)) return [];
	return rows.flatMap((model) => {
		const id = model?.selector || (model?.provider && model.id ? `${model.provider}/${model.id}` : "");
		return !id || id === "default" ? [] : [{
			id,
			label: model.name || model.id || id
		}];
	});
}
async function checkAgyModels() {
	const { stdout } = await agentExec("agy", ["models"]);
	return stdout.split("\n").flatMap((line) => {
		const [id, label] = line.split("	");
		return id && label?.trim() ? [{
			id: id.trim(),
			label: label.trim()
		}] : [];
	});
}
const MODEL_CHECKS = {
	agy: checkAgyModels,
	omp: checkOmpModels
};
async function readModels(key) {
	const check = NEW_TAB_MENU__MODEL_SPECS[key]?.check;
	return check ? MODEL_CHECKS[check]() : void 0;
}
function checkModels(key) {
	const running = checksInFlight.get(key);
	if (running) return running;
	const started = readModels(key).then((models) => {
		if (models) rememberModels(key, models);
		return models;
	}).finally(() => checksInFlight.delete(key));
	checksInFlight.set(key, started);
	return started;
}

// src/composables/new-tab-menu/new-tab-menu-model-selection.ts
function createNewTabMenuModelSelection() {
	const state = {
		agent: null,
		backAt: 0,
		models: null,
		failed: false,
		filter: ""
	};
	let generation = 0;
	return {
		state,
		reset() {
			generation += 1;
			state.agent = null;
			state.backAt = 0;
			state.models = null;
			state.failed = false;
			state.filter = "";
		},
		select(agent, backAt) {
			generation += 1;
			state.agent = agent;
			state.backAt = backAt;
			state.models = cachedModels(agent.key ?? "");
			state.failed = false;
			state.filter = "";
			return state.models || !NEW_TAB_MENU__MODEL_SPECS[agent.key ?? ""]?.check ? null : generation;
		},
		back() {
			generation += 1;
			state.agent = null;
		},
		async load(agent, request) {
			try {
				const models = await checkModels(agent.key ?? "");
				if (request === generation && state.agent === agent && models) state.models = models;
			} catch {
				if (request === generation && state.agent === agent) state.failed = true;
			}
		}
	};
}

// src/declarative-ui/definitions/new-tab-menu/rows.ts
function installedEnabledAgents(agents, disabled) {
	const seen = /* @__PURE__ */ new Set();
	return (agents ?? []).filter((agent) => {
		if (!agent || typeof agent.key !== "string" || !OFFICIAL_AGENT_KEYS.has(agent.key) || disabled.has(agent.key) || seen.has(agent.key)) return false;
		if (!agent.installed) return false;
		seen.add(agent.key);
		return true;
	});
}
function freebuffVisible(detected) {
	return detected === true;
}
function freebuffRun(agents) {
	const run = (agents ?? []).find((agent) => agent?.key === FREEBUFF__APP_ID)?.run;
	if (Array.isArray(run) && run.length && run.every((part) => typeof part === "string")) return [...run];
	return [...FREEBUFF__RUN];
}
function emptyAgentState(officialCount, freebuff) {
	return officialCount === 0 && !freebuff;
}

// src/services/new-tab-menu/launch-args.ts
function buildLaunchArgv(target, model, herdrEnv) {
	const seed = NEW_TAB_MENU__MODEL_SPECS[target.key ?? ""];
	const argv = seed && model && seed.flag ? [
		...target.run ?? [],
		seed.flag,
		model
	] : target.run;
	return herdrEnv ? withHerdrEnvArgv(argv ?? [], true) : argv;
}

// src/config/ui-settings/new-tab-menu.ts
const NEW_TAB_MENU__DISABLED_AGENT_ARROW_OPACITY = .35;

// src/declarative-ui/definitions/new-tab-menu/native-new-tab-menu.ts
function uniqueModelRows(models) {
	const seen = /* @__PURE__ */ new Set(["default"]);
	return models.filter(({ id }) => {
		if (seen.has(id)) return false;
		seen.add(id);
		return true;
	});
}
function hintCaps(hint) {
	if (!hint) return [];
	return hint.includes("+") ? hint.split("+") : [...hint];
}
const INVENTORY_KEY = "agent-manager.inventory";
let disabledAgents = /* @__PURE__ */ new Set();
const MENU_BOUNDS_KEY = `${MOD__NEW_TAB_MENU_ID}.bounds`;
const AGENT_VIEW = 5 * 36 + 5 * 4 + 18;
function launchTarget(agent, unofficial, state) {
	if (unofficial) return freebuffVisible(state.freebuff) ? agent : null;
	return installedEnabledAgents(state.agents, state.disabled).find((item) => item.key === agent.key) ?? null;
}
function agentLaunchOptionsX(left, right, windowWidth) {
	return Math.max(8, Math.min((left + right) / 2 - 480 / 2, windowWidth - 480 - 8));
}
function menuWidth(n) {
	if (n > 5) return 288;
	return 2 * 6 + Math.max(36, n * 36 + (n - 1) * 4);
}
function unofficialAgentGroupOrder(rows) {
	const saved = shared("rail.order");
	const order = Array.isArray(saved?.unofficial) ? saved?.unofficial : [];
	const rank = (row) => {
		const i = order.indexOf(row.tip ?? "");
		return i < 0 ? order.length : i;
	};
	return [...rows].sort((a, b) => rank(a) - rank(b));
}
function shortcut(name) {
	const k = keys().find((b) => b.section === "global" && b.action === name);
	if (!k?.keys.trim()) return "";
	const mac = window()?.platform === "macos";
	const names = mac ? {
		ctrl: "⌃",
		alt: "⌥",
		shift: "⇧",
		cmd: "⌘",
		fn: "fn"
	} : {
		ctrl: "Ctrl",
		alt: "Alt",
		shift: "Shift",
		cmd: "Super",
		fn: "Fn"
	};
	const alias = {
		secondary: mac ? "cmd" : "ctrl",
		super: "cmd",
		win: "cmd"
	};
	return k.keys.trim().split(/\s+/).map((stroke) => {
		const parts = stroke.split("-");
		let key = parts.pop() ?? "";
		if (key === "") {
			key = "-";
			parts.pop();
		}
		const held = new Set(parts.map((m) => alias[m.toLowerCase()] ?? m.toLowerCase()));
		if (/^[A-Z]$/.test(key)) held.add("shift");
		const label = key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1).toLowerCase();
		return [...Object.keys(names).filter((m) => held.has(m)).map((m) => names[m]), label].join(mac ? "" : "+");
	}).join(" ");
}
function resolveFreebuff(detected, inventory, disabled) {
	const found = detected === void 0 && typeof inventory?.freebuff === "boolean" ? inventory.freebuff : detected;
	return found === true && disabled.has("freebuff") ? false : found;
}
function firstPaintDisabled(machine, inventory) {
	if (machine) return /* @__PURE__ */ new Set();
	return new Set(Array.isArray(inventory?.disabled) ? inventory.disabled : disabledAgents);
}
var NewTabMenu = class extends View {
	catalog = createNewTabMenuAgentCatalog();
	modelSelection = createNewTabMenuModelSelection();
	at = 0;
	selectedItemId = null;
	hoveredItemId = null;
	focusedTarget = null;
	closed = false;
	agentAt = 0;
	tipHot = null;
	handle;
	input;
	machine = null;
	disabled = /* @__PURE__ */ new Set();
	disabledReady = false;
	herdrEnv = true;
	herdrEnvReady = false;
	freebuff;
	hoverAgent = null;
	menuEdge = null;
	rowEdge = null;
	get highlightedItemId() {
		return this.list()[this.at]?.id ?? null;
	}
	close() {
		this.closed = true;
	}
	init(_props, cx) {
		this.closed = false;
		this.at = 0;
		this.selectedItemId = null;
		this.hoveredItemId = null;
		this.agentAt = 0;
		this.tipHot = null;
		this.modelSelection.reset();
		this.handle = cx.focus_handle();
		this.focusedTarget = "menu";
		this.handle.focus();
		this.closeAgentLaunchOptions();
		this.input = InputState.new({ placeholder: "Search models…" });
		this.input.on("change", (_e, eventCx) => {
			this.modelSelection.state.filter = this.input.value();
			this.at = 0;
			eventCx.notify();
		});
		this.input.on("submit", (_e, eventCx) => this.choose(this.at, eventCx));
		const machine = spaces().find((s) => s.active)?.machine ?? null;
		this.machine = machine;
		const restored = this.catalog.restore(machine, machine ? null : shared(INVENTORY_KEY));
		const inventory = restored.inventory;
		this.restoreFirstPaint(machine, inventory);
		cx.spawn((taskCx) => this.loadManager(taskCx));
		if (!checking()) cx.spawn(async (taskCx) => {
			const freebuff = await detectFreebuff(exec, machine);
			if (this.closed) return;
			this.freebuff = freebuff;
			taskCx.notify();
		});
		cx.spawn(async (taskCx) => {
			if (await this.catalog.refresh(machine, inventory?.agents ?? restored.cached ?? null, () => this.machine === machine) && !this.closed) taskCx.notify();
		});
	}
	restoreFirstPaint(machine, inventory) {
		this.disabled = firstPaintDisabled(machine, inventory);
		this.disabledReady = Array.isArray(inventory?.disabled) || Boolean(machine);
		this.restoreInventoryOptions(inventory);
	}
	restoreInventoryOptions(inventory) {
		this.herdrEnvReady = typeof inventory?.herdrEnv === "boolean";
		this.herdrEnv = this.herdrEnvReady ? Boolean(inventory?.herdrEnv) : true;
		this.freebuff = typeof inventory?.freebuff === "boolean" ? inventory.freebuff : void 0;
	}
	async loadManager(taskCx) {
		const manager = await readManagerSettings();
		if (this.closed) return;
		this.disabled = this.machine ? /* @__PURE__ */ new Set() : manager.disabled;
		this.herdrEnv = manager.herdrEnv;
		if (!this.machine) disabledAgents = new Set(this.disabled);
		this.disabledReady = true;
		this.herdrEnvReady = true;
		taskCx.notify();
	}
	machineChanged() {
		return (spaces().find((s) => s.active)?.machine ?? null) !== this.machine;
	}
	currentState() {
		const inventoryValue = this.machine ? null : shared(INVENTORY_KEY);
		const inventory = this.catalog.inventory(inventoryValue);
		const agents = this.catalog.current(inventoryValue);
		const disabled = new Set(Array.isArray(inventory?.disabled) ? inventory.disabled : this.disabled);
		return {
			agents,
			disabled,
			herdrEnv: typeof inventory?.herdrEnv === "boolean" ? inventory.herdrEnv : this.herdrEnv,
			freebuff: resolveFreebuff(this.freebuff, inventory, disabled),
			ready: this.disabledReady && this.herdrEnvReady && Boolean(agents)
		};
	}
	createRows() {
		const space = spaces().find((s) => s.active);
		return [{
			label: "New Terminal",
			icon: "square-terminal",
			hint: shortcut(`${MOD__HEADER_ID}.new-tab`),
			tip: "new-terminal",
			id: "new-terminal",
			run: () => run(HERDR__COMMAND_ID.tabNew, space ? {
				space: space.id,
				...space.folder ? { folder: space.folder } : {}
			} : {})
		}];
	}
	agentRows() {
		const state = this.currentState();
		if (!state.ready) return [];
		const official = installedEnabledAgents(state.agents, state.disabled);
		const showFreebuff = freebuffVisible(state.freebuff);
		if (!official.length && state.freebuff === void 0) return [];
		const rows = official.map((a) => ({
			label: a.name ?? a.key ?? "",
			program: a,
			hint: "",
			id: a.key,
			...this.agentAction(a)
		}));
		if (showFreebuff) {
			const freebuff = {
				key: FREEBUFF__APP_ID,
				name: FREEBUFF__AGENT_NAME,
				run: freebuffRun(state.agents)
			};
			rows.push({
				label: FREEBUFF__AGENT_NAME,
				hint: "",
				image: "freebuff.png",
				section: "Unofficial",
				tip: FREEBUFF__TERMINAL_LABEL,
				id: FREEBUFF__APP_ID,
				run: () => this.launch(freebuff, void 0, true)
			});
		}
		const settings = {
			label: "Agent Settings",
			icon: "bot",
			settings: true,
			id: "settings",
			run: () => run(HERDR__COMMAND_ID.layoutSelect, {
				stack: LAYOUT__MAIN_CONTENT_ID,
				child: LAYOUT__AGENT_SETTINGS_PAGE_ID
			})
		};
		if (emptyAgentState(official.length, showFreebuff)) return [settings];
		return [...rows, settings];
	}
	agentAction(agent) {
		if (hasAgentLaunchOptions(agent.key)) return {
			run: () => this.launchConfigured(agent),
			config: agent
		};
		if (Object.hasOwn(NEW_TAB_MENU__MODEL_SPECS, agent.key ?? "")) return { stay: (cx) => this.pickModel(agent, cx) };
		return { run: () => this.launch(agent) };
	}
	modelRows() {
		const { agent, models, failed, filter } = this.modelSelection.state;
		if (!agent) return [];
		const modelRows = NEW_TAB_MENU__MODEL_SPECS[agent.key ?? ""]?.models ?? models;
		const rows = [{
			label: "Default",
			hint: "its own",
			id: `${agent.key}-default`,
			run: () => this.launch(agent)
		}];
		if (!modelRows) return [...rows, {
			label: failed ? "Could not list its models" : "Asking the agent…",
			disabled: true,
			id: `${agent.key}-error`
		}];
		const all = uniqueModelRows(modelRows);
		const q = filter.trim().toLowerCase();
		const matching = q ? all.filter((m) => `${m.label} ${m.id}`.toLowerCase().includes(q)) : all;
		return [
			...rows,
			...all.length ? matching.map((m) => ({
				label: m.label,
				hint: m.id,
				id: `${agent.key}-${m.id}`,
				run: () => this.launch(agent, m.id)
			})) : [{
				label: "No models listed",
				disabled: true,
				id: `${agent.key}-none`
			}],
			...all.length && q && !matching.length ? [{
				label: "No models match",
				disabled: true,
				id: `${agent.key}-no-match`
			}] : []
		];
	}
	list() {
		return this.modelSelection.state.agent ? this.modelRows() : [...this.createRows(), ...this.agentRows()];
	}
	wheel(rows) {
		const list = this.list();
		const start = Math.max(0, Math.min(this.at - rows + 1, list.length - rows));
		return {
			start,
			rows: list.slice(start, start + rows)
		};
	}
	move(dir) {
		const list = this.list();
		for (let n = 0, i = this.at; n < list.length; n++) {
			i = (i + dir + list.length) % list.length;
			if (!list[i].disabled) {
				this.at = i;
				return;
			}
		}
	}
	edge(toEnd) {
		const list = this.list();
		const i = toEnd ? list.map((r) => !r.disabled).lastIndexOf(true) : list.findIndex((r) => !r.disabled);
		if (i >= 0) this.at = i;
	}
	pickModel(agent, cx) {
		const request = this.modelSelection.select(agent, this.at);
		this.at = 0;
		this.input.set_value("");
		this.focusedTarget = "filter";
		this.input.focus();
		cx.timer.after(0, () => this.input.focus());
		if (request === null) return;
		cx.spawn(async (taskCx) => {
			await this.modelSelection.load(agent, request);
			if (!this.closed) taskCx.notify();
		});
	}
	back() {
		this.at = this.modelSelection.state.backAt;
		this.modelSelection.back();
		this.focusedTarget = "menu";
		this.handle.focus();
	}
	launchConfigured(agent) {
		const state = this.currentState();
		const current = installedEnabledAgents(state.agents, state.disabled).find((item) => item.key === agent.key);
		if (!state.ready || !current || this.machineChanged()) return;
		this.hoverConfig(current, true, true);
	}
	launch(agent, model, unofficial = false) {
		const state = this.currentState();
		if (!state.ready || this.machineChanged()) return;
		const target = launchTarget(agent, unofficial, state);
		if (!target) return;
		const space = spaces().find((s) => s.active);
		run(HERDR__COMMAND_ID.tabNew, {
			space: space?.id,
			...space?.folder ? { folder: space.folder } : {},
			argv: buildLaunchArgv(target, model, state.herdrEnv)
		});
	}
	choose(i, cx) {
		const row = this.list()[i];
		if (!row || row.disabled) return;
		this.selectedItemId = row.id;
		if (row.stay) {
			row.stay(cx);
			cx.notify();
			return;
		}
		this.closeMenu();
		row.run?.();
	}
	icon(row, size, t) {
		const p = row.program;
		if (p?.icon) return p.tint ? svg(String(p.icon)).size(size).flex_none().text_color(t.muted) : image(String(p.icon)).size(size).flex_none();
		if (row.image) return image(sharedAsset(`${PRODUCT_ASSET_PREFIX__NEW_TAB_MENU}${row.image}`)).size(size).flex_none().rounded(4);
		if (row.icon) return svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__NEW_TAB_MENU}${row.icon}.svg`)).size(size).flex_none().text_color(t.muted);
		return div().w(size).flex_none();
	}
	heading(label, t) {
		return div().px(8).pt(8).pb(4).text_size(11).text_color(t.dim).child(label);
	}
	filterRow(t) {
		return h_flex().w_full().h(32).min_h(0).px(8).gap(6).items_center().rounded(8).mb(4).border_1().border_color(t.ring).bg(t.input).child(svg(PRODUCT_ASSET__SEARCH_TAB_DROPDOWN_SVG).size(14).flex_none().text_color(t.muted)).child(Input.new(this.input).flex_1().min_w(0).text_size(12).text_color(t.foreground).bg("#00000000"));
	}
	hoverConfig(agent, hovered, launchNow = false) {
		if (!hovered) return;
		const open = shared(MOD__AGENT_LAUNCH_OPTIONS_ID);
		if (open?.key === agent.key && !launchNow) return;
		if (open?.id) closeOverlay(open.id);
		const id = openOverlay({
			mod: MOD__AGENT_LAUNCH_OPTIONS_ID,
			kind: "window",
			width: 480,
			at: this.agentLaunchOptionsAt(agent),
			props: {
				menu: props()?.overlay,
				space: spaces().find((s) => s.active)?.id,
				name: agent.name,
				key: agent.key,
				argv: agent.run,
				icon: agent.icon,
				tint: agent.tint,
				launchNow
			}
		});
		setShared(MOD__AGENT_LAUNCH_OPTIONS_ID, {
			id,
			key: agent.key
		});
	}
	closeAgentLaunchOptions() {
		const open = shared(MOD__AGENT_LAUNCH_OPTIONS_ID);
		if (!open) return;
		if (open.id) closeOverlay(open.id);
		setShared(MOD__AGENT_LAUNCH_OPTIONS_ID, null);
	}
	closeMenu() {
		this.closeAgentLaunchOptions();
		const overlay = props()?.overlay;
		if (overlay) closeOverlay(overlay);
		setShared(MENU_BOUNDS_KEY, null);
	}
	trackBounds(e) {
		if (!e.local_position || !e.bounds) return;
		const left = e.position.x - e.local_position.x;
		const top = e.position.y - e.local_position.y;
		const bounds = {
			left,
			top,
			right: left + e.bounds.width,
			bottom: top + e.bounds.height
		};
		const previous = shared(MENU_BOUNDS_KEY);
		if (previous?.left === bounds.left && previous.top === bounds.top && previous.right === bounds.right && previous.bottom === bounds.bottom) return;
		setShared(MENU_BOUNDS_KEY, bounds);
	}
	trackMenu(e) {
		if (!e.local_position || !e.bounds) return;
		const left = e.position.x - e.local_position.x;
		this.menuEdge = {
			left,
			right: left + e.bounds.width,
			bottom: e.position.y - e.local_position.y + e.bounds.height + 6
		};
		this.openHover();
	}
	openHover() {
		if (!this.hoverAgent || !this.menuEdge) return;
		this.rowEdge = {
			key: String(this.hoverAgent.key),
			left: this.menuEdge.left,
			right: this.menuEdge.right,
			bottom: this.menuEdge.bottom
		};
		this.hoverConfig(this.hoverAgent, true);
	}
	agentLaunchOptionsAt(agent) {
		const r = this.rowEdge;
		if (!r || r.key !== agent.key) return "pointer";
		const vp = globalThis.window?.viewport_size?.() ?? null;
		const y = r.bottom + 6;
		if (!vp) return {
			x: agentLaunchOptionsX(r.left, r.right, Number.MAX_SAFE_INTEGER),
			y
		};
		return {
			x: agentLaunchOptionsX(r.left, r.right, vp.width),
			y: Math.max(8, Math.min(y, vp.height - 440 - 8))
		};
	}
	iconButton(row, i, t) {
		let id;
		if (row.id === "new-terminal") id = NEW_TAB_MENU__NEW_TERMINAL_TAB_ID;
		else if (row.settings) id = NEW_TAB_MENU__OPEN_AGENT_SETTINGS_ID;
		else id = `${NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX}${row.id}`;
		return h_flex().id(id).size(36).flex_none().items_center().justify_center().rounded(7).cursor_pointer().when(i === this.at, (el) => el.bg(t.selected)).hover((s) => s.bg(t.hover)).role("button").accessibility_label(row.label).when(!row.config && !row.tip, (el) => el.tooltip(row.hint ? `${row.label}  ${row.hint}` : row.label)).on_mouse_move((e, cx) => {
			if (!e.local_position || !e.bounds) return;
			if (!row.config) {
				this.hoverAgent = null;
				this.closeAgentLaunchOptions();
			} else {
				this.hoverAgent = row.config;
				this.openHover();
			}
			this.hoveredItemId = row.id;
			if (this.at !== i) {
				this.at = i;
				cx.notify();
			}
		}).on_hover((hovered, cx) => {
			if (hovered) this.hoveredItemId = row.id;
			else if (this.hoveredItemId === row.id) this.hoveredItemId = null;
			if (row.tip) {
				const next = hovered ? row.tip : null;
				if (this.tipHot !== next) {
					this.tipHot = next;
					cx.notify();
				}
			}
			if (!hovered && this.hoverAgent === (row.config ?? null)) this.hoverAgent = null;
		}).on_click((_e, cx) => this.choose(i, cx)).child(this.icon(row, 18, t));
	}
	operationBar(t) {
		const row = this.createRows()[0];
		return h_flex().items_center().child(this.tipButton(row, 0, t));
	}
	tipButton(row, i, t) {
		const button = this.iconButton(row, i, t);
		if (!row.tip) return button;
		return HoverCard.new(`${NEW_TAB_MENU__TIP_ID_PREFIX}${row.tip}`).flex_none().anchor("top_center").open_delay(150).close_delay(0).trigger(button).content(this.tipHot === row.tip ? this.terminalTip(row) : div());
	}
	terminalTip(row) {
		const caps = hintCaps(row.hint);
		const card = h_flex().h(34).px(10).gap(10).items_center().rounded(8).border_1().border_color("#e4e4e7").bg("#f4f4f5").shadow_md().child(div().text_size(13).font_medium().text_color("#18181b").child(row.label)).when(caps.length > 0, (el) => el.child(h_flex().gap(4).children(caps.map((key) => div().size(20).rounded(4).bg("#a1a1aa").flex().items_center().justify_center().text_size(12).text_color("#18181b").child(key)))));
		return div().relative().mt(4).pt(7).child(card).child(div().absolute().top(0).left(0).right(0).flex().justify_center().child(svg(PRODUCT_ASSET__TIP_ARROW_TAB_DROPDOWN_SVG).w(14).h(8).flex_none()));
	}
	agentGroups() {
		const rows = this.agentRows();
		return {
			official: rows.filter((row) => !row.section && !row.settings),
			unofficial: unofficialAgentGroupOrder(rows.filter((row) => row.section === "Unofficial")),
			settings: rows.find((row) => row.settings)
		};
	}
	agentBar(t) {
		const groups = this.agentGroups();
		const rows = [
			...groups.official,
			...groups.unofficial,
			...groups.settings ? [groups.settings] : []
		];
		const last = Math.max(0, rows.length - 5);
		const at = Math.max(0, Math.min(this.agentAt, last));
		const overflow = rows.length > 5;
		const icons = h_flex().relative().flex_none().items_center().gap(4).left(-at * (36 + 4)).transition("left", {
			duration: 150,
			easing: "ease-out"
		}).children(rows.map((row, n) => this.tipButton(row, 1 + n, t)));
		const viewport = div().w(AGENT_VIEW).flex_none().overflow_x_hidden().child(icons);
		return h_flex().w_full().items_center().justify_center().gap(4).on_mouse_move((e) => this.trackMenu(e)).on_scroll_wheel((e, cx) => {
			if (!e.delta.y || !overflow) return;
			this.agentAt = Math.max(0, Math.min(this.agentAt + (e.delta.y > 0 ? 1 : -1), last));
			cx.stop_propagation();
			cx.notify();
		}).when(overflow, (el) => el.child(this.agentArrow(-1, at > 0, t)).child(viewport).child(this.agentArrow(1, at < last, t))).when(!overflow, (el) => el.child(h_flex().items_center().gap(4).children(rows.map((row, n) => this.tipButton(row, 1 + n, t)))));
	}
	agentArrow(dir, enabled, t) {
		return div().id(dir < 0 ? NEW_TAB_MENU__PREVIOUS_AGENTS_BUTTON_ID : NEW_TAB_MENU__MORE_AGENTS_BUTTON_ID).size(20).flex_none().flex().items_center().justify_center().rounded(5).role("button").accessibility_label(dir < 0 ? "Previous agents" : "More agents").on_hover((hovered) => {
			if (!hovered) return;
			this.hoverAgent = null;
			this.closeAgentLaunchOptions();
		}).when(enabled, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => {
			this.agentAt += dir;
			this.agentAt = Math.max(0, Math.min(this.agentAt, Math.max(0, this.agentRows().length - 5)));
			cx.notify();
		})).opacity(enabled ? 1 : NEW_TAB_MENU__DISABLED_AGENT_ARROW_OPACITY).child(svg(dir < 0 ? PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG : PRODUCT_ASSET__CHEVRON_RIGHT_HEADER_SVG).size(14).flex_none().text_color(t.muted));
	}
	row(row, i, t, onActivate) {
		const id = row.id === "back" ? NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID : `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}${row.id}`;
		return v_flex().when(row.sep, (el) => el.child(div().mx(6).my(5).h(1).bg(t.border))).child(h_flex().id(id).h(32).px(8).gap(8).rounded(7).items_center().whitespace_nowrap().font_medium().text_color(row.disabled ? t.dim : t.foreground).when(i === this.at && !row.disabled, (el) => el.bg(t.selected)).when(!row.disabled, (el) => el.on_hover((hovered, cx) => {
			if (hovered) this.hoveredItemId = row.id;
			else if (this.hoveredItemId === row.id) this.hoveredItemId = null;
			if (!hovered || i < 0 || this.at === i) return;
			this.at = i;
			cx.notify();
		}).on_click((_e, cx) => onActivate ? onActivate(cx) : this.choose(i, cx))).child(this.icon(row, 16, t)).child(div().flex_1().min_w(0).truncate().child(row.label)).child(div().flex_none().pl(16).max_w(110).truncate().text_color(t.muted).child(row.hint ?? "")));
	}
	handleKeyDown(e, cx, picking) {
		if (e.key === "down" || e.key === "right") this.move(1);
		else if (e.key === "up" || e.key === "left") this.move(-1);
		else if (e.key === "home") this.edge(false);
		else if (e.key === "end") this.edge(true);
		else if (e.key === "enter" || e.key === "space") this.choose(this.at, cx);
		else if (e.key === "escape") {
			if (!picking) return this.closeMenu();
			this.back();
		} else return;
		cx.notify();
	}
	render() {
		const t = theme();
		return this.modelSelection.state.agent ? this.renderPicker(t) : this.renderPalette(t);
	}
	renderPalette(t) {
		return v_flex().id(NEW_TAB_MENU__POPUP_ID).track_focus(this.handle).w(menuWidth(this.agentRows().length)).p(6).gap(6).bg(t.popover).rounded(8).border_1().border_color(t.border).shadow_md().on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_mouse_move((e) => this.trackBounds(e)).on_mouse_down_out(() => {
			if (!shared(MOD__AGENT_LAUNCH_OPTIONS_ID)) this.closeMenu();
		}).text_size(12).on_key_down((e, cx) => this.handleKeyDown(e, cx, null)).on_scroll_wheel((e, cx) => {
			if (!e.delta.y) return;
			this.move(e.delta.y > 0 ? 1 : -1);
			cx.notify();
		}).child(this.operationBar(t)).child(div().w_full().h(1).bg(t.border)).child(this.agentBar(t));
	}
	renderPicker(t) {
		const picking = this.modelSelection.state.agent;
		const page = this.wheel(11);
		return v_flex().id(NEW_TAB_MENU__MODEL_PICKER_ID).track_focus(this.handle).w_full().min_h(0).p(4).bg(t.popover).rounded(8).border_1().border_color(t.border).shadow_md().on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_mouse_move((e) => this.trackBounds(e)).on_mouse_down_out(() => {
			if (!shared(MOD__AGENT_LAUNCH_OPTIONS_ID)) this.closeMenu();
		}).text_size(12).on_key_down((e, cx) => this.handleKeyDown(e, cx, picking)).on_scroll_wheel((e, cx) => {
			if (!e.delta.y) return;
			this.move(e.delta.y > 0 ? 1 : -1);
			cx.notify();
		}).child(this.heading(picking?.name ?? "", t)).child(this.filterRow(t)).children(page.rows.map((row, j) => this.row(row, page.start + j, t))).child(this.row({
			label: "Back",
			icon: "chevron-left",
			sep: true,
			id: "back"
		}, -1, t, (clickCx) => {
			this.back();
			clickCx.notify();
		}));
	}
};
function sharedAsset(path) {
	return NEW_TAB_MENU__ASSET_PATHS[path] ?? `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { NewTabMenu as default };