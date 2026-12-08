import { PRODUCT_ASSET__ZAP_AGENT_FLYOUT_SVG } from "@/config/definitions/product-assets";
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
} from "@/config/ui-settings/agent-launch-option-toggles";
import { type Color, type Context, type Element } from "gpui-kit";

export type OptionToggleTheme = Record<string, Color>;

export type OptionToggleInput = {
  id: string;
  on: boolean;
  enabled: boolean;
  t: OptionToggleTheme;
  onToggle: (cx: Context) => void;
};

const toggleBorder = ({ on, enabled, t }: OptionToggleInput): Color => {
  if (!enabled) return t.border;
  return on ? t.accent : t.input;
};

const withToggleActivation = (
  element: Element,
  { enabled, onToggle }: OptionToggleInput,
): Element =>
  element
    .when(enabled, (el) => el.cursor_pointer().on_click((_e, cx) => onToggle(cx)))
    .when(!enabled, (el) => el.opacity(AGENT_LAUNCH_OPTIONS__DISABLED_TOGGLE_OPACITY));

type FastModeSizes = { widthPx?: number; heightPx?: number; iconSizePx?: number };

export function fastModeButton(
  input: OptionToggleInput,
  {
    widthPx = AGENT_LAUNCH_OPTIONS__FAST_TOGGLE_WIDTH_PX,
    heightPx = AGENT_LAUNCH_OPTIONS__TOGGLE_HEIGHT_PX,
    iconSizePx = AGENT_LAUNCH_OPTIONS__FAST_ICON_SIZE_PX,
  }: FastModeSizes = {},
): Element {
  const { id, on, enabled, t } = input;
  const fg = on && enabled ? t.accent_foreground : t.foreground;
  return withToggleActivation(
    <h_flex
      id={id}
      w={widthPx}
      h={heightPx}
      justify_center
      rounded={AGENT_LAUNCH_OPTIONS__TOGGLE_BORDER_RADIUS_PX}
      border_1
      border_color={toggleBorder(input)}
      bg={on && enabled ? t.accent : t.raised}
      role="button"
      accessibility_label={`Fast: ${on ? "on" : "off"}`}
    >
      <svg path={PRODUCT_ASSET__ZAP_AGENT_FLYOUT_SVG} size={iconSizePx} text_color={fg} />
    </h_flex>,
    input,
  );
}

export function booleanOptionToggle(
  label: string,
  input: OptionToggleInput,
  { heightPx = AGENT_LAUNCH_OPTIONS__TOGGLE_HEIGHT_PX }: { heightPx?: number } = {},
): Element {
  const { id, on, enabled, t } = input;
  return (
    <h_flex items_center gap={AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_GAP_PX}>
      <div text_size={AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_LABEL_TEXT_SIZE_PX} text_color={t.dim}>
        {label}
      </div>
      {withToggleActivation(
        <h_flex
          id={id}
          role="switch"
          accessibility_label={label}
          h={heightPx}
          px={AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_HORIZONTAL_PADDING_PX}
          rounded={AGENT_LAUNCH_OPTIONS__TOGGLE_BORDER_RADIUS_PX}
          border_1
          border_color={toggleBorder(input)}
          bg={on && enabled ? t.accent : t.raised}
          text_size={AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_TEXT_SIZE_PX}
        >
          <div flex_none text_color={on && enabled ? t.accent_foreground : t.foreground}>
            {on ? "ON" : "OFF"}
          </div>
        </h_flex>,
        input,
      )}
    </h_flex>
  );
}
