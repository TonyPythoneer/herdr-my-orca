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
const MODEL_CATALOG__SCHEMA_VERSION = 4;
const AGENT_CONFIGURATION_FILE = "agent-config.json";
const MODEL_GATEWAY_FILE = "model-gateway.json";
const AGENT_MANAGER_FILE = "agent-manager.json";
const LITELLM_GATEWAY_SCRIPT = "mods/orca-agent-launch-options/litellm_gateway.py";
const PI_PROVIDER_SCRIPT = "mods/orca-agent-launch-options/pi-provider.js";
const AGENT_LOGO_ICON_FILES = {
	claude: "claude.svg",
	codex: "codex--orca-header.svg",
	opencode: "opencode.svg"
};

export { AGENT_CONFIGURATION_FILE, AGENT_LOGO_ICON_FILES, AGENT_MANAGER_FILE, BUILTIN_STYLES, EFFORT_LABEL, LITELLM_GATEWAY_SCRIPT, MODEL_CATALOG__SCHEMA_VERSION, MODEL_GATEWAY_FILE, NEW_STYLE, PI_PROVIDER_SCRIPT };
