import {
  PRODUCT_OUTPUT__LITELLM_GATEWAY_SCRIPT,
  PRODUCT_OUTPUT__PI_PROVIDER_SCRIPT,
} from "./product-assets.js";
import { MOD__ORCA_HEADER_ID } from "./mod-ids.js";

export const EFFORT_LABEL: Record<string, string> = {
  "": "Default",
  off: "Off",
  minimal: "Min",
  low: "Low",
  medium: "Med",
  high: "High",
  xhigh: "XHigh",
  max: "Max",
  ultra: "Ultra",
};
export const BUILTIN_STYLES = ["default", "Explanatory", "Learning"];
export const NEW_STYLE = "+ New style…";
export const MODEL_CATALOG__SCHEMA_VERSION = 4;
export const AGENT_CONFIGURATION_FILE = "agent-config.json";
export const MODEL_GATEWAY_FILE = "model-gateway.json";
export const AGENT_MANAGER_FILE = "agent-manager.json";
export const LITELLM_GATEWAY_SCRIPT = PRODUCT_OUTPUT__LITELLM_GATEWAY_SCRIPT;
export const PI_PROVIDER_SCRIPT = PRODUCT_OUTPUT__PI_PROVIDER_SCRIPT;
export const AGENT_LOGO_ICON_FILES: Record<string, string> = {
  claude: "claude.svg",
  codex: `codex--${MOD__ORCA_HEADER_ID}.svg`,
  opencode: "opencode.svg",
};
