import { Color } from "gpui-kit";
import { settings } from "herdr";
import {
  AGENT_LAUNCH_OPTIONS__DANGER_COLOR_DARK,
  AGENT_LAUNCH_OPTIONS__DANGER_COLOR_LIGHT,
} from "@/settings/ui-settings/agent-launch-options";

export const dangerColor = (): Color =>
  settings()?.dark
    ? AGENT_LAUNCH_OPTIONS__DANGER_COLOR_DARK
    : AGENT_LAUNCH_OPTIONS__DANGER_COLOR_LIGHT;
