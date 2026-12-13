import { PRODUCT_ASSET__ZAP_AGENT_FLYOUT_SVG } from "@/settings/definitions/product-assets";
import {
  AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_GAP_PX,
  AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_HORIZONTAL_PADDING_PX,
  AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_LABEL_TEXT_SIZE_PX,
  AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_TEXT_SIZE_PX,
  AGENT_LAUNCH_OPTIONS__DISABLED_TOGGLE_OPACITY,
  AGENT_LAUNCH_OPTIONS__FAST_ICON_SIZE_PX,
  AGENT_LAUNCH_OPTIONS__FAST_TOGGLE_WIDTH_PX,
  AGENT_LAUNCH_OPTIONS__TOGGLE_BORDER_RADIUS_PX,
  AGENT_LAUNCH_OPTIONS__TOGGLE_HEIGHT_PX,
} from "@/settings/ui-settings/agent-launch-option-toggles";
import { type Color, type Context, type Element } from "gpui-kit";

export type OptionToggleTheme = Record<string, Color>;

export type OptionToggleInput = {
  id: string;
  on: boolean;
  enabled: boolean;
  onToggle: (cx: Context) => void;
};

const toggleBorder = ({ on, enabled }: OptionToggleInput): Color => {
  if (!enabled) return $theme.border;
  return on ? $theme.accent : $theme.input;
};

type FastModeSizes = { widthPx?: number; heightPx?: number; iconSizePx?: number };

export function fastModeButton(
  input: OptionToggleInput,
  {
    widthPx = AGENT_LAUNCH_OPTIONS__FAST_TOGGLE_WIDTH_PX,
    heightPx = AGENT_LAUNCH_OPTIONS__TOGGLE_HEIGHT_PX,
    iconSizePx = AGENT_LAUNCH_OPTIONS__FAST_ICON_SIZE_PX,
  }: FastModeSizes = {},
): Element {
  const { id, on, enabled } = input;
  const fg = on && enabled ? $theme.accent_foreground : $theme.foreground;
  return (
    <h_flex
      id={id}
      w={widthPx}
      h={heightPx}
      justify_center
      rounded={AGENT_LAUNCH_OPTIONS__TOGGLE_BORDER_RADIUS_PX}
      border_1
      border_color={toggleBorder(input)}
      bg={on && enabled ? $theme.accent : $theme.raised}
      role="button"
      accessibility_label={`Fast: ${on ? "on" : "off"}`}
      cursor_pointer={enabled}
      on_click={enabled ? (_e, cx) => input.onToggle(cx) : undefined}
      opacity={enabled ? undefined : AGENT_LAUNCH_OPTIONS__DISABLED_TOGGLE_OPACITY}
    >
      <svg path={PRODUCT_ASSET__ZAP_AGENT_FLYOUT_SVG} size={iconSizePx} text_color={fg} />
    </h_flex>
  );
}

export function booleanOptionToggle(
  label: string,
  input: OptionToggleInput,
  { heightPx = AGENT_LAUNCH_OPTIONS__TOGGLE_HEIGHT_PX }: { heightPx?: number } = {},
): Element {
  const { id, on, enabled } = input;
  return (
    <h_flex items_center gap={AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_GAP_PX}>
      <div
        text_size={AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_LABEL_TEXT_SIZE_PX}
        text_color={$theme.dim}
      >
        {label}
      </div>
      <h_flex
        id={id}
        role="switch"
        accessibility_label={label}
        h={heightPx}
        px={AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_HORIZONTAL_PADDING_PX}
        rounded={AGENT_LAUNCH_OPTIONS__TOGGLE_BORDER_RADIUS_PX}
        border_1
        border_color={toggleBorder(input)}
        bg={on && enabled ? $theme.accent : $theme.raised}
        text_size={AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_TEXT_SIZE_PX}
        cursor_pointer={enabled}
        on_click={enabled ? (_e, cx) => input.onToggle(cx) : undefined}
        opacity={enabled ? undefined : AGENT_LAUNCH_OPTIONS__DISABLED_TOGGLE_OPACITY}
      >
        <div flex_none text_color={on && enabled ? $theme.accent_foreground : $theme.foreground}>
          {on ? "ON" : "OFF"}
        </div>
      </h_flex>
    </h_flex>
  );
}
