import { div, type ClickEvent, type Color, type Context, type NativeElement } from "gpui-kit";
import { h_flex } from "gpui-base";
import {
  SETTINGS_TOGGLE_SWITCH__DISABLED_OPACITY,
  SETTINGS_TOGGLE_SWITCH__HEIGHT_PX,
  SETTINGS_TOGGLE_SWITCH__PADDING_PX,
  SETTINGS_TOGGLE_SWITCH__WIDTH_PX,
  SETTINGS_TOGGLE_SWITCH_THUMB__SIZE_PX,
} from "../../../config/ui-settings/primitives/settings-toggle-switch-geometry.js";

export type SettingsToggleSwitchTheme = {
  foreground: Color;
  background: Color;
  input: Color;
  muted: Color;
};

type SettingsToggleSwitchOptions = {
  t: SettingsToggleSwitchTheme;
  checked: boolean;
  disabled?: boolean;
  tooltip: string;
  onActivate: (event: ClickEvent, cx: Context) => void;
};

export function SettingsToggleSwitch(
  id: string,
  label: string,
  { t, checked, disabled = false, tooltip, onActivate }: SettingsToggleSwitchOptions,
): NativeElement {
  return div()
    .id(id)
    .w(SETTINGS_TOGGLE_SWITCH__WIDTH_PX)
    .h(SETTINGS_TOGGLE_SWITCH__HEIGHT_PX)
    .flex_none()
    .flex()
    .items_center()
    .p(SETTINGS_TOGGLE_SWITCH__PADDING_PX)
    .rounded_full()
    .bg(checked ? t.foreground : t.input)
    .when(disabled, (el) => el.opacity(SETTINGS_TOGGLE_SWITCH__DISABLED_OPACITY))
    .when(!disabled, (el) => el.cursor_pointer())
    .role("switch")
    .checked(checked)
    .accessibility_label(label)
    .tooltip(tooltip)
    .when(!disabled, (el) => el.on_click(onActivate))
    .child(
      h_flex()
        .w_full()
        .items_center()
        .when(checked, (el) => el.justify_end())
        .when(!checked, (el) => el.justify_start())
        .child(
          div()
            .size(SETTINGS_TOGGLE_SWITCH_THUMB__SIZE_PX)
            .rounded_full()
            .bg(checked ? t.background : t.muted),
        ),
    );
}
