import type { ClickEvent, Color, Context, NativeElement } from "gpui-kit";
import {
  SETTINGS_TOGGLE_SWITCH__DISABLED_OPACITY,
  SETTINGS_TOGGLE_SWITCH__HEIGHT_PX,
  SETTINGS_TOGGLE_SWITCH__PADDING_PX,
  SETTINGS_TOGGLE_SWITCH__WIDTH_PX,
  SETTINGS_TOGGLE_SWITCH_THUMB__SIZE_PX,
} from "@/config/ui-settings/primitives/settings-toggle-switch-geometry";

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

type SettingsToggleSwitchSizes = { widthPx?: number; heightPx?: number; thumbSizePx?: number };

type SettingsToggleSwitchProps = SettingsToggleSwitchOptions &
  SettingsToggleSwitchSizes & { id: string; label: string };

export function SettingsToggleSwitch({
  id,
  label,
  t,
  checked,
  disabled = false,
  tooltip,
  onActivate,
  widthPx = SETTINGS_TOGGLE_SWITCH__WIDTH_PX,
  heightPx = SETTINGS_TOGGLE_SWITCH__HEIGHT_PX,
  thumbSizePx = SETTINGS_TOGGLE_SWITCH_THUMB__SIZE_PX,
}: SettingsToggleSwitchProps): NativeElement {
  return (
    <div
      id={id}
      w={widthPx}
      h={heightPx}
      flex_none
      flex
      items_center
      justify_end={checked}
      p={SETTINGS_TOGGLE_SWITCH__PADDING_PX}
      rounded_full
      bg={checked ? t.foreground : t.input}
      opacity={disabled ? SETTINGS_TOGGLE_SWITCH__DISABLED_OPACITY : undefined}
      cursor_pointer={!disabled}
      role="switch"
      checked={checked}
      accessibility_label={label}
      tooltip={tooltip}
      on_click={disabled ? undefined : onActivate}
    >
      <div size={thumbSizePx} rounded_full bg={checked ? t.background : t.muted} />
    </div>
  );
}
