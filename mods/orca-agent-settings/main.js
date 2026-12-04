import { View, div, image, svg } from "gpui-kit";
import { Button, HoverCard, Input, InputState, Link, Popover, ScrollHandle, Scrollbar, Textarea, TextareaState, h_flex, v_flex } from "gpui-base";
import { appHome, checking, closeOverlay, exec, home, knownAgents, layout, props, readTextFile, run, setShared, settings, shared, spaces, terminals, theme, writeTextFile } from "herdr";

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

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__BOT_SVG = `mods/${APP_PREFIX}-assets/bot.svg`;
const PRODUCT_ASSET__CHEVRON_DOWN_AGENT_SETTINGS_SVG = `mods/${APP_PREFIX}-assets/chevron-down--agent-settings.svg`;
const PRODUCT_ASSET__CHEVRON_LEFT_AGENT_SETTINGS_SVG = `mods/${APP_PREFIX}-assets/chevron-left--agent-settings.svg`;
const PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG = `mods/${APP_PREFIX}-assets/chevron-right--agent-settings.svg`;
const PRODUCT_ASSET__CIRCLE_SVG = `mods/${APP_PREFIX}-assets/circle.svg`;
const PRODUCT_ASSET__EYE_AGENT_FLYOUT_SVG = `mods/${APP_PREFIX}-assets/eye--agent-flyout.svg`;
const PRODUCT_ASSET__EYE_OFF_SVG = `mods/${APP_PREFIX}-assets/eye-off.svg`;
const PRODUCT_ASSET__FREEBUFF_TAB_DROPDOWN_PNG = `mods/${APP_PREFIX}-assets/freebuff--tab-dropdown.png`;
const PRODUCT_ASSET__HARD_DRIVE_SVG = `mods/${APP_PREFIX}-assets/hard-drive.svg`;
const PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_PNG = `mods/${APP_PREFIX}-assets/litellm_favicon_light_32.png`;
const PRODUCT_ASSET__REFRESH_CW_SVG = `mods/${APP_PREFIX}-assets/refresh-cw.svg`;
const PRODUCT_ASSET__ROTATE_CCW_AGENT_FLYOUT_SVG = `mods/${APP_PREFIX}-assets/rotate-ccw--agent-flyout.svg`;
const PRODUCT_ASSET__SAVE_SVG = `mods/${APP_PREFIX}-assets/save.svg`;
const PRODUCT_ASSET__SQUARE_TERMINAL_AGENT_FLYOUT_SVG = `mods/${APP_PREFIX}-assets/square-terminal--agent-flyout.svg`;
const PRODUCT_ASSET__SQUARE_TERMINAL_AGENT_SETTINGS_SVG = `mods/${APP_PREFIX}-assets/square-terminal--agent-settings.svg`;
const PRODUCT_ASSET__TIP_ARROW_TAB_DROPDOWN_SVG = `mods/${APP_PREFIX}-assets/tip-arrow--tab-dropdown.svg`;
const PRODUCT_ASSET__ZAP_AGENT_FLYOUT_SVG = `mods/${APP_PREFIX}-assets/zap--agent-flyout.svg`;
const PRODUCT_ASSET_SOURCE__AGENT_SETTINGS__CHEVRON_DOWN_SVG = `mods/${APP_PREFIX}-agent-settings/chevron-down.svg`;
const PRODUCT_ASSET_SOURCE__AGENT_SETTINGS__CHEVRON_LEFT_SVG = `mods/${APP_PREFIX}-agent-settings/chevron-left.svg`;
const PRODUCT_ASSET_SOURCE__AGENT_SETTINGS__CHEVRON_RIGHT_SVG = `mods/${APP_PREFIX}-agent-settings/chevron-right.svg`;
const PRODUCT_ASSET_SOURCE__AGENT_SETTINGS__EYE_SVG = `mods/${APP_PREFIX}-agent-settings/eye.svg`;
const PRODUCT_ASSET_SOURCE__AGENT_SETTINGS__SQUARE_TERMINAL_SVG = `mods/${APP_PREFIX}-agent-settings/square-terminal.svg`;
const PRODUCT_ASSET_PREFIX__AGENT_SETTINGS = `mods/${APP_PREFIX}-agent-settings/`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_OUTPUT__PI_PROVIDER_SCRIPT = `mods/${APP_PREFIX}-agent-launch-options/pi-provider.js`;

// src/config/definitions/freebuff.ts
const FREEBUFF__APP_ID = "freebuff";
const FREEBUFF__AGENT_NAME = "FreeBuff CLI";
const FREEBUFF__TERMINAL_LABEL = "freebuff";
const FREEBUFF__HOMEPAGE = "https://github.com/CodebuffAI/freebuff#quick-start";
const FREEBUFF__ICON_PATH = PRODUCT_ASSET__FREEBUFF_TAB_DROPDOWN_PNG;
const FREEBUFF__RUN = [
	"zsh",
	"-lic",
	"exec freebuff"
];

// src/config/definitions/layout-ids.ts
const LAYOUT__MAIN_CONTENT_ID = "main-content";
const LAYOUT__TERMINAL_PAGE_ID = "terminal-page";
const LAYOUT__AGENT_SETTINGS_PAGE_ID = "agent-settings-page";
const LAYOUT__MODEL_PROVIDERS_PAGE_ID = "model-providers-page";

// src/config/system-settings/agent-settings-timeouts.ts
const AGENT_SETTINGS__SHELL_CHECK_TIMEOUT_MS = 5e3;
const AGENT_SETTINGS__INSTALL_CHECK_TIMEOUT_MS = 3e4;
const AGENT_SETTINGS__COMMAND_PATH_TIMEOUT_MS = 1e4;
const AGENT_SETTINGS__REAL_PATH_TIMEOUT_MS = 5e3;
const AGENT_SETTINGS__NPM_ROOT_TIMEOUT_MS = 15e3;
const AGENT_SETTINGS__UNINSTALL_TIMEOUT_MS = 6e5;
const AGENT_SETTINGS__CURL_MAX_SECONDS = 5;
const AGENT_SETTINGS__CURL_TIMEOUT_MS = 5 * 1e3;
const AGENT_SETTINGS__LITELLM_GATEWAY_TIMEOUT_MS = 15e3;
const AGENT_SETTINGS__PROVIDER_ICON_MAX_BYTES = 262144;
const AGENT_SETTINGS__PROVIDER_ICON_HTML_MAX_BYTES = 1048576;
const AGENT_SETTINGS__STATUS_POLL_INTERVAL_MS = 4e3;

// src/config/system-settings/keyboard.ts
const KEYBOARD__ENTER_KEY = "enter";
const KEYBOARD__ESCAPE_KEY = "escape";

// src/config/ui-settings/primitives/settings-toggle-switch-geometry.ts
const SETTINGS_TOGGLE_SWITCH__DISABLED_OPACITY = .45;

// src/declarative-ui/extensions/settings-toggle-switch.ts
function SettingsToggleSwitch(id, label, { t, checked, disabled = false, tooltip, onActivate }) {
	return div().id(id).w(36).h(20).flex_none().flex().items_center().p(2).rounded_full().bg(checked ? t.foreground : t.input).when(disabled, (el) => el.opacity(SETTINGS_TOGGLE_SWITCH__DISABLED_OPACITY)).when(!disabled, (el) => el.cursor_pointer()).role("switch").checked(checked).accessibility_label(label).tooltip(tooltip).when(!disabled, (el) => el.on_click(onActivate)).child(h_flex().w_full().items_center().when(checked, (el) => el.justify_end()).when(!checked, (el) => el.justify_start()).child(div().size(16).rounded_full().bg(checked ? t.background : t.muted)));
}

// src/config/definitions/agent-settings-selection.ts
const GLOBAL_SELECTION_KEY = "global";
const ADD_PROVIDER_SELECTION_KEY = "provider-action:add";
const PROVIDER_SELECTION_KEY_PREFIX = "provider:";

// src/config/definitions/agent-launch-storage.ts
const EFFORT_LABEL = {
	"": "Default",
	off: "Off",
	minimal: "Min",
	low: "Low",
	medium: "Med",
	high: "High",
	xhigh: "XHigh",
	max: "Max",
	ultra: "Ultra"
};
const BUILTIN_STYLES = [
	"default",
	"Explanatory",
	"Learning"
];
const NEW_STYLE = "+ New style…";
const AGENT_CONFIGURATION_FILE = "agent-config.json";
const MODEL_GATEWAY_FILE = "model-gateway.json";
const AGENT_MANAGER_FILE = "agent-manager.json";
const PI_PROVIDER_SCRIPT = PRODUCT_OUTPUT__PI_PROVIDER_SCRIPT;
const AGENT_LOGO_ICON_FILES = {
	claude: "claude.svg",
	codex: "codex--header.svg",
	opencode: "opencode.svg"
};

// src/config/definitions/ui-ids/agent-settings-page-ids.ts
const AGENT_SETTINGS__AGENT_AVAILABILITY_SWITCH_ID_PREFIX = "agent-settings--agent-availability-switch-";
const AGENT_SETTINGS__LITELLM_API_KEY_FIELD_ID = "agent-settings--litellm-api-key-field";
const AGENT_SETTINGS__LITELLM_REPLACE_API_KEY_BUTTON_ID = "agent-settings--litellm-replace-api-key-button";
const AGENT_SETTINGS__LITELLM_QUICKSTART_MODE_BUTTON_ID = "agent-settings--litellm-quickstart-mode-button";
const AGENT_SETTINGS__LITELLM_EXISTING_MODE_BUTTON_ID = "agent-settings--litellm-existing-mode-button";
const AGENT_SETTINGS__LITELLM_API_HOST_FIELD_ID = "agent-settings--litellm-api-host-field";
const AGENT_SETTINGS__LITELLM_SAVE_REMOTE_SETTINGS_BUTTON_ID = "agent-settings--litellm-save-remote-settings-button";
const AGENT_SETTINGS__PERMISSION_APPLY_DEFAULT_BUTTON_ID = "agent-settings--permission-apply-default-button";
const AGENT_SETTINGS__PERMISSION_RETRY_BUTTON_ID = "agent-settings--permission-retry-button";
const AGENT_SETTINGS__AGENT_LIST_REFRESH_BUTTON_ID = "agent-settings--agent-list-refresh-button";
const AGENT_SETTINGS__RELOAD_AGENT_SETTINGS_BUTTON_ID = "agent-settings--reload-agent-settings-button";
const AGENT_SETTINGS__DISMISS_EXTERNAL_CONFLICT_BUTTON_ID = "agent-settings--dismiss-external-conflict-button";
const AGENT_SETTINGS__RETRY_AGENT_DETECTION_BUTTON_ID = "agent-settings--retry-agent-detection-button";
const AGENT_SETTINGS__AGENT_CATALOG_LIST_ID_PREFIX = "agent-settings--agent-catalog-list-";
const AGENT_SETTINGS__HERDR_ENVIRONMENT_CARD_ID = "agent-settings--herdr-environment-card";
const AGENT_SETTINGS__HERDR_ENVIRONMENT_TOGGLE_ID = "agent-settings--herdr-environment-toggle";
const AGENT_SETTINGS__LITELLM_TOGGLE_ID = "agent-settings--litellm-toggle";
const AGENT_SETTINGS__LITELLM_CARD_ID = "agent-settings--litellm-card";
const AGENT_SETTINGS__SCROLL_AREA_VIEWPORT_ID = "agent-settings--scroll-area-viewport";
const AGENT_SETTINGS__KEYBOARD_FOCUS_TARGET_ID = "agent-settings--keyboard-focus-target";
const AGENT_SETTINGS__LITELLM_QUICKSTART_REFRESH_STATUS_BUTTON_ID = "agent-settings--litellm-quickstart-refresh-status-button";
const AGENT_SETTINGS__LITELLM_EXISTING_REFRESH_STATUS_BUTTON_ID = "agent-settings--litellm-existing-refresh-status-button";

// src/config/ui-settings/agent-settings/agent-settings-page-layout.ts
const AGENT_SETTINGS__SAVED_NOTICE_DURATION_MS = 2200;
const AGENT_SETTINGS__PERMISSION_NOTICE_DURATION_MS = 6e3;

// src/services/agent-settings/permissions.ts
const PERMISSION_CHOICES = [
	"own",
	"ask",
	"auto",
	"full-access"
];
const PERMISSION_LABELS = {
	own: "Each agent's own settings",
	ask: "Ask for approval",
	auto: "Approve for me",
	"full-access": "Full access",
	custom: "Custom"
};
const PERMISSION_SHORT_LABELS = {
	own: "Own",
	ask: "Ask",
	auto: "Approve",
	"full-access": "Full access",
	custom: "Custom"
};
const PERMISSION_DESCRIPTIONS = {
	own: "Every agent uses the permission flags in its own command.",
	ask: "Asks before edits or commands it isn't already allowed to make.",
	auto: "Reviews approval requests for you.",
	"full-access": "Never asks before edits or commands."
};
const RECIPES = {
	claude: {
		ask: [["--permission-mode", "default"]],
		auto: [["--permission-mode", "auto"]],
		"full-access": [["--dangerously-skip-permissions"]]
	},
	codex: {
		ask: [
			["-a", "on-request"],
			["-s", "read-only"],
			["-c", "approvals_reviewer=user"]
		],
		auto: [["--approve-for-me"]],
		"full-access": [["--dangerously-bypass-approvals-and-sandbox"]]
	},
	opencode: { auto: [["--auto"]] },
	grok: {
		ask: [["--permission-mode", "default"]],
		"full-access": [["--permission-mode", "bypassPermissions"]]
	},
	amp: { "full-access": [["--dangerously-allow-all"]] },
	antigravity: { "full-access": [["--dangerously-skip-permissions"]] },
	copilot: { "full-access": [["--yolo"]] },
	crush: { "full-access": [["--yolo"]] },
	cursor: { "full-access": [["--yolo"]] },
	gemini: { "full-access": [["--yolo"]] },
	hermes: { "full-access": [["--yolo"]] },
	kimi: { "full-access": [["--auto"]] },
	kiro: { "full-access": [["--trust-all-tools"]] },
	qoder: { "full-access": [["--dangerously-skip-permissions"]] }
};
const PERMISSION_AGENTS = Object.keys(RECIPES);
const EXTRA_CARRIERS = {
	claude: [
		"--permission-mode",
		"--allow-dangerously-skip-permissions",
		"--permission-prompt-tool"
	],
	codex: [
		"-a",
		"--ask-for-approval",
		"-s",
		"--sandbox"
	],
	grok: ["--permission-mode", "--always-approve"],
	gemini: ["--approval-mode", "-y"],
	kimi: [
		"-y",
		"--yolo",
		"--yes",
		"--auto-approve"
	]
};
const CODEX_CONFIG_ROOTS = [
	"approval_policy",
	"sandbox_mode",
	"sandbox_workspace_write"
];
function isChoice(value) {
	return PERMISSION_CHOICES.includes(value);
}
function supportsPermissions(key) {
	return Object.prototype.hasOwnProperty.call(RECIPES, key);
}
function permissionChoices(key) {
	if (!supportsPermissions(key)) return null;
	const recipes = RECIPES[key];
	return PERMISSION_CHOICES.filter((choice) => choice === "own" || Object.prototype.hasOwnProperty.call(recipes, choice));
}
function permissionArgs(key, choice) {
	if (choice === "own" && supportsPermissions(key)) return [];
	if (choice === "custom") return null;
	const groups = RECIPES[key]?.[choice];
	return groups ? groups.flat() : null;
}
function permissionGroups(key) {
	return Object.values(RECIPES[key] ?? {}).flat();
}
function stripGroups(groups, args) {
	const kept = [];
	for (let index = 0; index < args.length; index += 1) {
		const group = groups.find((candidate) => candidate.every((token, offset) => args[index + offset] === token));
		if (group) {
			index += group.length - 1;
			continue;
		}
		kept.push(args[index]);
	}
	return kept;
}
function stripPermission(key, run) {
	const argv = Array.isArray(run) ? run : [];
	if (!supportsPermissions(key) || argv.length === 0) return [...argv];
	return [argv[0], ...stripGroups(permissionGroups(key), argv.slice(1))];
}
const optionName = (token) => /^-/.test(token) ? token.split("=", 1)[0] : token;
function carrierNames(key) {
	const names = new Set(EXTRA_CARRIERS[key] ?? []);
	for (const token of permissionGroups(key).flat()) if (/^-/.test(token)) names.add(optionName(token));
	return names;
}
function isCarrier(key, args, index) {
	const token = args[index];
	if (typeof token !== "string" || !/^-/.test(token)) return false;
	const name = optionName(token);
	if (["-c", "--config"].includes(name)) {
		if (key !== "codex") return false;
		const value = token.includes("=") ? token.slice(token.indexOf("=") + 1) : args[index + 1];
		if (typeof value !== "string" || !value.includes("=")) return false;
		const root = value.slice(0, value.indexOf("=")).trim().split(".")[0];
		return CODEX_CONFIG_ROOTS.includes(root);
	}
	return carrierNames(key).has(name);
}
function withPermission(key, run, choice) {
	const argv = Array.isArray(run) ? run : [];
	const args = permissionArgs(key, choice);
	if (args === null || argv.length === 0) return null;
	return [...stripPermission(key, argv), ...args];
}
function readPermission(key, run) {
	const argv = Array.isArray(run) ? run : [];
	if (!supportsPermissions(key) || argv.length === 0) return "own";
	const rest = stripPermission(key, argv).slice(1);
	if (rest.some((_token, index) => isCarrier(key, rest, index))) return "custom";
	for (const choice of permissionChoices(key) ?? []) {
		const candidate = withPermission(key, argv, choice);
		if (candidate && candidate.length === argv.length && candidate.every((part, i) => part === argv[i])) return choice;
	}
	return "custom";
}
function normalizePermissions(value) {
	if (value === void 0 || value === null) return {
		default: "own",
		overrides: {}
	};
	if (typeof value !== "object" || Array.isArray(value)) return { error: "agent-manager.json's `permissions` must be an object." };
	const stored = value;
	const defaultChoice = stored.default ?? "own";
	if (!isChoice(defaultChoice)) return { error: `agent-manager.json's \`permissions.default\` must be one of ${PERMISSION_CHOICES.join(", ")}.` };
	const overrides = normalizeOverrides(stored.overrides);
	if ("error" in overrides) return { error: overrides.error };
	return {
		default: defaultChoice,
		overrides: overrides.overrides
	};
}
function normalizeOverrides(stored) {
	if (stored === void 0 || stored === null) return { overrides: {} };
	if (typeof stored !== "object" || Array.isArray(stored)) return { error: "agent-manager.json's `permissions.overrides` must be an object." };
	const overrides = {};
	for (const [key, choice] of Object.entries(stored)) {
		if (!isChoice(choice)) return { error: `agent-manager.json's \`permissions.overrides.${key}\` must be one of ${PERMISSION_CHOICES.join(", ")}.` };
		overrides[key] = choice;
	}
	return { overrides };
}
function reconcilePermissions(rows, permissions) {
	const base = normalizePermissions(permissions);
	if ("error" in base) return {};
	const overrides = {};
	for (const row of rows ?? []) {
		if (!row || !supportsPermissions(row.key)) continue;
		const observed = readPermission(row.key, row.run);
		if (observed === "custom" || observed === base.default) continue;
		const choices = permissionChoices(row.key) ?? [];
		if (observed === "own" && !choices.includes(base.default)) continue;
		overrides[row.key] = observed;
	}
	return overrides;
}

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

// src/services/agent-settings/state.ts
const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const SAFE_ARG = /^[A-Za-z0-9_@%+=:,./-]+$/;
function quoteArg(arg) {
	if (arg !== "" && SAFE_ARG.test(arg)) return arg;
	return `'${String(arg).replaceAll("'", `'\\''`)}'`;
}
function formatArgv(argv) {
	return (argv ?? []).map(quoteArg).join(" ");
}
function argsToText(argv) {
	return (argv ?? []).join("\n");
}
function argsFromText(text) {
	const lines = String(text ?? "").replaceAll("\r\n", "\n").split("\n");
	if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
	return lines.filter((line) => line !== "");
}
function validateExecutable(command) {
	const cmd = String(command ?? "").trim();
	if (!cmd) return { error: "Enter the executable name or path." };
	if (/[\n\r]/.test(cmd)) return { error: "The executable cannot contain a line break." };
	if (cmd.includes("\0")) return { error: "The executable cannot contain a NUL character." };
	return { command: cmd };
}
function validateDraft(command, argsText) {
	const checked = validateExecutable(command);
	if ("error" in checked) return checked;
	const args = argsFromText(argsText);
	if (args.some((arg) => arg.includes("\0"))) return { error: "An argument cannot contain a NUL character." };
	return { run: [checked.command, ...args] };
}
function argsEditable(argv) {
	return Array.isArray(argv) && argv.every((arg) => typeof arg === "string" && arg !== "" && !/[\r\n]/.test(arg));
}
function draftRun(command, argsText, originalArgs) {
	const original = Array.isArray(originalArgs) ? originalArgs : [];
	if (!argsEditable(original)) {
		const checked = validateExecutable(command);
		return "error" in checked ? checked : { run: [checked.command, ...original] };
	}
	return validateDraft(command, argsText);
}
function programsUpdate(current, next, hasDirtyDrafts) {
	if (next === void 0 || next === current) return { kind: "none" };
	if (hasDirtyDrafts) return {
		kind: "conflict",
		text: next
	};
	return {
		kind: "apply",
		text: next
	};
}
function programsTextError(text) {
	const parsed = parseRoot(text);
	return "error" in parsed ? parsed.error : null;
}
function defaultRun(key) {
	return isAgentKey(key) ? [...AGENT_DEFINITIONS[key].defaultRun] : null;
}
function isBuiltinAgent(key) {
	return isAgentKey(key);
}
function homepageFor(key) {
	return isAgentKey(key) ? AGENT_DEFINITIONS[key].homepage : null;
}
function isRecord$2(value) {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}
function parseJsonObject(text, label) {
	let value;
	try {
		value = JSON.parse(String(text));
	} catch (error) {
		return { error: `${label} is not valid JSON: ${error instanceof Error ? error.message : String(error)}` };
	}
	if (!isRecord$2(value)) return { error: `${label} must contain a JSON object.` };
	return { value };
}
function parseRoot(text) {
	if (text == null || String(text).trim() === "") return { root: { programs: {} } };
	const parsed = parseJsonObject(text, "programs.json");
	if ("error" in parsed) return { error: parsed.error };
	const record = parsed.value;
	if (record.programs !== void 0 && !isRecord$2(record.programs)) return { error: "programs.json's `programs` must be an object." };
	if (record.programs === void 0) record.programs = {};
	return { root: record };
}
function readRunOverride(text, key) {
	return readParsedRunOverride(parseRoot(text), key);
}
function createRunOverrideReader(text) {
	const parsed = parseRoot(text);
	return (key) => readParsedRunOverride(parsed, key);
}
function readParsedRunOverride(parsed, key) {
	if ("error" in parsed) return { error: parsed.error };
	const entry = parsed.root.programs[key];
	if (entry === void 0) return {
		run: null,
		entry: null
	};
	if (entry === null || typeof entry !== "object" || Array.isArray(entry)) return { error: `programs.json's \`${key}\` entry must be an object.` };
	const record = entry;
	if (!hasOwn(record, "run")) return {
		run: null,
		entry: record
	};
	const run = record.run;
	if (!Array.isArray(run) || run.length === 0 || run.some((part) => typeof part !== "string")) return { error: `programs.json's \`${key}.run\` must be a non-empty array of strings.` };
	return {
		run: [...run],
		entry: record
	};
}
function writeRunOverrides(text, entries) {
	const parsed = parseRoot(text);
	if ("error" in parsed) return { error: parsed.error };
	const root = parsed.root;
	const problem = entries.map(([key, run]) => runEntryProblem(root.programs[key], key, run)).find((value) => Boolean(value));
	if (problem) return { error: problem };
	let changed = false;
	for (const [key, run] of entries) changed = applyRunEntry(root.programs, key, run) || changed;
	return {
		text: `${JSON.stringify(root, null, 2)}\n`,
		changed
	};
}
function runEntryProblem(existing, key, run) {
	if (existing !== void 0 && (existing === null || typeof existing !== "object" || Array.isArray(existing))) return `programs.json's \`${key}\` entry must be an object; nothing was changed.`;
	if (run !== null && (!Array.isArray(run) || run.length === 0 || run.some((part) => typeof part !== "string"))) return "A command needs an executable and string arguments.";
	return null;
}
function applyRunEntry(programs, key, run) {
	const existing = programs[key];
	if (run !== null) {
		programs[key] = {
			...existing !== null && typeof existing === "object" && !Array.isArray(existing) ? existing : {},
			run: [...run]
		};
		return true;
	}
	if (existing === void 0) return false;
	const entry = { ...existing };
	delete entry.run;
	if (Object.keys(entry).length === 0) delete programs[key];
	else programs[key] = entry;
	return true;
}
function writeRunOverride(text, key, run) {
	return writeRunOverrides(text, [[key, run]]);
}
function validDisabledKeys(value) {
	return value === void 0 || Array.isArray(value) && value.every((key) => typeof key === "string");
}
function managerConfig(record) {
	const permissions = normalizePermissions(record.permissions);
	if ("error" in permissions) return { error: permissions.error };
	if (record.herdrEnv !== void 0 && typeof record.herdrEnv !== "boolean") return { error: "agent-manager.json's `herdrEnv` must be a boolean." };
	if (!validDisabledKeys(record.disabled)) return { error: "agent-manager.json's `disabled` must be an array of agent keys." };
	return {
		disabled: new Set(record.disabled ?? []),
		permissions,
		herdrEnv: record.herdrEnv !== false
	};
}
function parseManagerConfig(text) {
	if (text == null || String(text).trim() === "") return {
		disabled: /* @__PURE__ */ new Set(),
		permissions: {
			default: "own",
			overrides: {}
		},
		herdrEnv: true
	};
	const parsed = parseJsonObject(text, "agent-manager.json");
	return "error" in parsed ? { error: parsed.error } : managerConfig(parsed.value);
}
function compareKeys(left, right) {
	if (left < right) return -1;
	return left > right ? 1 : 0;
}
function serializeManagerConfig(disabled, permissions = {
	default: "own",
	overrides: {}
}, herdrEnv = true) {
	const root = {
		version: 1,
		disabled: [...disabled].filter((key) => typeof key === "string").sort()
	};
	if (!herdrEnv) root.herdrEnv = false;
	const overrides = Object.fromEntries(Object.entries(permissions.overrides ?? {}).filter(([, choice]) => typeof choice === "string").sort(([left], [right]) => compareKeys(left, right)));
	if (permissions.default !== "own" || Object.keys(overrides).length > 0) root.permissions = {
		default: permissions.default ?? "own",
		overrides
	};
	return `${JSON.stringify(root, null, 2)}\n`;
}

// src/declarative-ui/extensions/list-viewport.ts
const LIST_ITEM = {
	height: 30,
	gap: 2,
	radius: 7,
	padX: 10,
	innerGap: 8,
	text: 12
};
const FULLY_VISIBLE_ITEM_COUNT = 5;
const VISIBLE_ITEM_COUNT = FULLY_VISIBLE_ITEM_COUNT + .5;
function viewportHeight(count, rowHeight, gap = 0) {
	if (count <= 0) return 0;
	if (count <= FULLY_VISIBLE_ITEM_COUNT) return count * rowHeight + (count - 1) * gap;
	return FULLY_VISIBLE_ITEM_COUNT * (rowHeight + gap) + rowHeight / 2;
}
const scrolls = (count) => count > FULLY_VISIBLE_ITEM_COUNT;

// src/declarative-ui/definitions/agent-settings/list-viewport-height.ts
function listViewportHeight(rowCount, expanded = false) {
	return rowCount > FULLY_VISIBLE_ITEM_COUNT || expanded ? viewportHeight(FULLY_VISIBLE_ITEM_COUNT + 1, 56) + 2 : null;
}

// src/services/agent-settings/run-summary.ts
function errorText(error) {
	const message = error?.message;
	return String(message ?? error ?? "unknown error");
}
function tail(text, max = 500) {
	const value = String(text ?? "").trim();
	return value.length > max ? `…${value.slice(-max)}` : value;
}
function timeLabel(at) {
	if (!at) return "Not checked yet";
	return `Checked ${new Date(at).toTimeString().slice(0, 8)}`;
}
function sameRun(a, b) {
	return a.length === b.length && a.every((part, index) => part === b[index]);
}

// src/services/agent-settings/permission-plan.ts
function planDefaultPermission(rows, choice) {
	const plan = {
		runs: /* @__PURE__ */ new Map(),
		applied: 0,
		unsupported: 0,
		custom: rows.filter((row) => row.permission === "custom").length
	};
	for (const row of rows) {
		if (row.permission === "custom") continue;
		const next = (permissionChoices(row.key) ?? []).includes(choice) ? withPermission(row.key, row.run, choice) : null;
		if (!next) {
			plan.unsupported += 1;
			continue;
		}
		plan.applied += 1;
		if (!sameRun(next, row.run)) plan.runs.set(row.key, next);
	}
	return plan;
}
function defaultPermissionNotice({ applied, unsupported, custom }) {
	const notes = [`Applied to ${applied} agent${applied === 1 ? "" : "s"}`];
	if (unsupported > 0) notes.push(`${unsupported} don't support this setting`);
	if (custom > 0) notes.push(`${custom} ${custom === 1 ? "uses" : "use"} custom launch arguments`);
	return `${notes.join("; ")}.`;
}
const SUMMARY_NAMES = 3;
function permissionSummary(managed, permissions) {
	const exceptions = managed.filter((row) => row.permissionOverride);
	const custom = managed.filter((row) => row.permission === "custom");
	const noChoice = managed.filter((row) => !(permissionChoices(row.key) ?? []).includes(permissions.default));
	return {
		exceptions: exceptions.length,
		custom: custom.length,
		exceptionLine: exceptions.length ? exceptionText(exceptions) : null,
		customLine: custom.length ? customText(custom.length) : null,
		noChoiceLine: permissions.default !== "own" && noChoice.length > 0 ? noChoiceText(noChoice, permissions.default) : null
	};
}
function exceptionText(exceptions) {
	return `${exceptions.length === 1 ? "1 agent keeps its" : `${exceptions.length} agents keep their`} own permission: ${exceptions.map((row) => `${row.name} (${PERMISSION_LABELS[row.permission]})`).join(", ")}.`;
}
function customText(count) {
	return `${count === 1 ? "1 agent sets" : `${count} agents set`} permission flags in its own command; changing the default leaves ${count === 1 ? "it" : "them"} alone.`;
}
function noChoiceText(noChoice, choice) {
	const lead = noChoice.length === 1 ? "1 agent has" : `${noChoice.length} agents have`;
	const names = noChoice.slice(0, SUMMARY_NAMES).map((row) => row.name).join(", ");
	const more = noChoice.length > SUMMARY_NAMES ? ` +${noChoice.length - SUMMARY_NAMES}` : "";
	return `${lead} no ${PERMISSION_LABELS[choice]} flag and ${noChoice.length === 1 ? "keeps its" : "keep their"} own command: ${names}${more}.`;
}

// src/config/system-settings/model-provider-policy.ts
const PI__COMPACTION_RESERVE_COUNT = 16384;
const MODEL__UNKNOWN_OUTPUT_CAP_COUNT = 8192;

