import { Color } from "gpui-kit";
import { settings } from "herdr";
import {
  AGENT_LAUNCH_OPTIONS__DANGER_COLOR_DARK,
  AGENT_LAUNCH_OPTIONS__DANGER_COLOR_LIGHT,
} from "@/config/ui-settings/agent-launch-options";
import { readTheme } from "@/ui/runtime/theme-color";

export type ThemeTokens = Record<string, Color> & { accent: Color; surface: Color; hover: Color };

export const dangerColor = (): Color =>
  settings()?.dark
    ? AGENT_LAUNCH_OPTIONS__DANGER_COLOR_DARK
    : AGENT_LAUNCH_OPTIONS__DANGER_COLOR_LIGHT;

export const themeTokens = (): ThemeTokens =>
  new Proxy(readTheme(), { get: (tokens, key: string) => tokens[key] }) as ThemeTokens;
