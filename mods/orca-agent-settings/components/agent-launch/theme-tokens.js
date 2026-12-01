import { AGENT_LAUNCH_OPTIONS__DANGER_COLOR_DARK, AGENT_LAUNCH_OPTIONS__DANGER_COLOR_LIGHT } from "./../../config/ui-settings/agent-launch-options.js";
import { themeColor } from "./../../primitives/theme-color.js";
import { settings, theme } from "herdr";

const dangerColor = () => settings()?.dark ? AGENT_LAUNCH_OPTIONS__DANGER_COLOR_DARK : AGENT_LAUNCH_OPTIONS__DANGER_COLOR_LIGHT;
const themeTokens = () => new Proxy(theme(), { get: (tokens, key) => themeColor(tokens[key]) });

export { dangerColor, themeTokens };
