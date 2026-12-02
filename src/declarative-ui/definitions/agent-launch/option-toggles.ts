import { PRODUCT_ASSET__ZAP_ORCA_AGENT_FLYOUT_SVG } from "../../../config/definitions/product-assets.js";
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
} from "../../../config/ui-settings/agent-launch-option-toggles.js";
import { div, svg, type Color, type Context, type Element } from "gpui-kit";
import { h_flex } from "gpui-base";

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

export function fastModeButton(input: OptionToggleInput): Element {
  const { id, on, enabled, t } = input;
  const fg = on && enabled ? t.accent_foreground : t.foreground;
  return withToggleActivation(
    h_flex()
      .id(id)
      .w(AGENT_LAUNCH_OPTIONS__FAST_TOGGLE_WIDTH_PX)
      .h(AGENT_LAUNCH_OPTIONS__TOGGLE_HEIGHT_PX)
      .justify_center()
      .rounded(AGENT_LAUNCH_OPTIONS__TOGGLE_BORDER_RADIUS_PX)
      .border_1()
      .border_color(toggleBorder(input))
      .bg(on && enabled ? t.accent : t.raised)
      .role("button")
      .accessibility_label(`Fast: ${on ? "on" : "off"}`),
    input,
  ).child(
    svg(PRODUCT_ASSET__ZAP_ORCA_AGENT_FLYOUT_SVG)
      .size(AGENT_LAUNCH_OPTIONS__FAST_ICON_SIZE_PX)
      .text_color(fg),
  );
}

export function booleanOptionToggle(label: string, input: OptionToggleInput): Element {
  const { id, on, enabled, t } = input;
  return h_flex()
    .items_center()
    .gap(AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_GAP_PX)
    .child(
      div()
        .text_size(AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_LABEL_TEXT_SIZE_PX)
        .text_color(t.dim)
        .child(label),
    )
    .child(
      withToggleActivation(
        h_flex()
          .id(id)
          .role("switch")
          .accessibility_label(label)
          .h(AGENT_LAUNCH_OPTIONS__TOGGLE_HEIGHT_PX)
          .px(AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_HORIZONTAL_PADDING_PX)
          .rounded(AGENT_LAUNCH_OPTIONS__TOGGLE_BORDER_RADIUS_PX)
          .border_1()
          .border_color(toggleBorder(input))
          .bg(on && enabled ? t.accent : t.raised)
          .text_size(AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_TEXT_SIZE_PX),
        input,
      ).child(
        div()
          .flex_none()
          .text_color(on && enabled ? t.accent_foreground : t.foreground)
          .child(on ? "ON" : "OFF"),
      ),
    );
}
