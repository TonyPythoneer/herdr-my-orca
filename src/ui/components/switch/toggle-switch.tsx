import type { ClickEvent, Color, Context, NativeElement } from "gpui-kit";
import {
  TOGGLE_SWITCH__HEIGHT_PX,
  TOGGLE_SWITCH__WIDTH_PX,
  TOGGLE_SWITCH_THUMB__CHECKED_RIGHT_OFFSET_PX,
  TOGGLE_SWITCH_THUMB__INSET_PX,
  TOGGLE_SWITCH_THUMB__SIZE_PX,
  TOGGLE_SWITCH_THUMB__TRANSITION_DURATION_MS,
} from "@/config/ui-settings/primitives/toggle-switch-geometry";

export type ToggleSwitchTheme = {
  accent: Color;
  ring: Color;
  foreground: Color;
};

type ToggleSwitchOptions = {
  t: ToggleSwitchTheme;
  checked: boolean;
  onActivate: (event: ClickEvent, cx: Context) => void;
  onHoverChange?: (hovered: boolean, cx: Context) => void;
};

type ToggleSwitchProps = ToggleSwitchOptions & { id: string; label: string };

type ToggleSwitchSizes = {
  widthPx?: number;
  heightPx?: number;
  thumbSizePx?: number;
  thumbInsetPx?: number;
  thumbCheckedRightOffsetPx?: number;
};

const THUMB_TRANSITION = {
  duration: TOGGLE_SWITCH_THUMB__TRANSITION_DURATION_MS,
  easing: "ease-out",
} as const;

export function ToggleSwitch(
  { id, label, t, checked, onActivate, onHoverChange }: ToggleSwitchProps,
  {
    widthPx = TOGGLE_SWITCH__WIDTH_PX,
    heightPx = TOGGLE_SWITCH__HEIGHT_PX,
    thumbSizePx = TOGGLE_SWITCH_THUMB__SIZE_PX,
    thumbInsetPx = TOGGLE_SWITCH_THUMB__INSET_PX,
    thumbCheckedRightOffsetPx = TOGGLE_SWITCH_THUMB__CHECKED_RIGHT_OFFSET_PX,
  }: ToggleSwitchSizes = {},
): NativeElement {
  const trackColor = checked ? t.accent : t.ring;
  const thumbLeft = checked ? widthPx - thumbSizePx - thumbCheckedRightOffsetPx : thumbInsetPx;
  return (
    <div
      id={id}
      w={widthPx}
      h={heightPx}
      flex
      items_center
      justify_center
      role="switch"
      checked={checked}
      accessibility_label={label}
      cursor_pointer
      on_click={onActivate}
      on_hover={onHoverChange ? (hovered, cx) => onHoverChange(hovered, cx) : undefined}
    >
      <div
        relative
        w={widthPx}
        h={heightPx}
        rounded_full
        bg={trackColor}
        border_1
        border_color={trackColor}
        hover={(s) => s.border_color(t.foreground)}
      >
        <div
          absolute
          top={thumbInsetPx}
          left={thumbLeft}
          size={thumbSizePx}
          rounded_full
          bg={t.foreground}
          transition={["left", THUMB_TRANSITION]}
        />
      </div>
    </div>
  );
}