// src/services/model-providers/codex-provider.ts
const OMLX = "omlx";
const PROVIDER_FILE = "model-providers.json";
const TEST_ERRORS = {
	connect: "Cannot connect",
	key: "Key rejected",
	models: "No /models at this host",
	notModelServer: "Not a model server",
	empty: "No models"
};
const LAUNCH_KEY_DIR = "launch-keys";
const LAUNCH_KEY_ERROR = "Provider key is not available for this launch.";
const KEY_FROM_LAUNCH_FILE = `key="$(cat -- "$1" 2>/dev/null)"; rm -f -- "$1"; [ -n "$key" ] || exit 1;`;
const KEY_FROM_ENV = `port="$(sed -n -e 's/^[[:space:]]*LITELLM_PORT=//p' "$1" | tail -n 1 | tr -d '\\r' | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"; [ -n "$port" ] || port=4000; case "$port" in ''|*[!0-9]*) exit 1;; esac; host="$(printf %s "$3" | sed -e 's:/*$::')"; [ "$host" = "http://127.0.0.1:$port" ] || [ "$host" = "http://127.0.0.1:$port/v1" ] || exit 1; key="$(sed -n -e 's/^[[:space:]]*LITELLM_MASTER_KEY=//p' "$1" | tail -n 1 | tr -d '\\r' | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"; [ -n "$key" ] || exit 1;`;
function wrapperFor(provider, name) {
	return `${String(provider?.configPath ?? "").endsWith(".env") ? KEY_FROM_ENV : KEY_FROM_LAUNCH_FILE} export ${name}="$key"; unset key; shift 3; exec "$@"`;
}
const HOST_ERROR = "Enter a host like http://127.0.0.1:8000/v1";
function validateHost(text) {
	const host = String(text ?? "").trim().replace(/\/+$/, "");
	if (!/^https?:\/\/[^\s"'`\\]+$/i.test(host)) return { error: HOST_ERROR };
	try {
		new URL(host);
	} catch {
		return { error: HOST_ERROR };
	}
	return { host };
}
function supportsCodingModel(info) {
	if (!info || typeof info !== "object") return true;
	if (Array.isArray(info.inputModalities) && !info.inputModalities.includes("text")) return false;
	if (Array.isArray(info.outputModalities) && !info.outputModalities.includes("text")) return false;
	if (Array.isArray(info.supportedFeatures) && !info.supportedFeatures.some((feature) => feature === "tools" || feature === "tool_use")) return false;
	return true;
}
function piModelLimits(info) {
	const contextWindow = info?.contextWindow;
	if (typeof contextWindow !== "number" || !Number.isSafeInteger(contextWindow) || contextWindow <= 16384) return null;
	const reportedMaxTokens = info?.maxTokens;
	const maxTokens = typeof reportedMaxTokens === "number" && Number.isSafeInteger(reportedMaxTokens) && reportedMaxTokens > 0 ? reportedMaxTokens : Math.min(MODEL__UNKNOWN_OUTPUT_CAP_COUNT, contextWindow);
	return maxTokens <= contextWindow ? {
		contextWindow,
		maxTokens
	} : null;
}
function launchPiArgv(baseArgv, provider, model, extensionPath) {
	const argv = [...baseArgv ?? []];
	if (!provider) return argv;
	const [command, ...rest] = argv;
	const models = [...new Set([...provider.models ?? [], model].filter((id) => typeof id === "string" && id && supportsCodingModel(provider.modelInfo?.[id])))];
	const modelInfo = Object.fromEntries(models.flatMap((id) => {
		const info = provider.modelInfo && Object.hasOwn(provider.modelInfo, id) ? provider.modelInfo[id] : null;
		const limits = piModelLimits(info);
		if (!limits) return [];
		return [[id, {
			...info,
			...limits
		}]];
	}));
	return [
		"/bin/sh",
		"-c",
		wrapperFor(provider, "HERDR_PROVIDER_API_KEY"),
		"--",
		provider.configPath,
		provider.id,
		provider.host,
		"env",
		`HERDR_PI_BASE_URL=${provider.host}`,
		`HERDR_PI_MODELS=${JSON.stringify(models)}`,
		`HERDR_PI_MODEL_INFO=${JSON.stringify(modelInfo)}`,
		command,
		...rest,
		"--provider",
		"herdr",
		"--model",
		model,
		"--extension",
		extensionPath
	];
}
function launchClaudeArgv(baseArgv, provider, model) {
	const argv = [...baseArgv ?? []];
	if (!provider) return argv;
	const [command, ...rest] = argv;
	return [
		"/bin/sh",
		"-c",
		wrapperFor(provider, "ANTHROPIC_AUTH_TOKEN"),
		"--",
		provider.configPath,
		provider.id,
		provider.host,
		"env",
		`ANTHROPIC_BASE_URL=${provider.host}`,
		command,
		...rest,
		"--model",
		model
	];
}
function providerModelIds(provider, model) {
	return [...new Set([...provider.models ?? [], model].filter((id) => typeof id === "string" && id && supportsCodingModel(provider.modelInfo?.[id])))];
}
function openCodeModelLimits(info) {
	const context = info?.contextWindow;
	if (typeof context !== "number" || !Number.isSafeInteger(context) || context <= 0) return void 0;
	const reported = info?.maxTokens;
	return {
		context,
		output: Math.min(typeof reported === "number" && Number.isSafeInteger(reported) && reported > 0 ? reported : MODEL__UNKNOWN_OUTPUT_CAP_COUNT, context)
	};
}
function openCodeModelEntry(provider, id, index) {
	const limit = openCodeModelLimits(provider.modelInfo && Object.hasOwn(provider.modelInfo, id) ? provider.modelInfo[id] : {});
	return [`model-${index + 1}`, {
		name: id,
		modelID: id,
		capabilities: {
			tools: true,
			input: ["text"],
			output: ["text"]
		},
		...limit ? { limit } : {}
	}];
}
function launchOpenCodeArgv(baseArgv, provider, model) {
	const argv = [...baseArgv ?? []];
	if (!provider) return argv;
	const modelIds = providerModelIds(provider, model);
	const selected = modelIds.indexOf(model);
	const entries = Object.fromEntries(modelIds.map((id, index) => openCodeModelEntry(provider, id, index)));
	const config = {
		$schema: "https://opencode.ai/config.json",
		model: `herdr/model-${selected + 1}`,
		providers: { herdr: {
			name: provider.name,
			env: ["HERDR_PROVIDER_API_KEY"],
			package: "@opencode/ai/providers/openai-compatible",
			settings: { baseURL: provider.host },
			models: entries
		} }
	};
	return [
		"/bin/sh",
		"-c",
		wrapperFor(provider, "HERDR_PROVIDER_API_KEY"),
		"--",
		provider.configPath,
		provider.id,
		provider.host,
		"env",
		`OPENCODE_CONFIG_CONTENT=${JSON.stringify(config)}`,
		...argv.slice(2)
	];
}
const GITHUB_OWNER = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
const GITHUB_REPO = /^[A-Za-z0-9._-]{1,100}$/;
const LINK_ERROR = "Enter a link like https://github.com/owner/repo or https://example.com";
const AVATAR_SIZE = 64;
function parseLinkUrl(value) {
	try {
		return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
	} catch {
		return null;
	}
}
function githubInfo(url) {
	const [owner, rawRepo] = url.pathname.split("/").filter(Boolean);
	if (!owner || !GITHUB_OWNER.test(owner)) return { error: LINK_ERROR };
	const repo = rawRepo?.replace(/\.git$/, "");
	const named = repo && GITHUB_REPO.test(repo) ? repo : "";
	return {
		link: `https://github.com/${owner}${named ? `/${named}` : ""}`,
		name: named || owner,
		iconUrl: `https://github.com/${owner}.png?size=${AVATAR_SIZE}`
	};
}
function linkInfo(text) {
	const value = String(text ?? "").trim();
	if (value === "") return {
		link: "",
		name: "",
		iconUrl: ""
	};
	const url = parseLinkUrl(value);
	if (!url) return { error: LINK_ERROR };
	const host = url.hostname.toLowerCase().replace(/^www\./, "");
	if (url.protocol !== "https:" || url.username || url.password || !host.includes(".")) return { error: LINK_ERROR };
	if (host === "github.com") return githubInfo(url);
	return {
		link: `https://${url.host}`,
		name: host.split(".").at(-2),
		iconUrl: `https://${url.host}/favicon.ico`
	};
}
function iconFromHtml(html, baseUrl) {
	const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
	const resolve = (href) => {
		try {
			if (!href.trim()) return null;
			const url = new URL(href, base);
			return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
		} catch {
			return null;
		}
	};
	const hrefOf = (tag) => {
		const m = tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
		return m ? resolve(m[1] ?? m[2] ?? m[3]) : null;
	};
	const links = [...html.matchAll(/<link\b[^>]*?\brel\s*=\s*(?:"[^"]*icon[^"]*"|'[^']*icon[^']*'|[^\s>]*icon[^\s>]*)[^>]*?>/gi)];
	for (const [tag] of links) if (/\btype\s*=\s*["']?image\/svg\+xml(?:["'\s>])/i.test(tag)) {
		const resolved = hrefOf(tag);
		if (resolved) return resolved;
	}
	for (const [tag] of links) {
		const resolved = hrefOf(tag);
		if (resolved) return resolved;
	}
	return null;
}
function recordLink(record) {
	return record?.link ?? (record?.githubOwner ? `https://github.com/${record.githubOwner}` : "");
}
const PORT_PRESETS = {
	8e3: {
		name: "oMLX",
		link: "https://github.com/jundot/omlx"
	},
	11434: {
		name: "Ollama",
		link: "https://github.com/ollama/ollama"
	}
};
function presetFor(host) {
	let url;
	try {
		url = new URL(host);
	} catch {
		return null;
	}
	if (url.hostname !== "127.0.0.1" && url.hostname !== "localhost") return null;
	const preset = PORT_PRESETS[url.port];
	return preset ? { ...preset } : null;
}
function slugId(name, taken) {
	const base = String(name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "provider";
	let id = base;
	for (let n = 2; taken.includes(id) || id in {} || id === "none"; n += 1) id = `${base}-${n}`;
	return id;
}
const KEY_HINT_DOTS = "•".repeat(12);
function keyHint(key) {
	const text = String(key ?? "");
	return text.length >= 8 ? `${KEY_HINT_DOTS}${text.slice(-4)}` : KEY_HINT_DOTS;
}
const isRecord$1 = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const positiveInteger = (...values) => values.find((value) => typeof value === "number" && Number.isSafeInteger(value) && value > 0);
const stringList = (value) => Array.isArray(value) ? value.filter((item) => typeof item === "string") : void 0;
function modelCapabilities(entry) {
	const architecture = isRecord$1(entry.architecture) ? entry.architecture : {};
	const inputModalities = stringList(entry.input_modalities ?? architecture.input_modalities);
	const outputModalities = stringList(entry.output_modalities ?? architecture.output_modalities);
	const info = {};
	if (inputModalities) info.inputModalities = inputModalities;
	if (outputModalities) info.outputModalities = outputModalities;
	let features;
	if (Array.isArray(entry.supported_features)) features = entry.supported_features.filter((value) => typeof value === "string");
	else if (Array.isArray(entry.supported_parameters)) features = entry.supported_parameters.includes("tools") ? ["tools"] : [];
	if (features) info.supportedFeatures = features;
	return info;
}
function modelMetadata(entry) {
	const topProvider = isRecord$1(entry.top_provider) ? entry.top_provider : {};
	const contextWindow = positiveInteger(entry.context_window, entry.contextWindow, entry.max_model_len, entry.context_length, topProvider.context_length);
	const maxTokens = positiveInteger(entry.max_completion_tokens, entry.max_tokens, entry.maxTokens, entry.max_output_length, topProvider.max_completion_tokens);
	const info = {};
	if (contextWindow) info.contextWindow = contextWindow;
	if (maxTokens) info.maxTokens = maxTokens;
	Object.assign(info, modelCapabilities(entry));
	return Object.keys(info).length ? info : null;
}
function modelInfoFor(entries, models) {
	const modelInfo = Object.create(null);
	for (const entry of entries) {
		if (typeof entry === "string" || !isRecord$1(entry) || typeof entry.id !== "string" || !models.includes(entry.id)) continue;
		const info = modelMetadata(entry);
		if (info) modelInfo[entry.id] = info;
	}
	return modelInfo;
}
function modelsFromAnswer(answer) {
	if (!isRecord$1(answer)) return null;
	if (!Array.isArray(answer?.data)) return null;
	const entries = answer.data.filter((entry) => typeof entry === "string" || isRecord$1(entry));
	return {
		entries,
		models: [...new Set(entries.map((entry) => typeof entry === "string" ? entry : entry.id).filter((id) => typeof id === "string" && id !== ""))]
	};
}
function modelResponseError(code) {
	if (code === 401 || code === 403) return TEST_ERRORS.key;
	if (code === 404) return TEST_ERRORS.models;
	return TEST_ERRORS.connect;
}
function judgeModels(status, body) {
	const code = Number(status);
	if (code !== 200) return {
		ok: false,
		error: modelResponseError(code)
	};
	let answer;
	try {
		answer = JSON.parse(String(body ?? ""));
	} catch {
		return {
			ok: false,
			error: TEST_ERRORS.notModelServer
		};
	}
	const result = modelsFromAnswer(answer);
	if (!result) return {
		ok: false,
		error: TEST_ERRORS.notModelServer
	};
	const { entries, models } = result;
	if (models.length === 0) return {
		ok: false,
		error: TEST_ERRORS.empty
	};
	const modelInfo = modelInfoFor(entries, models);
	return {
		ok: true,
		models,
		...Object.keys(modelInfo).length ? { modelInfo } : {}
	};
}
function launchArgv(baseArgv, provider, model) {
	const argv = [...baseArgv ?? []];
	if (!provider) return argv;
	const [command, ...rest] = argv;
	const contextWindow = provider.modelInfo?.[model]?.contextWindow;
	const contextOverride = typeof contextWindow === "number" && Number.isSafeInteger(contextWindow) && contextWindow > 0 ? ["-c", `model_context_window=${contextWindow}`] : [];
	return [
		"/bin/sh",
		"-c",
		wrapperFor(provider, "OMLX_API_KEY"),
		"--",
		provider.configPath,
		provider.id ?? "omlx",
		provider.host,
		command,
		"--disable",
		"shell_snapshot",
		...rest,
		"-m",
		model,
		"-c",
		"model_provider=\"omlx\"",
		...contextOverride,
		"-c",
		"model_providers.omlx.name=\"oMLX\"",
		"-c",
		`model_providers.omlx.base_url="${provider.host}"`,
		"-c",
		"model_providers.omlx.env_key=\"OMLX_API_KEY\""
	];
}
function parseProviderFile(text) {
	if (text == null || String(text).trim() === "") return { providers: {} };
	let root;
	try {
		root = JSON.parse(String(text));
	} catch {
		return { error: "model-providers.json is not valid JSON." };
	}
	if (!isRecord$1(root)) return { error: "model-providers.json must contain a JSON object." };
	return { providers: root };
}
function serializeProviderFile(providers) {
	return `${JSON.stringify(providers ?? {}, null, 2)}\n`;
}
async function requireProviderMode(exec, mode, path, message) {
	if ((await exec("chmod", [mode, path]))?.code !== 0) throw new Error(message);
}
const PROVIDER_CHANGED_ERROR = "Provider file changed or could not be installed.";
async function writeProviderFile({ appHome, exec, writeTextFile }, text, expected) {
	const file = `${typeof appHome === "function" ? appHome() : appHome}/${PROVIDER_FILE}`;
	if (expected != null) await requireProviderMode(exec, "600", file, PROVIDER_CHANGED_ERROR);
	try {
		await writeTextFile(file, text, expected ?? null);
	} catch {
		throw new Error(PROVIDER_CHANGED_ERROR);
	}
	await requireProviderMode(exec, "600", file, PROVIDER_CHANGED_ERROR);
}
async function stageLaunchKey({ appHome, exec, readTextFile, writeTextFile }, provider) {
	const parsed = parseProviderFile(await readTextFile(provider.configPath));
	const records = "providers" in parsed ? parsed.providers : {};
	const id = provider.id ?? "omlx";
	const record = Object.hasOwn(records, id) ? records[id] : void 0;
	if (!record || record.host !== provider.host || typeof record.apiKey !== "string" || record.apiKey === "") throw new Error(LAUNCH_KEY_ERROR);
	const dir = `${typeof appHome === "function" ? appHome() : appHome}/${LAUNCH_KEY_DIR}`;
	if ((await exec("mkdir", ["-p", dir]))?.code !== 0) throw new Error(LAUNCH_KEY_ERROR);
	await requireProviderMode(exec, "700", dir, LAUNCH_KEY_ERROR);
	await exec("find", [
		dir,
		"-type",
		"f",
		"-mmin",
		`+${5}`,
		"-delete"
	]).catch(() => {});
	const path = `${dir}/${Date.now()}-${Math.random().toString(36).slice(2)}.key`;
	try {
		await writeTextFile(path, record.apiKey, null);
		await requireProviderMode(exec, "600", path, LAUNCH_KEY_ERROR);
	} catch (error) {
		await exec("rm", [
			"-f",
			"--",
			path
		]).catch(() => {});
		throw error;
	}
	return path;
}

// src/services/agent-settings/persistence.ts
const PROGRAMS_PATH = `${appHome()}/programs.json`;
const MANAGER_PATH = `${appHome()}/${AGENT_MANAGER_FILE}`;
const PROVIDERS_PATH = `${appHome()}/${PROVIDER_FILE}`;
const PROVIDER_ICON_DIR = "provider-icons";
function ownedProviderIcon(path) {
	const prefix = `${appHome()}/${PROVIDER_ICON_DIR}/`;
	const rest = String(path ?? "").slice(prefix.length);
	return String(path ?? "").startsWith(prefix) && rest !== "" && !rest.includes("/") && rest !== ".." ? path ?? null : null;
}
const readSettingsFile = (path) => readTextFile(path).catch(() => void 0);
const removeSettingsFile = (path) => exec("rm", ["-f", path]).catch(() => void 0);
const readSettingsText = (path, defaultText) => readTextFile(path).catch(() => defaultText);
const readProgramsText = () => readTextFile(PROGRAMS_PATH);
const writeSettingsText = (path, text, base) => writeTextFile(path, text, base ?? null);
const readProvidersText = () => readTextFile(PROVIDERS_PATH).catch(() => null);
const writeProvidersText = (next, text) => writeProviderFile({
	appHome,
	exec,
	writeTextFile
}, next, text);

// src/services/agent-settings/provider-operations.ts
async function readProviderFile() {
	const text = await readProvidersText();
	const parsed = parseProviderFile(text);
	if ("error" in parsed) return {
		ok: false,
		error: parsed.error
	};
	return {
		text: text ?? null,
		providers: parsed.providers
	};
}
async function commitProviders(file, providers) {
	const text = serializeProviderFile(providers);
	try {
		await writeProvidersText(text, file.text);
	} catch {
		return {
			ok: false,
			error: "Could not write model-providers.json."
		};
	}
	return { text };
}
async function upsertProvider(file, id, input, iconPath) {
	const previous = Object.hasOwn(file.providers, id) ? file.providers[id] : null;
	const record = {
		name: input.name,
		host: input.host,
		apiKey: input.key,
		link: input.link,
		iconPath,
		verifiedAt: (/* @__PURE__ */ new Date()).toISOString(),
		models: input.models,
		modelInfo: input.modelInfo,
		selectedModel: previous?.selectedModel ?? {}
	};
	const providers = {
		...file.providers,
		[id]: record
	};
	const committed = await commitProviders(file, providers);
	if ("error" in committed) return committed;
	const stale = ownedProviderIcon(previous?.iconPath);
	if (stale && stale !== iconPath) await removeSettingsFile(stale);
	return {
		ok: true,
		id,
		record,
		providers,
		text: committed.text
	};
}
async function addProviderRecord(input, iconPath) {
	const file = await readProviderFile();
	if ("error" in file) return file;
	return upsertProvider(file, slugId(input.name, Object.keys(file.providers)), input, iconPath);
}
async function updateProviderRecord(id, input, iconPath) {
	const file = await readProviderFile();
	if ("error" in file) return file;
	return upsertProvider(file, id, input, iconPath);
}
async function deleteProviderRecord(id, fetchedIconPath) {
	const file = await readProviderFile();
	if ("error" in file) return file;
	if (!Object.hasOwn(file.providers, id)) return {
		ok: false,
		error: "No provider is saved."
	};
	const record = file.providers[id];
	const providers = { ...file.providers };
	delete providers[id];
	const committed = await commitProviders(file, providers);
	if ("error" in committed) return committed;
	for (const path of /* @__PURE__ */ new Set([record.iconPath, fetchedIconPath])) {
		const stale = ownedProviderIcon(path);
		if (stale) await removeSettingsFile(stale);
	}
	return {
		ok: true,
		id,
		record,
		providers,
		text: committed.text
	};
}
async function testProviderModels(host, key) {
	if (/[\r\n]/.test(String(key))) return judgeModels(0, "");
	const made = await exec("mktemp", ["-d", `${appHome()}/.provider-test.XXXXXX`], { timeout: AGENT_SETTINGS__CURL_TIMEOUT_MS }).catch(() => null);
	const dir = String(made?.stdout ?? "").trim();
	if (made?.code !== 0 || !dir.startsWith(`${appHome()}/.provider-test.`)) return judgeModels(0, "");
	const headers = `${dir}/headers`;
	try {
		await writeTextFile(headers, `Authorization: Bearer ${key}\n`, null);
		if ((await exec("chmod", ["600", headers], { timeout: 5e3 })).code !== 0) return judgeModels(0, "");
		const text = (await exec("curl", [
			"-q",
			"-sS",
			"--max-time",
			String(5),
			"-w",
			"\n%{http_code}",
			"-H",
			`@${headers}`,
			`${host}/models`
		], { timeout: 5e3 })).stdout ?? "";
		const cut = text.lastIndexOf("\n");
		const status = Number(text.slice(cut + 1).trim());
		return judgeModels(Number.isFinite(status) ? status : 0, text.slice(0, cut));
	} catch {
		return judgeModels(0, "");
	} finally {
		await exec("rm", ["-rf", dir]).catch(() => {});
	}
}

// src/services/agent-settings/install.ts
const NPM_INSTALLS = {
	claude: "@anthropic-ai/claude-code",
	codex: "@openai/codex",
	gemini: "@google/gemini-cli",
	copilot: "@github/copilot",
	opencode: "opencode-ai",
	pi: "@mariozechner/pi-coding-agent",
	amp: "@sourcegraph/amp"
};
const PACKAGE_NAME = /^(@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;
function isPackageName(value) {
	return typeof value === "string" && PACKAGE_NAME.test(value);
}
function isTerminal(value) {
	if (value === null || typeof value !== "object") return false;
	const terminal = value;
	return [
		["address", (field) => typeof field === "string"],
		["state", (field) => typeof field === "string"],
		["program", (field) => field === null || typeof field === "object"],
		["argv", (field) => Array.isArray(field) && field.every((argument) => typeof argument === "string")]
	].every(([name, valid]) => terminal[name] === void 0 || valid(terminal[name]));
}
function runNpmUninstall(npm, command) {
	return exec(npm, command.args, { timeout: AGENT_SETTINGS__UNINSTALL_TIMEOUT_MS });
}
function installMethodFor(key) {
	const pkg = NPM_INSTALLS[key];
	if (!pkg || !isPackageName(pkg)) return null;
	return {
		kind: "npm",
		package: pkg
	};
}
function uninstallCommand(method) {
	if (!method || method.kind !== "npm" || !method.package || !isPackageName(method.package)) return null;
	return {
		executable: "npm",
		args: [
			"uninstall",
			"-g",
			method.package
		]
	};
}
function base(word) {
	return String(word ?? "").split(/[\\/]/).pop();
}
function activeSessions(terminals, key, run) {
	const executable = base(run?.[0] ?? key);
	return (terminals ?? []).filter((value) => isTerminal(value)).filter((terminal) => {
		if (terminal.state === "closed") return false;
		if (terminal.program?.key === key) return true;
		const argv = Array.isArray(terminal.argv) ? terminal.argv : [];
		return Boolean(executable && argv.length && base(argv[0]) === executable);
	});
}

// src/config/definitions/ui-ids/agent-settings-ids.ts
const AGENT_SETTINGS__LAUNCH_CONFIGURATION_FORM_ID = "agent-settings--launch-configuration-form";
const AGENT_SETTINGS__PAGE_ROOT_ID = "agent-settings--page-root";
const AGENT_SETTINGS__PROVIDER_PAGE_ROOT_ID = "agent-settings--provider-page-root";
const AGENT_SETTINGS__REFRESH_MODEL_LIST_BUTTON_ID = "agent-settings--refresh-model-list-button";
const AGENT_SETTINGS__RESET_LAUNCH_DEFAULTS_BUTTON_ID = "agent-settings--reset-launch-defaults-button";
const AGENT_SETTINGS__OPEN_AGENT_SETTINGS_BUTTON_ID = "agent-settings--open-agent-settings-button";
const AGENT_SETTINGS__LAUNCH_AGENT_BUTTON_ID = "agent-settings--launch-agent-button";
const AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID = "agent-settings--copy-launch-command-button";
const AGENT_SETTINGS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX = "agent-settings--model-hover-card-trigger-";
const AGENT_SETTINGS__MODEL_HOVER_CARD_POPUP_ID_PREFIX = "agent-settings--model-hover-card-popup-";
const AGENT_SETTINGS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX = "agent-settings--source-hover-card-trigger-";
const AGENT_SETTINGS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX = "agent-settings--source-hover-card-popup-";
const AGENT_SETTINGS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX = "agent-settings--control-hover-card-trigger-";
const AGENT_SETTINGS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX = "agent-settings--control-hover-card-popup-";
const AGENT_SETTINGS__FAST_HOVER_CARD_TRIGGER_ID = "agent-settings--fast-hover-card-trigger";
const AGENT_SETTINGS__FAST_HOVER_CARD_POPUP_ID = "agent-settings--fast-hover-card-popup";
const AGENT_SETTINGS__MODEL_GROUP_SELECT_TRIGGER_ID = "agent-settings--model-group-select-trigger";
const AGENT_SETTINGS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID = "agent-settings--hidden-models-collapsible-panel";
const AGENT_SETTINGS__LAUNCH_ACTION_BAR_ID = "agent-settings--launch-action-bar";
const AGENT_SETTINGS__MODEL_PROVIDERS_ID = "agent-settings--model-providers";
const AGENT_SETTINGS__AGENT_DETAIL_ID_PREFIX = "agent-settings--agent-detail-";
const AGENT_SETTINGS__LIST_ITEM_ID_PREFIX = "agent-settings--list-item-";
const AGENT_SETTINGS__LIST_ITEM_HIGHLIGHT_ID_PREFIX = "agent-settings--list-item-highlight-";
const AGENT_SETTINGS__LIST_ITEM_NAME_ID_PREFIX = "agent-settings--list-item-name-";
const AGENT_SETTINGS__LIST_ITEM_MORE_BUTTON_ID_PREFIX = "agent-settings--list-item-more-button-";
const AGENT_SETTINGS__PERMISSION_MENU_ITEM_ID_PREFIX = "agent-settings--permission-menu-item-";
const AGENT_SETTINGS__PERMISSION_ITEM_ID_PREFIX = "agent-settings--permission-item-";
const AGENT_SETTINGS__PROVIDER_ITEM_ID_PREFIX = "agent-settings--provider-item-";
const AGENT_SETTINGS__PROVIDER_HEADER_ID_PREFIX = "agent-settings--provider-header-";
const AGENT_SETTINGS__PROVIDER_OFFER_ID_PREFIX = "agent-settings--provider-offer-";
const AGENT_SETTINGS__MODEL_SELECT_TRIGGER_ID = "agent-settings--model-select-trigger";
const AGENT_SETTINGS__EFFORT_SELECT_TRIGGER_ID = "agent-settings--effort-select-trigger";
const AGENT_SETTINGS__OPTION_SELECT_TRIGGER_ID_PREFIX = "agent-settings--option-select-trigger-";
const AGENT_SETTINGS__MODEL_GROUP_LIST_ID = "agent-settings--model-group-list";
const AGENT_SETTINGS__MODEL_GROUP_ITEM_ID_PREFIX = "agent-settings--model-group-item-";
const AGENT_SETTINGS__MODEL_SOURCE_LIST_ID = "agent-settings--model-source-list";
const AGENT_SETTINGS__MODEL_SOURCE_ITEM_ID_PREFIX = "agent-settings--model-source-item-";
const AGENT_SETTINGS__EFFORT_LIST_ID = "agent-settings--effort-list";
const AGENT_SETTINGS__EFFORT_ITEM_ID_PREFIX = "agent-settings--effort-item-";
const AGENT_SETTINGS__OPTION_SELECT_LIST_ID_PREFIX = "agent-settings--option-select-list-";
const AGENT_SETTINGS__OPTION_SELECT_ITEM_ID_PREFIX = "agent-settings--option-select-item-";
const AGENT_SETTINGS__OUTPUT_STYLE_CREATE_NEW_ID = "agent-settings--output-style-create-new";
const AGENT_SETTINGS__OPTION_CHECKBOX_LIST_ID_PREFIX = "agent-settings--option-checkbox-list-";
const AGENT_SETTINGS__OPTION_CHECKBOX_ITEM_ID_PREFIX = "agent-settings--option-checkbox-item-";
const AGENT_SETTINGS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX = "agent-settings--option-checkbox-select-all-";
const AGENT_SETTINGS__OPTION_CHECKBOX_CLEAR_ID_PREFIX = "agent-settings--option-checkbox-clear-";
const AGENT_SETTINGS__PERMISSION_POPOVER_ID_PREFIX = "agent-settings--permission-popover-";
const AGENT_SETTINGS__TOGGLE_API_KEY_VISIBILITY_BUTTON_ID_PREFIX = "agent-settings--toggle-api-key-visibility-button-";
const AGENT_SETTINGS__INSTALL_AGENT_ID_PREFIX = "agent-settings--install-agent-";
const AGENT_SETTINGS__PROVIDER_MODEL_ITEM_ID_PREFIX = "agent-settings--provider-model-item-";
const AGENT_SETTINGS__MODEL_SELECTION_ITEM_ID_PREFIX = "agent-settings--model-selection-item-";
const AGENT_SETTINGS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX = "agent-settings--toggle-model-visibility-button-";
const AGENT_SETTINGS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX = "agent-settings--save-option-editor-button-";
const AGENT_SETTINGS__BACK_TO_TERMINALS_BUTTON_ID = "agent-settings--back-to-terminals-button";
const AGENT_SETTINGS__CANCEL_NEW_PROVIDER_BUTTON_ID = "agent-settings--cancel-new-provider-button";
const AGENT_SETTINGS__CHECK_PROVIDER_BUTTON_ID_PREFIX = "agent-settings--check-provider-button-";
const AGENT_SETTINGS__EDIT_PROVIDER_BUTTON_ID_PREFIX = "agent-settings--edit-provider-button-";
const AGENT_SETTINGS__REPLACE_API_KEY_BUTTON_ID_PREFIX = "agent-settings--replace-api-key-button-";
const AGENT_SETTINGS__API_KEY_FIELD_ID_PREFIX = "agent-settings--api-key-field-";
const AGENT_SETTINGS__PROVIDER_NAME_FIELD_ID_PREFIX = "agent-settings--provider-name-field-";
const AGENT_SETTINGS__PROVIDER_HOST_FIELD_ID_PREFIX = "agent-settings--provider-host-field-";
const AGENT_SETTINGS__PROVIDER_LINK_FIELD_ID_PREFIX = "agent-settings--provider-link-field-";
const AGENT_SETTINGS__SAVE_PROVIDER_BUTTON_ID_PREFIX = "agent-settings--save-provider-button-";
const AGENT_SETTINGS__DELETE_PROVIDER_BUTTON_ID_PREFIX = "agent-settings--delete-provider-button-";
const AGENT_SETTINGS__RELOAD_AGENT_BUTTON_ID_PREFIX = "agent-settings--reload-agent-button-";
const AGENT_SETTINGS__OVERWRITE_AGENT_BUTTON_ID_PREFIX = "agent-settings--overwrite-agent-button-";
const AGENT_SETTINGS__INSTALL_GUIDE_LINK_ID_PREFIX = "agent-settings--install-guide-link-";
const AGENT_SETTINGS__RESET_AGENT_BUTTON_ID_PREFIX = "agent-settings--reset-agent-button-";
const AGENT_SETTINGS__CANCEL_AGENT_EDIT_BUTTON_ID_PREFIX = "agent-settings--cancel-agent-edit-button-";
const AGENT_SETTINGS__SAVE_AGENT_BUTTON_ID_PREFIX = "agent-settings--save-agent-button-";
const AGENT_SETTINGS__UNINSTALL_GUIDE_LINK_ID_PREFIX = "agent-settings--uninstall-guide-link-";
const AGENT_SETTINGS__CANCEL_UNINSTALL_BUTTON_ID_PREFIX = "agent-settings--cancel-uninstall-button-";
const AGENT_SETTINGS__CONFIRM_UNINSTALL_BUTTON_ID_PREFIX = "agent-settings--confirm-uninstall-button-";
const AGENT_SETTINGS__UNINSTALL_AGENT_BUTTON_ID_PREFIX = "agent-settings--uninstall-agent-button-";
const AGENT_SETTINGS__FAST_MODE_TOGGLE_ID = "agent-settings--fast-mode-toggle";
const AGENT_SETTINGS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX = "agent-settings--option-boolean-toggle-";
const AGENT_SETTINGS__ADVANCED_ARGUMENTS_TOGGLE_ID = "agent-settings--advanced-arguments-toggle";
const AGENT_SETTINGS__MODEL_LIST_ID = "agent-settings--model-list";
const AGENT_SETTINGS__HARNESS_OPTIONS_ROOT_ID = "agent-settings--harness-options-root";

// src/config/ui-settings/agent-settings/agent-settings-parts-layout.ts
const AGENT_SETTINGS__SPINNER_FRAMES = [
	"◐",
	"◓",
	"◑",
	"◒"
];
const AGENT_SETTINGS__DISABLED_OPACITY = .45;
const AGENT_SETTINGS__QUIET_ROW_OPACITY = .45;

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
	const named = outline(corners(box$1(id, {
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
function box$1(id, { size, w, h }) {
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

// src/declarative-ui/definitions/agent-settings/parts.ts
const monoFont = () => String(settings()?.font_family ?? "JetBrains Mono");
function badge(text, t, options) {
	const color = options.color ?? themeColor(t.muted);
	const bg = options.bg ?? null;
	return div().h(18).px(6).flex_none().flex().items_center().rounded(4).bg(bg === null ? themeColor(t.muted) : themeColor(bg)).when(options.border === true, (el) => el.border_1().border_color(themeColor(t.border))).text_size(10).font_medium().text_color(color).child(text);
}
function permissionBadge(choice, t) {
	return badge(PERMISSION_SHORT_LABELS[choice] ?? "Custom", t, {
		color: choice === "full-access" ? themeColor(t.blocked) : themeColor(t.muted),
		border: true
	});
}
function banner(text, t, options) {
	const borderColor = options.border ?? themeColor(t.blocked);
	const bgColor = options.bg === null ? themeColor(t.muted) : themeColor(options.bg);
	return h_flex().w_full().gap(8).p(10).rounded(8).border_1().border_color(borderColor).bg(bgColor).items_start().child(div().flex_none().text_size(12).text_color(options.color ?? themeColor(t.blocked)).child("!")).child(v_flex().flex_1().min_w(0).gap(4).child(div().text_size(12).text_color(options.color ?? themeColor(t.blocked)).child(text)).when(options.actions !== void 0, (el) => el.child(options.actions)));
}
function empty(text, t) {
	return div().w_full().p(16).rounded(8).border_1().border_color(themeColor(t.border)).border_dashed().text_size(12).text_color(themeColor(t.muted)).child(text);
}
function group(title, note, t) {
	return v_flex().w_full().pt(14).pb(2).gap(2).child(div().text_size(15).font_semibold().text_color(themeColor(t.foreground)).child(title)).child(div().text_size(11).text_color(themeColor(t.dim)).child(note));
}
function backButton(t, onActivate) {
	return IconButton(AGENT_SETTINGS__BACK_TO_TERMINALS_BUTTON_ID, "Back to terminals", svg(PRODUCT_ASSET__CHEVRON_LEFT_AGENT_SETTINGS_SVG).size(16), {
		t,
		size: 28,
		tooltip: "Back to terminals",
		onActivate
	});
}

// src/declarative-ui/definitions/logo-icon.ts
function logoIcon(row, size, t) {
	if (row.icon) {
		const iconPath = row.icon;
		if (row.tint) return svg(iconPath).size(size).flex_none().text_color(themeColor(t.muted));
		return image(iconPath).w(size).h(size).flex_none().rounded(3);
	}
	return div().size(size).flex_none().rounded(3).bg(themeColor(t.raised)).flex().items_center().justify_center().text_size(Math.round(size * .55)).text_color(themeColor(t.muted)).child((row.name ?? "?").slice(0, 1).toUpperCase());
}

// src/config/definitions/agent-settings-assets.ts
const AGENT_SETTINGS__SHARED_ASSET_PATHS = Object.freeze({
	[PRODUCT_ASSET_SOURCE__AGENT_SETTINGS__CHEVRON_DOWN_SVG]: PRODUCT_ASSET__CHEVRON_DOWN_AGENT_SETTINGS_SVG,
	[PRODUCT_ASSET_SOURCE__AGENT_SETTINGS__CHEVRON_LEFT_SVG]: PRODUCT_ASSET__CHEVRON_LEFT_AGENT_SETTINGS_SVG,
	[PRODUCT_ASSET_SOURCE__AGENT_SETTINGS__CHEVRON_RIGHT_SVG]: PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
	[PRODUCT_ASSET_SOURCE__AGENT_SETTINGS__EYE_SVG]: PRODUCT_ASSET__EYE_AGENT_FLYOUT_SVG,
	[PRODUCT_ASSET_SOURCE__AGENT_SETTINGS__SQUARE_TERMINAL_SVG]: PRODUCT_ASSET__SQUARE_TERMINAL_AGENT_SETTINGS_SVG
});

// src/declarative-ui/definitions/agent-settings/permission-menu.ts
const AGENT_OWN = "Terminals and chats follow the agent's own permission settings.";
const DETAIL_NAMES = 3;
function choiceDetail(choice, names) {
	if (choice === "own") return null;
	if (names.length === 0) return "No installed agent supports this choice";
	const extra = names.length > DETAIL_NAMES ? ` +${names.length - DETAIL_NAMES}` : "";
	return `${names.slice(0, DETAIL_NAMES).join(", ")}${extra}`;
}
function defaultPermissionItems(owner, managed) {
	const defaultChoice = owner.permissions.default ?? "ask";
	const actions = owner;
	return [
		"ask",
		"auto",
		"full-access",
		"own"
	].map((choice) => {
		const names = managed.filter((row) => (permissionChoices(row.key) ?? []).includes(choice)).map((row) => row.name);
		return {
			id: choice,
			label: PERMISSION_LABELS[choice],
			description: PERMISSION_DESCRIPTIONS[choice],
			detail: choiceDetail(choice, names),
			choice,
			warn: choice === "full-access",
			separator: choice === "own",
			selected: defaultChoice === choice,
			onPick: (cx) => {
				actions.setDefaultPermission(choice, cx);
			}
		};
	});
}
function agentPermissionItems(owner, row) {
	const choices = permissionChoices(row.key) ?? [];
	const inherited = owner.permissions.default ?? "ask";
	const following = choices.includes(inherited) && !row.permissionOverride && row.permission !== "custom";
	const items = [];
	if (choices.includes(inherited)) items.push(makeDefaultItem(inherited, following, owner, row));
	for (const choice of choices) {
		if (choice === "own") continue;
		items.push(makeChoiceItem(choice, following, owner, row));
	}
	items.push(makeOwnItem(following, owner, row, items.length > 0));
	return items;
}
function makeDefaultItem(inherited, following, owner, row) {
	const actions = owner;
	return {
		id: "default",
		label: "Same as all agents",
		choice: null,
		suffix: {
			choice: inherited,
			label: PERMISSION_LABELS[inherited],
			warn: inherited === "full-access"
		},
		selected: following,
		onPick: (cx) => {
			actions.setAgentPermission(row, "default", cx);
		}
	};
}
function makeChoiceItem(choice, following, owner, row) {
	const actions = owner;
	return {
		id: choice,
		label: PERMISSION_LABELS[choice],
		description: PERMISSION_DESCRIPTIONS[choice],
		choice,
		warn: choice === "full-access",
		separator: false,
		selected: !following && row.permission === choice,
		onPick: (cx) => {
			actions.setAgentPermission(row, choice, cx);
		}
	};
}
function makeOwnItem(following, owner, row, hasPrev) {
	const actions = owner;
	return {
		id: "own",
		label: `Use ${String(row.name)}'s own settings`,
		description: AGENT_OWN,
		choice: "own",
		separator: hasPrev,
		selected: !following && row.permission === "own",
		onPick: (cx) => {
			actions.setAgentPermission(row, "own", cx);
		}
	};
}
function permissionRow(owner, row, t) {
	const inherited = owner.default ?? "ask";
	const inheritedLabel = PERMISSION_LABELS[inherited].toLowerCase();
	let noteText;
	if (row.permission === "custom") noteText = "This command sets its own permission flags; a choice here replaces them.";
	else if (row.permissionOverride) noteText = `Set for this agent; every other agent follows ${inheritedLabel}.`;
	else noteText = `Follows all agents (${inheritedLabel}).`;
	return v_flex().w_full().gap(6).child(div().text_size(10).font_semibold().text_color(t.dim).child("PERMISSION")).child(h_flex().w_full().gap(10).items_center().flex_wrap().child(div().flex_1().min_w(140).text_size(11).text_color(t.muted).child(noteText)));
}
const ICONS = {
	own: "square-terminal",
	custom: "square-terminal",
	ask: "hand",
	auto: "shield-check",
	"full-access": "shield-alert"
};
function isIconChoice(choice) {
	return Object.hasOwn(ICONS, choice);
}
function sharedAsset$1(path) {
	return AGENT_SETTINGS__SHARED_ASSET_PATHS[path] ?? `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`;
}
function permissionIcon(choice, color, size = 14) {
	const name = isIconChoice(choice) ? ICONS[choice] : ICONS.own;
	return svg(sharedAsset$1(`${PRODUCT_ASSET_PREFIX__AGENT_SETTINGS}${name}.svg`)).size(size).flex_none().text_color(color);
}
function suffixChildren(el, suffix, t) {
	if (!suffix) return el;
	return el.child(div().text_size(12).text_color(t.muted).child("·")).child(permissionIcon(suffix.choice, suffix.warn ? t.blocked : t.muted, 12)).child(div().text_size(12).text_color(suffix.warn ? t.blocked : t.muted).child(suffix.label));
}
function menuItem(menuId, item, active, t) {
	const textColor = item.warn ? t.blocked : t.foreground;
	const choice = item.choice ?? "";
	const description = item.description ?? "";
	const detail = item.detail ?? "";
	return v_flex().w_full().when(item.separator, (el) => el.child(div().w_full().h(1).my(4).bg(t.border))).child(h_flex().id(`${AGENT_SETTINGS__PERMISSION_MENU_ITEM_ID_PREFIX}${menuId}-${item.id}`).w_full().px(8).py(6).gap(8).items_start().rounded(6).cursor_pointer().bg(active ? t.hover : "#00000000").hover((style) => style.bg(t.hover)).role("button").accessibility_label(item.label).on_click((_event, cx) => item.onPick(cx)).child(div().size(5).mt(6).flex_none().rounded_full().bg(item.selected ? t.foreground : "#00000000")).child(v_flex().flex_1().min_w(0).gap(2).child(h_flex().gap(6).items_center().when(choice, (el) => el.child(permissionIcon(choice, textColor))).child(div().text_size(12).font_medium().text_color(textColor).child(item.label)).when(item.suffix, (el) => suffixChildren(el, item.suffix, t))).when(description, (el) => el.child(div().text_size(11).line_height("15px").text_color(t.muted).child(description))).when(detail, (el) => el.child(div().text_size(10).text_color(t.dim).child(detail)))));
}
function permissionSelect(spec, t) {
	const textColor = spec.warn ? t.blocked : t.foreground;
	const prefix = spec.prefix ?? "";
	const trigger = h_flex().id(`${AGENT_SETTINGS__PERMISSION_ITEM_ID_PREFIX}${spec.id}`).h(28).px(10).gap(6).flex_none().items_center().rounded(6).border_1().border_color(spec.open ? t.ring : t.input).bg(t.raised).cursor_pointer().role("button").accessibility_label(`${spec.label}: choose permission`).tooltip("Choose how much this agent may do without asking").child(permissionIcon(spec.choice, textColor)).when(prefix, (el) => el.child(div().text_size(12).font_medium().text_color(t.muted).child(`${prefix} ·`))).child(div().text_size(12).font_medium().text_color(textColor).child(spec.label)).child(svg(PRODUCT_ASSET__CHEVRON_DOWN_AGENT_SETTINGS_SVG).size(12).flex_none().text_color(t.muted));
	return Popover.new(`${AGENT_SETTINGS__PERMISSION_POPOVER_ID_PREFIX}${spec.id}`).open(spec.open).anchor("top_right").on_open_change((open, cx) => spec.onOpenChange(open, cx)).trigger(trigger).content(v_flex().w(spec.width ?? 320).p(4).gap(1).rounded(8).border_1().border_color(t.border).bg(t.popover).children(spec.items.map((item, index) => menuItem(spec.id, item, spec.active === index, t))));
}

// src/declarative-ui/definitions/agent-settings/agent-settings-sidebar.ts
function agentListRows(rows) {
	return [...rows.filter((row) => row.installed), ...rows.filter((row) => !row.installed)];
}

// src/declarative-ui/definitions/agent-settings/page-view.ts
const spinner = (t, size) => div().flex_none().text_size(size).text_color(t.muted).frames(AGENT_SETTINGS__SPINNER_FRAMES, 120);
function environmentDescription(t) {
	return v_flex().flex_1().min_w(0).gap(3).child(div().text_size(13).font_semibold().text_color(t.foreground).child("Agent environment")).child(div().text_size(11).line_height("16px").text_color(t.muted).child("Adds HERDR_ENV=1 to new agent commands, so tools can tell they are running inside Herdr."));
}
function environmentSwitch(owner, t, on) {
	const disabled = Boolean(owner.herdrEnvSaving || owner.persisting || owner.managerError);
	return SettingsToggleSwitch(AGENT_SETTINGS__HERDR_ENVIRONMENT_TOGGLE_ID, "Add HERDR_ENV=1 to new agent commands", {
		t,
		checked: on,
		disabled,
		tooltip: owner.herdrEnvSaving ? "Saving…" : "Add HERDR_ENV=1 to new agent commands",
		onActivate: (_event, cx) => owner.setHerdrEnv(!on, cx)
	});
}
function permissionsCardView(owner, rows, t, compact = false) {
	const permissions = owner.currentPermissions(rows);
	const managed = rows.filter((row) => row.supports);
	const summary = permissionSummary(managed, permissions);
	return v_flex().w_full().p(12).gap(10).rounded(10).border_1().border_color(t.border).bg(t.surface).child(permissionTitleRow(owner, managed, permissions, t, compact)).when(Boolean(summary.exceptionLine) || summary.custom > 0, (el) => el.child(permissionSummaryRow(owner, summary, permissions, t))).when(Boolean(summary.noChoiceLine), (el) => el.child(div().text_size(11).text_color(t.dim).child(summary.noChoiceLine ?? ""))).when(owner.permissionNotice, (el) => el.child(permissionNoticeRow(owner, t)));
}
function environmentCardView(owner, t) {
	const on = owner.herdrEnv;
	return v_flex().id(AGENT_SETTINGS__HERDR_ENVIRONMENT_CARD_ID).w_full().p(12).gap(10).rounded(10).border_1().border_color(t.border).bg(t.surface).child(h_flex().w_full().items_center().gap(16).child(environmentDescription(t)).child(environmentSwitch(owner, t, on)));
}
function gatewayField(t, id, label, state) {
	return v_flex().w_full().gap(4).child(div().text_size(10).font_semibold().text_color(t.dim).child(label)).child(h_flex().w_full().h(32).px(8).rounded(6).border_1().border_color(t.input).bg(t.background).child(Input.new(state).flex_1().min_w(0).text_size(12).text_color(t.foreground).bg("#00000000")));
}
function gatewayKeyField(owner, t) {
	if (!owner.litellmHasApiKey || owner.litellmReplaceKey) return gatewayField(t, AGENT_SETTINGS__LITELLM_API_KEY_FIELD_ID, "API KEY", owner.litellmApiKey);
	return h_flex().w_full().items_center().gap(8).child(div().flex_1().text_size(11).text_color(t.muted).child("API key saved securely")).child(owner.button(AGENT_SETTINGS__LITELLM_REPLACE_API_KEY_BUTTON_ID, "Replace", t, (_event, cx) => {
		owner.litellmReplaceKey = true;
		cx.notify();
	}, {
		height: 24,
		px: 8,
		color: t.muted
	}));
}
function gatewayHealth(owner, t) {
	const remote = owner.litellmStatus?.remote;
	if (remote?.healthy) return remote.models.length ? {
		text: `Reachable · ${remote.models.length} models available`,
		color: t.done
	} : {
		text: "Reachable · no models advertised",
		color: t.done
	};
	return {
		text: remote?.error ?? (owner.litellmMode === "quickstart" ? "Quickstart has not been checked" : "Existing connection has not been checked"),
		color: remote ? t.blocked : t.muted
	};
}
function gatewayToggle(owner, t, on) {
	return div().id(AGENT_SETTINGS__LITELLM_TOGGLE_ID).w(36).h(20).flex_none().flex().items_center().p(2).rounded_full().bg(on ? t.foreground : t.input).when(owner.litellmBusy, (el) => el.opacity(AGENT_SETTINGS__DISABLED_OPACITY)).when(!owner.litellmBusy, (el) => el.cursor_pointer()).role("switch").checked(on).accessibility_label("Enable LiteLLM for Model Provider launches").tooltip(owner.litellmBusy ? "Saving…" : "Applies to new Model Provider launches").when(!owner.litellmBusy, (el) => el.on_click((_event, cx) => owner.toggleLiteLLM(cx))).child(h_flex().w_full().items_center().when(on, (el) => el.justify_end()).when(!on, (el) => el.justify_start()).child(div().size(16).rounded_full().bg(on ? t.background : t.muted)));
}
function gatewayDescription(t) {
	return v_flex().flex_1().min_w(0).gap(3).child(h_flex().items_center().gap(6).child(image(PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_PNG).w(16).h(16).rounded_full()).child(div().text_size(13).font_semibold().text_color(t.foreground).child("LiteLLM"))).child(div().text_size(11).line_height("16px").text_color(t.muted).child("Managed records usage; existing checks health. Running sessions keep their current route."));
}
function gatewayHeader(owner, t, on) {
	return h_flex().w_full().items_center().gap(16).child(gatewayDescription(t)).child(gatewayToggle(owner, t, on));
}
function gatewayModeButtons(owner, t) {
	return h_flex().gap(6).child(owner.button(AGENT_SETTINGS__LITELLM_QUICKSTART_MODE_BUTTON_ID, "Quickstart", t, (_event, cx) => owner.setLiteLLMMode("quickstart", cx), {
		primary: owner.litellmMode === "quickstart",
		disabled: owner.litellmBusy || owner.litellmEnabled
	})).child(owner.button(AGENT_SETTINGS__LITELLM_EXISTING_MODE_BUTTON_ID, "Existing", t, (_event, cx) => owner.setLiteLLMMode("remote", cx), {
		primary: owner.litellmMode === "remote",
		disabled: owner.litellmBusy || owner.litellmEnabled
	}));
}
function gatewayQuickstartSection(owner, t, remote, health, on) {
	return v_flex().w_full().gap(8).child(div().text_size(10).line_height("15px").text_color(t.dim).child("Uses the LiteLLM quickstart running on this Mac. Its address and key are read from its folder each time and are never saved here.")).child(div().text_size(11).text_color(health.color).child(health.text)).when(remote?.healthy && remote.models.length === 0, (inner) => inner.child(div().text_size(11).line_height("16px").text_color(t.blocked).child(on ? "The quickstart is running but advertises no models. New Model Provider launches will fail until it returns one." : "The quickstart is running but advertises no models. Add one in its Admin UI before enabling LiteLLM."))).when(Boolean(remote?.models?.length), (inner) => inner.child(div().text_size(10).line_height("15px").text_color(t.dim).child(`Models: ${remote.models.slice(0, 5).join(", ")}${remote.models.length > 5 ? ", …" : ""}`))).child(h_flex().items_center().gap(8).child(owner.button(AGENT_SETTINGS__LITELLM_QUICKSTART_REFRESH_STATUS_BUTTON_ID, owner.litellmBusy ? "Checking…" : "Check quickstart", t, (_event, cx) => owner.refreshLiteLLMStatus(cx), {
		height: 24,
		px: 8,
		color: t.muted,
		disabled: owner.litellmBusy
	})).child(div().text_size(10).text_color(t.dim).child(timeLabel(owner.litellmCheckedAt))));
}
function gatewayRemoteStatus(element, owner, t, remote, on) {
	return element.when(remote?.healthy && remote.models.length === 0, (inner) => inner.child(div().text_size(11).line_height("16px").text_color(t.blocked).child(on ? "The server is reachable, but advertises no models. New Model Provider launches will fail until it returns one." : "The server is reachable, but advertises no models. Add one before enabling LiteLLM."))).when(Boolean(remote?.models?.length), (inner) => inner.child(div().text_size(10).line_height("15px").text_color(t.dim).child(`Models: ${remote.models.slice(0, 5).join(", ")}${remote.models.length > 5 ? ", …" : ""}`))).when(owner.litellmRemoteDirty, (inner) => inner.child(div().text_size(10).text_color(t.dim).child("Connection status is for the saved settings.")));
}
function gatewayRemoteSection(owner, t, remote, health, on) {
	return gatewayRemoteStatus(v_flex().w_full().gap(8).child(gatewayField(t, AGENT_SETTINGS__LITELLM_API_HOST_FIELD_ID, "API HOST", owner.litellmHost)).child(gatewayKeyField(owner, t)).child(div().text_size(10).text_color(t.dim).child("Use an inference-only LiteLLM API key where available.")).child(div().text_size(11).text_color(health.color).child(health.text)), owner, t, remote, on).child(h_flex().items_center().gap(8).child(owner.button(AGENT_SETTINGS__LITELLM_SAVE_REMOTE_SETTINGS_BUTTON_ID, owner.litellmBusy ? "Checking…" : "Save & check", t, (_event, cx) => owner.saveRemoteLiteLLM(cx), {
		height: 24,
		px: 8,
		primary: true,
		disabled: owner.litellmBusy
	})).child(owner.button(AGENT_SETTINGS__LITELLM_EXISTING_REFRESH_STATUS_BUTTON_ID, owner.litellmBusy ? "Checking…" : "Check server", t, (_event, cx) => owner.refreshLiteLLMStatus(cx), {
		height: 24,
		px: 8,
		color: t.muted,
		disabled: owner.litellmBusy
	})).child(div().text_size(10).text_color(t.dim).child(timeLabel(owner.litellmCheckedAt))));
}
function gatewayCardView(owner, t) {
	const on = owner.litellmEnabled;
	const remote = owner.litellmStatus?.remote;
	const health = gatewayHealth(owner, t);
	return v_flex().id(AGENT_SETTINGS__LITELLM_CARD_ID).w_full().p(12).gap(10).rounded(10).border_1().border_color(t.border).bg(t.surface).child(gatewayHeader(owner, t, on)).child(gatewayModeButtons(owner, t)).when(on, (el) => el.child(div().text_size(11).text_color(t.muted).child("Turn off LiteLLM to change mode."))).when(owner.litellmMode === "quickstart", (el) => remote ? el.child(gatewayQuickstartSection(owner, t, remote, health, on)) : el).when(owner.litellmMode === "remote", (el) => remote ? el.child(gatewayRemoteSection(owner, t, remote, health, on)) : el).when(Boolean(owner.litellmError), (el) => el.child(div().text_size(11).text_color(t.blocked).child(owner.litellmError ?? "")));
}
function permissionTitleRow(owner, managed, permissions, t, compact) {
	return (compact ? v_flex().w_full().gap(8) : h_flex().w_full().items_start().gap(16)).child((compact ? v_flex().w_full() : v_flex().flex_1()).min_w(0).gap(3).child(div().text_size(13).font_semibold().text_color(t.foreground).child("Permissions")).child(div().text_size(11).line_height("16px").text_color(t.muted).child("How much every agent may do without asking. Each agent can keep its own."))).child(div().when(compact, (el) => el.w_full().max_w(300)).child(permissionSelect({
		id: "default",
		open: owner.permissionOpen === "default",
		active: owner.permissionActive,
		choice: permissions.default,
		label: PERMISSION_LABELS[permissions.default],
		warn: permissions.default === "full-access",
		width: compact ? 300 : 340,
		items: defaultPermissionItems(owner, managed),
		onOpenChange: (open, cx) => owner.setPermissionMenu("default", open, cx)
	}, t)));
}
function permissionSummaryRow(owner, summary, permissions, t) {
	return h_flex().w_full().gap(10).items_center().flex_wrap().child(v_flex().flex_1().min_w(180).gap(2).when(Boolean(summary.exceptionLine), (inner) => inner.child(div().text_size(11).text_color(t.muted).child(summary.exceptionLine ?? ""))).when(summary.custom > 0, (inner) => inner.child(div().text_size(11).text_color(t.dim).child(summary.customLine ?? "")))).when(Boolean(summary.exceptionLine), (inner) => inner.child(owner.button(AGENT_SETTINGS__PERMISSION_APPLY_DEFAULT_BUTTON_ID, permissions.default === "own" ? "Reset every agent to its own settings" : `Use ${PERMISSION_LABELS[permissions.default]} for all`, t, (_event, cx) => owner.setDefaultPermission(permissions.default, cx), {
		height: 24,
		px: 8
	})));
}
function permissionNoticeRow(owner, t) {
	const notice = owner.permissionNotice;
	if (!notice) return div();
	return h_flex().w_full().gap(10).items_center().child(div().flex_1().min_w(0).text_size(11).text_color(notice.tone === "blocked" ? t.blocked : t.muted).child(notice.text)).when(notice.retry, (inner) => inner.child(owner.button(AGENT_SETTINGS__PERMISSION_RETRY_BUTTON_ID, "Retry", t, (_event, cx) => {
		const retry = owner.permissionNotice?.retry;
		owner.permissionNotice = null;
		retry?.(cx);
	}, {
		height: 24,
		px: 8,
		color: t.blocked
	})));
}
function refreshButton(owner, t) {
	const busy = owner.refreshing;
	return Button.new(AGENT_SETTINGS__AGENT_LIST_REFRESH_BUTTON_ID).disabled(Boolean(busy)).h(30).px(10).gap(6).flex_none().items_center().rounded(6).border_1().border_color(t.border).bg("#00000000").text_size(12).font_medium().text_color(busy ? t.dim : t.foreground).when(!busy, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_event, cx) => owner.refresh(cx))).role("button").accessibility_label(busy ? "Refreshing agents" : "Refresh installed agents").tooltip("Re-check every agent on this computer").child(busy ? spinner(t, 12) : svg(PRODUCT_ASSET__REFRESH_CW_SVG).size(13).flex_none().text_color(t.muted)).child(busy ? "Refreshing…" : "Refresh");
}
function conflictActions$1(owner, rows, t) {
	if (!owner.externalConflict || !owner.anyDirty()) return null;
	return h_flex().gap(8).child(owner.button(AGENT_SETTINGS__RELOAD_AGENT_SETTINGS_BUTTON_ID, "Reload from disk", t, (_event, cx) => owner.reloadAllFromDisk(rows, cx), {
		height: 24,
		px: 8
	})).child(owner.button(AGENT_SETTINGS__DISMISS_EXTERNAL_CONFLICT_BUTTON_ID, "Dismiss", t, (_event, cx) => {
		owner.externalConflict = false;
		cx.notify();
	}, {
		height: 24,
		px: 8,
		color: t.muted
	}));
}
const bannerNote = (text, t) => div().text_size(11).text_color(t.blocked).child(text);
function detectionErrorBanner(owner, t) {
	return banner(owner.detectionError ?? "", t, { actions: h_flex().gap(8).child(owner.button(AGENT_SETTINGS__RETRY_AGENT_DETECTION_BUTTON_ID, "Retry", t, (_event, cx) => owner.refresh(cx), {
		height: 24,
		px: 8,
		color: t.blocked
	})) });
}
function addBanners(el, owner, rows, t) {
	const actions = conflictActions$1(owner, rows, t);
	return el.when(owner.managerError, (inner) => inner.child(banner(`agent-manager.json is invalid: ${owner.managerError}`, t, { actions: bannerNote("Agent settings switches are paused until the file is fixed.", t) }))).when(owner.programsError, (inner) => inner.child(banner(owner.programsError ?? "", t, { actions: bannerNote("Built-in commands are shown; editing is paused so valid JSON is not destroyed.", t) }))).when(owner.detectionError, (inner) => inner.child(detectionErrorBanner(owner, t))).when(owner.freshWarning, (inner) => inner.child(banner(owner.freshWarning ?? "", t, {
		border: t.blocked,
		bg: "#f59e0b14",
		color: t.blocked
	}))).when(owner.writeError && !rows.some((row) => owner.editors.get(row.key)?.conflict), (inner) => inner.child(banner(owner.writeError ?? "", t))).when(Boolean(actions), (inner) => actions ? inner.child(banner("programs.json changed on disk while you were editing. Your draft is kept.", t, { actions })) : inner);
}
function loadingRow(t) {
	return h_flex().w_full().gap(8).p(16).rounded(8).border_1().border_color(t.border).border_dashed().items_center().child(spinner(t, 12)).child(div().text_size(12).text_color(t.muted).child("Detecting installed agents…"));
}
function isSidebarNode(value) {
	return Boolean(value && typeof value === "object" && !("id" in value && typeof value.id !== "string"));
}
function isSettingsAnchor(value) {
	return Boolean(value && typeof value === "object" && "left" in value && typeof value.left === "number" && "width" in value && typeof value.width === "number");
}
function sidebarNode(value) {
	if (!isSidebarNode(value)) return null;
	const node = value;
	if (node.id === "left-sidebar") return node;
	for (const child of node.children ?? []) {
		const found = sidebarNode(child);
		if (found) return found;
	}
	return null;
}
function globalSettingsBody(owner, rows, t) {
	return div().child(div().text_size(18).font_semibold().text_color(t.foreground).child("Global Agent Settings")).child(div().mt(4).text_size(12).line_height("18px").text_color(t.muted).child("Defaults for every agent on this computer. Changes apply to new launches.")).child(group("Agent launch arguments", "Defaults Herdr applies when it launches an agent command.", t)).child(v_flex().w_full().gap(8).when(rows.some((row) => row.supports), (inner) => inner.child(permissionsCardView(owner, rows, t, true))).child(environmentCardView(owner, t))).child(group("Global model providers", "Routing for new Model Provider launches. Official and unofficial agents are unaffected.", t)).child(gatewayCardView(owner, t));
}
function settingsBody({ owner, rows, unofficial, pad, t, cx }) {
	const providersSelected = owner.sidebarSelection === "providers";
	const loading = !providersSelected && owner.loading && !owner.agents;
	const globalSelected = owner.sidebarSelection === "global";
	const showAgent = !loading && !providersSelected && !globalSelected;
	const selected = [...rows, ...unofficial].find((row) => row.key === owner.sidebarSelection);
	return v_flex().w_full().max_w(760).mx_auto().px(pad).pb(20).gap(2).when(loading, (el) => el.child(loadingRow(t))).when(!loading && providersSelected, (el) => el.child(div().text_size(18).font_semibold().text_color(t.foreground).child("Model providers")).child(div().mt(4).text_size(12).line_height("18px").text_color(t.muted).child("Configure the model sources shared by supported agents.")).child(owner.modelProvidersCard(t))).when(!loading && globalSelected, (el) => el.child(globalSettingsBody(owner, rows, t))).when(showAgent, (el) => el.child(selected ? owner.agentDetail(selected, t, cx) : empty("Agent unavailable on this computer. Refresh or select another agent.", t))).when(!providersSelected, (el) => el.child(div().pt(12).text_size(11).text_color(t.dim).child(timeLabel(owner.lastChecked))));
}
function settingsHeader(owner, rows, pad, t) {
	const providersSelected = owner.sidebarSelection === "providers";
	return addBanners(v_flex().w_full().max_w(760).mx_auto().px(pad).pt(20).gap(2).child(h_flex().w_full().items_center().gap(8).child(div().flex_1()).child(badge("This computer", t, { border: true })).when(!providersSelected, (el) => el.child(refreshButton(owner, t)))), owner, rows, t);
}
function anchorLayout(element, anchor, zoom, currentLeft) {
	if (!anchor) return element;
	return element.w(anchor.width / zoom).relative().left((anchor.left - currentLeft) / zoom);
}
function settingsRoot(owner, viewport, header, body, t) {
	const { anchor, zoom, currentLeft } = viewport;
	return v_flex().id(AGENT_SETTINGS__PAGE_ROOT_ID).size_full().min_h(0).overflow_hidden().bg(t.background).text_size(12).on_key_down((event, keyCx) => {
		if (owner.permissionOpen && owner.onPermissionKey(String(event.key ?? ""), keyCx)) keyCx.stop_propagation();
	}).on_size_change((size, sizeCx) => {
		const wasNarrow = (owner.width || 800) < 520;
		owner.width = size.width;
		if (!anchor && wasNarrow !== size.width < 520) sizeCx.notify();
	}).child(div().id(AGENT_SETTINGS__KEYBOARD_FOCUS_TARGET_ID).size(0).flex_none().track_focus(owner.handle).on_key_down((event, keyCx) => {
		if (owner.handleKeyDown(event, keyCx)) keyCx.stop_propagation();
	})).child(v_flex().id(AGENT_SETTINGS__SCROLL_AREA_VIEWPORT_ID).w_full().min_w(0).min_h(0).overflow_y_scrollbar().flex_1().when(anchor, (element) => anchorLayout(element, anchor, zoom, currentLeft)).child(header).child(body));
}
function settingsPageView(owner, t, cx) {
	const rows = agentListRows(owner.allRows().all);
	const viewport = settingsViewport(owner);
	return settingsRoot(owner, viewport, settingsHeader(owner, rows, viewport.pad, t), settingsBody({
		owner,
		rows,
		unofficial: owner.unofficialRows(),
		pad: viewport.pad,
		t,
		cx
	}), t);
}
function settingsViewport(owner) {
	const anchor = settingsAnchor();
	const zoom = Number(settings()?.zoom) || 1;
	return {
		anchor,
		zoom,
		currentLeft: sidebarLeft(anchor),
		pad: pagePadding(anchor, zoom, owner.width)
	};
}
function settingsAnchor() {
	const sharedAnchor = shared("left-sidebar.settingsAnchor");
	return isSettingsAnchor(sharedAnchor) ? sharedAnchor : null;
}
function sidebarLeft(anchor) {
	const sidebar = anchor ? sidebarNode(layout()) : null;
	return sidebar?.hidden ? 0 : sidebar?.size?.px ?? anchor?.left ?? 0;
}
function pagePadding(anchor, zoom, ownerWidth) {
	return (anchor ? anchor.width / zoom : ownerWidth || 800) < 520 ? 12 : 24;
}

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

// src/config/definitions/agent-launch-specs.ts
function defineAgentSpecs(specs) {
	return specs;
}
const DEFAULT_AGENTS = {
	scout: {
		description: "Research repository and documentation",
		model: "haiku",
		tools: [
			"Read",
			"Grep",
			"Glob"
		],
		prompt: "Investigate the codebase. Return concise findings. Do not modify files."
	},
	checker: {
		description: "Review significant code changes",
		model: "opus",
		tools: [
			"Read",
			"Grep",
			"Glob"
		],
		prompt: "Review changes for correctness, bugs, and risks. Do not modify files."
	}
};
const DEFAULT_AGENTS_TEXT = JSON.stringify(DEFAULT_AGENTS, null, 2);
const DEFAULT_PROMPT = `You are the primary implementation agent.

Delegate research to scout.
Write and test code yourself.
Ask checker to review significant changes.

Consult the advisor:
1. Before finalizing complex plans.
2. When the same error occurs twice.
3. Before declaring complex work complete.

Before finishing, verify the change by running checks on the edge cases that matter for it. Then reply with only: your answer, the one or two checks that best prove it, anything that failed or remains risky, and decisions only a human can make. Leave out the rest of your process.`;
const CODEX_ITEMS = [
	"plugins",
	"apps",
	"remote_plugin",
	"plugin_sharing",
	"browser_use",
	"browser_use_external",
	"computer_use",
	"image_generation",
	"in_app_browser",
	"skill_search",
	"skill_mcp_dependency_install"
].map((id) => ({
	id,
	argv: ["--disable", "{id}"]
}));
const PI_ITEMS = [
	{
		id: "extensions",
		argv: ["--no-extensions"]
	},
	{
		id: "mcp",
		argv: ["--no-mcp"]
	},
	{
		id: "skills",
		argv: ["--no-skills"]
	},
	{
		id: "prompt_templates",
		argv: ["--no-prompt-templates"]
	},
	{
		id: "themes",
		argv: ["--no-themes"]
	},
	{
		id: "context_files",
		argv: ["--no-context-files"]
	},
	{
		id: "session",
		argv: ["--no-session"]
	},
	{
		id: "offline",
		argv: ["--offline"]
	}
];
const PI_THINKING = [
	"off",
	"minimal",
	"low",
	"medium",
	"high",
	"xhigh",
	"max"
];
const SPECS = defineAgentSpecs({
	claude: {
		label: "Claude",
		command: "claude",
		models: {
			shell: `printf '%s\\n' '{"type":"control_request","request_id":"orca-agent-flyout","request":{"subtype":"initialize"}}' | claude -p --input-format stream-json --output-format stream-json --verbose`,
			parser: "claudeInitialize"
		},
		options: {
			provider: {
				type: "provider",
				label: "MODEL SOURCE"
			},
			model: {
				type: "model",
				label: "MODEL",
				argv: ["--model", "{v}"]
			},
			effort: {
				type: "effort",
				label: "EFFORT",
				argv: ["--effort", "{v}"],
				omit: [""]
			},
			fast: {
				type: "toggle",
				label: "FAST",
				argv: ["--fast-mode"],
				default: false
			},
			advisorModel: {
				type: "select",
				label: "ADVISOR",
				choices: [
					"none",
					"opus",
					"haiku",
					"fable",
					"sonnet"
				],
				default: "opus",
				argv: ["--advisor", "{v}"],
				omit: ["none"]
			},
			outputStyle: {
				type: "select",
				label: "OUTPUT STYLE",
				source: "claudeOutputStyles",
				default: "default",
				argv: ["--settings", { json: { outputStyle: "{v}" } }],
				omit: ["default"]
			},
			agents: {
				type: "editor",
				label: "Agents",
				language: "json",
				default: DEFAULT_AGENTS_TEXT,
				argv: ["--agents", "{v}"]
			},
			systemPrompt: {
				type: "editor",
				label: "Append system prompt",
				default: DEFAULT_PROMPT,
				argv: ["--append-system-prompt", "{v}"]
			}
		},
		launch: [
			"model",
			"effort",
			"fast",
			"advisorModel",
			"outputStyle",
			"agents",
			"systemPrompt"
		],
		ui: {
			sections: [{
				title: "HARNESS CLI ARGUMENTS",
				options: [
					"provider",
					"model",
					"effort",
					"fast"
				],
				gap: 4
			}, {
				title: "HARNESS CLI ADVANCED ARGUMENTS",
				options: [
					"advisorModel",
					"outputStyle",
					"agents",
					"systemPrompt"
				]
			}],
			rows: [
				["provider", "model"],
				["effort", "fast"],
				["advisorModel", "outputStyle"]
			],
			reset: true
		}
	},
	codex: {
		label: "Codex",
		command: "codex",
		models: {
			shell: "codex debug models",
			parser: "codexCatalog"
		},
		options: {
			provider: {
				type: "provider",
				label: "MODEL SOURCE"
			},
			model: {
				type: "model",
				label: "MODEL",
				argv: ["-m", "{v}"]
			},
			effort: {
				type: "effort",
				label: "EFFORT",
				argv: ["-c", "model_reasoning_effort={v}"],
				omit: ["", null]
			},
			fast: {
				type: "toggle",
				label: "FAST",
				argv: ["-c", "service_tier=\"priority\""],
				default: false
			},
			codexOff: {
				type: "checklist",
				label: "DISABLE",
				bulk: true,
				items: [...CODEX_ITEMS, {
					id: "mcp",
					expand: "codexMcp"
				}]
			}
		},
		launch: [
			"model",
			"effort",
			"fast",
			"codexOff"
		],
		ui: {
			sections: [{
				title: "HARNESS CLI ARGUMENTS",
				options: [
					"provider",
					"model",
					"effort",
					"fast"
				],
				gap: 4
			}, {
				title: "HARNESS CLI ADVANCED ARGUMENTS",
				options: ["codexOff"]
			}],
			rows: [["effort", "fast"]]
		}
	},
	opencode: {
		label: "OpenCode",
		command: "opencode",
		models: {
			shell: "opencode api GET /api/model",
			parser: "opencodeCatalog"
		},
		options: {
			provider: {
				type: "provider",
				label: "MODEL SOURCE"
			},
			model: {
				type: "model",
				label: "MODEL",
				groups: [
					{
						id: "all",
						label: "All"
					},
					{
						id: "free",
						label: "Free"
					},
					{
						id: "paid",
						label: "Paid"
					},
					{
						id: "omlx",
						label: "OMLX"
					}
				],
				group: "free"
			},
			effort: {
				type: "effort",
				label: "EFFORT"
			}
		},
		launch: ["model", "effort"],
		wrap: {
			env: { OPENCODE_CONFIG_CONTENT: { json: { model: "{model}" } } },
			suffix: ["--standalone"],
			after: "opencodeVariant"
		},
		ui: { sections: [{
			title: "HARNESS CLI ARGUMENTS",
			options: [
				"provider",
				"model",
				"effort"
			],
			gap: 4
		}] }
	},
	pi: {
		label: "Pi",
		command: "pi",
		models: {
			shell: "pi --list-models",
			parser: "piTable",
			default: "Default"
		},
		options: {
			provider: {
				type: "provider",
				label: "MODEL SOURCE"
			},
			model: {
				type: "model",
				label: "MODEL",
				argv: ["--model", "{v}"]
			},
			effort: {
				type: "effort",
				label: "THINKING",
				argv: ["--thinking", "{v}"],
				omit: [""]
			},
			off: {
				type: "checklist",
				label: "TURN OFF",
				bulk: true,
				items: PI_ITEMS
			},
			systemPrompt: {
				type: "editor",
				label: "Append system prompt",
				default: "",
				argv: ["--append-system-prompt", "{v}"]
			}
		},
		launch: [
			"model",
			"effort",
			"off",
			"systemPrompt"
		],
		ui: { sections: [{
			title: "HARNESS CLI ARGUMENTS",
			options: [
				"provider",
				"model",
				"effort"
			],
			gap: 4
		}, {
			title: "HARNESS CLI ADVANCED ARGUMENTS",
			options: ["off", "systemPrompt"]
		}] }
	}
});

// src/services/agent-launch/agent-launch.ts
function sectionsOf(spec) {
	if (spec.ui?.sections) return spec.ui.sections;
	const ids = Object.keys(spec.options);
	const head = ids.filter((id) => spec.options[id].type === "model" || spec.options[id].type === "effort");
	const rest = ids.filter((id) => !head.includes(id));
	return [{
		title: "HARNESS CLI ARGUMENTS",
		options: head,
		gap: 4
	}, ...rest.length ? [{
		title: "HARNESS CLI ADVANCED ARGUMENTS",
		options: rest
	}] : []];
}
function fill(template, vars) {
	if (typeof template === "string") return template.replace(/\{(\w+)\}/g, (_m, name) => String(vars[name] ?? ""));
	if (Array.isArray(template)) return template.map((part) => fill(part, vars));
	if (template && typeof template === "object") {
		if ("json" in template) return JSON.stringify(fill(template.json, vars));
		return Object.fromEntries(Object.entries(template).map(([key, part]) => [key, fill(part, vars)]));
	}
	return template;
}
const blank = (value) => value === void 0 || value === null || typeof value === "string" && value.trim() === "";
function filledArgs(template, vars) {
	const filled = fill(template ?? [], vars);
	if (!Array.isArray(filled) || filled.some((item) => typeof item !== "string")) throw new TypeError("argument templates must produce strings");
	return filled.filter((item) => typeof item === "string");
}
function optionArgs(option, value, expansions = {}) {
	if (option.type === "checklist") {
		const on = new Set(Array.isArray(value) ? value : []);
		return (option.items ?? []).flatMap((item) => {
			if (!on.has(item.id)) return [];
			if (item.expand) return expansions[item.expand] ?? [];
			return filledArgs(item.argv, { id: item.id });
		});
	}
	if (option.type === "toggle") return value ? filledArgs(option.argv, { v: value }) : [];
	if (!option.argv || blank(value) || (option.omit ?? []).includes(value)) return [];
	return filledArgs(option.argv, { v: value });
}
function buildArgv(spec, base, values, { expansions = {}, skip = [] } = {}) {
	const args = spec.launch.filter((id) => !skip.includes(id)).flatMap((id) => optionArgs(spec.options[id], values[id], expansions));
	if (!spec.wrap) return [...base, ...args];
	return [
		"env",
		...Object.entries(spec.wrap.env ?? {}).map(([name, template]) => `${name}=${fill(template, { model: values.model })}`),
		...base,
		...args,
		...spec.wrap.suffix ?? []
	];
}
function isFastModeAvailable(spec, providerId, model) {
	return Boolean(spec.options.fast) && providerId === "none" && Boolean(model?.fast);
}
function getAvailableModelsForSource(spec, agentKey, providerId, models, record) {
	if (!spec.options.provider || providerId === "none") return models;
	return (record?.models ?? []).filter((id) => agentKey === "pi" ? supportsCodingModel(record?.modelInfo?.[id]) && piModelLimits(record?.modelInfo?.[id]) !== null : agentKey !== "opencode" || supportsCodingModel(record?.modelInfo?.[id])).map((id) => ({
		id,
		label: id,
		efforts: []
	}));
}
function getSelectedModel(models, selectedModelId) {
	return models?.find((model) => model.id === selectedModelId);
}
function pickModel(models, wantedId) {
	return models.find((model) => model.id === wantedId) ?? models[0];
}
function filterModelsByGroup(models, group) {
	return models.filter((model) => group === "all" || (model.group ?? (model.free ? "free" : "paid")) === group);
}
function reconcileProviderId(providers, providerId) {
	return providerId !== "none" && !providers[providerId] ? "none" : providerId;
}
function buildCommandPreviewSignature({ argv, values, providerId, hasSelectedModel, herdrEnvEnabled, editorValues }) {
	return JSON.stringify([
		argv,
		values,
		providerId,
		hasSelectedModel,
		herdrEnvEnabled,
		editorValues
	]);
}
const TOP = ["model", "effort"];
function defaultValues(spec) {
	const values = {};
	for (const [id, option] of Object.entries(spec.options)) if (option.type === "checklist") values[id] = [];
	else if (option.type === "toggle") values[id] = option.default ?? false;
	else if (option.type === "editor" || option.type === "select") values[id] = option.default ?? "";
	return values;
}
function readValues(spec, saved = {}) {
	const values = defaultValues(spec);
	const preset = isRecord(saved.preset) ? saved.preset : {};
	for (const [id, option] of Object.entries(spec.options)) if (TOP.includes(id)) {
		if (typeof saved[id] === "string") values[id] = saved[id];
	} else if (option.type === "checklist") values[id] = readChecklist(option, preset[id]);
	else if (option.type === "toggle") values[id] = preset[id] === true;
	else if (option.type === "select") values[id] = readSelect(id, option, preset, values[id]);
	else if (option.type === "editor") values[id] = readText(preset[id], values[id]);
	return values;
}
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const readText = (stored, defaultValue) => typeof stored === "string" ? stored : defaultValue;
function readChecklist(option, stored) {
	const known = new Set((option.items ?? []).map((item) => item.id));
	return Array.isArray(stored) ? stored.filter((item) => typeof item === "string" && known.has(item)) : [];
}
function readSelect(id, option, preset, defaultValue) {
	if (id === "advisorModel" && preset.advisor === false) return "none";
	const stored = preset[id];
	return typeof stored === "string" && option.choices?.includes(stored) || option.source && typeof stored === "string" ? stored : defaultValue;
}
function presetOf(spec, values) {
	return Object.fromEntries(Object.entries(spec.options).filter(([id, option]) => !TOP.includes(id) && [
		"select",
		"checklist",
		"editor",
		"toggle"
	].includes(option.type)).filter(([id]) => values[id] !== void 0).map(([id, option]) => {
		const value = values[id];
		return [id, option.type === "checklist" && Array.isArray(value) ? [...value] : value];
	}));
}
function readGroup(option, saved = {}) {
	const groups = option.groups ?? [];
	if (typeof saved.group === "string" && groups.some((group) => group.id === saved.group)) return saved.group;
	return saved.onlyFree === false ? "all" : option.group;
}
function catalogGroup(model, free) {
	if (model.providerID === "omlx") return "omlx";
	return free ? "free" : "paid";
}
const DEFAULT_EFFORT = "high";
const jsonObject = (stdout) => {
	let parsed;
	try {
		parsed = JSON.parse(stdout);
	} catch {
		parsed = JSON.parse(stdout.slice(stdout.indexOf("{"), stdout.lastIndexOf("}") + 1));
	}
	if (!isRecord(parsed)) throw new TypeError("model catalog must be a JSON object");
	return parsed;
};
const PARSERS = {
	claudeInitialize(stdout) {
		for (const line of stdout.split("\n")) {
			let message;
			try {
				message = JSON.parse(line);
			} catch {
				continue;
			}
			if (!isRecord(message) || message.type !== "control_response") continue;
			const outer = isRecord(message.response) ? message.response : {};
			const response = isRecord(outer.response) ? outer.response : {};
			return (Array.isArray(response.models) ? response.models.filter(isRecord) : []).map((model) => ({
				id: String(model.value ?? ""),
				label: String(model.displayName ?? ""),
				efforts: Array.isArray(model.supportedEffortLevels) ? model.supportedEffortLevels.filter((effort) => typeof effort === "string") : [],
				fallbackEffort: DEFAULT_EFFORT,
				fast: Boolean(model.supportsFastMode)
			}));
		}
		throw new Error("claude did not list its models");
	},
	codexCatalog(stdout) {
		const models = jsonObject(stdout).models;
		return (Array.isArray(models) ? models.filter(isRecord) : []).filter((model) => model.visibility === "list").map((model) => ({
			id: String(model.slug ?? ""),
			label: String(model.display_name ?? ""),
			efforts: Array.isArray(model.supported_reasoning_levels) ? model.supported_reasoning_levels.filter(isRecord).map((level) => String(level.effort ?? "")) : [],
			fallbackEffort: typeof model.default_reasoning_level === "string" ? model.default_reasoning_level : void 0,
			fast: Array.isArray(model.service_tiers) && model.service_tiers.filter(isRecord).some((tier) => tier.id === "priority")
		}));
	},
	opencodeCatalog(stdout) {
		const models = jsonObject(stdout).data;
		return (Array.isArray(models) ? models.filter(isRecord) : []).filter((model) => model.providerID === "opencode" || model.providerID === "omlx").map((model) => {
			const cost = Array.isArray(model.cost) ? model.cost.filter(isRecord) : [];
			const free = cost.length > 0 && cost.every((item) => (item.input ?? 0) === 0 && (item.output ?? 0) === 0);
			return {
				id: `${String(model.providerID)}/${String(model.modelID ?? model.id ?? "")}`,
				label: String(model.name ?? model.modelID ?? model.id ?? ""),
				group: catalogGroup(model, free),
				efforts: Array.isArray(model.variants) && model.variants.length ? ["", ...model.variants.filter(isRecord).map((variant) => String(variant.id ?? ""))] : [],
				fallbackEffort: DEFAULT_EFFORT,
				free
			};
		});
	},
	piTable(stdout) {
		const lines = stdout.split("\n").filter((line) => line.trim() !== "");
		const header = lines.findIndex((line) => /^provider\s+model\s/.test(line));
		if (header === -1) return [];
		const at = (word) => lines[header].indexOf(word);
		const [provider, model, context, thinking] = [
			"provider",
			"model",
			"context",
			"thinking"
		].map(at);
		const next = lines[header].indexOf("images");
		return lines.slice(header + 1).flatMap((line) => {
			const p = line.slice(provider, model).trim();
			const m = line.slice(model, context).trim();
			if (!p || !m) return [];
			const thinks = line.slice(thinking, next === -1 ? void 0 : next).trim() === "yes";
			return [{
				id: `${p}/${m}`,
				label: m,
				group: p,
				efforts: thinks ? ["", ...PI_THINKING] : [],
				fallbackEffort: ""
			}];
		});
	}
};
function parseModels(parser, stdout) {
	const parse = PARSERS[parser];
	if (!parse) throw new Error(`no model parser named ${parser}`);
	return parse(String(stdout ?? ""));
}
function agentDisabledMessage(input) {
	if (!input.remote && input.disabled.has(input.key)) return `${input.name} is disabled in Agent Settings.`;
	return null;
}
function openAgentTab(space, argv) {
	run(HERDR__COMMAND_ID.tabNew, {
		space: space?.id,
		...space?.folder ? { folder: space.folder } : {},
		argv
	});
}

// src/declarative-ui/definitions/agent-settings/agent-detail-view.ts
function installationStatus(row) {
	if (row.installed === void 0) return "Installation not yet verified";
	if (!row.installed) return "Not installed";
	return row.enabled ? "Installed · Enabled" : "Installed · Disabled";
}
function readonlyCommand(owner, argv, t) {
	const previewArgv = owner.herdrEnv ? [
		"env",
		"HERDR_ENV=1",
		...argv
	] : argv;
	const command = formatArgv(previewArgv);
	return v_flex().w_full().gap(6).child(h_flex().items_center().gap(8).child(div().flex_1().font_semibold().text_color(t.foreground).child("Preview command")).child(owner.button(AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID, "Copy", t, (_e, cx) => copyText(command, cx), {
		height: 24,
		px: 8
	}))).child(div().w_full().p(10).rounded(8).border_1().border_color(t.border).bg(t.surface).font_family(settings()?.font_family ?? "JetBrains Mono").text_size(11).text_color(t.foreground).child(command)).child(div().text_size(10).text_color(owner.herdrEnv ? t.done : t.dim).child(owner.herdrEnv ? "HERDR_ENV=1" : "HERDR_ENV: not set"));
}
function agentDetailHeader(row, t) {
	const status = installationStatus(row);
	const guide = () => row.homepage ? Link.new(`${AGENT_SETTINGS__INSTALL_GUIDE_LINK_ID_PREFIX}${row.key}`).href(row.homepage).tooltip("Open installation guide").child(div().px(12).h(30).flex().items_center().rounded(7).border_1().border_color(t.border).text_color(t.accent).child("Install")) : div().text_size(12).text_color(t.muted).child("No verified installation guide is available for this CLI.");
	return v_flex().id(`${AGENT_SETTINGS__AGENT_DETAIL_ID_PREFIX}${row.key}`).w_full().gap(14).child(h_flex().items_center().gap(12).child(div().size(52).rounded_full().bg(t.surface).flex().items_center().justify_center().child(logoIcon(row, 32, t))).child(v_flex().flex_1().gap(4).child(div().text_size(20).font_semibold().text_color(t.foreground).child(row.name)).child(div().text_size(11).text_color(t.muted).child(status + (row.key === "freebuff" ? " · Unofficial" : " · Official")))).when(row.installed === false, (el) => el.child(guide())));
}
function agentAvailability(owner, row, t) {
	return v_flex().w_full().gap(10).p(12).rounded(8).border_1().border_color(t.border).bg(t.surface).child(h_flex().items_center().gap(10).child(v_flex().flex_1().gap(4).child(div().font_semibold().text_color(t.foreground).child("Show in Start an agent menu")).child(div().text_size(11).text_color(t.muted).child("Disable without uninstalling the CLI."))).child(owner.toggle(row, t))).when(row.supports, (el) => el.child(permissionRow(owner.permissions, row, t))).when(Boolean(owner.permissionNotice), (el) => el.child(div().text_size(11).text_color(owner.permissionNotice?.tone === "blocked" ? t.blocked : t.muted).child(owner.permissionNotice?.text ?? "")));
}
function agentConfiguration(owner, body, row, t, cx) {
	if (row.entryError || owner.programsError) return body.child(empty("Fix programs.json before previewing the command.", t));
	if (row.key !== "freebuff") body = body.child(owner.uninstallSection(row, t));
	if (Object.hasOwn(SPECS, row.key)) return body.child(owner.harnessView(row, t, cx));
	return body.child(div().text_size(12).text_color(t.muted).child("This agent has no dedicated harness options. Its configured command is used unchanged.")).child(readonlyCommand(owner, row.run, t));
}
function agentDetailView(owner, row, t, cx) {
	const detail = agentDetailHeader(row, t);
	if (!row.installed) return detail.child(v_flex().gap(8).p(16).rounded(8).border_1().border_color(t.border).bg(t.surface).child(div().text_size(13).text_color(t.foreground).child(row.installed === void 0 ? "Refresh to verify this CLI." : "Install this CLI to configure its harness.")).when(row.installed === false, (el) => el.child(div().text_size(11).text_color(t.muted).child("After installation, Refresh to recheck the executable."))));
	return agentConfiguration(owner, detail.child(agentAvailability(owner, row, t)), row, t, cx);
}

// src/declarative-ui/definitions/agent-settings/provider-model-ids.ts
const providerModelItemId = (providerId, modelId) => `${AGENT_SETTINGS__PROVIDER_MODEL_ITEM_ID_PREFIX}${encodeURIComponent(JSON.stringify([providerId, modelId]))}`;
const providerModelNames = (models) => [...new Set(models.filter((model) => typeof model === "string"))];

// src/declarative-ui/definitions/agent-settings/provider-view.ts
const HARD_DRIVE = PRODUCT_ASSET__HARD_DRIVE_SVG;
const iconSrc = (path) => {
	const home = appHome();
	const p = String(path);
	return p.startsWith(`${home}/`) ? p.slice(home.length + 1) : p;
};
const providerIcon$1 = (path) => path ? { icon: iconSrc(path) } : {
	icon: HARD_DRIVE,
	tint: true
};
function providersPageView(owner) {
	const t = theme();
	return v_flex().id(AGENT_SETTINGS__PROVIDER_PAGE_ROOT_ID).size_full().min_h(0).overflow_hidden().bg(t.background).text_size(12).child(h_flex().w_full().max_w(760).mx_auto().px(24).pt(20).pb(12).items_center().gap(8).child(backButton(t, () => owner.showTerminals?.())).child(div().text_size(20).font_semibold().text_color(t.foreground).child("Model providers"))).child(v_flex().id(AGENT_SETTINGS__MODEL_PROVIDERS_ID).w_full().min_h(0).flex_1().overflow_y_scrollbar().child(v_flex().w_full().max_w(760).mx_auto().px(24).pb(24).gap(8).child(div().text_size(11).line_height("16px").text_color(t.muted).child("Setup checks whether /models returns a model list; it does not confirm the key was accepted or verify that each agent can chat.")).child(owner.modelProvidersCard(t))));
}
function modelProvidersView(owner, t) {
	if (owner.adding) return addModelProviderForm(owner, t);
	if (owner.selectedProviderId && owner.providers[owner.selectedProviderId]) return modelProviderDetail(owner, owner.selectedProviderId, t);
	return v_flex().w_full().max_w(520).items_center().justify_center().min_h(240).rounded(12).border_1().border_color(t.border).bg(t.surface).child(div().text_size(13).text_color(t.muted).child(owner.providersError ?? "Choose a provider from the left sidebar, or add one with +."));
}
function addModelProviderForm(owner, t) {
	return v_flex().w_full().gap(10).child(div().text_size(17).font_semibold().text_color(t.foreground).child("Add model provider")).child(div().text_size(11).text_color(t.dim).child("A provider is added after its /models endpoint returns a model list.")).child(owner.providerCard(owner.adding, t));
}
function getProviderHealthPresentation(health, t) {
	return {
		healthy: {
			color: t.done,
			label: "Healthy"
		},
		checking: {
			color: t.accent,
			label: "Checking…"
		},
		unhealthy: {
			color: t.blocked,
			label: "Unhealthy"
		},
		unknown: {
			color: t.dim,
			label: "Not checked"
		}
	}[health.state] ?? {
		color: t.dim,
		label: "Not checked"
	};
}
function modelProviderDetail(owner, id, t) {
	const record = owner.providers[id];
	const card = owner.cards.get(id);
	const health = owner.providerHealthState(id);
	const { color: healthColor, label: healthLabel } = getProviderHealthPresentation(health, t);
	const models = health.models?.length ? health.models : record?.models ?? [];
	return v_flex().w_full().gap(12).child(h_flex().w_full().gap(12).items_center().p(12).rounded(10).border_1().border_color(t.border).bg(t.raised).child(logoIcon(providerIcon$1(record?.iconPath ?? null), 40, t)).child(v_flex().flex_1().min_w(0).gap(3).child(div().min_w(0).truncate().text_size(16).font_semibold().text_color(t.foreground).child(record?.name || "Provider")).child(div().min_w(0).truncate().text_size(11).text_color(t.muted).child(record?.host ?? ""))).child(div().size(9).flex_none().rounded_full().bg(healthColor).tooltip(healthLabel)).child(div().flex_none().text_size(11).text_color(healthColor).child(healthLabel))).child(providerActionRow(owner, id, card, t, health.state)).when(health.error, (el) => el.child(div().text_size(11).text_color(t.blocked).child(health.error))).when(card !== void 0, (el) => el.child(owner.providerCard(card, t))).child(providerModelList(id, models, t));
}
function providerActionRow(owner, id, card, t, healthState) {
	return h_flex().w_full().gap(8).items_center().child(owner.button(`${AGENT_SETTINGS__CHECK_PROVIDER_BUTTON_ID_PREFIX}${id}`, "Check health", t, (_e, cx) => owner.refreshProviderHealth(id, cx), {
		height: 26,
		px: 10,
		color: t.muted,
		disabled: healthState === "checking"
	})).child(owner.button(`${AGENT_SETTINGS__EDIT_PROVIDER_BUTTON_ID_PREFIX}${id}`, card?.open ? "Done editing" : "Edit provider", t, (_e, cx) => {
		if (card) card.open = !card.open;
		cx.notify();
	}, {
		height: 26,
		px: 10,
		color: t.accent
	}));
}
function providerModelList(id, models, t) {
	const names = providerModelNames(models);
	return v_flex().w_full().gap(6).child(h_flex().w_full().items_center().gap(8).child(div().text_size(13).font_semibold().text_color(t.foreground).child("Models")).child(div().text_size(11).text_color(t.muted).child(`${names.length}`))).when(names.length === 0, (el) => el.child(div().text_size(11).text_color(t.dim).child("No model list available."))).children(names.map((model) => div().id(providerModelItemId(id, model)).w_full().px(10).py(7).rounded(6).bg(t.raised).text_size(12).text_color(t.foreground).child(model)));
}
function providerCardView(owner, card, t) {
	const providers = owner.providers;
	const record = card.id ? providers[card.id] : null;
	const idPart = card.id ?? "new";
	return v_flex().id(`${AGENT_SETTINGS__PROVIDER_ITEM_ID_PREFIX}${idPart}`).w_full().rounded(10).border_1().border_color(card.id ? t.border : t.accent).bg(t.raised).child(providerIdentityHeader(card, record, t)).when(card.open || !card.id, (el) => el.child(modelProviderConfigurationForm(owner, card, record, t)));
}
function providerIdentityHeader(card, record, t) {
	const title = record?.name ?? "New provider";
	const saved = record ? String(record.host ?? "").replace(/^https?:\/\//, "") : "";
	return h_flex().id(`${AGENT_SETTINGS__PROVIDER_HEADER_ID_PREFIX}${card.id ?? "new"}`).w_full().p(10).gap(10).items_center().when(card.id, (el) => el.cursor_pointer().on_click((_e, cx) => {
		card.open = !card.open;
		cx.notify();
	})).child(logoIcon(providerIcon$1(record?.iconPath ?? null), 32, t)).child(v_flex().flex_1().min_w(0).gap(1).child(div().text_size(13).font_medium().text_color(t.foreground).child(title)).child(div().min_w(0).truncate().text_size(11).text_color(t.muted).child(saved || "Not saved yet"))).when(record !== null, (el) => appendCardMetadata(el, card, record, t));
}
function appendCardMetadata(el, card, record, t) {
	const verifiedAt = record.verifiedAt ? `● ${new Date(record.verifiedAt).toTimeString().slice(0, 5)}` : "";
	return el.child(div().flex_none().text_size(11).text_color(t.muted).child(`${record.models?.length ?? 0} models`)).child(div().flex_none().text_size(11).text_color(t.done).child(verifiedAt)).child(div().flex_none().text_size(11).text_color(t.dim).child(card.open ? "▾" : "▸"));
}
const inputFrame = (t) => h_flex().w_full().h(32).px(8).gap(6).items_center().rounded(6).border_1().border_color(t.input).bg(t.background);
const fieldColumn = (id, label, t) => v_flex().id(id).flex_1().min_w(170).gap(4).child(div().text_size(10).font_semibold().text_color(t.dim).child(label));
function inputField(id, label, state, extra, t) {
	const before = extra?.before;
	const after = extra?.after;
	return fieldColumn(id, label, t).child(inputFrame(t).when(before !== void 0, (el) => el.child(before)).child(Input.new(state).flex_1().min_w(0).text_size(12).text_color(t.foreground).bg("#00000000")).when(after !== void 0, (el) => el.child(after)));
}
function providerApiKeyField(owner, card, record, t) {
	if (record && !card.replacing) return fieldColumn(`${AGENT_SETTINGS__API_KEY_FIELD_ID_PREFIX}${card.id}`, "API KEY", t).child(inputFrame(t).child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.muted).child(keyHint(record.apiKey))).child(owner.button(`${AGENT_SETTINGS__REPLACE_API_KEY_BUTTON_ID_PREFIX}${card.id}`, "Replace", t, (_e, cx) => {
		card.replacing = true;
		cx.notify();
	}, {
		height: 22,
		px: 8,
		color: t.muted
	})));
	return inputField(`${AGENT_SETTINGS__API_KEY_FIELD_ID_PREFIX}${card.id ?? "new"}`, "API KEY", card.key, { after: toggleApiKeyVisibilityButton(card, t) }, t);
}
function toggleApiKeyVisibilityButton(card, t) {
	const label = card.reveal ? "Hide key" : "Show key";
	return Button.new(`${AGENT_SETTINGS__TOGGLE_API_KEY_VISIBILITY_BUTTON_ID_PREFIX}${card.id ?? "new"}`).disabled(false).size(22).flex_none().flex().items_center().justify_center().rounded(5).cursor_pointer().hover((s) => s.bg(t.hover)).role("button").accessibility_label(label).tooltip(label).on_click((_e, cx) => {
		card.reveal = !card.reveal;
		card.key?.set_masked(!card.reveal);
		cx.notify();
	}).child(svg(card.reveal ? PRODUCT_ASSET__EYE_OFF_SVG : PRODUCT_ASSET__EYE_AGENT_FLYOUT_SVG).size(14).text_color(t.muted));
}
function presetOffer(owner, card, t) {
	const host = card.host?.value() ?? "";
	const preset = presetFor(host);
	if (!preset || card.name?.value().trim() !== "" && card.link?.value().trim() !== "") return null;
	return h_flex().gap(8).items_center().child(div().text_size(11).text_color(t.dim).child("Looks like")).child(div().id(`${AGENT_SETTINGS__PROVIDER_OFFER_ID_PREFIX}${card.id ?? "new"}`).px(8).py(2).rounded(99).border_1().border_color(t.accent).text_size(11).text_color(t.accent).cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => {
		if (card.name?.value().trim() === "") card.name?.set_value(preset.name);
		if (card.link?.value().trim() === "") card.link?.set_value(preset.link);
		owner.linkChanged(card, cx);
	}).child(`${preset.name} · ${preset.link.replace("https://", "")}`));
}
const LINK_HINT = "A GitHub link gives the repo name and the owner's avatar; any other https link gives its site name and favicon. The icon is downloaded once.";
function modelProviderConfigurationForm(owner, card, record, t) {
	const idPart = card.id ?? "new";
	const info = linkInfo(card.link?.value() ?? "");
	const preview = providerIcon$1(card.fetched?.path);
	const offer = presetOffer(owner, card, t);
	const field = (prefix, label, input, options) => inputField(`${prefix}${idPart}`, label, input, options, t);
	return v_flex().w_full().p(12).gap(10).border_t(1).border_color(t.border).child(h_flex().w_full().gap(8).flex_wrap().child(field(AGENT_SETTINGS__PROVIDER_NAME_FIELD_ID_PREFIX, "NAME", card.name)).child(field(AGENT_SETTINGS__PROVIDER_HOST_FIELD_ID_PREFIX, "HOST", card.host))).when(offer !== null, (inner) => inner.child(offer)).child(h_flex().w_full().gap(8).flex_wrap().child(providerApiKeyField(owner, card, record, t)).child(field(AGENT_SETTINGS__PROVIDER_LINK_FIELD_ID_PREFIX, "PROJECT LINK · OPTIONAL (NAME AND ICON)", card.link, { before: logoIcon({
		icon: preview?.icon ?? HARD_DRIVE,
		tint: preview?.tint
	}, 20, t) }))).child(div().text_size(10).text_color(t.dim).child(info.error ? "" : LINK_HINT)).child(providerFormActions(owner, card, t));
}
function cancelNewProviderButton(owner, card, t) {
	return owner.button(AGENT_SETTINGS__CANCEL_NEW_PROVIDER_BUTTON_ID, "Cancel", t, (_e, cx) => owner.cancelNewCard(card, cx), {
		height: 26,
		px: 10,
		color: t.muted,
		disabled: card.testing
	});
}
function providerFormActions(owner, card, t) {
	let statusColor = t.muted;
	if (card.status?.tone === "blocked") statusColor = t.blocked;
	else if (card.status?.tone === "done") statusColor = t.done;
	return h_flex().w_full().gap(10).items_center().flex_wrap().child(owner.button(`${AGENT_SETTINGS__SAVE_PROVIDER_BUTTON_ID_PREFIX}${card.id ?? "new"}`, card.testing ? "Testing…" : "Test and save", t, (_e, cx) => owner.saveCard(card, cx), {
		height: 26,
		px: 12,
		color: t.accent,
		disabled: card.testing
	})).when(!card.id, (inner) => inner.child(cancelNewProviderButton(owner, card, t))).when(card.status !== void 0, (inner) => inner.child(div().flex_1().min_w(120).text_size(11).text_color(statusColor).child(card.status.text ?? ""))).when(card.status === void 0, (inner) => inner.child(div().flex_1())).when(card.id !== void 0, (inner) => inner.child(owner.button(`${AGENT_SETTINGS__DELETE_PROVIDER_BUTTON_ID_PREFIX}${card.id}`, "Delete", t, (_e, cx) => owner.deleteProvider(card, cx), {
		height: 26,
		px: 10,
		color: t.blocked,
		disabled: card.testing
	})));
}

// src/declarative-ui/definitions/agent-settings/views.ts
const note = (color, text) => div().text_size(11).text_color(themeColor(color)).child(text);
const label = (text, t) => div().text_size(10).font_semibold().text_color(t.dim).child(text);
const guideLink = (id, text, row, t) => Link.new(id).href(row.homepage ?? "").text_size(11).text_color(themeColor(t.accent)).underline().tooltip(row.homepage ?? "").child(text);
function agentSettingsListItem(owner, row, t, last = false) {
	const open = owner.expanded?.has(row.key) ?? false;
	const editor = owner.editors?.get(row.key);
	const quiet = !row.enabled;
	return v_flex().id(`${AGENT_SETTINGS__LIST_ITEM_ID_PREFIX}${row.key}`).relative().w_full().flex_none().when(!last, (el) => el.border_b(1).border_color(t.border)).child(h_flex().id(`${AGENT_SETTINGS__LIST_ITEM_HIGHLIGHT_ID_PREFIX}${row.key}`).w_full().rounded(8).hover((s) => s.bg(t.hover)).h(56 - 12).my(6).px(8).min_w(0).gap(12).py(0).items_center().overflow_hidden().child(AgentLogoButton(row, t, quiet)).child(agentCommandTitle(owner, row, t, open, quiet)).child(agentSettingsItemActions(owner, row, t, open))).when(open && editor !== void 0, (el) => editor === void 0 ? el : el.child(owner.editor(row, editor, t)));
}
function AgentLogoButton(row, t, quiet) {
	return h_flex().w(32).h(32).flex_none().items_center().justify_center().rounded(8).border_1().border_color(t.border).bg(t.surface).when(quiet, (el) => el.opacity(.5)).child(logoIcon(row, 18, t));
}
function agentCommandTitle(owner, row, t, open, quiet) {
	return v_flex().flex_1().min_w(100).gap(3).child(h_flex().gap(6).items_center().flex_wrap().child(div().id(`${AGENT_SETTINGS__LIST_ITEM_NAME_ID_PREFIX}${row.key}`).rounded(3).cursor_pointer().text_size(13).font_medium().text_color(t.foreground).when(quiet, (el) => el.opacity(AGENT_SETTINGS__QUIET_ROW_OPACITY)).role("button").accessibility_label(`${row.name}: edit command`).tooltip(open ? "Hide command editor" : "Edit command and arguments").on_click((_event, cx) => owner.toggleExpand(row, cx)).child(row.name)).when(row.customized, (el) => el.child(badge("Customized", t, {
		color: t.accent,
		border: true
	}))).when(row.entryError, (el) => el.child(badge("Invalid command", t, {
		color: t.blocked,
		border: true
	}))).when(row.supports && (row.permission !== "own" || row.permissionOverride), (el) => el.child(permissionBadge(row.permission ?? "own", t)))).child(owner.commandLine(row, t, quiet));
}
function installLink(row, t) {
	return Link.new(`${AGENT_SETTINGS__INSTALL_AGENT_ID_PREFIX}${row.key}`).href(row.homepage ?? "").tooltip(`Open ${row.name} installation guide`).child(h_flex().h(24).px(8).flex_none().items_center().justify_center().rounded(6).border_1().border_color(t.border).text_size(12).font_medium().text_color(t.foreground).cursor_pointer().hover((style) => style.bg(t.hover)).child("Install"));
}
function agentCommandEditorTrigger(owner, row, t, open) {
	const accessibleName = open ? `Hide ${row.name} command` : `Edit ${row.name} command`;
	return IconButton(`${AGENT_SETTINGS__LIST_ITEM_MORE_BUTTON_ID_PREFIX}${row.key}`, accessibleName, svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__AGENT_SETTINGS}${open ? "chevron-down" : "chevron-right"}.svg`)).size(14), {
		t,
		size: 26,
		tooltip: open ? "Hide command editor" : "Edit command and arguments",
		onActivate: (_event, cx) => {
			cx.stop_propagation();
			owner.toggleExpand(row, cx);
		}
	}).flex_none();
}
function agentSettingsItemActions(owner, row, t, open) {
	return h_flex().ml_auto().flex_none().items_center().gap(10).child(owner.toggle(row, t)).when(!row.installed && row.homepage, (el) => el.child(installLink(row, t))).when(!row.installed && !row.homepage, (el) => el.child(note(t.dim, "No install guide"))).when(row.installed, (el) => el.child(agentCommandEditorTrigger(owner, row, t, open)));
}
function draftSummary(editor, row) {
	const cmd = editor.command;
	const args = editor.args;
	const draft = draftRun(cmd.value(), args.value(), editor.originalArgs);
	const hasRun = "run" in draft;
	return {
		draft,
		preview: hasRun ? formatArgv(draft.run) : "",
		dirty: hasRun ? !sameRun(draft.run, row.run) : true,
		saveLabel: editor.conflict ? "Overwrite" : "Save"
	};
}
function handleEditorEscapeKey(owner, row, cx) {
	cancelEditing(owner, row, cx);
}
function handleEditorSubmitKey(owner, row, cx) {
	cx.stop_propagation();
	owner.typing = false;
	owner.save(row, cx);
}
function cancelEditing(owner, row, cx) {
	cx.stop_propagation();
	owner.typing = false;
	owner.cancelEdit(row, cx);
	owner.handle.focus();
}
function agentCommandEditorForm(owner, row, editor, t) {
	const mono = monoFont();
	const unsafeArgs = !argsEditable(editor.originalArgs);
	const { draft, preview, dirty, saveLabel } = draftSummary(editor, row);
	return agentCommandEditorActions(v_flex().w_full().pl(52).pr(2).pb(14).gap(8).when(editor.conflict, (el) => el.child(AgentCommandConflictNotice(owner, row, editor, t))).when(!row.installed, (el) => el.child(notInstalledNotice(row, t))).when(row.supports, (el) => el.child(permissionRow(owner.permissions, row, t))).child(label("EXECUTABLE", t)).child(executableField(editor, mono, t)).child(note(t.dim, "A name from PATH or an absolute path. Spaces are allowed; quotes are literal.")).child(label("LAUNCH ARGUMENTS", t)).when(unsafeArgs, (el) => el.child(unsafeArgsBox(editor, mono, t))).when(!unsafeArgs, (el) => el.child(argsField(editor, mono, t))), {
		owner,
		row,
		editor,
		t,
		mono,
		unsafeArgs,
		draft,
		preview,
		dirty,
		saveLabel
	});
}
function agentCommandEditorActions(fields, options) {
	const { owner, row, t, mono, unsafeArgs, draft, preview } = options;
	return editorFooterActions(fields.on_key_down((_event, cx) => {
		if (_event.keystroke === "cmd-enter" || _event.keystroke === "ctrl-enter") handleEditorSubmitKey(owner, row, cx);
		else if (_event.key === "escape") handleEditorEscapeKey(owner, row, cx);
	}).when(!unsafeArgs, (el) => el.child(note(t.dim, "One argument per line; spaces, quotes and backslashes stay literal. Blank lines are ignored."))).child(previewLine(draft, preview, mono, t)).when(row.customized && row.builtin, (el) => el.child(resetRow(owner, row, mono, t))).when(row.customized && !row.builtin, (el) => el.child(note(t.dim, "This agent was added in programs.json; there is no built-in command to reset to."))), options);
}
function editorFooterActions(footer, options) {
	const { owner, row, t } = options;
	return footer.when(row.entryError, (el) => el.child(note(t.blocked, row.entryError))).when(options.editor.error, (el) => el.child(note(t.blocked, options.editor.error))).when(owner.writeError && options.editor.conflict, (el) => el.child(note(t.blocked, owner.writeError))).child(editorActions(owner, row, {
		saveLabel: options.saveLabel,
		disabled: !options.dirty && !options.editor.conflict
	}, t)).when(row.installed, (el) => el.child(owner.uninstallSection(row, t)));
}
function AgentCommandConflictNotice(owner, row, editor, t) {
	return v_flex().gap(6).p(10).rounded(8).border_1().border_color(t.blocked).bg("#ef444414").child(note(t.blocked, "programs.json changed on disk. Your draft is kept; reload or overwrite this agent's command.")).child(conflictActions(owner, row, editor, t));
}
function conflictActions(owner, row, editor, t) {
	const button = owner.button;
	return h_flex().gap(8).child(button(`${AGENT_SETTINGS__RELOAD_AGENT_BUTTON_ID_PREFIX}${row.key}`, "Reload", t, (_event, cx) => owner.reloadRow(row, cx), {
		height: 24,
		px: 8
	})).child(button(`${AGENT_SETTINGS__OVERWRITE_AGENT_BUTTON_ID_PREFIX}${row.key}`, "Overwrite", t, (_event, cx) => {
		editor.force = true;
		owner.save(row, cx);
	}, {
		height: 24,
		px: 8,
		color: t.blocked
	}));
}
function notInstalledNotice(row, t) {
	return h_flex().gap(6).items_center().flex_wrap().child(note(t.dim, "This CLI is not installed.")).when(row.homepage, (inner) => inner.child(guideLink(`${AGENT_SETTINGS__INSTALL_GUIDE_LINK_ID_PREFIX}${row.key}`, "Install guide ↗", row, t)));
}
function executableField(editor, mono, t) {
	return h_flex().w_full().h(30).px(8).rounded(6).border_1().border_color(t.input).bg(t.background).child(Input.new(editor.command).w_full().font_family(mono).text_size(12).text_color(t.foreground).bg("#00000000"));
}
function unsafeArgsBox(editor, mono, t) {
	return v_flex().w_full().gap(6).p(8).rounded(6).border_1().border_color(t.border).bg(t.background).child(div().font_family(mono).text_size(11).text_color(t.muted).child(formatArgv(editor.originalArgs) || "No arguments")).child(note(t.dim, "These arguments contain an empty or multi-line value, which this line editor cannot change without losing data. Only the executable is editable here; edit programs.json to change the arguments."));
}
function argsField(editor, mono, t) {
	return v_flex().w_full().h(76).px(8).py(6).rounded(6).border_1().border_color(t.input).bg(t.background).child(Textarea.new(editor.args).size_full().font_family(mono).text_size(11).text_color(t.foreground).bg("#00000000"));
}
function previewColor(draft, preview, t) {
	if (preview) return t.muted;
	return themeColor("error" in draft ? t.blocked : t.dim);
}
function previewText(draft, preview) {
	if (preview) return `Runs: ${preview}`;
	if ("error" in draft) return draft.error;
	return "Runs: (nothing yet)";
}
function previewLine(draft, preview, mono, t) {
	return div().min_w(0).truncate().font_family(mono).text_size(11).text_color(previewColor(draft, preview, t)).child(previewText(draft, preview));
}
function resetRow(owner, row, mono, t) {
	return h_flex().gap(6).items_center().child(div().font_family(mono).text_size(11).text_color(t.dim).child(`Default: ${formatArgv(row.defaultCmd ?? [])}`)).child(owner.button(`${AGENT_SETTINGS__RESET_AGENT_BUTTON_ID_PREFIX}${row.key}`, "Reset to default", t, (_event, cx) => owner.reset(row, cx), {
		height: 24,
		px: 8,
		color: t.muted
	}));
}
function editorActions(owner, row, opts, t) {
	const button = owner.button;
	return h_flex().w_full().flex_wrap().gap(8).items_center().justify_end().when(owner.savedKey === row.key, (el) => el.child(note(t.done, "Saved · commands re-checked"))).child(button(`${AGENT_SETTINGS__CANCEL_AGENT_EDIT_BUTTON_ID_PREFIX}${row.key}`, "Cancel", t, (_event, cx) => owner.cancelEdit(row, cx), {
		height: 26,
		px: 10,
		color: t.muted
	})).child(button(`${AGENT_SETTINGS__SAVE_AGENT_BUTTON_ID_PREFIX}${row.key}`, opts.saveLabel, t, (_event, cx) => owner.save(row, cx), {
		height: 26,
		px: 12,
		primary: true,
		disabled: opts.disabled
	}));
}
function uninstallState(owner, row) {
	const uninstall = owner.uninstall;
	const request = uninstall?.key === row.key ? uninstall : null;
	const action = owner.action;
	return {
		request,
		action: action?.key === row.key && action?.kind === "uninstall" ? action : null,
		phase: request?.phase,
		method: installMethodFor(row.key)
	};
}
function agentUninstallSection(owner, row, t) {
	const { request, action, phase, method } = uninstallState(owner, row);
	return v_flex().w_full().gap(6).pt(12).mt(4).border_t(1).border_color(t.border).child(label("UNINSTALL", t)).when(!method, (el) => el.child(note(t.muted, "No verified automatic uninstall is defined for this CLI. Use its official install guide to remove it.")).when(row.homepage, (inner) => inner.child(guideLink(`${AGENT_SETTINGS__UNINSTALL_GUIDE_LINK_ID_PREFIX}${row.key}`, "Official guide ↗", row, t)))).when(Boolean(method) && (!request || phase === "error"), (el) => el.child(AgentUninstallActions(owner, row, t))).when(phase === "confirm", (el) => el.child(uninstallConfirmationContent(owner, row, request, t))).when(phase === "checking" || phase === "running", (el) => el.child(uninstallProgressStatus(request, t))).when(phase === "error", (el) => el.child(note(t.blocked, request.message))).when(action && action.phase !== "running", (el) => el.child(note(action.phase === "done" ? t.muted : t.blocked, action.message)));
}
function AgentUninstallActions(owner, row, t) {
	return h_flex().gap(8).items_center().child(owner.button(`${AGENT_SETTINGS__UNINSTALL_AGENT_BUTTON_ID_PREFIX}${row.key}`, "Uninstall…", t, (_event, cx) => owner.requestUninstall(row, cx), {
		height: 26,
		px: 10,
		color: t.blocked,
		disabled: owner.action?.phase === "running" || owner.uninstall?.phase === "checking"
	})).when(row.homepage, (inner) => inner.child(guideLink(`${AGENT_SETTINGS__UNINSTALL_GUIDE_LINK_ID_PREFIX}${row.key}`, "Official guide ↗", row, t)));
}
function uninstallConfirmationContent(owner, row, request, t) {
	return v_flex().gap(8).p(10).rounded(8).border_1().border_color(t.blocked).bg("#ef444414").child(note(t.blocked, `Remove ${row.name}? This runs npm uninstall -g ${request.status?.method?.package}. It does not delete settings, sessions, or your command override.`)).child(confirmActions(owner, row, t));
}
function confirmActions(owner, row, t) {
	const button = owner.button;
	return h_flex().gap(8).child(button(`${AGENT_SETTINGS__CANCEL_UNINSTALL_BUTTON_ID_PREFIX}${row.key}`, "Cancel", t, (_event, cx) => owner.cancelUninstall(cx), {
		height: 24,
		px: 8,
		color: t.muted
	})).child(button(`${AGENT_SETTINGS__CONFIRM_UNINSTALL_BUTTON_ID_PREFIX}${row.key}`, "Confirm uninstall", t, (_event, cx) => owner.confirmUninstall(row, cx), {
		height: 24,
		px: 8,
		color: t.blocked
	}));
}
function uninstallProgressStatus(request, t) {
	return h_flex().gap(6).items_center().child(div().text_size(11).text_color(t.accent).frames(AGENT_SETTINGS__SPINNER_FRAMES, 120)).child(note(t.muted, request.phase === "checking" ? "Checking the installation method…" : "Uninstalling…"));
}
function sharedAsset(path) {
	return AGENT_SETTINGS__SHARED_ASSET_PATHS[path] ?? `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`;
}

// src/config/definitions/mod-ids.ts
const MOD__AGENT_LAUNCH_OPTIONS_ID = `${APP_PREFIX}-agent-launch-options`;
const MOD__FILES_ID = `${APP_PREFIX}-files`;
const MOD__HEADER_ID = `${APP_PREFIX}-header`;
const MOD__NEW_TAB_MENU_ID = `${APP_PREFIX}-new-tab-menu`;

// src/config/definitions/ui-ids/agent-launch-options-ids.ts
const AGENT_LAUNCH_OPTIONS__REFRESH_MODEL_LIST_BUTTON_ID = "agent-launch-options--refresh-model-list-button";
const AGENT_LAUNCH_OPTIONS__RESET_LAUNCH_DEFAULTS_BUTTON_ID = "agent-launch-options--reset-launch-defaults-button";
const AGENT_LAUNCH_OPTIONS__OPEN_AGENT_SETTINGS_BUTTON_ID = "agent-launch-options--open-agent-settings-button";
const AGENT_LAUNCH_OPTIONS__LAUNCH_AGENT_BUTTON_ID = "agent-launch-options--launch-agent-button";
const AGENT_LAUNCH_OPTIONS__COPY_LAUNCH_COMMAND_BUTTON_ID = "agent-launch-options--copy-launch-command-button";
const AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX = "agent-launch-options--model-hover-card-trigger-";
const AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_POPUP_ID_PREFIX = "agent-launch-options--model-hover-card-popup-";
const AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX = "agent-launch-options--source-hover-card-trigger-";
const AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX = "agent-launch-options--source-hover-card-popup-";
const AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX = "agent-launch-options--control-hover-card-trigger-";
const AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX = "agent-launch-options--control-hover-card-popup-";
const AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_TRIGGER_ID = "agent-launch-options--fast-hover-card-trigger";
const AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_POPUP_ID = "agent-launch-options--fast-hover-card-popup";
const AGENT_LAUNCH_OPTIONS__MODEL_GROUP_SELECT_TRIGGER_ID = "agent-launch-options--model-group-select-trigger";
const AGENT_LAUNCH_OPTIONS__MODEL_SELECT_TRIGGER_ID = "agent-launch-options--model-select-trigger";
const AGENT_LAUNCH_OPTIONS__EFFORT_SELECT_TRIGGER_ID = "agent-launch-options--effort-select-trigger";
const AGENT_LAUNCH_OPTIONS__OPTION_SELECT_TRIGGER_ID_PREFIX = "agent-launch-options--option-select-trigger-";
const AGENT_LAUNCH_OPTIONS__MODEL_GROUP_LIST_ID = "agent-launch-options--model-group-list";
const AGENT_LAUNCH_OPTIONS__MODEL_GROUP_ITEM_ID_PREFIX = "agent-launch-options--model-group-item-";
const AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_LIST_ID = "agent-launch-options--model-source-list";
const AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_ITEM_ID_PREFIX = "agent-launch-options--model-source-item-";
const AGENT_LAUNCH_OPTIONS__EFFORT_LIST_ID = "agent-launch-options--effort-list";
const AGENT_LAUNCH_OPTIONS__EFFORT_ITEM_ID_PREFIX = "agent-launch-options--effort-item-";
const AGENT_LAUNCH_OPTIONS__OPTION_SELECT_LIST_ID_PREFIX = "agent-launch-options--option-select-list-";
const AGENT_LAUNCH_OPTIONS__OPTION_SELECT_ITEM_ID_PREFIX = "agent-launch-options--option-select-item-";
const AGENT_LAUNCH_OPTIONS__OUTPUT_STYLE_CREATE_NEW_ID = "agent-launch-options--output-style-create-new";
const AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_LIST_ID_PREFIX = "agent-launch-options--option-checkbox-list-";
const AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_ITEM_ID_PREFIX = "agent-launch-options--option-checkbox-item-";
const AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX = "agent-launch-options--option-checkbox-select-all-";
const AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_CLEAR_ID_PREFIX = "agent-launch-options--option-checkbox-clear-";
const AGENT_LAUNCH_OPTIONS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID = "agent-launch-options--hidden-models-collapsible-panel";
const AGENT_LAUNCH_OPTIONS__ROOT_ID = "agent-launch-options--root";
const AGENT_LAUNCH_OPTIONS__LAUNCH_ACTION_BAR_ID = "agent-launch-options--launch-action-bar";
const AGENT_LAUNCH_OPTIONS__MODEL_SELECTION_ITEM_ID_PREFIX = "agent-launch-options--model-selection-item-";
const AGENT_LAUNCH_OPTIONS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX = "agent-launch-options--toggle-model-visibility-button-";
const AGENT_LAUNCH_OPTIONS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX = "agent-launch-options--save-option-editor-button-";
const AGENT_LAUNCH_OPTIONS__FAST_MODE_TOGGLE_ID = "agent-launch-options--fast-mode-toggle";
const AGENT_LAUNCH_OPTIONS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX = "agent-launch-options--option-boolean-toggle-";
const AGENT_LAUNCH_OPTIONS__ADVANCED_ARGUMENTS_TOGGLE_ID = "agent-launch-options--advanced-arguments-toggle";
const AGENT_LAUNCH_OPTIONS__MODEL_LIST_ID = "agent-launch-options--model-list";

// src/config/ui-settings/agent-launch-option-toggles.ts
const AGENT_LAUNCH_OPTIONS__DISABLED_TOGGLE_OPACITY = .5;

// src/declarative-ui/definitions/agent-launch/option-toggles.ts
const toggleBorder = ({ on, enabled, t }) => {
	if (!enabled) return t.border;
	return on ? t.accent : t.input;
};
const withToggleActivation = (element, { enabled, onToggle }) => element.when(enabled, (el) => el.cursor_pointer().on_click((_e, cx) => onToggle(cx))).when(!enabled, (el) => el.opacity(AGENT_LAUNCH_OPTIONS__DISABLED_TOGGLE_OPACITY));
function fastModeButton(input) {
	const { id, on, enabled, t } = input;
	const fg = on && enabled ? t.accent_foreground : t.foreground;
	return withToggleActivation(h_flex().id(id).w(30).h(24).justify_center().rounded(6).border_1().border_color(toggleBorder(input)).bg(on && enabled ? t.accent : t.raised).role("button").accessibility_label(`Fast: ${on ? "on" : "off"}`), input).child(svg(PRODUCT_ASSET__ZAP_AGENT_FLYOUT_SVG).size(13).text_color(fg));
}
function booleanOptionToggle(label, input) {
	const { id, on, enabled, t } = input;
	return h_flex().items_center().gap(6).child(div().text_size(9).text_color(t.dim).child(label)).child(withToggleActivation(h_flex().id(id).role("switch").accessibility_label(label).h(24).px(8).rounded(6).border_1().border_color(toggleBorder(input)).bg(on && enabled ? t.accent : t.raised).text_size(10), input).child(div().flex_none().text_color(on && enabled ? t.accent_foreground : t.foreground).child(on ? "ON" : "OFF")));
}

// src/declarative-ui/definitions/agent-launch/hover-card-popup.ts
function hoverCardIds(kind, identity, isSettingsSurface) {
	switch (kind) {
		case "model": return {
			trigger: `${isSettingsSurface ? AGENT_SETTINGS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX}${identity}`,
			popup: `${isSettingsSurface ? AGENT_SETTINGS__MODEL_HOVER_CARD_POPUP_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_POPUP_ID_PREFIX}${identity}`
		};
		case "source": return {
			trigger: `${isSettingsSurface ? AGENT_SETTINGS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX}${identity}`,
			popup: `${isSettingsSurface ? AGENT_SETTINGS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX : AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX}${identity}`
		};
		case "control": return {
			trigger: `${isSettingsSurface ? AGENT_SETTINGS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX}${identity}`,
			popup: `${isSettingsSurface ? AGENT_SETTINGS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX : AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX}${identity}`
		};
	}
}
function hoverCardPopup(label) {
	return div().relative().mt(4).pt(7).child(h_flex().min_h(30).px(10).py(4).items_center().rounded(8).border_1().border_color("#e4e4e7").bg("#f4f4f5").shadow_md().child(div().max_w(260).text_size(12).font_medium().text_color("#18181b").child(label))).child(div().absolute().top(0).left(0).right(0).flex().justify_center().child(svg(PRODUCT_ASSET__TIP_ARROW_TAB_DROPDOWN_SVG).w(14).h(8).flex_none()));
}

// src/declarative-ui/native/select.ts
function SelectionListItem(id, t, horizontalMargin = 6) {
	return h_flex().id(id).h(LIST_ITEM.height).mx(horizontalMargin).px(LIST_ITEM.padX).gap(LIST_ITEM.innerGap).items_center().rounded(LIST_ITEM.radius).text_size(LIST_ITEM.text).cursor_pointer().hover((s) => s.bg(t.hover));
}
function SelectionScrollArea(id, rows, fixedHeight = false) {
	const { height, gap } = LIST_ITEM;
	const overflow = scrolls(rows.length);
	if (!overflow && !fixedHeight) return v_flex().w_full().gap(gap).children(rows);
	const viewport = div().w_full().flex_none().relative().overflow_hidden().h(viewportHeight(fixedHeight ? VISIBLE_ITEM_COUNT : rows.length, height, gap));
	if (!overflow) return viewport.child(v_flex().w_full().gap(gap).children(rows));
	return viewport.on_scroll_wheel((_e, cx) => cx.stop_propagation()).child(v_flex().id(id).w_full().absolute().inset_0().overflow_y_scroll().gap(gap).children(rows)).child(Scrollbar.vertical(id).absolute().inset_0());
}
function SelectTrigger({ id, label, value, open, onToggle, t, valueEl = null, borderColor = null, disabled = false }) {
	return h_flex().id(id).flex_1().min_w(0).h(40).px(10).gap(8).items_center().justify_between().rounded(7).border_1().border_color(borderColor ?? (open ? t.ring : t.input)).bg(t.raised).when(!disabled, (el) => el.cursor_pointer().on_click((_e, cx) => onToggle(cx))).child(v_flex().min_w(0).child(div().text_size(9).text_color(t.dim).child(label)).child(valueEl ?? div().text_size(12).text_color(t.foreground).truncate().child(value))).child(div().flex_none().text_size(11).text_color(t.muted).child("▾"));
}
function SelectList({ listId, options, current, onPick, t }) {
	return SelectionScrollArea(listId, options.map((option) => SelectionListItem(option.id, t).on_click((_e, cx) => onPick(option.value, cx)).child(div().flex_1().child(option.label)).when(option.value === current, (el) => el.child(div().text_color(t.accent).child("✓")))));
}

// src/declarative-ui/extensions/selection-ui.ts
const CHECK_MARK = "✓";
function selectionMark(selected, t) {
	return div().flex_none().w(8).flex().items_center().justify_center().when(selected, (el) => el.text_color(themeColor(t.accent)).child(CHECK_MARK));
}

// src/declarative-ui/definitions/agent-launch/model-selection-item.ts
function ModelSelectionItem({ model, isSelected, isHidden, theme, onSelect, onToggleVisibility, itemIdPrefix, visibilityIdPrefix }) {
	return SelectionListItem(`${itemIdPrefix}${model.id}`, theme, 2).px(6).flex_none().on_click((_e, cx) => onSelect(cx)).child(div().flex_1().min_w(0).truncate().text_color(isHidden ? theme.muted : theme.foreground).child(model.label)).child(selectionMark(isSelected, theme)).child(div().id(`${visibilityIdPrefix}${model.id}`).flex_none().p(2).rounded(4).hover((style) => style.bg(theme.hover)).on_click((_e, cx) => {
		cx.stop_propagation();
		onToggleVisibility(cx);
	}).child(svg(isHidden ? PRODUCT_ASSET__EYE_OFF_SVG : PRODUCT_ASSET__EYE_AGENT_FLYOUT_SVG).size(14).text_color(theme.muted)));
}

// src/config/ui-settings/agent-launch-options.ts
const AGENT_LAUNCH_OPTIONS__DANGER_COLOR_DARK = "#ef4444";
const AGENT_LAUNCH_OPTIONS__DANGER_COLOR_LIGHT = "#dc2626";

// src/declarative-ui/definitions/agent-launch/model-list.ts
function modelSelectionItem(model, options) {
	const { isSettingsSurface, selectedModel, effort, hidden, hotTip, theme } = options;
	const ids = hoverCardIds("model", model.id, isSettingsSurface);
	const trigger = div().id(ids.trigger).w_full().flex_none().on_hover((hovered, cx) => options.onHoverTip(`model-${model.id}`, hovered, cx)).child(ModelSelectionItem({
		itemIdPrefix: isSettingsSurface ? AGENT_SETTINGS__MODEL_SELECTION_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_SELECTION_ITEM_ID_PREFIX,
		visibilityIdPrefix: isSettingsSurface ? AGENT_SETTINGS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX : AGENT_LAUNCH_OPTIONS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX,
		model,
		isSelected: selectedModel === model.id,
		isHidden: hidden.has(model.id),
		theme,
		onSelect: (cx) => options.onSelect(model, effort, cx),
		onToggleVisibility: (cx) => options.onToggleVisibility(model.id, cx)
	}));
	return HoverCard.new(ids.popup).anchor("top_center").open_delay(150).close_delay(0).trigger(trigger).content(hotTip === `model-${model.id}` ? hoverCardPopup(model.label) : div());
}
function hiddenRows(hiddenModels, options) {
	if (hiddenModels.length === 0) return [];
	const { isSettingsSurface, showHidden, theme } = options;
	return [div().id(isSettingsSurface ? AGENT_SETTINGS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID : AGENT_LAUNCH_OPTIONS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID).px(14).pt(6).text_size(11).text_color(theme.dim).cursor_pointer().on_click((_e, cx) => options.onToggleHidden(cx)).child("-- hidden --"), ...showHidden ? hiddenModels.map((model) => modelSelectionItem(model, options)) : []];
}
function modelList(options) {
	const visible = options.models.filter((model) => !options.hidden.has(model.id));
	const hiddenModels = options.models.filter((model) => options.hidden.has(model.id));
	const rows = [...visible.map((model) => modelSelectionItem(model, options)), ...hiddenRows(hiddenModels, options)];
	const refreshId = options.isSettingsSurface ? AGENT_SETTINGS__REFRESH_MODEL_LIST_BUTTON_ID : AGENT_LAUNCH_OPTIONS__REFRESH_MODEL_LIST_BUTTON_ID;
	return v_flex().gap(2).when(options.withGroupFilter, (element) => options.withGroupFilter?.(element) ?? element).child(options.scrollArea(options.isSettingsSurface ? AGENT_SETTINGS__MODEL_LIST_ID : AGENT_LAUNCH_OPTIONS__MODEL_LIST_ID, rows, true)).child(div().id(refreshId).mx(6).px(4).h(LIST_ITEM.height).flex().items_center().text_size(11).text_color(options.theme.muted).cursor_pointer().on_click((_e, cx) => options.onRefresh(cx)).child(options.refreshing ? "Refreshing…" : "↻ Refresh list"));
}

// src/config/ui-settings/primitives/dialog-button-geometry.ts
const DIALOG_BUTTON__DISABLED_OPACITY = .4;

// src/declarative-ui/native/dialog-button.ts
function DialogButton(id, label, options) {
	const { name = label, tooltip = null, disabled = false, onActivate, icon = null } = options;
	const named = box(id, options).role("button").accessibility_label(name);
	const tipped = tooltip === null ? named : named.tooltip(tooltip);
	const content = icon === null ? label : div().flex().items_center().gap(options.gap ?? 6).child(icon).child(label);
	if (disabled) return tipped.opacity(DIALOG_BUTTON__DISABLED_OPACITY).child(content);
	return hoverable(tipped.cursor_pointer().on_click(onActivate), options).child(content);
}
function box(id, { t, h = 32, py = 0, px = 12, rounded = 6, size = 12, medium = false, bg = null, color = themeColor(t.foreground), border = null }) {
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

// src/declarative-ui/definitions/agent-launch/command-preview.ts
function copyLaunchCommandButton(t, { command, copy, isSettingsSurface, isPreviewCurrent }) {
	return DialogButton(isSettingsSurface ? AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID : AGENT_LAUNCH_OPTIONS__COPY_LAUNCH_COMMAND_BUTTON_ID, "Copy", {
		t: { foreground: t.foreground },
		name: "Copy command",
		h: 24,
		px: 8,
		rounded: 6,
		hoverBg: t.hover,
		onActivate: (_e, eventCx) => {
			if (isPreviewCurrent()) copy(command, eventCx);
		}
	});
}
function launchCommandPreview(t, input) {
	const { command, unavailable, previewError, herdrEnvEnabled, showOpencodeVariantNote } = input;
	return v_flex().w_full().gap(6).child(h_flex().items_center().gap(8).child(div().flex_1().font_semibold().text_color(t.foreground).child("Preview command")).when(Boolean(command), (el) => el.child(copyLaunchCommandButton(t, input)))).child(div().w_full().p(10).rounded(8).bg(t.surface).border_1().border_color(t.border).font_family(settings()?.font_family ?? "JetBrains Mono").text_size(11).text_color(command ? t.foreground : t.muted).child(command ?? previewError ?? unavailable)).when(Boolean(command), (el) => el.child(div().text_size(10).text_color(herdrEnvEnabled ? t.done : t.dim).child(herdrEnvEnabled ? "HERDR_ENV=1" : "HERDR_ENV: not set"))).when(showOpencodeVariantNote && Boolean(command), (el) => el.child(div().text_size(11).text_color(t.muted).child("OpenCode effort is stored separately as its model variant; it is not an argv flag.")));
}

// src/declarative-ui/definitions/agent-launch/provider-list.ts
function providerLogoIcon(record, t) {
	if (!record) return svg(PRODUCT_ASSET__CIRCLE_SVG).size(13).text_color(t.muted);
	const appDir = `${appHome()}/`;
	const path = String(record.iconPath ?? "");
	if (path.startsWith(appDir)) return image(path.slice(appDir.length)).w(20).h(20).rounded(4);
	return svg(PRODUCT_ASSET__HARD_DRIVE_SVG).size(14).text_color(t.muted);
}
function providerIcon(record, t, litellmEnabled) {
	return div().relative().size(24).flex_none().flex().items_center().justify_center().rounded(6).bg(t.raised).child(providerLogoIcon(record, t)).when(Boolean(record) && litellmEnabled, (el) => el.child(div().absolute().right(-3).bottom(-3).size(13).rounded_full().bg(t.surface).border_2().border_color(t.surface).flex().items_center().justify_center().tooltip("LiteLLM enabled").child(image(PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_PNG).w(9).h(9).rounded_full())));
}

// src/composables/agent-launch/model-selection.ts
function selectModelAndEffort(values, spec, providerId, model, effort) {
	if (!model) {
		values.model = null;
		values.effort = null;
		return;
	}
	values.model = model.id;
	const efforts = model.efforts;
	const modelDefaultEffort = efforts.includes(model.fallbackEffort) ? model.fallbackEffort : efforts[0];
	const kept = [effort, values.effort].find((level) => efforts.includes(level));
	values.effort = kept !== void 0 ? kept : modelDefaultEffort;
	if (values.fast && !isFastModeAvailable(spec, providerId, model)) values.fast = false;
}

// src/services/agent-launch/output-style.ts
const styleDir = () => `${home()}/.claude/output-styles`;
const isValidOutputStyleName = (name) => /^[\w-]+$/.test(name);
const styleTemplate = (name) => `---\nname: ${name}\ndescription: Describe this output style\n---\n\nYou are an interactive CLI tool that helps users with software engineering tasks.\n`;
async function listCustomOutputStyles() {
	const { stdout } = await exec("ls", [styleDir()]).catch(() => ({ stdout: "" }));
	return stdout.split("\n").filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));
}
async function ensureOutputStyleFile(name) {
	const file = `${styleDir()}/${name}.md`;
	if (await readTextFile(file).catch(() => null) === null) {
		await exec("mkdir", ["-p", styleDir()]);
		await writeTextFile(file, styleTemplate(name), null);
	}
}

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

// src/services/agent-launch/option-json.ts
const errorMessage = (error) => String(error?.message ?? error);
function formatJson(text) {
	return JSON.stringify(JSON.parse(text), null, 2);
}
function validateJsonText(text) {
	try {
		JSON.parse(text);
		return { valid: true };
	} catch (error) {
		return {
			valid: false,
			error
		};
	}
}
function describeJsonError(error, text) {
	const message = errorMessage(error);
	const line = message.match(/\bline (\d+)\b/i);
	let number = line ? Number(line[1]) : 0;
	if (!number) {
		const position = message.match(/\bposition (\d+)\b/i);
		if (position) number = text.slice(0, Number(position[1])).split("\n").length;
	}
	return {
		message,
		line: number || 1
	};
}
function normalizeJson(text, defaultText) {
	try {
		return formatJson(text);
	} catch {
		return defaultText;
	}
}

// src/config/system-settings/agent-launch-policy.ts
const MODEL_CATALOG__TTL_MS = 6e5;
const AGENT_CLI__TIMEOUT_MS = 6e4;

// src/services/agent-launch/model-catalog.ts
const catalogEntry = (all, key) => all.catalog?.[key];
const currentCatalogModels = (cached) => cached?.schema === 4 ? cached.models : null;
const isFresh = (cached, cachedModels) => Boolean(cachedModels) && typeof cached?.checkedAt === "number" && Date.now() - cached.checkedAt < 6e5;
const modelListErrorMessage = (error) => `Could not list models: ${errorMessage(error)}`;
async function fetchAgentCLIVersion(command) {
	const { stdout } = await exec("zsh", ["-lic", `${command} --version`], { timeout: AGENT_CLI__TIMEOUT_MS });
	return stdout.trim().split("\n").pop().trim();
}
async function fetchAgentCLIModels(spec) {
	const first = spec.models.default ? [{
		id: "",
		label: spec.models.default,
		efforts: [],
		fallbackEffort: ""
	}] : [];
	try {
		const { stdout } = await exec("zsh", ["-lic", spec.models.shell], { timeout: AGENT_CLI__TIMEOUT_MS });
		return [...first, ...parseModels(spec.models.parser, stdout)];
	} catch (error) {
		if (first.length) return first;
		throw error;
	}
}
async function discoverModelCatalog(spec, defaultVersion, listModels) {
	const [version, models] = await Promise.all([fetchAgentCLIVersion(spec.command).catch(() => defaultVersion), listModels()]);
	if (!models.length) throw new Error("no models available");
	return {
		version,
		models
	};
}

// src/services/agent-launch/agent-configuration.ts
const parseSavedAgentSettings = (snapshot, agentKey) => {
	const all = JSON.parse(snapshot ?? "{}");
	return {
		all,
		saved: all[agentKey] ?? {}
	};
};
const gatewayEnabled = (text) => {
	try {
		return JSON.parse(text).enabled === true;
	} catch {
		return false;
	}
};
async function readConfigurationWriteBase(file, snapshot, agentKey) {
	const base = await readTextFile(file);
	const all = JSON.parse(base ?? "{}");
	if (!all || typeof all !== "object" || Array.isArray(all)) throw new Error("Invalid agent-config.json");
	const before = JSON.parse(snapshot ?? "{}");
	if (JSON.stringify(before[agentKey]) !== JSON.stringify(all[agentKey])) throw new Error("This agent changed on disk. Reopen its settings before saving again.");
	return {
		all,
		base
	};
}
const settingsFilePath = () => `${appHome()}/${AGENT_CONFIGURATION_FILE}`;
const gatewayFilePath = () => `${appHome()}/${MODEL_GATEWAY_FILE}`;
const readSavedSettingsText = () => readTextFile(settingsFilePath()).catch(() => null);
async function readGatewayEnabledFlag() {
	return gatewayEnabled(await readTextFile(gatewayFilePath()).catch(() => null));
}
async function readStoredAgentConfiguration() {
	return {
		snapshot: await readSavedSettingsText(),
		litellmEnabled: await readGatewayEnabledFlag()
	};
}
function parseLoadedAgentConfiguration(snapshot, agentKey) {
	const { all, saved } = parseSavedAgentSettings(snapshot, agentKey);
	const cached = catalogEntry(all, agentKey);
	return {
		snapshot,
		all,
		saved,
		cached,
		cachedModels: currentCatalogModels(cached)
	};
}
async function saveSettingsMutation(input) {
	let all = {};
	let base = input.snapshot;
	if (input.scoped) try {
		({all, base} = await readConfigurationWriteBase(settingsFilePath(), input.snapshot, input.agentKey));
	} catch (error) {
		return {
			saved: false,
			error: errorMessage(error)
		};
	}
	else try {
		all = JSON.parse(base ?? "{}");
	} catch {}
	input.mutate(all);
	const text = `${JSON.stringify(all, null, 2)}\n`;
	try {
		await writeTextFile(settingsFilePath(), text, base);
		return {
			saved: true,
			text
		};
	} catch (error) {
		return {
			saved: false,
			error: input.scoped ? errorMessage(error) : null
		};
	}
}
function mergeAgentFields(all, agentKey, fields) {
	all[agentKey] = {
		...all[agentKey],
		...fields
	};
}
function mergeLaunchPreset(all, agentKey, preset) {
	const current = all[agentKey];
	all[agentKey] = {
		...current,
		preset: {
			...current?.preset,
			...preset
		}
	};
}
function setCatalogEntry(all, agentKey, entry) {
	if (entry === null) {
		if (all.catalog) delete all.catalog[agentKey];
		return;
	}
	all.catalog = {
		...all.catalog,
		[agentKey]: entry
	};
}
async function readProviderRecords() {
	const text = await readTextFile(`${appHome()}/${PROVIDER_FILE}`).catch(() => null);
	return parseProviderFile(text).providers ?? {};
}
async function rememberSelectedProviderModel(providerId, agentKey, model) {
	const file = `${appHome()}/${PROVIDER_FILE}`;
	const text = await readTextFile(file).catch(() => null);
	const parsed = parseProviderFile(text);
	const record = parsed.providers?.[providerId];
	if (!record) return;
	record.selectedModel = {
		...record.selectedModel ?? {},
		[agentKey]: model
	};
	try {
		await writeProviderFile({
			appHome,
			exec,
			writeTextFile
		}, serializeProviderFile(parsed.providers), text);
	} catch {}
}
async function rememberModelVariant(model, effort) {
	const file = `${home()}/.local/state/opencode/model.json`;
	try {
		const current = await readTextFile(file).catch(() => null);
		const all = current ? JSON.parse(current) : {};
		const variant = all.variant && typeof all.variant === "object" ? all.variant : {};
		if (effort) variant[model] = effort;
		else delete variant[model];
		all.variant = variant;
		await writeTextFile(file, `${JSON.stringify(all, null, 2)}\n`, current);
	} catch {}
}
const providerFilePath = () => `${appHome()}/${PROVIDER_FILE}`;
async function resolveLaunchProvider(providerId) {
	const file = providerFilePath();
	const record = (parseProviderFile(await readTextFile(file).catch(() => null)).providers ?? {})[providerId];
	if (!record || "error" in validateHost(record.host)) return null;
	return {
		provider: {
			...record,
			id: providerId,
			configPath: file
		},
		record
	};
}
function applySettingsSaveOutcome(owner, outcome) {
	if (outcome.saved) {
		owner.snapshot = outcome.text;
		owner.settingsSaveError = null;
	} else if (outcome.error !== null) owner.settingsSaveError = outcome.error;
}
function enqueueSettingsWrite(owner, mutate) {
	owner.saving = (owner.saving ?? Promise.resolve()).then(async () => {
		applySettingsSaveOutcome(owner, await saveSettingsMutation({
			scoped: Boolean(owner.settingsContext),
			snapshot: owner.snapshot,
			agentKey: owner.key,
			mutate
		}));
	});
}

// src/services/agent-launch/option-expansions.ts
async function codexMcpOff() {
	try {
		return [...(await readTextFile(`${home()}/.codex/config.toml`)).matchAll(/^\[mcp_servers\.("[^"]+"|[\w-]+)\]\s*$/gm)].flatMap((m) => ["-c", `mcp_servers.${m[1]}.enabled=false`]);
	} catch {
		return [];
	}
}
const EXPANSIONS = { codexMcp: codexMcpOff };
async function resolveSelectedExpansions(options, values) {
	const expansions = {};
	for (const [id, option] of Object.entries(options)) for (const item of option.items ?? []) if (item.expand && (values[id] ?? []).includes(item.id)) expansions[item.expand] = await EXPANSIONS[item.expand]();
	return expansions;
}

// src/services/agent-settings/litellm.ts
const LITELLM_MODES = ["remote", "quickstart"];
const SETTINGS_FILE = "model-gateway.json";
const CONNECTION_ERROR = "Could not connect to LiteLLM. Check the host and network.";
const RETIRED_LOCAL_MESSAGE = "LiteLLM managed mode was retired and is now off. Choose Quickstart or Existing, then turn LiteLLM on again.";
const QUICKSTART_MISSING = "Start the LiteLLM quickstart on this Mac first.";
function settingsPath() {
	return `${appHome()}/${SETTINGS_FILE}`;
}
function remoteRoot(host) {
	if (typeof host !== "string") throw new Error("Enter a valid LiteLLM API host.");
	let parsed;
	try {
		parsed = new URL(host.trim().replace(/\/+$/, ""));
	} catch {
		throw new Error("Enter a valid LiteLLM API host.");
	}
	const local = [
		"localhost",
		"127.0.0.1",
		"[::1]"
	].includes(parsed.hostname);
	if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password || parsed.search || parsed.hash) throw new Error("Enter a valid LiteLLM API host, such as https://litellm.example.com.");
	if (parsed.protocol !== "https:" && !local) throw new Error("Existing LiteLLM hosts must use HTTPS.");
	let path = parsed.pathname.replace(/\/+$/, "");
	if (path.endsWith("/v1")) path = path.slice(0, -3);
	return `${parsed.protocol}//${parsed.host}${path}`;
}
function errorOf(error, fallback) {
	return error instanceof Error ? error.message : fallback;
}
function parseSettings(text) {
	if (text === null) return {
		enabled: false,
		mode: "quickstart"
	};
	let value;
	try {
		value = JSON.parse(text);
	} catch {
		throw new Error("LiteLLM settings are invalid.");
	}
	if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("LiteLLM settings are invalid.");
	const saved = value;
	const retiredLocal = saved.mode === "local";
	const mode = saved.mode === "remote" ? "remote" : "quickstart";
	return {
		enabled: !retiredLocal && saved.enabled === true,
		mode,
		retiredLocal,
		host: typeof saved.host === "string" ? saved.host : void 0,
		apiKey: typeof saved.apiKey === "string" ? saved.apiKey : void 0
	};
}
async function readSettings() {
	return parseSettings(await readTextFile(settingsPath()));
}
async function withPrivateDirectory(prefix, work) {
	const made = await exec("mktemp", ["-d", `${appHome()}/${prefix}.XXXXXX`]);
	const dir = String(made.stdout ?? "").trim();
	if (made.code !== 0 || !dir) throw new Error("Could not prepare a private LiteLLM directory.");
	try {
		if ((await exec("chmod", ["700", dir])).code !== 0) throw new Error("Could not prepare a private LiteLLM directory.");
		return await work(dir);
	} finally {
		await exec("rm", ["-rf", dir]).catch(() => void 0);
	}
}
async function writePrivateFile(path, text) {
	await withPrivateDirectory(".litellm-write", async (dir) => {
		const staged = `${dir}/value`;
		await writeTextFile(staged, text, null);
		if ((await exec("chmod", ["600", staged])).code !== 0) throw new Error("Could not protect the LiteLLM settings.");
		if ((await exec("mv", [staged, path])).code !== 0) throw new Error("Could not save LiteLLM settings.");
	});
}
async function writeSettings(settings) {
	const saved = settings.mode === "remote" ? {
		enabled: settings.enabled,
		mode: "remote",
		host: settings.host,
		apiKey: settings.apiKey
	} : {
		enabled: settings.enabled,
		mode: "quickstart"
	};
	await writePrivateFile(settingsPath(), `${JSON.stringify(saved)}\n`);
}
function parseModelList(text, key) {
	let payload;
	try {
		payload = JSON.parse(text);
	} catch {
		return null;
	}
	if (typeof payload !== "object" || payload === null) return null;
	const data = payload.data;
	if (!Array.isArray(data)) return null;
	const models = [...new Set(data.map((item) => typeof item === "object" && item !== null ? item.id : void 0).filter((id) => typeof id === "string"))].sort();
	return models.some((model) => model.includes(key)) ? null : models;
}
async function fetchModels(root, key, viaQuickstart) {
	return withPrivateDirectory(".litellm-check", async (dir) => {
		const headerPath = `${dir}/authorization`;
		await writeTextFile(headerPath, `Authorization: Bearer ${key}\n`, null);
		if ((await exec("chmod", ["600", headerPath])).code !== 0) return {
			healthy: false,
			models: [],
			error: CONNECTION_ERROR
		};
		const args = [
			"-q",
			"--silent",
			"--max-time",
			String(AGENT_SETTINGS__LITELLM_GATEWAY_TIMEOUT_MS / 1e3),
			"--max-redirs",
			"0",
			"--proto",
			"=http,https",
			"--header",
			`@${headerPath}`,
			"--write-out",
			"\n%{http_code}",
			...viaQuickstart ? ["--noproxy", "*"] : [],
			`${root}/v1/models`
		];
		const result = await exec("curl", args).catch(() => null);
		if (!result || result.code !== 0) return {
			healthy: false,
			models: [],
			error: CONNECTION_ERROR
		};
		const split = result.stdout.lastIndexOf("\n");
		const body = result.stdout.slice(0, split);
		const status = Number(result.stdout.slice(split + 1));
		if (!(status >= 200 && status < 300)) return {
			healthy: false,
			models: [],
			error: `LiteLLM returned HTTP ${status}. Check the host and API key.`
		};
		const models = parseModelList(body, key);
		if (!models) return {
			healthy: false,
			models: [],
			error: "LiteLLM returned an invalid model list."
		};
		return {
			healthy: true,
			models
		};
	});
}
async function quickstartStatus() {
	const found = await exec("sh", ["-c", "command -v litellm-gateway || echo \"$HOME/.local/bin/litellm-gateway\""]).catch(() => null);
	const cli = String(found?.stdout ?? "").trim();
	if (!cli || (await exec("test", ["-x", cli]).catch(() => ({ code: 1 }))).code !== 0) return {
		installed: false,
		usable: false,
		running: false
	};
	const result = await exec(cli, ["status"], { timeout: 5e3 }).catch(() => null);
	if (!result) return {
		cli,
		installed: true,
		running: false,
		usable: false
	};
	const output = `${result.stdout || result.stderr}`;
	const running = result.code === 0 && output.includes("LiteLLM is running");
	const version = output.split("\n").find((line) => line.trim().startsWith("Version:"))?.split(":").slice(1).join(":").trim();
	const admin = /Admin UI:?\s+https?:\/\/[^:\s/]+:(\d+)/.exec(output);
	return {
		cli,
		installed: true,
		running,
		version,
		usable: running,
		port: admin ? Number(admin[1]) : null
	};
}
function quickstartSettings(text) {
	const values = {};
	for (const line of text.split("\n")) {
		const found = /^(LITELLM_MASTER_KEY|LITELLM_PORT)=(.*)$/.exec(line.trim());
		if (found) values[found[1]] = found[2].trim();
	}
	const apiKey = values.LITELLM_MASTER_KEY ?? "";
	const port = values.LITELLM_PORT || "4000";
	if (!apiKey || !/^[0-9]+$/.test(port)) return null;
	return {
		host: `http://127.0.0.1:${port}`,
		apiKey,
		port
	};
}
async function quickstartRemote() {
	const status = await quickstartStatus();
	if (!status.running || !status.cli) return null;
	const folder = (await readTextFile(status.cli).catch(() => null))?.match(/^export LITELLM_DIR='([^']+)'/m)?.[1];
	if (!folder) return null;
	const env = `${folder}/.env`;
	if ((await exec("test", ["-f", env]).catch(() => ({ code: 1 }))).code !== 0) return null;
	const settings = quickstartSettings(await readTextFile(env).catch(() => null) ?? "");
	if (!settings || status.port !== Number(settings.port)) return null;
	return {
		host: settings.host,
		apiKey: settings.apiKey,
		env
	};
}
async function resolveRemote(config) {
	if (config.mode !== "quickstart") return {
		host: config.host ?? "",
		apiKey: config.apiKey ?? ""
	};
	const source = await quickstartRemote();
	if (!source) throw new Error(QUICKSTART_MISSING);
	return source;
}
async function checkRemote(resolved, viaQuickstart) {
	if (!resolved.apiKey) return {
		healthy: false,
		models: [],
		error: "Enter a LiteLLM API key."
	};
	let root;
	try {
		root = remoteRoot(resolved.host);
	} catch {
		return {
			healthy: false,
			models: [],
			error: CONNECTION_ERROR
		};
	}
	return fetchModels(root, resolved.apiKey, viaQuickstart);
}
function statusOf(config, resolved, remote, quickstart) {
	return {
		enabled: config.enabled,
		mode: config.mode,
		host: resolved.host ?? config.host ?? "",
		hasApiKey: Boolean(resolved.apiKey),
		remote,
		quickstart
	};
}
async function readLiteLLMGatewayStatus() {
	const config = await readSettings();
	const status = await gatewayStatus(config);
	return config.retiredLocal ? {
		...status,
		error: RETIRED_LOCAL_MESSAGE
	} : status;
}
async function gatewayStatus(config) {
	const quickstart = await quickstartStatus();
	try {
		const resolved = await resolveRemote(config);
		return statusOf(config, resolved, await checkRemote(resolved, config.mode === "quickstart"), quickstart);
	} catch (error) {
		return statusOf(config, {}, {
			healthy: false,
			models: [],
			error: errorOf(error, CONNECTION_ERROR)
		}, quickstart);
	}
}
async function setLiteLLMGatewayMode(mode) {
	const config = await readSettings();
	if (config.enabled && config.mode !== mode) throw new Error("Turn LiteLLM off before changing its connection mode.");
	await writeSettings({
		...config,
		mode
	});
}
async function toggleLiteLLMGateway(enable) {
	const config = await readSettings();
	if (enable) {
		const remote = await checkRemote(await resolveRemote(config), config.mode === "quickstart");
		if (!remote.healthy) throw new Error(remote.error ?? CONNECTION_ERROR);
		if (!remote.models?.length) throw new Error("The LiteLLM server advertises no models; add one before enabling it.");
	}
	const next = {
		...config,
		enabled: enable
	};
	await writeSettings(next);
	return {
		enabled: next.enabled,
		mode: next.mode
	};
}
async function saveRemoteLiteLLMSettings(host, apiKey) {
	const previous = await readSettings();
	const root = remoteRoot(host);
	const key = apiKey || (previous.apiKey && previous.host === root ? previous.apiKey : "");
	if (!key) throw new Error("Enter a LiteLLM API key.");
	if (/[\r\n]/.test(key)) throw new Error("The LiteLLM API key contains an invalid line break.");
	const candidate = {
		enabled: previous.enabled,
		mode: "remote",
		host: root,
		apiKey: key
	};
	const remote = await checkRemote(candidate, false);
	if (!remote.healthy) throw new Error(remote.error ?? "Could not connect to the existing LiteLLM server.");
	await writeSettings(candidate);
	return statusOf(candidate, candidate, remote, await quickstartStatus());
}
async function prepareLiteLLMRoute(kind) {
	const config = await readSettings();
	if (!config.enabled) return { direct: true };
	const resolved = await resolveRemote(config);
	const remote = await checkRemote(resolved, config.mode === "quickstart");
	if (!remote.healthy || !remote.models) throw new Error(remote.error ?? CONNECTION_ERROR);
	const root = remoteRoot(resolved.host);
	let configPath = resolved.env;
	if (!configPath) {
		const folder = `${appHome()}/litellm-gateway`;
		await exec("mkdir", ["-p", folder]);
		await exec("chmod", ["700", folder]);
		configPath = `${folder}/credentials.json`;
		await writePrivateFile(configPath, JSON.stringify({
			openai: {
				host: `${root}/v1`,
				apiKey: resolved.apiKey
			},
			claude: {
				host: root,
				apiKey: resolved.apiKey
			}
		}));
	}
	return {
		host: root + (kind === "claude" ? "" : "/v1"),
		configPath,
		id: kind === "claude" ? "claude" : "openai",
		models: remote.models
	};
}

// src/services/agent-launch/model-gateway.ts
async function prepareGatewayRoute(agentKey, model, record) {
	if (!record.models?.includes(model)) return { error: "Selected model is not in the saved provider catalog." };
	let prepared;
	try {
		prepared = await prepareLiteLLMRoute(agentKey);
	} catch (error) {
		return { error: error instanceof Error ? error.message : "LiteLLM is unavailable." };
	}
	if ("direct" in prepared) return { route: { direct: true } };
	if (!prepared.models.includes(model)) return { error: "Selected model is not available on the existing LiteLLM server." };
	const aliases = Object.fromEntries(record.models.filter((id) => prepared.models.includes(id)).map((id) => [id, id]));
	return { route: {
		host: prepared.host,
		configPath: prepared.configPath,
		id: prepared.id,
		model,
		aliases
	} };
}
function providerLaunchArgv(agentKey, provider, model, argv) {
	const info = provider.modelInfo?.[model];
	if (agentKey === "pi") {
		if (!supportsCodingModel(info)) return { error: "Pi needs a text model with tool support." };
		if (!piModelLimits(info)) return { error: "Pi needs a known context limit above 16,384 tokens and an output limit that fits it." };
		return { argv: launchPiArgv(argv, provider, model, `${appHome()}/${PI_PROVIDER_SCRIPT}`) };
	}
	if (agentKey === "claude") return { argv: launchClaudeArgv(argv, provider, model) };
	if (agentKey === "opencode") {
		if (!supportsCodingModel(info)) return { error: "OpenCode needs a text model with tool support." };
		return { argv: launchOpenCodeArgv(argv, provider, model) };
	}
	return { argv: launchArgv(argv, provider, model) };
}
function applyGatewayRoute(provider, record, route, model) {
	if (route.direct) return {
		provider,
		model
	};
	const aliases = route.aliases;
	return {
		provider: {
			...provider,
			host: route.host,
			configPath: route.configPath,
			id: route.id,
			models: Object.values(aliases),
			modelInfo: Object.fromEntries(Object.entries(aliases).map(([id, alias]) => [alias, record.modelInfo?.[id] ?? {}]))
		},
		model: route.model
	};
}
const LAUNCH_KEY_SERVICES = {
	appHome,
	exec,
	readTextFile,
	writeTextFile
};
async function withLaunchKeyFile(provider, preview) {
	if (provider.configPath.endsWith(".env")) return provider;
	if (preview) return {
		...provider,
		configPath: `${appHome()}/${LAUNCH_KEY_DIR}/preview.key`
	};
	return {
		...provider,
		configPath: await stageLaunchKey(LAUNCH_KEY_SERVICES, provider)
	};
}
async function buildLaunchCommand(input) {
	const { agentKey, spec, values, baseArgv, providerId, preview } = input;
	const expansions = await resolveSelectedExpansions(spec.options, values);
	if (!spec.options.provider || providerId === "none") return { argv: buildArgv(spec, baseArgv, values, { expansions }) };
	const launch = await resolveLaunchProvider(providerId);
	if (!launch) return {
		error: "Model provider is no longer set up.",
		providerMissing: true
	};
	let provider = launch.provider;
	let model = values.model;
	if (!preview) {
		const prepared = await prepareGatewayRoute(agentKey, model, launch.record);
		if (prepared.error) return { error: prepared.error };
		({provider, model} = applyGatewayRoute(provider, launch.record, prepared.route, model));
	}
	const argv = buildArgv(spec, baseArgv, values, {
		expansions,
		skip: ["model", "effort"]
	});
	const launchProvider = await withLaunchKeyFile(provider, preview);
	const result = providerLaunchArgv(agentKey, launchProvider, model, argv);
	if (result.error && !preview && launchProvider.configPath !== provider.configPath) await exec("rm", [
		"-f",
		"--",
		launchProvider.configPath
	]).catch(() => {});
	return result;
}

// src/declarative-ui/definitions/agent-launch/theme-tokens.ts
const dangerColor = () => settings()?.dark ? AGENT_LAUNCH_OPTIONS__DANGER_COLOR_DARK : AGENT_LAUNCH_OPTIONS__DANGER_COLOR_LIGHT;
const themeTokens = () => new Proxy(theme(), { get: (tokens, key) => themeColor(tokens[key]) });

// src/declarative-ui/definitions/agent-launch/option-editor.ts
function jsonValidationBadge(editor, danger, t) {
	if (editor.error) return {
		text: `Invalid JSON · line ${editor.error.line}`,
		color: danger,
		bg: "#ef444414",
		border: "#ef444440"
	};
	if (editor.dirty) return {
		text: "Unsaved changes",
		color: t.working,
		bg: "#eab30814",
		border: "#eab30840"
	};
	return {
		text: "Valid JSON",
		color: t.done,
		bg: "#10b98114",
		border: "#10b98138"
	};
}
function optionEditorInput(editor, t, json, mono, danger) {
	return v_flex().mx(6).rounded(8).border_1().border_color(editor.error ? danger : t.border).bg(t.raised).child((json ? div().px(8).py(6).font_family(mono) : div().px(8).py(6)).child((json ? Textarea.new(editor.input).w_full().font_family(mono) : Textarea.new(editor.input).w_full()).text_size(json ? 11 : 12).text_color(t.foreground).bg("#00000000")));
}
function saveOptionEditorButton(menu, id, t) {
	return IconButton(`${menu.settingsContext ? AGENT_SETTINGS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX : AGENT_LAUNCH_OPTIONS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX}${id}`, "Save", svg(PRODUCT_ASSET__SAVE_SVG).size(14), {
		t,
		size: 22,
		radius: 5,
		color: t.accent_foreground,
		bg: t.accent,
		tooltip: "Save",
		hover: false,
		onActivate: (_e, cx) => menu.saveOptionEditor(id, cx)
	});
}
function optionEditorElements(owner, id, t) {
	const option = owner.spec.options[id];
	const editor = owner.editors[id];
	const json = option.language === "json";
	const mono = settings()?.font_family ?? "JetBrains Mono";
	const danger = dangerColor();
	const badge = jsonValidationBadge(editor, danger, t);
	return [h_flex().mx(6).mt(2).gap(8).items_center().child(div().text_size(12).font_medium().text_color(t.foreground).child(option.label)).child(div().flex_1()).when(json, (el) => el.child(h_flex().items_center().justify_center().px(8).h(22).rounded(6).border_1().border_color(badge.border).bg(badge.bg).text_size(10).text_color(badge.color).child(badge.text))).when(!json, (el) => el.child(div().text_size(10).text_color(editor.dirty ? t.working : t.done).child(editor.dirty ? "Unsaved changes" : "Saved")).child(div().text_size(10).text_color(t.muted).child(`${editor.input.value().length} chars`))).child(saveOptionEditorButton(owner, id, t)), optionEditorInput(editor, t, json, mono, danger)];
}

// src/composables/agent-launch/configuration-loading.ts
async function loadAgentConfiguration(steps, cx) {
	try {
		const stored = await steps.read();
		steps.store(stored);
		cx.notify();
		const loaded = steps.parse(stored.snapshot);
		await steps.applySaved(loaded.saved, cx);
		steps.markLoaded();
		if (loaded.cachedModels?.length) steps.applyCachedModels(loaded.cachedModels, loaded.saved, cx);
		if (isFresh(loaded.cached, loaded.cachedModels)) return;
		await steps.checkCatalog(cx, loaded);
	} catch (error) {
		steps.reportError(error);
		cx.notify();
	}
}

// src/declarative-ui/definitions/agent-launch/agent-config-view.ts
function gridColumn(element, span, minWidth = 0) {
	return element.flex_basis(0).flex_grow(span).flex_shrink(1).min_w(minWidth);
}
const launchSpace = (p) => spaces().find((candidate) => candidate.id === p.space) ?? spaces().find((candidate) => candidate.active);
function resetDefaultsButton(settingsContext, t, onReset) {
	return h_flex().id(settingsContext ? AGENT_SETTINGS__RESET_LAUNCH_DEFAULTS_BUTTON_ID : AGENT_LAUNCH_OPTIONS__RESET_LAUNCH_DEFAULTS_BUTTON_ID).h(24).px(6).gap(6).items_center().rounded(6).cursor_pointer().hover((s) => s.bg(t.hover)).on_click(onReset).child(div().text_size(10).text_color(t.muted).child("Reset defaults")).child(svg(PRODUCT_ASSET__ROTATE_CCW_AGENT_FLYOUT_SVG).size(14).text_color(t.muted));
}
var AgentConfigCore = class {
	context() {
		return this.settingsContext ?? props() ?? {};
	}
	close() {
		this.closed = true;
	}
	init(_props, cx) {
		this.closed = false;
		this.key = this.context().key ?? "claude";
		this.spec = SPECS[this.key];
		this.values = {
			...defaultValues(this.spec),
			model: null,
			effort: null
		};
		this.models = null;
		this.error = "";
		this.hidden = /* @__PURE__ */ new Set();
		this.modelGroup = this.groupOption()?.group ?? null;
		this.groupOpen = false;
		this.showHidden = false;
		this.collapsedAdvanced = true;
		this.snapshot = null;
		this.open = null;
		this.providers = {};
		this.providerId = "none";
		this.cliModel = null;
		this.fast = false;
		this.hotTip = null;
		this.styles = BUILTIN_STYLES;
		this.naming = false;
		this.nameFocused = false;
		this.nameError = false;
		this.setupStyleInput();
		this.setupEditors();
		if (checking()) return;
		cx.spawn((taskCx) => this.loadSavedConfiguration(taskCx));
	}
	setupStyleInput() {
		this.styleInput = InputState.new({ placeholder: "style name" });
		this.styleInput.on("submit", (_e, eventCx) => this.createOutputStyle(eventCx));
		this.styleInput.on("change", (_e, eventCx) => {
			this.nameError = false;
			eventCx.notify();
		});
		this.styleInput.on("focus", () => {
			this.nameFocused = true;
		});
		this.styleInput.on("blur", (_e, eventCx) => {
			if (this.nameFocused) this.cancelOutputStyleCreation(eventCx);
		});
	}
	setupEditors() {
		this.editors = {};
		for (const [id, option] of Object.entries(this.spec.options)) {
			if (option.type !== "editor") continue;
			const editor = {
				input: TextareaState.new({
					value: option.default ?? "",
					rows: 3
				}),
				dirty: false,
				error: null
			};
			if (option.language === "json") editor.input.set_soft_wrap(false);
			editor.input.on("change", (_e, eventCx) => {
				editor.dirty = editor.input.value() !== this.values[id];
				eventCx.notify();
			});
			this.editors[id] = editor;
		}
	}
	async loadSavedConfiguration(cx) {
		await loadAgentConfiguration(this.configurationLoadSteps(), cx);
	}
	configurationLoadSteps() {
		return {
			read: readStoredAgentConfiguration,
			store: (stored) => {
				this.snapshot = stored.snapshot;
				this.litellmEnabled = stored.litellmEnabled;
			},
			parse: (snapshot) => parseLoadedAgentConfiguration(snapshot, this.key),
			applySaved: (saved, cx) => this.applySavedConfiguration(saved, cx),
			markLoaded: () => {
				if (this.settingsContext) this.settingsLoaded = true;
			},
			applyCachedModels: (models, saved, cx) => this.applyCachedModelCatalog(models, saved, cx),
			checkCatalog: (cx, loaded) => this.checkCatalog(cx, loaded.saved, loaded.cached, loaded.cachedModels),
			reportError: (error) => {
				if (!this.models?.length) this.error = modelListErrorMessage(error);
			}
		};
	}
	async applySavedConfiguration(saved, cx) {
		this.values = {
			...this.values,
			...readValues(this.spec, saved)
		};
		this.collapsedAdvanced = saved.advancedArgumentsCollapsed !== false;
		for (const [id, editor] of Object.entries(this.editors)) {
			if (this.spec.options[id].language === "json") this.values[id] = normalizeJson(this.values[id], this.spec.options[id].default);
			editor.input.set_value(this.values[id]);
		}
		if (this.hasSource("claudeOutputStyles")) this.loadOutputStyles(cx);
		this.hidden = new Set(saved.hidden ?? []);
		if (this.spec.options.provider) await this.loadProviders();
		if (this.groupOption()) this.modelGroup = readGroup(this.groupOption(), saved);
	}
	applyCachedModelCatalog(cachedModels, saved, cx) {
		this.models = cachedModels;
		this.restoreSavedModelSelection(saved);
		cx.notify();
		this.launchIfAsked(cx);
	}
	restoreSavedModelSelection(saved) {
		if (!this.models?.length) return;
		this.choose(pickModel(this.models, saved.model), saved.effort);
	}
	launchIfAsked(cx) {
		if (this.context().launchNow && this.current() && !this.launched) {
			this.launched = true;
			this.launch(cx);
		}
	}
	async checkCatalog(cx, saved, cached, cachedModels) {
		const { version, models } = await discoverModelCatalog(this.spec, cached?.version ?? null, () => this.listModels());
		if (JSON.stringify(models) !== JSON.stringify(cachedModels ?? [])) {
			this.models = models;
			const keep = models.find((m) => m.id === this.model);
			if (keep) this.choose(keep, this.effort);
			else this.restoreSavedModelSelection(saved);
			cx.notify();
		}
		this.launchIfAsked(cx);
		this.persistModelCatalog(version, models);
	}
	get model() {
		return this.values.model;
	}
	set model(id) {
		this.values.model = id;
	}
	get effort() {
		return this.values.effort;
	}
	set effort(level) {
		this.values.effort = level;
	}
	groupOption() {
		const model = this.spec.options.model;
		return this.providerId === "none" && model?.groups ? model : null;
	}
	hasSource(source) {
		return Object.values(this.spec.options).some((option) => option.source === source);
	}
	fastAvailable(model = this.current()) {
		return isFastModeAvailable(this.spec, this.providerId, model);
	}
	choose(model, effort) {
		selectModelAndEffort(this.values, this.spec, this.providerId, model, effort);
	}
	current() {
		return getSelectedModel(this.activeModels(), this.model);
	}
	async listModels() {
		return fetchAgentCLIModels(this.spec);
	}
	async loadProviders() {
		this.providers = await readProviderRecords();
		this.providerId = reconcileProviderId(this.providers, this.providerId);
		return this.providers;
	}
	activeModels() {
		return getAvailableModelsForSource(this.spec, this.key, this.providerId, this.models, this.providers?.[this.providerId]);
	}
	setProvider(id, cx) {
		this.open = null;
		if (id === this.providerId) return cx.notify();
		if (this.providerId === "none") this.cliModel = this.model;
		this.providerId = id;
		const list = this.activeModels() ?? [];
		const wanted = id === "none" ? this.cliModel : this.providers[id]?.selectedModel?.[this.key];
		this.choose(pickModel(list, wanted) ?? null);
		this.persistModelSelectionAndVisibility();
		cx.notify();
	}
	rememberProviderModel() {
		const id = this.providerId;
		const key = this.key;
		const model = this.model;
		this.savingProvider = (this.savingProvider ?? Promise.resolve()).then(() => rememberSelectedProviderModel(id, key, model));
	}
	persistModelSelectionAndVisibility() {
		const key = this.key;
		const { model, effort } = this;
		const hidden = [...this.hidden];
		const viaProvider = Boolean(this.spec.options.provider) && this.providerId !== "none";
		enqueueSettingsWrite(this, (all) => mergeAgentFields(all, key, {
			hidden,
			...viaProvider ? {} : {
				model,
				effort
			}
		}));
		if (viaProvider) this.rememberProviderModel();
	}
	toggleAdvancedArguments(cx) {
		this.collapsedAdvanced = !this.collapsedAdvanced;
		const collapsed = this.collapsedAdvanced;
		enqueueSettingsWrite(this, (all) => mergeAgentFields(all, this.key, { advancedArgumentsCollapsed: collapsed }));
		cx.notify();
	}
	persistModelGroupSelection() {
		const key = this.key;
		const group = this.modelGroup;
		enqueueSettingsWrite(this, (all) => mergeAgentFields(all, key, { group }));
	}
	persistLaunchPreset(patch = {}) {
		const preset = {
			...presetOf(this.spec, this.values),
			...patch
		};
		enqueueSettingsWrite(this, (all) => mergeLaunchPreset(all, this.key, preset));
	}
	setLaunchOptionValue(id, value, cx) {
		this.values[id] = value;
		this.open = null;
		this.persistLaunchPreset();
		cx.notify();
	}
	toggleCheckboxOption(id, item, cx) {
		const on = new Set(this.values[id]);
		if (on.has(item)) on.delete(item);
		else on.add(item);
		this.values[id] = [...on];
		this.persistLaunchPreset();
		cx.notify();
	}
	setAllCheckboxOptions(id, all, cx) {
		this.values[id] = all ? this.spec.options[id].items.map((item) => item.id) : [];
		this.persistLaunchPreset();
		cx.notify();
	}
	saveOptionEditor(id, cx) {
		const option = this.spec.options[id];
		const editor = this.editors[id];
		const raw = editor.input.value();
		try {
			const text = option.language === "json" ? formatJson(raw) : raw;
			if (text !== raw) editor.input.set_value(text);
			this.values[id] = text;
			editor.dirty = false;
			editor.error = null;
			this.persistLaunchPreset();
		} catch (error) {
			editor.error = describeJsonError(error, raw);
		}
		cx.notify();
	}
	resetLaunchDefaults(cx) {
		const fresh = defaultValues(this.spec);
		this.open = null;
		for (const id of Object.keys(fresh)) {
			this.values[id] = fresh[id];
			const editor = this.editors[id];
			if (editor) {
				editor.input.set_value(fresh[id]);
				editor.dirty = false;
				editor.error = null;
			}
		}
		this.persistLaunchPreset();
		cx.notify();
	}
	loadOutputStyles(cx) {
		cx.spawn(async (taskCx) => {
			const custom = await listCustomOutputStyles();
			if (this.closed) return;
			this.styles = [...BUILTIN_STYLES, ...custom.filter((n) => !BUILTIN_STYLES.includes(n))];
			taskCx.notify();
		});
	}
	openOutputStyleFile(name) {
		run(HERDR__COMMAND_ID.tabNew, {
			mod: MOD__FILES_ID,
			props: { file: `${styleDir()}/${name}.md` }
		});
	}
	selectOptionChoice(id, name, cx) {
		if (name !== "+ New style…") return this.setLaunchOptionValue(id, name, cx);
		this.open = null;
		this.naming = true;
		this.nameFocused = false;
		this.nameError = false;
		cx.timer.after(30, () => this.styleInput.focus());
		cx.notify();
	}
	cancelOutputStyleCreation(cx) {
		if (!this.naming) return;
		this.naming = false;
		this.nameFocused = false;
		this.nameError = false;
		this.styleInput.set_value("");
		cx.notify();
	}
	createOutputStyle(cx) {
		const name = this.styleInput.value().trim();
		if (!name) return this.cancelOutputStyleCreation(cx);
		if (!isValidOutputStyleName(name)) {
			this.nameError = true;
			cx.notify();
			return;
		}
		this.naming = false;
		this.nameFocused = false;
		this.styleInput.set_value("");
		const id = Object.keys(this.spec.options).find((key) => this.spec.options[key].source === "claudeOutputStyles");
		cx.spawn(async (taskCx) => {
			await ensureOutputStyleFile(name);
			this.values[String(id)] = name;
			this.persistLaunchPreset();
			this.loadOutputStyles(taskCx);
			this.openOutputStyleFile(name);
		});
		cx.notify();
	}
	persistModelCatalog(version, models) {
		const key = this.key;
		enqueueSettingsWrite(this, (all) => setCatalogEntry(all, key, {
			schema: 4,
			version,
			checkedAt: Date.now(),
			models
		}));
	}
	refresh(cx) {
		if (this.refreshing) return;
		this.refreshing = true;
		this.error = "";
		if (this.settingsContext) this.previewKey = null;
		const key = this.key;
		enqueueSettingsWrite(this, (all) => setCatalogEntry(all, key, null));
		cx.notify();
		cx.spawn(async (taskCx) => {
			try {
				const { version, models } = await discoverModelCatalog(this.spec, null, () => this.listModels());
				this.models = models;
				const pick = pickModel(models, this.model);
				this.choose(pick, this.effort);
				this.persistModelCatalog(version, models);
			} catch (e) {
				this.error = modelListErrorMessage(e);
			}
			this.refreshing = false;
			taskCx.notify();
		});
	}
	toggleModelVisibility(id) {
		if (this.hidden.has(id)) this.hidden.delete(id);
		else this.hidden.add(id);
		this.persistModelSelectionAndVisibility();
	}
	async buildAgentLaunchCommand(p, { preview = false } = {}) {
		const providerId = this.providerId;
		const values = { ...this.values };
		if (this.readAndValidateOptionEditors(values, preview)) return { blocked: true };
		const { providerMissing, ...launch } = await buildLaunchCommand({
			agentKey: this.key,
			spec: this.spec,
			values,
			baseArgv: p.argv,
			providerId,
			preview
		});
		if (providerMissing && !preview) {
			this.providerId = "none";
			this.open = null;
		}
		return launch;
	}
	readAndValidateOptionEditors(values, preview = false) {
		for (const [id, editor] of Object.entries(this.editors)) {
			values[id] = editor.input.value();
			if (this.spec.options[id].language === "json" && values[id].trim()) {
				const validation = validateJsonText(values[id]);
				if (!validation.valid) {
					if (!preview) {
						editor.error = describeJsonError(validation.error, values[id]);
						editor.dirty = values[id] !== this.values[id];
					}
					return true;
				}
			}
		}
		return false;
	}
	failLaunch(message, cx) {
		if (message) this.error = message;
		this.launching = false;
		cx?.notify();
	}
	async launch(cx) {
		const p = this.context();
		if (!this.current() || this.launching) return;
		this.launching = true;
		const space = launchSpace(p);
		if (this.settingsContext && (!space || space.machine)) {
			this.failLaunch(null, cx);
			return;
		}
		const manager = await readManagerSettings();
		const disabledMessage = agentDisabledMessage({
			key: p.key,
			name: p.name ?? p.key,
			remote: Boolean(space?.machine),
			disabled: manager.disabled
		});
		if (disabledMessage) {
			this.failLaunch(disabledMessage, cx);
			return;
		}
		const built = await this.buildAgentLaunchCommand(p);
		if (!built.argv) {
			this.failLaunch(built.error, cx);
			return;
		}
		const argv = withHerdrEnvArgv(built.argv, manager.herdrEnv);
		await this.startTerminal(p, space, argv, cx);
	}
	async startTerminal(p, space, argv, cx) {
		this.persistModelSelectionAndVisibility();
		if (this.spec.wrap?.after === "opencodeVariant") await this.rememberVariant();
		openAgentTab(space, argv);
		if (this.settingsContext) {
			this.launching = false;
			run(HERDR__COMMAND_ID.layoutSelect, {
				stack: LAYOUT__MAIN_CONTENT_ID,
				child: LAYOUT__TERMINAL_PAGE_ID
			});
			cx?.notify();
		} else {
			setShared(MOD__AGENT_LAUNCH_OPTIONS_ID, null);
			setShared(`${MOD__NEW_TAB_MENU_ID}.bounds`, null);
			closeOverlay(p.overlay);
			closeOverlay(p.menu);
		}
	}
	async rememberVariant() {
		if (this.effort == null) return;
		await rememberModelVariant(this.model, this.effort);
	}
	groupSelect(t) {
		const option = this.groupOption();
		return h_flex().id(this.settingsContext ? AGENT_SETTINGS__MODEL_GROUP_SELECT_TRIGGER_ID : AGENT_LAUNCH_OPTIONS__MODEL_GROUP_SELECT_TRIGGER_ID).w(80).h(LIST_ITEM.height).px(8).gap(6).items_center().justify_between().rounded(LIST_ITEM.radius).border_1().border_color(this.groupOpen ? t.ring : t.input).bg(t.raised).cursor_pointer().on_click((_e, cx) => {
			this.groupOpen = !this.groupOpen;
			cx.notify();
		}).child(div().text_size(11).text_color(t.foreground).child(option.groups.find((g) => g.id === this.modelGroup)?.label ?? this.modelGroup)).child(div().text_size(10).text_color(t.muted).child("▾"));
	}
	shownModels() {
		if (!this.groupOption()) return this.activeModels() ?? [];
		return filterModelsByGroup(this.models ?? [], this.modelGroup);
	}
	withGroupFilter(el, t) {
		const option = this.groupOption();
		return el.child(h_flex().mx(6).mb(2).h(LIST_ITEM.height).px(4).gap(8).items_center().child(div().flex_1().text_size(11).text_color(t.muted).child("SHOW")).child(this.groupSelect(t))).when(this.groupOpen, (inner) => inner.child(v_flex().mx(6).mb(2).py(2).rounded(6).border_1().border_color(t.border).bg(t.popover).child(this.scrollArea(this.settingsContext ? AGENT_SETTINGS__MODEL_GROUP_LIST_ID : AGENT_LAUNCH_OPTIONS__MODEL_GROUP_LIST_ID, option.groups.map((g) => this.selectionListItem(`${this.settingsContext ? AGENT_SETTINGS__MODEL_GROUP_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_GROUP_ITEM_ID_PREFIX}${g.id}`, t, 4).on_click((_e, cx) => {
			this.modelGroup = g.id;
			this.groupOpen = false;
			this.persistModelGroupSelection();
			cx.notify();
		}).child(div().flex_1().text_size(12).text_color(t.foreground).child(g.label)).when(this.modelGroup === g.id, (row) => row.child(div().text_color(t.accent).child("✓"))))))));
	}
	modelListOptions(t) {
		return {
			models: this.shownModels(),
			selectedModel: this.model,
			effort: this.effort,
			hidden: this.hidden,
			showHidden: this.showHidden,
			hotTip: this.hotTip,
			refreshing: this.refreshing,
			isSettingsSurface: this.settingsContext !== void 0,
			theme: t,
			withGroupFilter: this.groupOption() ? (element) => this.withGroupFilter(element, t) : void 0,
			scrollArea: (id, rows, fixedHeight) => this.scrollArea(id, rows, fixedHeight),
			onHoverTip: (optionId, hovered, cx) => {
				if (hovered) this.hotTip = optionId;
				else if (this.hotTip === optionId) this.hotTip = null;
				cx.notify();
			},
			onSelect: (model, effort, cx) => {
				this.choose(model, effort);
				this.open = null;
				this.groupOpen = false;
				this.persistModelSelectionAndVisibility();
				cx.notify();
			},
			onToggleVisibility: (id, cx) => {
				this.toggleModelVisibility(id);
				cx.notify();
			},
			onToggleHidden: (cx) => {
				this.showHidden = !this.showHidden;
				cx.notify();
			},
			onRefresh: (cx) => this.refresh(cx)
		};
	}
	modelList(t) {
		return modelList(this.modelListOptions(t));
	}
	fastHoverCardIds() {
		return this.settingsContext ? {
			trigger: AGENT_SETTINGS__FAST_HOVER_CARD_TRIGGER_ID,
			popup: AGENT_SETTINGS__FAST_HOVER_CARD_POPUP_ID
		} : {
			trigger: AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_TRIGGER_ID,
			popup: AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_POPUP_ID
		};
	}
	tip(ids, optionId, label, trigger, full = false) {
		const lit = div().id(ids.trigger).when(full, (el) => el.w_full().flex_none()).on_hover((hovered, cx) => {
			if (hovered) this.hotTip = optionId;
			else if (this.hotTip === optionId) this.hotTip = null;
			cx.notify();
		}).child(trigger);
		return HoverCard.new(ids.popup).anchor("top_center").open_delay(150).close_delay(0).trigger(lit).content(this.hotTip === optionId ? hoverCardPopup(label) : div());
	}
	fieldLabelIcon(id, icon, label, t) {
		return this.tip(hoverCardIds("control", id, this.settingsContext !== void 0), id, label, div().size(18).flex_none().flex().items_center().justify_center().accessibility_label(label).child(svg(`${PRODUCT_ASSET_PREFIX__ASSETS}${icon}`).size(12).flex_none().text_color(t.foreground)));
	}
	agentIcon(t) {
		const p = this.context();
		const file = AGENT_LOGO_ICON_FILES[this.key];
		if (file) return svg(`${PRODUCT_ASSET_PREFIX__ASSETS}${file}`).size(18).text_color(t.foreground);
		const path = String(p.icon ?? "");
		if (path) return svg(path).size(18).text_color(t.foreground);
		return svg(PRODUCT_ASSET__BOT_SVG).size(18).text_color(t.muted);
	}
	providerRow(t, responsive = false) {
		const space = launchSpace(this.context());
		const enabled = !(!this.settingsContext && Boolean(space?.machine));
		const label = this.providerId === "none" ? this.spec.label : this.providers[this.providerId]?.name ?? "None";
		return v_flex().gap(2).when(!responsive, (el) => el.w(48)).when(responsive, (el) => el.w_full().min_w(0)).when(!enabled, (el) => el.opacity(.5)).role("group").accessibility_label(`Model source: ${label}`).child(this.fieldLabelIcon("source-head", "hard-drive.svg", `Model source: ${label}`, t)).child(this.selectionListContainer(this.modelSourceSelectionList(t, enabled), t));
	}
	modelSourceSelectionList(t, enabled) {
		const rows = [{
			id: "none",
			label: this.spec.label,
			icon: div().size(24).flex_none().flex().items_center().justify_center().rounded(6).bg(t.raised).child(this.agentIcon(t))
		}, ...Object.entries(this.providers ?? {}).map(([id, record]) => ({
			id,
			label: record?.name ?? id,
			icon: providerIcon(record, t, this.litellmEnabled)
		}))];
		return v_flex().gap(2).child(this.scrollArea(this.settingsContext ? AGENT_SETTINGS__MODEL_SOURCE_LIST_ID : AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_LIST_ID, rows.map((option) => this.tip(hoverCardIds("source", option.id, this.settingsContext !== void 0), `${this.settingsContext ? AGENT_SETTINGS__MODEL_SOURCE_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_ITEM_ID_PREFIX}${option.id}`, option.label, this.selectionListItem(`${this.settingsContext ? AGENT_SETTINGS__MODEL_SOURCE_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_ITEM_ID_PREFIX}${option.id}`, t, 0).w_full().pl(8).pr(2).gap(4).justify_start().accessibility_label(option.label).when(!enabled, (el) => el.opacity(.5)).when(enabled, (el) => el.on_click((_e, cx) => this.setProvider(option.id, cx))).child(option.icon).child(div().flex_1()).child(selectionMark(this.providerId === option.id, t)), true)), true));
	}
	sectionHeading(title, t, first = false) {
		const advanced = title === "HARNESS CLI ADVANCED ARGUMENTS";
		return h_flex().mx(8).mt(first ? 6 : 12).mb(8).items_center().gap(6).text_size(10).font_medium().text_color(t.dim).when(advanced, (el) => el.id(this.settingsContext ? AGENT_SETTINGS__ADVANCED_ARGUMENTS_TOGGLE_ID : AGENT_LAUNCH_OPTIONS__ADVANCED_ARGUMENTS_TOGGLE_ID).role("button").accessibility_label(`${title}, ${this.collapsedAdvanced ? "collapsed" : "expanded"}`).cursor_pointer().on_click((_e, cx) => this.toggleAdvancedArguments(cx))).child(div().flex_1().child(title)).when(advanced, (el) => el.child(div().flex_none().text_size(12).child(this.collapsedAdvanced ? "›" : "⌄")));
	}
	separator(t) {
		return div().h(1).mx(6).mt(14).bg(t.border);
	}
	openProviders() {
		const p = this.context();
		run(HERDR__COMMAND_ID.layoutSelect, {
			stack: LAYOUT__MAIN_CONTENT_ID,
			child: LAYOUT__MODEL_PROVIDERS_PAGE_ID
		});
		setShared(MOD__AGENT_LAUNCH_OPTIONS_ID, null);
		setShared(`${MOD__NEW_TAB_MENU_ID}.bounds`, null);
		if (!this.settingsContext) {
			closeOverlay(p.overlay);
			closeOverlay(p.menu);
		}
	}
	effortList(t) {
		return this.scrollArea(this.settingsContext ? AGENT_SETTINGS__EFFORT_LIST_ID : AGENT_LAUNCH_OPTIONS__EFFORT_LIST_ID, (this.current()?.efforts ?? []).map((e) => this.selectionListItem(`${this.settingsContext ? AGENT_SETTINGS__EFFORT_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__EFFORT_ITEM_ID_PREFIX}${e}`, t).on_click((_e, cx) => {
			this.effort = e;
			this.open = null;
			this.persistModelSelectionAndVisibility();
			cx.notify();
		}).child(div().flex_1().child(EFFORT_LABEL[e] ?? e)).child(selectionMark(this.effort === e, t))), true);
	}
	selectionListItem(id, t, horizontalMargin) {
		return SelectionListItem(id, t, horizontalMargin);
	}
	scrollArea(id, rows, fixedHeight = false) {
		return SelectionScrollArea(id, rows, fixedHeight);
	}
	selectTrigger(options) {
		return SelectTrigger(options);
	}
	selectTriggerId(id) {
		const settingsSurface = this.settingsContext !== void 0;
		if (id === "model") return settingsSurface ? AGENT_SETTINGS__MODEL_SELECT_TRIGGER_ID : AGENT_LAUNCH_OPTIONS__MODEL_SELECT_TRIGGER_ID;
		if (id === "effort") return settingsSurface ? AGENT_SETTINGS__EFFORT_SELECT_TRIGGER_ID : AGENT_LAUNCH_OPTIONS__EFFORT_SELECT_TRIGGER_ID;
		return `${settingsSurface ? AGENT_SETTINGS__OPTION_SELECT_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_SELECT_TRIGGER_ID_PREFIX}${id}`;
	}
	selectList(listId, options, current, onPick, t) {
		return SelectList({
			listId,
			options,
			current,
			onPick,
			t
		});
	}
	toggleOptionSelect(id, cx) {
		this.open = this.open === id ? null : id;
		this.groupOpen = false;
		cx.notify();
	}
	renderOptionField(id, t) {
		const option = this.spec.options[id];
		if (option.type === "model") return this.selectTrigger({
			id: this.selectTriggerId(id),
			label: option.label,
			value: this.current()?.label ?? "…",
			open: this.open === "model",
			onToggle: (cx) => this.toggleOptionSelect("model", cx),
			t
		});
		if (option.type === "effort") {
			if ((this.current()?.efforts ?? []).length === 0) return null;
			return this.selectTrigger({
				id: this.selectTriggerId(id),
				label: option.label,
				value: EFFORT_LABEL[this.effort] ?? this.effort ?? "…",
				open: this.open === "effort",
				onToggle: (cx) => this.toggleOptionSelect("effort", cx),
				t
			});
		}
		if (option.type === "toggle") return this.booleanOptionToggle(id, option, t);
		return this.optionSelectTrigger(id, option, t);
	}
	optionSelectTrigger(id, option, t) {
		const styles = option.source === "claudeOutputStyles";
		return this.selectTrigger({
			id: this.selectTriggerId(id),
			label: this.getOptionFieldLabel(option, styles),
			value: this.values[id],
			open: this.open === id || styles && this.naming,
			onToggle: (cx) => {
				if (styles && this.naming) return;
				this.toggleOptionSelect(id, cx);
			},
			t,
			valueEl: styles && this.naming ? this.outputStyleNameInput() : null,
			borderColor: styles && this.nameError ? dangerColor() : null
		});
	}
	getOptionFieldLabel(option, styles) {
		if (styles && this.nameError) return "LETTERS, DIGITS, - _ ONLY";
		return styles && this.naming ? "NEW OUTPUT STYLE" : option.label;
	}
	outputStyleNameInput() {
		return div().flex_1().min_w(0).on_key_down((e, cx) => {
			if (e.key === "escape") {
				this.cancelOutputStyleCreation(cx);
				cx.stop_propagation();
			}
		}).child(Input.new(this.styleInput));
	}
	renderOptionSelectionList(id, t) {
		const option = this.spec.options[id];
		if (option.type === "model") return this.modelList(t);
		if (option.type === "effort") return this.effortList(t);
		if (option.type === "toggle") return v_flex();
		const choices = option.source === "claudeOutputStyles" ? [...this.styles, NEW_STYLE] : option.choices;
		const settingsSurface = this.settingsContext !== void 0;
		const itemIdPrefix = settingsSurface ? AGENT_SETTINGS__OPTION_SELECT_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_SELECT_ITEM_ID_PREFIX;
		const items = choices.map((value) => {
			let itemId = `${itemIdPrefix}${id}-${value}`;
			if (value === "+ New style…") itemId = settingsSurface ? AGENT_SETTINGS__OUTPUT_STYLE_CREATE_NEW_ID : AGENT_LAUNCH_OPTIONS__OUTPUT_STYLE_CREATE_NEW_ID;
			return {
				id: itemId,
				label: value,
				value
			};
		});
		return this.selectList(`${settingsSurface ? AGENT_SETTINGS__OPTION_SELECT_LIST_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_SELECT_LIST_ID_PREFIX}${id}`, items, this.values[id], (name, cx) => this.selectOptionChoice(id, name, cx), t);
	}
	selectFieldGroup(ids, t) {
		const box = (list) => v_flex().mx(6).py(4).rounded(8).border_1().border_color(t.border).bg(t.popover).child(list);
		const cells = ids.map((id) => this.renderOptionField(id, t)).filter(Boolean);
		return [h_flex().mx(6).gap(8).children(cells), ...ids.filter((id) => this.open === id && this.renderOptionField(id, t)).map((id) => box(this.renderOptionSelectionList(id, t)))];
	}
	checkboxOptionAction(id, label, all, t) {
		let actionId;
		if (all) actionId = this.settingsContext ? `${AGENT_SETTINGS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX}${id}` : `${AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX}${id}`;
		else actionId = this.settingsContext ? `${AGENT_SETTINGS__OPTION_CHECKBOX_CLEAR_ID_PREFIX}${id}` : `${AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_CLEAR_ID_PREFIX}${id}`;
		return div().id(actionId).cursor_pointer().text_size(10).text_color(t.accent).hover((s) => s.opacity(.7)).on_click((_e, cx) => this.setAllCheckboxOptions(id, all, cx)).child(label);
	}
	checkboxGroup(id, t) {
		const option = this.spec.options[id];
		const on = new Set(this.values[id]);
		const settingsSurface = this.settingsContext !== void 0;
		return v_flex().mx(6).py(6).px(10).gap(4).rounded(7).border_1().border_color(t.input).bg(t.raised).child(h_flex().gap(8).items_center().child(div().flex_1().text_size(9).text_color(t.dim).child(option.label)).when(option.bulk, (el) => el.child(this.checkboxOptionAction(id, "all", true, t)).child(this.checkboxOptionAction(id, "clear", false, t)))).child(this.scrollArea(`${settingsSurface ? AGENT_SETTINGS__OPTION_CHECKBOX_LIST_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_LIST_ID_PREFIX}${id}`, option.items.map((item) => {
			const checked = on.has(item.id);
			return this.selectionListItem(`${settingsSurface ? AGENT_SETTINGS__OPTION_CHECKBOX_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_ITEM_ID_PREFIX}${id}-${item.id}`, t, 0).flex_shrink(0).on_click((_e, cx) => this.toggleCheckboxOption(id, item.id, cx)).child(div().size(14).flex_none().flex().items_center().justify_center().rounded(3).border_1().border_color(checked ? t.accent : t.muted).text_size(10).text_color(t.accent).child(checked ? "✓" : "")).child(item.label ?? item.id);
		})));
	}
	sectionBody(section, t) {
		if (section.title === "HARNESS CLI ARGUMENTS") return this.launchArgumentsForm(t);
		const rows = this.spec.ui?.rows ?? [];
		const done = /* @__PURE__ */ new Set();
		const parts = [];
		for (const id of section.options) {
			if (done.has(id)) continue;
			const option = this.spec.options[id];
			const row = rows.find((ids) => ids.includes(id));
			if (row) {
				const ids = row.filter((rowId) => section.options.includes(rowId));
				ids.forEach((rowId) => done.add(rowId));
				parts.push(...this.selectFieldGroup(ids, t));
			} else if (option.type === "provider") parts.push(this.providerRow(t));
			else if (option.type === "checklist") parts.push(this.checkboxGroup(id, t));
			else if (option.type === "editor") parts.push(...optionEditorElements(this, id, t));
			else parts.push(...this.selectFieldGroup([id], t));
		}
		return v_flex().w_full().gap(section.gap ?? 8).children(parts);
	}
	launchArgumentsForm(t) {
		return h_flex().w_full().min_w(0).mx(6).gap(10).items_start().child(gridColumn(this.providerRow(t, true), 2, 48)).child(gridColumn(this.modelSelectionField(t), 6)).child(gridColumn(this.effortRadioGroup(t), 3, 78)).when(this.spec.options.fast, (el) => el.child(gridColumn(this.fastModeToggle(t), 1, 30)));
	}
	selectionListContainer(list, t) {
		return v_flex().mx(6).py(4).rounded(8).border_1().border_color(t.border).bg(t.popover).child(list);
	}
	modelSelectionField(t) {
		return v_flex().gap(2).child(this.fieldLabelIcon("model-head", "bot.svg", "Model", t)).child(this.selectionListContainer(this.modelList(t), t)).min_w(0);
	}
	effortRadioGroup(t) {
		const efforts = this.current()?.efforts ?? [];
		return v_flex().gap(2).child(this.fieldLabelIcon("effort-head", "sliders-horizontal.svg", "Effort", t)).child(efforts.length ? this.selectionListContainer(this.effortList(t), t) : div().px(4).py(2).rounded(4).bg(t.raised).text_size(10).text_color(t.muted).child("—"));
	}
	fastModeToggle(t) {
		const on = Boolean(this.values.fast);
		const enabled = this.fastAvailable();
		const button = fastModeButton({
			id: this.settingsContext ? AGENT_SETTINGS__FAST_MODE_TOGGLE_ID : AGENT_LAUNCH_OPTIONS__FAST_MODE_TOGGLE_ID,
			on,
			enabled,
			t,
			onToggle: (cx) => {
				this.values.fast = !on;
				this.persistLaunchPreset();
				cx.notify();
			}
		});
		return v_flex().gap(2).flex_none().child(div().h(18)).child(this.tip(this.fastHoverCardIds(), "fast", enabled ? "Fast mode" : "Fast mode is unavailable for this model", button));
	}
	booleanOptionToggle(id, option, t) {
		const on = Boolean(this.values[id]);
		return booleanOptionToggle(option.label, {
			id: `${this.settingsContext ? AGENT_SETTINGS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX}${id}`,
			on,
			enabled: id === "fast" ? this.fastAvailable() : true,
			t,
			onToggle: (cx) => {
				this.values[id] = !on;
				this.persistLaunchPreset();
				cx.notify();
			}
		});
	}
	openAgentSettings() {
		const p = this.context();
		setShared("agent-manager.open-agent", { key: this.key });
		run(`${MOD__HEADER_ID}.agent-settings`);
		setShared(MOD__AGENT_LAUNCH_OPTIONS_ID, null);
		setShared(`${MOD__NEW_TAB_MENU_ID}.bounds`, null);
		closeOverlay(p.overlay);
		closeOverlay(p.menu);
	}
	showSettingsShortcut() {
		return !this.settingsContext;
	}
	resetDefaultsButton(t) {
		return resetDefaultsButton(this.settingsContext, t, (_e, cx) => this.resetLaunchDefaults(cx));
	}
	header(t) {
		return h_flex().h(26).mx(6).mb(2).gap(8).items_center().child(div().text_size(13).font_medium().text_color(t.foreground).child(this.settingsContext ? "Harness CLI arguments" : this.spec.label)).child(div().flex_1()).when(this.models && this.spec.ui?.reset, (el) => el.child(this.resetDefaultsButton(t))).when(this.showSettingsShortcut(), (el) => el.child(IconButton(this.settingsContext ? AGENT_SETTINGS__OPEN_AGENT_SETTINGS_BUTTON_ID : AGENT_LAUNCH_OPTIONS__OPEN_AGENT_SETTINGS_BUTTON_ID, "Open " + this.spec.label + " settings", svg(PRODUCT_ASSET__BOT_SVG).size(19), {
			t: {
				muted: t.muted,
				foreground: t.foreground,
				background: t.background,
				hover: t.hover,
				dim: t.dim
			},
			size: 26,
			radius: null,
			hoverBg: null,
			tooltip: "Open agent settings on this computer",
			onActivate: (_e, cx) => {
				cx.stop_propagation();
				this.openAgentSettings();
			}
		})));
	}
	previewSignature(argv) {
		return buildCommandPreviewSignature({
			argv,
			values: this.values,
			providerId: this.providerId,
			hasSelectedModel: Boolean(this.current()),
			herdrEnvEnabled: this.settingsContext?.herdrEnv !== false,
			editorValues: Object.entries(this.editors ?? {}).map(([id, editor]) => [id, editor.input.value()])
		});
	}
	async buildLaunchCommandPreview(argv) {
		if (!this.settingsLoaded || !this.current()) return { error: "Choose an available model before previewing the command." };
		const result = await this.buildAgentLaunchCommand({ argv }, { preview: true });
		if (result.argv) result.argv = withHerdrEnvArgv(result.argv, this.settingsContext?.herdrEnv !== false);
		return result.argv ? result : { error: result.error ?? "Fix invalid JSON to preview the command." };
	}
	refreshLaunchCommandPreview(argv, cx) {
		const signature = this.previewSignature(argv);
		if (signature === this.previewKey) return;
		this.previewKey = signature;
		const generation = this.commandPreviewGeneration = (this.commandPreviewGeneration ?? 0) + 1;
		this.previewResult = null;
		cx.spawn(async (taskCx) => {
			let result;
			try {
				result = await this.buildLaunchCommandPreview(argv);
			} catch (e) {
				result = { error: errorMessage(e) };
			}
			if (this.closed || this.previewKey !== signature || this.commandPreviewGeneration !== generation) return;
			this.previewResult = result;
			taskCx.notify();
		});
	}
	renderSettings(t, cx, { argv, format, copy, enabled = false }) {
		if (this.settingsLoaded && this.models) this.refreshLaunchCommandPreview(argv, cx);
		const preview = this.previewResult;
		const command = preview?.argv ? format(preview.argv) : null;
		return v_flex().id(AGENT_SETTINGS__LAUNCH_CONFIGURATION_FORM_ID).w_full().min_w(0).gap(6).child(this.header(t)).when(!this.models && !this.error, (el) => el.child(div().px(8).py(6).text_color(t.muted).child("Loading models…"))).when(Boolean(this.error), (el) => el.child(div().px(8).py(6).text_color(t.blocked).child(this.error))).when(Boolean(this.settingsSaveError), (el) => el.child(div().px(8).text_color(t.blocked).child("Could not save: " + this.settingsSaveError))).when(this.settingsLoaded, (el) => el.children(sectionsOf(this.spec).flatMap((section, at) => [
			...at ? [this.separator(t)] : [],
			this.sectionHeading(section.title, t, at === 0),
			...section.title === "HARNESS CLI ADVANCED ARGUMENTS" && this.collapsedAdvanced ? [] : [this.sectionBody(section, t)]
		]))).child(this.separator(t)).child(launchCommandPreview(t, {
			command,
			argv,
			copy,
			unavailable: this.error ? "Command preview unavailable." : "Building command…",
			previewError: this.previewResult?.error,
			herdrEnvEnabled: this.settingsContext?.herdrEnv !== false,
			showOpencodeVariantNote: this.spec.wrap?.after === "opencodeVariant",
			isSettingsSurface: Boolean(this.settingsContext),
			isPreviewCurrent: () => this.previewKey === this.previewSignature(argv)
		})).child(this.settingsLaunchActions(t, {
			command,
			argv,
			enabled
		}));
	}
	settingsLaunchActions(t, { command, argv, enabled }) {
		const active = (spaces() ?? []).find((space) => space.active);
		const canLaunch = Boolean(command && enabled && active && !active.machine && !this.launching);
		return h_flex().items_center().gap(8).child(div().flex_1().text_size(11).text_color(t.muted).child("Selections save automatically. Text editors have their own Save control.")).child(div().id(this.settingsContext ? AGENT_SETTINGS__LAUNCH_AGENT_BUTTON_ID : AGENT_LAUNCH_OPTIONS__LAUNCH_AGENT_BUTTON_ID).h(30).px(12).rounded(7).flex().items_center().justify_center().role("button").accessibility_label("Launch terminal").bg(canLaunch ? t.accent : t.raised).text_color(canLaunch ? t.accent_foreground : t.muted).tooltip(active?.machine ? "Choose a local workspace to launch this agent" : "Launch with the current configuration").when(canLaunch, (el) => el.cursor_pointer().on_click((_e, eventCx) => {
			if (this.previewKey !== this.previewSignature(argv)) return;
			this.settingsContext = {
				...this.settingsContext,
				argv,
				space: active.id
			};
			this.launch(eventCx);
		})).child("Launch terminal"));
	}
	closeAgentLaunchOptionsOverlays() {
		const p = props();
		setShared(MOD__AGENT_LAUNCH_OPTIONS_ID, null);
		setShared(`${MOD__NEW_TAB_MENU_ID}.bounds`, null);
		if (p?.overlay) closeOverlay(p.overlay);
		if (p?.menu) closeOverlay(p.menu);
	}
	handleMouseDownOut(e, cx) {
		const bounds = shared(`${MOD__NEW_TAB_MENU_ID}.bounds`);
		if (bounds && e.position.x >= bounds.left && e.position.x <= bounds.right && e.position.y >= bounds.top && e.position.y <= bounds.bottom) return;
		this.closeAgentLaunchOptionsOverlays();
		cx.stop_propagation();
	}
	handleKeyDown(e, cx) {
		if (e.key !== "escape") return;
		this.closeAgentLaunchOptionsOverlays();
		cx.stop_propagation();
	}
	rootId() {
		return this.settingsContext ? AGENT_SETTINGS__HARNESS_OPTIONS_ROOT_ID : AGENT_LAUNCH_OPTIONS__ROOT_ID;
	}
	render() {
		const t = themeTokens();
		const sections = sectionsOf(this.spec);
		return v_flex().id(this.rootId()).on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_mouse_down_out((e, cx) => this.handleMouseDownOut(e, cx)).on_key_down((e, cx) => this.handleKeyDown(e, cx)).w_full().p(6).gap(2).bg(t.popover).text_size(12).when(this.models || this.showSettingsShortcut(), (el) => el.child(this.header(t))).when(!this.models && !this.error, (el) => el.child(div().px(14).py(6).text_color(t.muted).child("Loading models…"))).when(Boolean(this.error), (el) => el.child(div().px(14).py(6).text_color(t.blocked).child(this.error))).when(this.models, (el) => el.children(sections.flatMap((section, at) => [
			...at > 0 ? [this.separator(t)] : [],
			this.sectionHeading(section.title, t, at === 0),
			...section.title === "HARNESS CLI ADVANCED ARGUMENTS" && this.collapsedAdvanced ? [] : [this.sectionBody(section, t)]
		]))).child(h_flex().id(this.settingsContext ? AGENT_SETTINGS__LAUNCH_ACTION_BAR_ID : AGENT_LAUNCH_OPTIONS__LAUNCH_ACTION_BAR_ID).h(34).mx(6).mt(14).px(12).gap(8).items_center().rounded(7).cursor_pointer().role("button").accessibility_label("Launch terminal").bg(t.accent).text_color(t.background).on_click((_e, cx) => this.launch(cx)).child(svg(PRODUCT_ASSET__SQUARE_TERMINAL_AGENT_FLYOUT_SVG).size(16).flex_none()).child(div().flex_1().child("Launch terminal")).child(div().flex_none().text_size(13).child("↵")));
	}
};
var EmptyBase = class {};
function installCoreDescriptors(prototype) {
	const descriptors = Object.getOwnPropertyDescriptors(AgentConfigCore.prototype);
	Reflect.deleteProperty(descriptors, "constructor");
	Object.defineProperties(prototype, descriptors);
}
function createAgentConfigClass(Base) {
	if (Base) {
		class AgentConfig extends Base {}
		installCoreDescriptors(AgentConfig.prototype);
		return AgentConfig;
	}
	class AgentConfig extends EmptyBase {}
	installCoreDescriptors(AgentConfig.prototype);
	return AgentConfig;
}

// src/services/agent-settings/install-status.ts
function isFish(shellPath) {
	return /(^|[/\\])fish$/.test(String(shellPath ?? ""));
}
function commandPathScript(shellPath) {
	if (isFish(shellPath)) return "command -v -- $argv[1]";
	return "command -v -- \"$1\"";
}
function parseCommandPath(stdout) {
	return String(stdout ?? "").split("\n").map((part) => part.trim()).find((part) => part.startsWith("/")) ?? null;
}
function commandCheckScript(shellPath) {
	if (isFish(shellPath)) return "for c in $argv; if command -v -- $c >/dev/null 2>&1; printf 'HERDRAM:1\\n'; else; printf 'HERDRAM:0\\n'; end; end";
	return "for c in \"$@\"; do if command -v -- \"$c\" >/dev/null 2>&1; then printf 'HERDRAM:1\\n'; else printf 'HERDRAM:0\\n'; fi; done";
}
function checkArgs(shellPath, script, commands, interactive = true) {
	const args = [interactive ? "-lic" : "-lc", script];
	if (!isFish(shellPath)) args.push("herdr-agent-manager");
	for (const command of commands) args.push(command);
	return args;
}
function parseCommandCheck(stdout, expected) {
	const values = String(stdout ?? "").split("\n").filter((line) => line.startsWith("HERDRAM:")).map((line) => line.slice(8).trim()).map((value) => value === "1");
	if (values.length !== expected) throw new Error(`install check answered ${values.length} of ${expected} commands`);
	return values;
}
function executableNames(agents) {
	return (agents ?? []).map((agent) => agent.run[0]);
}
function norm(path) {
	return String(path ?? "").replaceAll("\\", "/").replace(/\/+$/, "");
}
function under(path, root) {
	const p = norm(path);
	const r = norm(root);
	return Boolean(p && r && (p === r || p.startsWith(`${r}/`)));
}
function npmManaged(executable, realTarget, npmRoot, packageName) {
	if (!isPackageName(packageName)) return false;
	return under(realTarget ?? executable, `${norm(npmRoot)}/${packageName}`);
}
async function loginShellPath() {
	try {
		const result = await exec("/bin/sh", ["-c", "printf %s \"${SHELL:-/bin/sh}\""], { timeout: AGENT_SETTINGS__SHELL_CHECK_TIMEOUT_MS });
		const path = result.code === 0 ? result.stdout.trim() : "";
		return path.startsWith("/") ? path : "/bin/sh";
	} catch {
		return "/bin/sh";
	}
}
async function commandPathOf(command, shell) {
	try {
		const result = await exec(shell, checkArgs(shell, commandPathScript(shell), [command], false), { timeout: AGENT_SETTINGS__COMMAND_PATH_TIMEOUT_MS });
		return result.code === 0 ? parseCommandPath(result.stdout) : null;
	} catch {
		return null;
	}
}
async function realPathOf(path) {
	if (!path?.startsWith("/")) return null;
	const result = await exec("realpath", [path], { timeout: AGENT_SETTINGS__REAL_PATH_TIMEOUT_MS });
	return result.code === 0 ? parseCommandPath(result.stdout) : null;
}
async function npmInstallStatus(row, shell, programsText) {
	const method = installMethodFor(row.key);
	if (!method) return {
		method: null,
		managed: false
	};
	const override = readRunOverride(programsText, row.key);
	if ("error" in override) throw new Error(override.error);
	const executable = (override.run ?? row.defaultCmd ?? row.run)[0];
	const path = await commandPathOf(executable, shell);
	if (!path) return {
		method,
		path: null,
		managed: false
	};
	const npm = await commandPathOf("npm", shell);
	if (!npm) return {
		method,
		path,
		managed: false
	};
	const global = await exec(npm, ["root", "-g"], { timeout: AGENT_SETTINGS__NPM_ROOT_TIMEOUT_MS });
	const [real, root] = await Promise.all([realPathOf(path), realPathOf(global.code === 0 ? global.stdout.trim() : null)]);
	if (npmManaged(path, real, root, method.package) && root && real) return {
		method,
		path,
		npm,
		root,
		real,
		managed: true
	};
	return {
		method,
		path,
		npm,
		root,
		real,
		managed: false
	};
}

// src/services/agent-settings/inventory.ts
function splitInventory(agents, disabled = /* @__PURE__ */ new Set()) {
	const withEnabled = (agents ?? []).map((agent) => ({
		...agent,
		enabled: Boolean(agent.installed) && !disabled.has(agent.key)
	}));
	return {
		installed: withEnabled.filter((agent) => agent.installed),
		available: withEnabled.filter((agent) => !agent.installed)
	};
}
function applyFreshInstalled(agents, freshByKey) {
	return (agents ?? []).map((agent) => freshByKey.has(agent.key) ? {
		...agent,
		installed: freshByKey.get(agent.key)
	} : agent);
}
async function readDiskInventory() {
	const disk = {
		known: null,
		failure: null,
		programs: void 0,
		manager: void 0
	};
	try {
		[disk.known, disk.programs, disk.manager] = await Promise.all([
			knownAgents().catch((error) => {
				disk.failure = error;
				return null;
			}),
			readSettingsFile(PROGRAMS_PATH),
			readSettingsFile(MANAGER_PATH)
		]);
	} catch (error) {
		disk.failure = error;
	}
	return disk;
}
async function checkFreshlyInstalled(rows, shell) {
	const commands = [...executableNames(rows), FREEBUFF__APP_ID];
	if (rows.length === 0) return null;
	const script = commandCheckScript(shell);
	const attempt = async (interactive) => {
		const result = await exec(shell, checkArgs(shell, script, commands, interactive), { timeout: AGENT_SETTINGS__INSTALL_CHECK_TIMEOUT_MS });
		if (result.code !== 0) throw new Error(result.stderr.trim() || `${shell} exited ${result.code}`);
		const answers = parseCommandCheck(result.stdout, commands.length);
		return new Map([...rows.map((row, index) => [row.key, answers[index]]), [FREEBUFF__APP_ID, answers[rows.length]]]);
	};
	try {
		return await attempt(true);
	} catch (first) {
		try {
			return await attempt(false);
		} catch {
			throw first;
		}
	}
}

// src/services/agent-settings/provider-icon.ts
const ICO_MAGIC = "00000100";
const IMAGE_MAGIC = [
	"89504e47",
	"ffd8ff",
	ICO_MAGIC
];
async function fetchProviderIconHtml(url) {
	try {
		const result = await exec("curl", [
			"-q",
			"-fsL",
			"--proto",
			"=https",
			"--proto-redir",
			"=https",
			"--max-time",
			String(5),
			"--max-filesize",
			String(AGENT_SETTINGS__PROVIDER_ICON_HTML_MAX_BYTES),
			url
		], { timeout: AGENT_SETTINGS__CURL_TIMEOUT_MS });
		return result.code === 0 ? result.stdout ?? "" : "";
	} catch {
		return "";
	}
}
async function resolveProviderIconUrl(info) {
	const url = new URL(info.link);
	if (url.hostname.toLowerCase().replace(/^www\./, "") === "github.com") {
		const m = (await fetchProviderIconHtml(info.link)).match(/<img[^>]+data-component="Avatar"[^>]+data-testid="github-avatar"[^>]*src="([^"]+)"/i);
		if (m) return m[1];
		return info.iconUrl;
	}
	const html = await fetchProviderIconHtml(url.origin);
	const fromHtml = iconFromHtml(html, url.origin);
	if (fromHtml) return fromHtml;
	return info.iconUrl;
}
async function downloadProviderIcon(url) {
	const dir = `${appHome()}/${PROVIDER_ICON_DIR}`;
	const path = `${dir}/icon-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.png`;
	const partial = `${path}.download`;
	const drop = () => removeSettingsFile(partial);
	try {
		await exec("mkdir", ["-p", dir]);
		const result = await exec("curl", [
			"-q",
			"-sL",
			"--proto",
			"=https",
			"--proto-redir",
			"=https",
			"--max-time",
			String(5),
			"--max-filesize",
			String(AGENT_SETTINGS__PROVIDER_ICON_MAX_BYTES),
			"-o",
			partial,
			"-w",
			"\n%{http_code}",
			url
		], { timeout: AGENT_SETTINGS__CURL_TIMEOUT_MS });
		const text = result.stdout ?? "";
		const status = Number(text.slice(text.lastIndexOf("\n") + 1).trim());
		const head = (await exec("xxd", [
			"-p",
			"-l",
			String(8),
			partial
		]).catch(() => ({ stdout: "" }))).stdout.trim();
		if (result.code !== 0 || status !== 200 || !IMAGE_MAGIC.some((magic) => head.startsWith(magic))) {
			await drop();
			return null;
		}
		if (head.startsWith(ICO_MAGIC)) {
			const converted = await exec("sips", [
				"-s",
				"format",
				"png",
				partial,
				"--out",
				path
			]);
			await drop();
			return converted.code ? null : path;
		}
		await exec("mv", [
			"-f",
			partial,
			path
		]);
		return path;
	} catch {
		await drop();
		return null;
	}
}

// src/declarative-ui/definitions/agent-settings/native-agent-settings.ts
function loadedRunError(programsError, loaded, result) {
	if (programsError || !loaded) return null;
	return "error" in result ? result.error : null;
}
const Harness = createAgentConfigClass();
const CACHE_KEY = "agent-manager.inventory.v1";
const INSTALL_IDENTITY = [
	"path",
	"real",
	"npm",
	"root"
];
const SESSION_STARTED_MESSAGE = "A session started while you were confirming. Close it before uninstalling.";
const LIST_ITEM_MOVES = {
	down: (at, count) => (at + 1) % count,
	up: (at, count) => at <= 0 ? count - 1 : at - 1,
	home: () => 0,
	end: (_at, count) => count - 1
};
function isListItemMove(key) {
	return Object.hasOwn(LIST_ITEM_MOVES, key);
}
const listItemMove = (key) => isListItemMove(key) ? LIST_ITEM_MOVES[key] : null;
function hasStringKey(value) {
	return value !== null && typeof value === "object" && "key" in value && typeof value.key === "string";
}
var AgentManager = class extends View {
	timers = [];
	closed = false;
	init(_props, cx) {
		this.closed = false;
		this.timers = [];
		this.handle = cx.focus_handle();
		this.width = 0;
		this.agents = null;
		this.programsText = void 0;
		this.managerText = void 0;
		this.programsError = null;
		this.managerError = null;
		this.writeError = null;
		this.disabled = /* @__PURE__ */ new Set();
		this.permissions = {
			default: "own",
			overrides: {}
		};
		this.herdrEnv = true;
		this.herdrEnvSaving = false;
		this.permissionOpen = null;
		this.permissionNotice = null;
		this.expanded = /* @__PURE__ */ new Set();
		this.editors = /* @__PURE__ */ new Map();
		this.focusKey = null;
		this.installedScroll = ScrollHandle.new();
		this.availableScroll = ScrollHandle.new();
		this.sidebarSelection = GLOBAL_SELECTION_KEY;
		this.harnesses = /* @__PURE__ */ new Map();
		this.harnessPending = /* @__PURE__ */ new Set();
		this.typing = false;
		this.loading = true;
		this.refreshing = false;
		this.detectionError = null;
		this.freshWarning = null;
		this.lastChecked = null;
		this.pendingProgramsText = void 0;
		this.externalConflict = false;
		this.savedKey = null;
		this.shell = null;
		this.refreshGen = 0;
		this.action = null;
		this.uninstall = null;
		this.initProviders(props, cx);
	}
	initProviders(routeProps, cx) {
		this.initProviderInputs(cx);
		this.initProviderState(routeProps, cx);
	}
	initProviderInputs(cx) {
		this.providers = {};
		this.providersError = null;
		this.litellmEnabled = false;
		this.litellmMode = "quickstart";
		this.litellmBusy = false;
		this.litellmError = null;
		this.litellmStatus = null;
		this.litellmCheckedAt = null;
		this.litellmHasApiKey = false;
		this.litellmReplaceKey = false;
		this.litellmRemoteDirty = false;
		this.litellmHost = InputState.new({ placeholder: "https://litellm.example.com" });
		this.litellmApiKey = InputState.new({ placeholder: "LiteLLM API key" });
		this.litellmApiKey.set_masked(true);
		for (const input of [this.litellmHost, this.litellmApiKey]) {
			input.on("change", (_event, inputCx) => {
				if (this.litellmLoadingHost) return;
				this.litellmRemoteDirty = true;
				this.litellmError = null;
				inputCx.notify();
			});
			input.on("focus", (_event, inputCx) => {
				this.typing = true;
				inputCx.notify();
			});
			input.on("blur", (_event, inputCx) => {
				this.typing = false;
				inputCx.notify();
			});
		}
	}
	initProviderState(routeProps, cx) {
		this.cards = /* @__PURE__ */ new Map();
		this.selectedProviderId = null;
		this.selectedProviderBeforeAdd = null;
		this.providerHealth = /* @__PURE__ */ new Map();
		this.providerChecks = /* @__PURE__ */ new Set();
		this.adding = null;
		this.addRequested = false;
		this.providerText = void 0;
		this.providerWrittenAt = 0;
		const expand = routeProps()?.expand;
		if (typeof expand === "string") {
			this.sidebarSelection = expand;
			this.focusKey = expand;
		}
		this.providersPage = routeProps()?.page === "providers";
		if (this.providersPage) {
			if (!checking()) {
				setShared("agent-manager.open-agent", { key: "providers" });
				run(HERDR__COMMAND_ID.layoutSelect, {
					stack: LAYOUT__MAIN_CONTENT_ID,
					child: LAYOUT__AGENT_SETTINGS_PAGE_ID
				});
			}
			return;
		}
		this.restoreCache();
		if (checking()) return;
		this.newProviderCard = this.makeCard(null, null);
		cx.spawn(async (taskCx) => {
			this.applyProviders(await readSettingsFile(PROVIDERS_PATH));
			await this.readLiteLLMStatus();
			taskCx.notify();
		});
		this.refresh(cx);
		this.timers.push(cx.timer.every(AGENT_SETTINGS__STATUS_POLL_INTERVAL_MS, (tickCx) => {
			if (!this.closed) this.poll(tickCx);
		}));
	}
	close() {
		this.closed = true;
		for (const timer of this.timers) timer.cancel();
		this.timers = [];
	}
	after(cx, delay, callback) {
		const timer = cx.timer.after(delay, () => {
			this.timers = this.timers.filter((active) => active !== timer);
			if (!this.closed) callback();
		});
		this.timers.push(timer);
	}
	restoreCache() {
		try {
			const rows = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
			if (!Array.isArray(rows)) return;
			const usable = rows.filter((row) => row && typeof row.key === "string" && Array.isArray(row.run));
			if (usable.length) {
				this.agents = usable;
				this.loading = false;
				this.fromCache = true;
			}
		} catch {}
	}
	cache() {
		try {
			localStorage.setItem(CACHE_KEY, JSON.stringify(this.agents ?? []));
		} catch {}
	}
	applyPrograms(text) {
		if (text === void 0 || text === this.programsText) return false;
		this.programsText = text;
		this.programsError = programsTextError(text);
		return true;
	}
	applyManager(text) {
		if (text === void 0 || text === this.managerText) return false;
		this.managerText = text;
		const parsed = parseManagerConfig(text);
		this.managerError = "error" in parsed ? parsed.error : null;
		if (!("error" in parsed)) {
			this.disabled = parsed.disabled;
			this.permissions = parsed.permissions;
			this.herdrEnv = parsed.herdrEnv;
		}
		this.writeError = null;
		return true;
	}
	rowInfo(agent, readOverride = (key) => readRunOverride(this.programsText, key)) {
		const loaded = this.programsText !== void 0;
		const parsed = loaded ? readOverride(agent.key) : { run: null };
		const override = "error" in parsed ? null : parsed.run;
		const builtin = defaultRun(agent.key);
		const effectiveRun = override ?? (loaded ? builtin ?? agent.run : agent.run) ?? agent.run;
		const supports = supportsPermissions(agent.key);
		return {
			override,
			customized: override !== null,
			run: effectiveRun,
			defaultCmd: builtin,
			builtin: isBuiltinAgent(agent.key),
			homepage: homepageFor(agent.key),
			entryError: loadedRunError(this.programsError, loaded, parsed),
			supports,
			permission: supports ? readPermission(agent.key, effectiveRun) : "own"
		};
	}
	allRows() {
		const seen = /* @__PURE__ */ new Set();
		const readOverride = this.programsText === void 0 ? void 0 : createRunOverrideReader(this.programsText);
		const base = (this.agents ?? []).filter((agent) => {
			if (!isBuiltinAgent(agent.key) || seen.has(agent.key)) return false;
			seen.add(agent.key);
			return true;
		}).map((agent) => ({
			...agent,
			...this.rowInfo(agent, readOverride)
		}));
		const split = splitInventory(base, this.disabled);
		const all = [...split.installed, ...split.available];
		const overrides = this.programsError ? this.permissions.overrides : reconcilePermissions(all, this.permissions);
		const annotate = (row) => ({
			...row,
			permissionOverride: Object.prototype.hasOwnProperty.call(overrides, row.key)
		});
		return {
			installed: split.installed.map(annotate),
			available: split.available.map(annotate),
			all: all.map(annotate)
		};
	}
	currentPermissions(rows) {
		if (this.programsError) return {
			default: this.permissions.default,
			overrides: this.permissions.overrides
		};
		return {
			default: this.permissions.default,
			overrides: reconcilePermissions(rows ?? this.allRows().all, this.permissions)
		};
	}
	refresh(cx) {
		if (this.refreshing) return;
		this.refreshing = true;
		this.detectionError = null;
		this.freshWarning = null;
		this.writeError = null;
		const gen = ++this.refreshGen;
		cx.spawn((taskCx) => this.runRefresh(taskCx, gen));
	}
	async runRefresh(cx, gen) {
		try {
			const disk = await readDiskInventory();
			if (gen !== this.refreshGen) return;
			this.applyDiskRead(disk);
			const fresh = await this.checkFreshlyInstalled();
			if (gen !== this.refreshGen) return;
			if (fresh) {
				this.agents = applyFreshInstalled(this.agents, fresh);
				this.freebuffInstalled = fresh.get(FREEBUFF__APP_ID);
			}
			if (this.agents) this.cache();
			this.syncEditorsSafely();
			if (!this.externalConflict) this.shareInventory();
		} finally {
			if (gen === this.refreshGen) {
				this.loading = false;
				this.refreshing = false;
				this.lastChecked = Date.now();
				cx.notify();
			}
		}
	}
	applyDiskRead({ known, failure, programs, manager }) {
		if (!this.persisting) {
			this.adoptProgramsUpdate(programsUpdate(this.programsText ?? void 0, programs ?? void 0, this.anyDirty()));
			this.applyManager(manager);
		}
		if (known) {
			this.agents = known;
			this.fromCache = false;
			this.cache();
		}
		if (failure) this.detectionError = `Could not detect installed agents: ${errorText(failure)}`;
		if (failure && !this.agents) this.loading = false;
	}
	async checkFreshlyInstalled() {
		if (!this.agents?.length) return null;
		try {
			const fresh = await checkFreshlyInstalled(this.allRows().all, await this.shellPath());
			this.freshWarning = null;
			return fresh;
		} catch (error) {
			this.freshWarning = `Fresh install check failed (${errorText(error)}); showing Herdr's cached answer.`;
			return null;
		}
	}
	adoptProgramsUpdate(update) {
		if (update.kind === "apply") {
			this.applyPrograms(update.text);
			this.pendingProgramsText = void 0;
			this.externalConflict = false;
		} else if (update.kind === "conflict") {
			this.pendingProgramsText = update.text;
			this.externalConflict = true;
		}
	}
	async shellPath() {
		if (!this.shell) this.shell = await loginShellPath();
		return this.shell;
	}
	poll(cx) {
		if (this.refreshing || this.persisting || this.herdrEnvSaving) return;
		cx.spawn((taskCx) => this.readOutsideChanges(taskCx));
	}
	async readOutsideChanges(cx) {
		const programs = await readSettingsFile(PROGRAMS_PATH);
		const manager = await readSettingsFile(MANAGER_PATH);
		if (this.persisting) return;
		const update = programsUpdate(this.programsText ?? void 0, programs ?? void 0, this.anyDirty());
		this.adoptProgramsUpdate(update);
		if (update.kind === "apply") {
			this.writeError = null;
			this.syncEditors();
			this.refresh(cx);
		}
		const managerChanged = this.applyManager(manager);
		const changed = update.kind !== "none" || managerChanged;
		if (changed && !this.externalConflict) this.shareInventory();
		if (changed || this.externalConflict) cx.notify();
	}
	shareInventory() {
		if (!this.agents) return;
		try {
			setShared("agent-manager.inventory", {
				at: Date.now(),
				agents: this.allRows().all,
				disabled: [...this.disabled],
				herdrEnv: this.herdrEnv,
				unofficial: this.unofficialRows()
			});
		} catch {}
	}
	syncEditors() {
		const rows = this.allRows().all;
		for (const key of this.expanded) {
			const row = rows.find((candidate) => candidate.key === key);
			if (row && !this.editors.has(key)) this.ensureEditor(row);
		}
		for (const row of rows) {
			const editor = this.editors.get(row.key);
			if (!editor || editor.dirty) continue;
			this.loadEditorRun(editor, row.run);
			editor.error = null;
			editor.conflict = false;
		}
	}
	loadEditorRun(editor, command) {
		editor.originalArgs = command.slice(1);
		editor.command.set_value(command[0] ?? "");
		editor.args.set_value(argsToText(command.slice(1)));
	}
	syncEditorsSafely() {
		try {
			this.syncEditors();
		} catch {}
	}
	anyDirty() {
		for (const editor of this.editors.values()) if (editor.dirty) return true;
		return false;
	}
	ensureEditor(row) {
		const found = this.editors.get(row.key);
		if (found) return found;
		const command = InputState.new({
			value: row.run[0] ?? "",
			placeholder: "claude, or /full/path/to/claude"
		});
		const args = TextareaState.new({
			value: argsToText(row.run.slice(1)),
			rows: 3
		});
		args.set_soft_wrap(false);
		const editor = {
			command,
			args,
			originalArgs: row.run.slice(1),
			dirty: false,
			error: null,
			conflict: false,
			force: false
		};
		const changed = (_event, eventCx) => {
			const draft = draftRun(command.value(), args.value(), editor.originalArgs);
			const current = this.agents?.find((candidate) => candidate.key === row.key);
			const effective = current ? this.rowInfo(current).run : row.run;
			editor.dirty = "error" in draft || !sameRun("run" in draft ? draft.run : [], effective);
			editor.error = null;
			eventCx.notify();
		};
		command.on("change", changed);
		args.on("change", changed);
		command.on("submit", (_event, eventCx) => this.save(row, eventCx));
		const typing = (_event, eventCx) => {
			this.typing = true;
			eventCx.notify();
		};
		const stopped = (_event, eventCx) => {
			this.typing = false;
			eventCx.notify();
		};
		command.on("focus", typing);
		command.on("blur", stopped);
		args.on("focus", typing);
		args.on("blur", stopped);
		this.editors.set(row.key, editor);
		return editor;
	}
	toggleExpand(row, cx) {
		this.permissionOpen = null;
		if (this.expanded.has(row.key)) this.expanded.delete(row.key);
		else {
			this.expanded.add(row.key);
			this.ensureEditor(row);
		}
		this.focusKey = row.key;
		this.handle.focus();
		cx.notify();
	}
	cancelEdit(row, cx) {
		const editor = this.editors.get(row.key);
		if (!editor) return;
		this.loadEditorRun(editor, row.run);
		editor.dirty = false;
		editor.error = null;
		editor.conflict = false;
		editor.force = false;
		this.writeError = null;
		if (!this.anyDirty()) {
			this.externalConflict = false;
			this.pendingProgramsText = void 0;
		}
		cx.notify();
	}
	reloadAllFromDisk(rows, cx) {
		if (this.pendingProgramsText !== void 0) this.applyPrograms(this.pendingProgramsText);
		this.pendingProgramsText = void 0;
		this.externalConflict = false;
		for (const [key, editor] of this.editors) {
			editor.dirty = false;
			editor.conflict = false;
			editor.force = false;
			editor.error = null;
			const row = rows.find((candidate) => candidate.key === key);
			if (row) {
				editor.command.set_value(row.run[0] ?? "");
				editor.args.set_value(argsToText(row.run.slice(1)));
			}
		}
		this.writeError = null;
		this.syncEditors();
		cx.notify();
	}
	reloadRow(row, cx) {
		if (!this.editors.get(row.key)) return;
		if (this.pendingProgramsText !== void 0 && !this.anyOtherDirty(row.key)) {
			this.applyPrograms(this.pendingProgramsText);
			this.pendingProgramsText = void 0;
			this.externalConflict = false;
		}
		this.cancelEdit(row, cx);
		this.syncEditors();
		cx.notify();
	}
	anyOtherDirty(exceptKey) {
		for (const [key, editor] of this.editors) if (key !== exceptKey && editor.dirty) return true;
		return false;
	}
	async save(row, cx) {
		const editor = this.editors.get(row.key);
		if (!editor) return;
		const validated = draftRun(editor.command.value(), editor.args.value(), editor.originalArgs);
		if ("error" in validated) {
			editor.error = validated.error;
			cx.notify();
			return;
		}
		if (!editor.dirty) return;
		await this.writeRun(row, validated.run, cx);
	}
	async reset(row, cx) {
		if (!row.builtin || !row.defaultCmd) return;
		await this.writeRun(row, null, cx);
	}
	async writeRun(row, newRun, cx) {
		const editor = this.editors.get(row.key);
		if (!editor) return;
		this.writeError = null;
		const latest = await readSettingsText(PROGRAMS_PATH, this.programsText);
		if (latest !== this.programsText && !editor.force) {
			editor.conflict = true;
			this.pendingProgramsText = latest;
			this.externalConflict = true;
			this.writeError = "programs.json changed on disk. Review the file, then reload or overwrite.";
			cx.notify();
			return;
		}
		const base = latest === void 0 ? this.programsText : latest;
		const written = writeRunOverride(base, row.key, newRun);
		if ("error" in written) {
			editor.error = written.error;
			cx.notify();
			return;
		}
		try {
			await writeSettingsText(PROGRAMS_PATH, written.text, base ?? null);
		} catch (error) {
			editor.conflict = true;
			this.pendingProgramsText = base;
			this.externalConflict = true;
			this.writeError = `Could not save programs.json: ${errorText(error)}. Your edit is kept.`;
			cx.notify();
			return;
		}
		this.programsText = written.text;
		this.programsError = null;
		this.pendingProgramsText = void 0;
		this.externalConflict = false;
		editor.dirty = false;
		editor.error = null;
		editor.conflict = false;
		editor.force = false;
		this.loadEditorRun(editor, newRun ?? defaultRun(row.key) ?? row.run);
		this.savedKey = row.key;
		this.after(cx, AGENT_SETTINGS__SAVED_NOTICE_DURATION_MS, () => {
			if (this.savedKey === row.key) {
				this.savedKey = null;
				cx.notify();
			}
		});
		this.refreshing = false;
		this.refresh(cx);
	}
	async recheckAgent(key) {
		const fresh = await checkFreshlyInstalled(this.allRows().all, await this.shellPath());
		if (!fresh) throw new Error("There is no executable to check.");
		this.agents = applyFreshInstalled(this.agents, fresh);
		this.cache();
		this.lastChecked = Date.now();
		this.syncEditorsSafely();
		this.shareInventory();
		const row = this.agents.find((agent) => agent.key === key);
		return Boolean(row?.installed);
	}
	requestUninstall(row, cx) {
		if (this.action?.phase === "running" || this.uninstall?.phase === "checking") return;
		this.uninstall = {
			key: row.key,
			phase: "checking",
			message: ""
		};
		cx.notify();
		cx.spawn(async (taskCx) => {
			try {
				const running = activeSessions(terminals(), row.key, row.run);
				if (running.length) {
					this.uninstall = {
						key: row.key,
						phase: "error",
						message: `Close ${running.length} active ${row.name} session${running.length === 1 ? "" : "s"} first. Uninstalling while a session runs can break it.`
					};
					return;
				}
				const status = await npmInstallStatus(row, await this.shellPath(), await readProgramsText());
				if (!status.method) {
					this.uninstall = {
						key: row.key,
						phase: "error",
						message: "No verified automatic uninstall is available for this CLI. Use its official install guide."
					};
					return;
				}
				if (!status.path) {
					this.uninstall = {
						key: row.key,
						phase: "error",
						message: "The executable is not on PATH, so the installation method cannot be verified. Use the official install guide to remove it."
					};
					return;
				}
				if (!status.managed) {
					this.uninstall = {
						key: row.key,
						phase: "error",
						message: "This executable does not belong to the expected npm package in the global root. Herdr will not guess at another uninstall method; use the official install guide."
					};
					return;
				}
				this.uninstall = {
					key: row.key,
					phase: "confirm",
					status,
					message: ""
				};
			} catch (error) {
				this.uninstall = {
					key: row.key,
					phase: "error",
					message: errorText(error)
				};
			} finally {
				taskCx.notify();
			}
		});
	}
	cancelUninstall(cx) {
		this.uninstall = null;
		cx.notify();
	}
	confirmUninstall(row, cx) {
		const request = this.uninstall;
		if (!request || request.key !== row.key || request.phase !== "confirm") return;
		if (this.action?.phase === "running") return;
		if (activeSessions(terminals(), row.key, [request.status.path]).length) {
			this.uninstall = {
				...request,
				phase: "error",
				message: SESSION_STARTED_MESSAGE
			};
			cx.notify();
			return;
		}
		const command = uninstallCommand(request.status.method);
		if (!command) return;
		this.uninstall = {
			...request,
			phase: "running"
		};
		this.setUninstallAction(row, "running", `Uninstalling ${request.status.method.package}…`);
		cx.notify();
		cx.spawn((taskCx) => this.runUninstall(row, request, command, taskCx));
	}
	setUninstallAction(row, phase, message) {
		this.action = {
			key: row.key,
			kind: "uninstall",
			phase,
			message
		};
	}
	async runUninstall(row, request, command, cx) {
		let removed = false;
		try {
			const status = await npmInstallStatus(row, await this.shellPath(), await readProgramsText());
			const stale = this.staleUninstallMessage(row, request, status);
			if (stale) {
				this.action = null;
				this.uninstall = {
					...request,
					phase: "error",
					message: stale
				};
				return;
			}
			if (!status.managed) throw new Error("The installation changed. Check it again before uninstalling.");
			const result = await runNpmUninstall(status.npm, command);
			if (result.code !== 0) {
				const detail = tail(result.stderr || result.stdout);
				this.setUninstallAction(row, "error", `npm exited ${result.code}${detail ? `: ${detail}` : "."}`);
				this.uninstall = {
					...request,
					phase: "error",
					message: "The CLI was not removed."
				};
				return;
			}
			removed = true;
			this.finishUninstall(row, request, await this.recheckAgent(row.key));
		} catch (error) {
			const message = removed ? "npm finished, but the executable could not be rechecked." : "Could not complete the uninstall.";
			this.setUninstallAction(row, removed ? "warning" : "error", `${message} ${errorText(error)}`);
			this.uninstall = {
				...request,
				phase: "error",
				message
			};
		} finally {
			cx.notify();
		}
	}
	staleUninstallMessage(row, request, status) {
		const confirmed = request.status;
		if (!status.managed || INSTALL_IDENTITY.some((field) => status[field] !== confirmed[field])) return "The installation changed. Check it again before uninstalling.";
		if (activeSessions(terminals(), row.key, [status.path]).length) return SESSION_STARTED_MESSAGE;
		return null;
	}
	finishUninstall(row, request, stillInstalled) {
		if (stillInstalled) {
			this.setUninstallAction(row, "warning", "npm finished, but the executable is still detected. It may have another copy on PATH.");
			this.uninstall = {
				...request,
				phase: "error",
				message: "The executable is still detected."
			};
		} else {
			this.setUninstallAction(row, "done", "Uninstalled. Its command override and settings were left untouched.");
			this.uninstall = null;
		}
	}
	toggleEnabled(row, cx) {
		if (!row.installed || this.herdrEnvSaving) return;
		if (this.managerError) return;
		cx.spawn(async (taskCx) => {
			const latest = await readSettingsText(MANAGER_PATH, this.managerText);
			const base = latest === void 0 ? this.managerText : latest;
			const parsed = parseManagerConfig(base);
			if ("error" in parsed) {
				this.managerError = parsed.error;
				taskCx.notify();
				return;
			}
			const next = new Set(parsed.disabled);
			if (next.has(row.key)) next.delete(row.key);
			else next.add(row.key);
			const text = serializeManagerConfig(next, parsed.permissions, parsed.herdrEnv);
			try {
				await writeSettingsText(MANAGER_PATH, text, base ?? null);
			} catch (error) {
				this.writeError = `Could not save agent-manager.json: ${errorText(error)}`;
				taskCx.notify();
				return;
			}
			this.managerText = text;
			this.managerError = null;
			this.disabled = next;
			this.permissions = parsed.permissions;
			this.herdrEnv = parsed.herdrEnv;
			this.writeError = null;
			this.shareInventory();
			taskCx.notify();
		});
	}
	setHerdrEnv(enabled, cx) {
		if (this.herdrEnvSaving || this.persisting || this.managerError || this.herdrEnv === enabled) return;
		this.herdrEnvSaving = true;
		cx.spawn(async (taskCx) => {
			try {
				const latest = await readSettingsText(MANAGER_PATH, this.managerText);
				const base = latest === void 0 ? this.managerText : latest;
				const parsed = parseManagerConfig(base);
				if ("error" in parsed) {
					this.managerError = parsed.error;
					return;
				}
				const text = serializeManagerConfig(parsed.disabled, parsed.permissions, enabled);
				await writeSettingsText(MANAGER_PATH, text, base ?? null);
				this.managerText = text;
				this.disabled = parsed.disabled;
				this.permissions = parsed.permissions;
				this.herdrEnv = enabled;
				this.managerError = null;
				this.writeError = null;
				this.shareInventory();
			} catch (error) {
				this.writeError = `Could not save agent-manager.json: ${errorText(error)}`;
			} finally {
				this.herdrEnvSaving = false;
				taskCx.notify();
			}
		});
	}
	permissionBlocked(cx) {
		if (!this.anyDirty()) return false;
		this.flashPermission("Save or cancel your command edits first: a permission change rewrites the same command.", "blocked", cx);
		return true;
	}
	flashPermission(text, tone, cx, retry = null) {
		this.permissionNotice = {
			text,
			tone,
			retry
		};
		cx.notify();
		this.after(cx, AGENT_SETTINGS__PERMISSION_NOTICE_DURATION_MS, () => {
			if (this.permissionNotice?.text === text && !this.permissionNotice.retry) {
				this.permissionNotice = null;
				cx.notify();
			}
		});
	}
	permissionReady(cx) {
		if (this.herdrEnvSaving) {
			this.flashPermission("Wait for the agent environment setting to save first.", "blocked", cx);
			return false;
		}
		if (this.programsError) {
			this.flashPermission("programs.json is invalid; fix it before changing permissions.", "blocked", cx);
			return false;
		}
		if (this.managerError) {
			this.flashPermission("agent-manager.json is invalid; fix it before changing permissions.", "blocked", cx);
			return false;
		}
		return true;
	}
	setPermissionMenu(id, open, cx) {
		if (open) this.permissionOpen = id;
		else if (this.permissionOpen === id) this.permissionOpen = null;
		this.permissionActive = -1;
		cx.notify();
	}
	permissionMenuItems() {
		const rows = this.allRows().all;
		if (this.permissionOpen === "default") return defaultPermissionItems(this, rows.filter((row) => row.supports));
		const row = rows.find((candidate) => candidate.key === this.permissionOpen);
		return row ? agentPermissionItems(this, row) : [];
	}
	onPermissionKey(key, cx) {
		const items = this.permissionMenuItems();
		if (!items.length) return false;
		const at = this.permissionActive ?? -1;
		if (key === "down") this.permissionActive = (at + 1) % items.length;
		else if (key === "up") this.permissionActive = at <= 0 ? items.length - 1 : at - 1;
		else if (key === "enter" && at >= 0) {
			this.permissionOpen = null;
			items[at].onPick(cx);
		} else if (key === "escape") this.permissionOpen = null;
		else return false;
		cx.notify();
		return true;
	}
	async writePrograms(runs, cx) {
		if (!runs || runs.size === 0) return true;
		const latest = await readSettingsText(PROGRAMS_PATH, this.programsText);
		const base = latest === void 0 ? this.programsText : latest;
		const written = writeRunOverrides(base, [...runs]);
		if ("error" in written) {
			this.flashPermission(written.error, "blocked", cx);
			return false;
		}
		try {
			await writeSettingsText(PROGRAMS_PATH, written.text, base ?? null);
		} catch (error) {
			this.flashPermission(`Could not save programs.json: ${errorText(error)}. Nothing was changed.`, "blocked", cx);
			return false;
		}
		if (!this.pendingPermissions) this.programsText = written.text;
		this.programsError = null;
		this.pendingProgramsText = void 0;
		this.externalConflict = false;
		this.writeError = null;
		return true;
	}
	async writePermissions(next, cx) {
		const latest = await readSettingsText(MANAGER_PATH, this.managerText);
		const base = latest === void 0 ? this.managerText : latest;
		const parsed = parseManagerConfig(base);
		if ("error" in parsed) {
			this.writeError = `agent-manager.json is invalid: ${parsed.error}`;
			return false;
		}
		const text = serializeManagerConfig(parsed.disabled, next, parsed.herdrEnv);
		try {
			await writeSettingsText(MANAGER_PATH, text, base ?? null);
		} catch (error) {
			this.flashPermission(`Could not save agent-manager.json: ${errorText(error)}. The command change is kept.`, "blocked", cx);
			return false;
		}
		this.managerText = text;
		this.managerError = null;
		this.disabled = parsed.disabled;
		this.herdrEnv = parsed.herdrEnv;
		if (!this.pendingPermissions) this.permissions = next;
		this.writeError = null;
		return true;
	}
	applyPermissionChange(runs, permissions, cx) {
		if (runs.size > 0) {
			const written = writeRunOverrides(this.programsText, [...runs]);
			if ("error" in written) {
				this.flashPermission(written.error, "blocked", cx);
				return false;
			}
			this.applyPrograms(written.text);
		}
		this.permissions = permissions;
		this.pendingRuns ??= /* @__PURE__ */ new Map();
		for (const [key, command] of runs) this.pendingRuns.set(key, command);
		this.pendingPermissions = permissions;
		this.persisting = (this.persisting ?? 0) + 1;
		return true;
	}
	persistPermissions(cx, retry) {
		const flush = async () => {
			const runs = this.pendingRuns ?? /* @__PURE__ */ new Map();
			const permissions = this.pendingPermissions;
			if (!permissions) return true;
			this.pendingRuns = /* @__PURE__ */ new Map();
			this.pendingPermissions = null;
			return await this.writePrograms(runs, cx) && await this.writePermissions(permissions, cx);
		};
		const done = (this.writeChain ?? Promise.resolve()).then(flush);
		this.writeChain = done.then(() => {}, () => {});
		return done.then(async (ok) => {
			this.persisting -= 1;
			if (!ok) this.persistFailed = true;
			if (this.persisting > 0) return ok;
			if (this.persistFailed) {
				this.persistFailed = false;
				await this.reloadFromDisk(cx);
				if (this.permissionNotice) this.permissionNotice.retry = retry;
			}
			try {
				this.syncEditors();
				this.shareInventory();
			} catch {}
			cx.notify();
			return ok;
		});
	}
	async reloadFromDisk(cx) {
		const [programs, manager] = await Promise.all([readSettingsFile(PROGRAMS_PATH), readSettingsFile(MANAGER_PATH)]);
		if (programs !== void 0) {
			this.programsText = void 0;
			this.applyPrograms(programs);
		}
		if (manager !== void 0) {
			this.managerText = void 0;
			this.applyManager(manager);
		}
		cx.notify();
	}
	async setDefaultPermission(choice, cx) {
		this.permissionOpen = null;
		if (!this.permissionReady(cx) || this.permissionBlocked(cx)) return false;
		const plan = planDefaultPermission(this.allRows().all.filter((row) => row.supports), choice);
		if (!this.applyPermissionChange(plan.runs, {
			default: choice,
			overrides: {}
		}, cx)) return false;
		this.flashPermission(defaultPermissionNotice(plan), "muted", cx);
		return this.persistPermissions(cx, (retryCx) => this.setDefaultPermission(choice, retryCx));
	}
	async setAgentPermission(row, choice, cx) {
		this.permissionOpen = null;
		if (!this.permissionReady(cx) || this.permissionBlocked(cx)) return false;
		const permissions = this.currentPermissions();
		const target = choice === "default" ? permissions.default : choice;
		if (!(permissionChoices(row.key) ?? []).includes(target)) return false;
		const next = withPermission(row.key, row.run, target);
		const runs = next && !sameRun(next, row.run) ? /* @__PURE__ */ new Map([[row.key, next]]) : /* @__PURE__ */ new Map();
		const overrides = { ...permissions.overrides };
		if (choice === "default") delete overrides[row.key];
		else overrides[row.key] = choice;
		if (!this.applyPermissionChange(runs, {
			default: permissions.default,
			overrides
		}, cx)) return false;
		this.flashPermission(`${row.name} now uses ${PERMISSION_LABELS[target].toLowerCase()}.`, "muted", cx);
		return this.persistPermissions(cx, (retryCx) => {
			const fresh = this.allRows().all.find((candidate) => candidate.key === row.key) ?? row;
			return this.setAgentPermission(fresh, choice, retryCx);
		});
	}
	makeCard(id, record) {
		const card = {
			id,
			retired: false,
			open: false,
			touched: false,
			testing: false,
			status: null,
			replacing: false,
			reveal: false,
			autoName: "",
			iconWork: Promise.resolve(),
			name: InputState.new({ placeholder: "Name" }),
			host: InputState.new({ placeholder: "http://127.0.0.1:8000/v1" }),
			key: InputState.new({ placeholder: "API key" }),
			link: InputState.new({ placeholder: "https://github.com/owner/repo" }),
			fetched: {
				link: "",
				path: ""
			}
		};
		card.key.set_masked(true);
		this.fillCard(card, record);
		for (const input of [
			card.name,
			card.host,
			card.key,
			card.link
		]) {
			input.on("change", (_event, cx) => {
				card.touched = true;
				card.status = null;
				cx.notify();
			});
			input.on("focus", (_event, cx) => {
				this.typing = true;
				cx.notify();
			});
			input.on("blur", (_event, cx) => {
				this.typing = false;
				cx.notify();
			});
			input.on("submit", (_event, cx) => this.saveCard(card, cx));
		}
		card.link.on("blur", (_event, cx) => this.linkChanged(card, cx));
		return card;
	}
	fillCard(card, record) {
		card.name.set_value(record?.name ?? "");
		card.host.set_value(record?.host ?? "");
		card.key.set_value("");
		const link = recordLink(record);
		card.link.set_value(link);
		const info = linkInfo(link);
		card.fetched = {
			link: "error" in info ? "" : info.link,
			path: record?.iconPath ?? ""
		};
	}
	applyProviders(text, readAt = Date.now()) {
		if (text === void 0 || text === this.providerText || readAt <= this.providerWrittenAt) return false;
		this.providerText = text;
		const parsed = parseProviderFile(text);
		this.providers = "error" in parsed ? {} : parsed.providers;
		this.providersError = "error" in parsed ? parsed.error : null;
		this.reconcileProviderCards();
		return true;
	}
	reconcileProviderCards() {
		for (const id of [...this.cards.keys()]) if (!Object.hasOwn(this.providers, id)) {
			this.cards.delete(id);
			this.providerHealth.delete(id);
		}
		if (this.selectedProviderId && !Object.hasOwn(this.providers, this.selectedProviderId)) this.selectedProviderId = null;
		for (const [id, record] of Object.entries(this.providers)) {
			const card = this.cards.get(id);
			if (!card) this.cards.set(id, this.makeCard(id, record));
			else if (!card.touched) this.fillCard(card, record);
		}
		if (!this.selectedProviderId && this.sidebarSelection === "providers" && !this.adding) this.selectedProviderId = Object.keys(this.providers)[0] ?? null;
	}
	providerHealthState(id) {
		return this.providerHealth.get(id) ?? (this.providers[id]?.verifiedAt ? {
			state: "healthy",
			checkedAt: this.providers[id].verifiedAt,
			models: this.providers[id].models
		} : {
			state: "unknown",
			models: this.providers[id]?.models ?? []
		});
	}
	selectProvider(id, cx) {
		this.selectedProviderId = id;
		if (id) this.refreshProviderHealth(id, cx);
		cx?.notify();
	}
	async refreshProviderHealth(id, cx) {
		const record = this.providers[id];
		if (!record || this.providerChecks.has(id)) return;
		this.providerChecks.add(id);
		const previous = this.providerHealthState(id);
		this.providerHealth.set(id, {
			...previous,
			state: "checking"
		});
		cx?.notify();
		const result = await testProviderModels(record.host, record.apiKey);
		this.providerChecks.delete(id);
		if (this.providers[id] !== record) return;
		this.providerHealth.set(id, result.ok ? {
			state: "healthy",
			checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
			models: result.models
		} : {
			state: "unhealthy",
			checkedAt: (/* @__PURE__ */ new Date()).toISOString(),
			models: previous.models ?? record.models ?? [],
			error: result.error
		});
		cx?.notify();
	}
	showCardStatus(card, cx, tone, text) {
		card.status = {
			tone,
			text
		};
		cx?.notify();
	}
	async linkChanged(card, cx) {
		const info = linkInfo(card.link.value());
		if ("error" in info) return this.showCardStatus(card, cx, "blocked", info.error);
		const name = card.name.value().trim();
		if (info.name && (name === "" || name === card.autoName)) {
			card.name.set_value(info.name);
			card.autoName = info.name;
		}
		card.status = info.iconUrl ? {
			tone: "muted",
			text: "Finding the icon…"
		} : null;
		cx?.notify();
		await this.refreshIcon(card, info);
		if (card.status?.text === "Finding the icon…") card.status = null;
		cx?.notify();
	}
	readCardInput(card) {
		const host = validateHost(card.host.value());
		if ("error" in host) return { error: host.error };
		const previous = card.id ? this.providers[card.id] : null;
		const key = card.key.value().trim() || previous?.apiKey || "";
		if (!key) return { error: "Enter the API key." };
		const info = linkInfo(card.link.value());
		if ("error" in info) return { error: info.error };
		const name = card.name.value().trim() || info.name || new URL(host.host).hostname;
		return {
			host: host.host,
			key,
			info,
			name
		};
	}
	async saveCard(card, cx) {
		if (card.testing || card.retired) return;
		const input = this.readCardInput(card);
		if ("error" in input) return this.showCardStatus(card, cx, "blocked", input.error);
		card.testing = true;
		card.status = null;
		cx?.notify();
		try {
			const verdict = await testProviderModels(input.host, input.key);
			if (!verdict.ok) {
				this.showCardStatus(card, cx, "blocked", verdict.error);
				return;
			}
			await this.refreshIcon(card, input.info);
			const saved = await this.saveProvider(card, {
				name: input.name,
				host: input.host,
				key: input.key,
				link: input.info.link,
				models: verdict.models,
				modelInfo: verdict.modelInfo ?? {}
			});
			if (saved) this.adoptSavedCard(card, saved);
		} catch (error) {
			this.showCardStatus(card, cx, "blocked", errorText(error) || "Could not save provider.");
		} finally {
			card.testing = false;
			cx?.notify();
		}
	}
	adoptSavedCard(card, saved) {
		if (!card.id) {
			const wasActiveDraft = this.adding === card && this.sidebarSelection === "providers";
			if (this.adding === card) this.adding = null;
			this.cards.set(saved.id, card);
			card.id = saved.id;
			if (this.newProviderCard === card) this.newProviderCard = this.makeCard(null, null);
			if (wasActiveDraft) {
				this.selectedProviderId = saved.id;
				this.selectedProviderBeforeAdd = null;
			}
		}
		this.providerHealth.set(card.id, {
			state: "healthy",
			checkedAt: saved.record.verifiedAt,
			models: saved.record.models
		});
		card.touched = false;
		card.replacing = false;
		card.reveal = false;
		card.key.set_masked(true);
		card.key.set_value("");
		card.status = saved.error ? {
			tone: "blocked",
			text: saved.error
		} : {
			tone: "done",
			text: `Saved · ${saved.record.models.length} models`
		};
	}
	async saveProvider(card, input) {
		const iconPath = card.fetched.link === input.link ? card.fetched.path : "";
		const saved = card.id === null ? await addProviderRecord(input, iconPath) : await updateProviderRecord(card.id, input, iconPath);
		if (!saved.ok) {
			this.showCardStatus(card, void 0, "blocked", saved.error);
			return;
		}
		this.applyProviderMutation(saved);
		return {
			id: saved.id,
			record: saved.record,
			error: null
		};
	}
	async deleteProvider(card, cx) {
		if (card.testing) return;
		const id = card.id;
		if (!id) return this.showCardStatus(card, cx, "blocked", "No provider is saved.");
		const removed = await deleteProviderRecord(id, card.fetched.path);
		if (!removed.ok) return this.showCardStatus(card, cx, "blocked", removed.error);
		this.applyProviderMutation(removed);
		this.providerHealth.delete(id);
		if (this.selectedProviderId === id) this.selectedProviderId = Object.keys(this.providers)[0] ?? null;
		this.cards.delete(id);
		cx?.notify();
	}
	applyProviderMutation(mutation) {
		this.providerText = mutation.text;
		this.providerWrittenAt = Date.now();
		this.providers = mutation.providers;
	}
	refreshIcon(card, info) {
		if (card.retired) return Promise.resolve();
		card.iconWork = card.iconWork.then(() => this.updateIconPreview(card, info));
		return card.iconWork;
	}
	async previewIconPath(card, info) {
		let iconUrl = info.iconUrl;
		if (iconUrl) try {
			iconUrl = await resolveProviderIconUrl(info);
		} catch {
			iconUrl = info.iconUrl;
		}
		if (card.retired) return null;
		const path = iconUrl ? await downloadProviderIcon(iconUrl) : null;
		if (card.retired) return path;
		if (path || !info.iconUrl || iconUrl === info.iconUrl) return path;
		return downloadProviderIcon(info.iconUrl);
	}
	async updateIconPreview(card, info) {
		if (card.retired || card.fetched.link === info.link) return;
		const path = await this.previewIconPath(card, info);
		if (card.retired) {
			const retiredIcon = ownedProviderIcon(path);
			if (retiredIcon) await removeSettingsFile(retiredIcon);
			return;
		}
		const old = ownedProviderIcon(card.fetched.path);
		const savedIcon = card.id ? this.providers[card.id]?.iconPath : void 0;
		if (old && old !== ownedProviderIcon(savedIcon)) await removeSettingsFile(old);
		card.fetched = {
			link: info.link,
			path: path ?? ""
		};
	}
	handleKeyDown(event, cx) {
		if (this.typing) return false;
		const key = String(event.key ?? "");
		if (this.permissionOpen && this.onPermissionKey(key, cx)) return true;
		const rows = [
			{ key: GLOBAL_SELECTION_KEY },
			...agentListRows(this.allRows().all),
			...this.unofficialRows(),
			{ key: "providers" }
		];
		const at = Math.max(0, rows.findIndex((row) => row.key === this.sidebarSelection));
		const move = listItemMove(key);
		if (move) this.selectSidebarRow(rows[move(at, rows.length)].key, cx);
		else if (key === "enter") this.selectSidebarRow(rows[at].key, cx);
		else if (key === "space" || key === " ") {
			if (rows[at].installed) this.toggleEnabled(rows[at], cx);
		} else if (key.toLowerCase() === "r") this.refresh(cx);
		else return false;
		return true;
	}
	applyRowKey(key, { rows, at, current }, cx) {
		const move = listItemMove(key);
		if (move) this.focusKey = rows[move(at, rows.length)].key;
		else if (key === "space" || key === " ") this.toggleEnabled(current, cx);
		else if (key.toLowerCase() === "r") this.refresh(cx);
		else if (key === "escape") return this.expanded.delete(current.key);
		else return false;
		return true;
	}
	scrollToFocus() {
		const split = this.allRows();
		const installedIndex = split.installed.findIndex((row) => row.key === this.focusKey);
		if (installedIndex >= 0) {
			this.installedScroll.scroll_to_item(installedIndex);
			return;
		}
		const availableIndex = split.available.findIndex((row) => row.key === this.focusKey);
		if (availableIndex >= 0) this.availableScroll.scroll_to_item(availableIndex);
	}
	button(id, label, t, onActivate, options = {}) {
		return Button.new(id).disabled(Boolean(options.disabled)).h(options.height ?? 28).px(options.px ?? 10).gap(6).flex_none().items_center().justify_center().rounded(6).border_1().border_color(options.primary ? t.accent : t.border).bg(options.primary ? t.solid : "#00000000").text_size(options.size ?? 12).font_medium().text_color(options.primary ? t.solid_foreground : options.color ?? t.foreground).when(!options.disabled, (el) => el.cursor_pointer().hover((s) => s.bg(options.primary ? t.solid : t.hover))).when(options.disabled, (el) => el.opacity(.45)).role("button").accessibility_label(label).tooltip(label).when(!options.disabled, (el) => el.on_click((event, cx) => onActivate(event, cx))).child(label);
	}
	toggle(row, t) {
		const installed = Boolean(row.installed);
		const on = installed && row.enabled;
		const verb = on ? "Disable" : "Enable";
		return SettingsToggleSwitch(`${AGENT_SETTINGS__AGENT_AVAILABILITY_SWITCH_ID_PREFIX}${row.key}`, installed ? `${row.name} availability` : `${row.name} is unavailable; not installed`, {
			t,
			checked: on,
			disabled: !installed,
			tooltip: installed ? `${verb} ${row.name}` : `Install ${row.name} first; this switch is unavailable until its CLI is installed`,
			onActivate: (_event, cx) => {
				cx.stop_propagation();
				this.toggleEnabled(row, cx);
			}
		});
	}
	catalog(rows, t, listName) {
		const viewport = listViewportHeight(rows.length, rows.some((row) => this.expanded.has(row.key)));
		const id = `${AGENT_SETTINGS__AGENT_CATALOG_LIST_ID_PREFIX}${listName}`;
		const list = v_flex().id(id).track_scroll(listName === "installed" ? this.installedScroll : this.availableScroll).w_full().pl(10).pr(18).when(viewport, (el) => el.absolute().inset_0().overflow_y_scroll()).children(rows.map((row, index) => this.row(row, t, index === rows.length - 1)));
		return div().w_full().flex_none().relative().rounded(10).border_1().border_color(t.border).bg(t.surface).overflow_hidden().when(viewport, (el) => el.h(viewport ?? 0).on_scroll_wheel((_e, cx) => cx.stop_propagation())).child(list).when(viewport, (el) => el.child(Scrollbar.vertical(id).absolute().inset_0()));
	}
	unofficialRow(t, installed) {
		const enabled = Boolean(installed) && !this.disabled.has("freebuff");
		const row = {
			key: FREEBUFF__APP_ID,
			name: FREEBUFF__AGENT_NAME,
			installed,
			enabled
		};
		const mono = monoFont();
		return div().w_full().flex_none().rounded(10).border_1().border_color(t.border).bg(t.surface).child(h_flex().w_full().h(56 - 12).my(6).px(18).gap(12).items_center().child(h_flex().w(32).h(32).flex_none().items_center().justify_center().rounded(8).border_1().border_color(t.border).child(logoIcon({
			name: FREEBUFF__TERMINAL_LABEL,
			icon: FREEBUFF__ICON_PATH
		}, 18, t))).child(v_flex().flex_1().min_w(0).gap(3).child(div().text_size(13).font_medium().text_color(t.foreground).child(FREEBUFF__TERMINAL_LABEL)).child(div().min_w(0).truncate().font_family(mono).text_size(11).text_color(t.muted).child(FREEBUFF__TERMINAL_LABEL))).child(this.toggle(row, t)));
	}
	commandLine(row, t, quiet) {
		const mono = monoFont();
		const effective = formatArgv(row.run);
		const commandText = () => div().min_w(0).truncate().font_family(mono).text_size(11).text_color(t.muted);
		if (!row.customized || !row.defaultCmd) return commandText().when(quiet, (el) => el.opacity(.45)).child(effective);
		const effectiveCommandText = commandText().child(effective);
		return h_flex().min_w(0).gap(6).when(quiet, (el) => el.opacity(.45)).child(div().flex_none().font_family(mono).text_size(11).text_color(t.dim).line_through().child(formatArgv(row.defaultCmd))).when(row.override, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child("→")).child(effectiveCommandText));
	}
	row(row, t, last = false) {
		return agentSettingsListItem(this, row, t, last);
	}
	providersView() {
		return providersPageView(this);
	}
	providerCard(card, t) {
		return providerCardView(this, card, t);
	}
	modelProvidersCard(t) {
		return modelProvidersView(this, t);
	}
	async readLiteLLMStatus() {
		try {
			const status = await readLiteLLMGatewayStatus();
			this.litellmStatus = status;
			this.litellmEnabled = status.enabled === true;
			this.litellmMode = status.mode === "remote" || status.mode === "quickstart" ? status.mode : "quickstart";
			this.litellmHasApiKey = status.mode === "remote" && status.hasApiKey === true;
			if (!this.litellmRemoteDirty && status.mode === "remote") {
				this.litellmLoadingHost = true;
				this.litellmHost.set_value(status.host ?? "");
				this.litellmLoadingHost = false;
			}
		} catch {
			this.litellmStatus = { error: "Could not read LiteLLM status." };
		} finally {
			this.litellmCheckedAt = Date.now();
		}
	}
	async refreshLiteLLMStatus(cx) {
		if (this.litellmBusy) return;
		this.litellmBusy = true;
		this.litellmError = null;
		cx.notify();
		await this.readLiteLLMStatus();
		this.litellmBusy = false;
		cx.notify();
	}
	async setLiteLLMMode(mode, cx) {
		if (this.litellmBusy || this.litellmEnabled || !LITELLM_MODES.includes(mode) || mode === this.litellmMode) return;
		this.litellmBusy = true;
		this.litellmError = null;
		cx.notify();
		try {
			await setLiteLLMGatewayMode(mode);
			this.litellmMode = mode;
			await this.readLiteLLMStatus();
		} catch (error) {
			this.litellmError = errorText(error) || "Could not save LiteLLM mode.";
		} finally {
			this.litellmBusy = false;
			cx.notify();
		}
	}
	async saveRemoteLiteLLM(cx) {
		if (this.litellmBusy) return;
		const { host, apiKey, problem } = this.remoteInputs();
		if (problem) {
			this.litellmError = problem;
			cx.notify();
			return;
		}
		this.litellmBusy = true;
		this.litellmError = null;
		cx.notify();
		try {
			this.applyRemoteStatus(await saveRemoteLiteLLMSettings(host, apiKey));
		} catch (error) {
			this.litellmError = errorText(error) || "Could not save existing LiteLLM settings.";
		} finally {
			this.litellmBusy = false;
			cx.notify();
		}
	}
	remoteInputs() {
		const host = this.litellmHost.value().trim();
		const apiKey = this.litellmApiKey.value();
		return {
			host,
			apiKey,
			problem: !host || this.litellmReplaceKey && !apiKey || !this.litellmHasApiKey && !apiKey ? "Enter the existing LiteLLM host and API key." : null
		};
	}
	applyRemoteStatus(status) {
		this.litellmMode = "remote";
		this.litellmEnabled = status.enabled === true;
		this.litellmStatus = status;
		this.litellmHasApiKey = status.hasApiKey === true;
		this.litellmReplaceKey = false;
		this.litellmApiKey.set_value("");
		this.litellmRemoteDirty = false;
	}
	async toggleLiteLLM(cx) {
		if (this.litellmBusy) return;
		const problem = this.litellmEnableError();
		if (problem) {
			this.litellmError = problem;
			cx.notify();
			return;
		}
		this.litellmBusy = true;
		this.litellmError = null;
		cx.notify();
		try {
			const saved = await toggleLiteLLMGateway(!this.litellmEnabled);
			this.litellmEnabled = saved.enabled === true;
			this.litellmMode = saved.mode === "remote" || saved.mode === "quickstart" ? saved.mode : "quickstart";
		} catch (error) {
			this.litellmError = errorText(error) || "Could not save LiteLLM setting.";
		} finally {
			this.litellmBusy = false;
			cx.notify();
		}
	}
	litellmEnableError() {
		if (this.litellmEnabled) return null;
		if (this.litellmMode === "remote") return this.remoteEnableError();
		if (this.litellmMode === "quickstart") return this.quickstartEnableError();
		return null;
	}
	remoteEnableError() {
		if (this.litellmRemoteDirty) return "Save and check the existing server before enabling LiteLLM.";
		const remote = this.litellmStatus?.remote;
		if (!remote?.healthy) return "Save and check a reachable existing server before enabling it.";
		if (remote.models.length === 0) return "The existing server advertises no models. Add one before enabling it.";
		return null;
	}
	quickstartEnableError() {
		const remote = this.litellmStatus?.remote;
		if (!remote?.healthy) return remote?.error ?? "Start the LiteLLM quickstart on this Mac, then check it again.";
		if (remote.models.length === 0) return "The quickstart advertises no models. Add one in its Admin UI before enabling it.";
		return null;
	}
	cancelNewCard(card, cx) {
		if (card.testing) {
			if (this.adding === card) {
				this.adding = null;
				this.selectedProviderId = this.selectedProviderBeforeAdd;
				this.selectedProviderBeforeAdd = null;
			}
			return false;
		}
		const isCurrentDraft = this.newProviderCard === card;
		card.retired = true;
		this.adding = null;
		this.selectedProviderId = this.selectedProviderBeforeAdd;
		this.selectedProviderBeforeAdd = null;
		if (isCurrentDraft) {
			this.newProviderCard = null;
			cx.spawn(async (taskCx) => {
				const cleanup = (async () => {
					await card.iconWork.catch(() => {});
					const path = ownedProviderIcon(card.fetched.path);
					if (path) await removeSettingsFile(path);
				})();
				await taskCx.sleep(1);
				this.newProviderCard = this.makeCard(null, null);
				if (this.addRequested) {
					this.addRequested = false;
					this.adding = this.newProviderCard;
					this.adding.open = true;
					this.selectedProviderId = null;
					this.sidebarSelection = "providers";
				}
				taskCx.notify();
				await cleanup;
			});
		}
		cx.notify();
		return true;
	}
	showTerminals() {
		run(HERDR__COMMAND_ID.layoutSelect, {
			stack: LAYOUT__MAIN_CONTENT_ID,
			child: LAYOUT__TERMINAL_PAGE_ID
		});
	}
	permissionsCard(rows, t) {
		return permissionsCardView(this, rows, t);
	}
	editor(row, editor, t) {
		return agentCommandEditorForm(this, row, editor, t);
	}
	uninstallSection(row, t) {
		return agentUninstallSection(this, row, t);
	}
	unofficialRows() {
		const agent = this.agents?.find((a) => a.key === FREEBUFF__APP_ID);
		const runOverride = this.programsText === void 0 ? null : readRunOverride(this.programsText, FREEBUFF__APP_ID);
		const configured = runOverride && !("error" in runOverride) ? runOverride.run : null;
		const installed = typeof this.freebuffInstalled === "boolean" ? this.freebuffInstalled : agent?.installed;
		return [{
			key: FREEBUFF__APP_ID,
			name: FREEBUFF__AGENT_NAME,
			icon: FREEBUFF__ICON_PATH,
			homepage: FREEBUFF__HOMEPAGE,
			run: configured ?? agent?.run ?? [...FREEBUFF__RUN],
			installed,
			enabled: Boolean(installed) && !this.disabled.has("freebuff"),
			supports: false,
			permission: "own",
			permissionOverride: false
		}];
	}
	selectSidebarRow(key, cx) {
		this.sidebarSelection = key;
		this.focusKey = key === "global" ? null : key;
		this.permissionOpen = null;
		this.handle?.focus();
		cx.notify();
	}
	harnessFor(row, cx) {
		if (this.harnesses.has(row.key)) return this.harnesses.get(row.key) ?? null;
		if (this.harnessPending.has(row.key) || checking()) return null;
		this.harnessPending.add(row.key);
		cx.spawn(async (taskCx) => {
			try {
				await taskCx.sleep(1);
				const controller = new Harness();
				controller.settingsContext = {
					key: row.key,
					name: row.name,
					argv: row.run,
					icon: row.icon,
					tint: row.tint
				};
				controller.init({}, taskCx);
				this.harnesses.set(row.key, controller);
			} catch (e) {
				this.harnesses.set(row.key, { initError: errorText(e) });
			} finally {
				this.harnessPending.delete(row.key);
				taskCx.notify();
			}
		});
		return null;
	}
	agentDetail(row, t, cx) {
		return agentDetailView(this, row, t, cx);
	}
	harnessView(row, t, cx) {
		const harness = this.harnessFor(row, cx);
		if (!harness) return empty("Loading harness settings…", t);
		if ("initError" in harness) return empty(harness.initError, t);
		const settingsContext = harness.settingsContext;
		if (!settingsContext) return empty("Harness settings are unavailable.", t);
		settingsContext.herdrEnv = this.herdrEnv;
		return harness.renderSettings(t, cx, {
			argv: row.run,
			format: formatArgv,
			copy: copyText,
			enabled: row.enabled
		});
	}
	isAddProviderRequest(key) {
		return key === "provider-action:add" || key === `${"provider:"}add` && !Object.hasOwn(this.providers, "add");
	}
	openRequestedAgent(key, cx) {
		const addProvider = this.isAddProviderRequest(key);
		if (!addProvider && this.adding) {
			const draft = this.adding;
			if (!this.cancelNewCard(draft, cx)) this.adding = null;
		}
		if (addProvider) this.openProviderAdd();
		else if (key.startsWith("provider:")) this.openProvider(key.slice(PROVIDER_SELECTION_KEY_PREFIX.length));
		else this.openAgent(key);
		this.focusKey = this.sidebarSelection === "global" || this.sidebarSelection === "providers" ? null : this.sidebarSelection;
		this.permissionOpen = null;
		const prior = this.harnesses.get(this.sidebarSelection);
		if (prior && ("initError" in prior || !Object.values(prior.editors ?? {}).some((editor) => editor.dirty))) this.harnesses.delete(key);
		setShared("agent-manager.open-agent", null);
	}
	openProviderAdd() {
		this.sidebarSelection = "providers";
		if (!this.adding && !this.addRequested) this.selectedProviderBeforeAdd = this.selectedProviderId;
		this.addRequested = true;
		this.selectedProviderId = null;
		if (this.newProviderCard) {
			this.adding ??= this.newProviderCard;
			this.adding.open = true;
			this.addRequested = false;
		}
	}
	openProvider(id) {
		this.addRequested = false;
		this.sidebarSelection = "providers";
		this.selectedProviderId = Object.hasOwn(this.providers, id) ? id : Object.keys(this.providers)[0] ?? null;
		this.adding = null;
		this.selectedProviderBeforeAdd = null;
	}
	openAgent(key) {
		this.addRequested = false;
		this.sidebarSelection = key;
		if (key === "providers") this.selectedProviderId = Object.keys(this.providers)[0] ?? null;
	}
	toggleRequestedAgent(key, cx) {
		setShared("agent-manager.toggle-agent", null);
		const row = [...this.allRows().all, ...this.unofficialRows()].find((candidate) => candidate.key === key);
		if (row) this.toggleEnabled(row, cx);
	}
	syncSharedState() {
		let selectedKey = this.sidebarSelection;
		if (this.sidebarSelection === "providers") selectedKey = this.adding || !this.selectedProviderId ? ADD_PROVIDER_SELECTION_KEY : `${PROVIDER_SELECTION_KEY_PREFIX}${this.selectedProviderId}`;
		const selected = shared("agent-manager.selected");
		if (!hasStringKey(selected) || selected.key !== selectedKey) setShared("agent-manager.selected", { key: selectedKey });
		if (shared("agent-manager.litellm-enabled") !== this.litellmEnabled) setShared("agent-manager.litellm-enabled", this.litellmEnabled);
		const providerRows = Object.entries(this.providers).map(([id, record]) => ({
			id,
			name: record.name,
			iconPath: record.iconPath,
			health: this.providerHealthState(id).state
		}));
		if (JSON.stringify(shared("agent-manager.providers") ?? []) !== JSON.stringify(providerRows)) setShared("agent-manager.providers", providerRows);
	}
	render(cx) {
		if (this.providersPage) return this.providersView();
		const requestedAgent = shared("agent-manager.open-agent");
		if (hasStringKey(requestedAgent)) this.openRequestedAgent(requestedAgent.key, cx);
		const toggle = shared("agent-manager.toggle-agent");
		if (hasStringKey(toggle)) this.toggleRequestedAgent(toggle.key, cx);
		this.syncSharedState();
		return settingsPageView(this, theme(), cx);
	}
};

export { AgentManager as default };