import { div, type ClickEvent, type Color, type Context, type NativeElement } from "gpui-kit";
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

const THUMB_TRANSITION = {
  duration: TOGGLE_SWITCH_THUMB__TRANSITION_DURATION_MS,
  easing: "ease-out",
} as const;

export function ToggleSwitch({
  id,
  label,
  t,
  checked,
  onActivate,
  onHoverChange,
}: ToggleSwitchProps): NativeElement {
  const trackColor = checked ? t.accent : t.ring;
  const thumbLeft = checked
    ? TOGGLE_SWITCH__WIDTH_PX -
      TOGGLE_SWITCH_THUMB__SIZE_PX -
      TOGGLE_SWITCH_THUMB__CHECKED_RIGHT_OFFSET_PX
    : TOGGLE_SWITCH_THUMB__INSET_PX;
  const frame = div()
    .id(id)
    .w(TOGGLE_SWITCH__WIDTH_PX)
    .h(TOGGLE_SWITCH__HEIGHT_PX)
    .flex()
    .items_center()
    .justify_center()
    .role("switch")
    .checked(checked)
    .accessibility_label(label);
  const hoverable =
    onHoverChange === undefined
      ? frame
      : frame.on_hover((hovered, cx) => onHoverChange(hovered, cx));
  return hoverable
    .cursor_pointer()
    .on_click(onActivate)
    .child(
      div()
        .relative()
        .w(TOGGLE_SWITCH__WIDTH_PX)
        .h(TOGGLE_SWITCH__HEIGHT_PX)
        .rounded_full()
        .bg(trackColor)
        .border_1()
        .border_color(trackColor)
        .hover((s) => s.border_color(t.foreground))
        .child(
          div()
            .absolute()
            .top(TOGGLE_SWITCH_THUMB__INSET_PX)
            .left(thumbLeft)
            .size(TOGGLE_SWITCH_THUMB__SIZE_PX)
            .rounded_full()
            .bg(t.foreground)
            .transition("left", THUMB_TRANSITION),
        ),
    );
}
