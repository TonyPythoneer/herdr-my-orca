import type { ClickEvent, Color, Context, NativeElement } from "gpui-kit";
import { theme } from "herdr";
import {
  TOGGLE_SWITCH__HEIGHT_PX,
  TOGGLE_SWITCH__WIDTH_PX,
  TOGGLE_SWITCH_THUMB__TRANSITION_DURATION_MS,
} from "@/settings/ui-settings/primitives/toggle-switch-geometry";
import type { Style } from "@/app/runtime/style-properties";
import { resolveStyles } from "@/app/runtime/styles";
import {
  SWITCH_DISABLED_OPACITY,
  SWITCH_GEOMETRY,
  switchStyles,
  type SwitchSlot,
} from "@/app/components/switch.styles";

export type OSwitchProps = {
  id: string;
  label: string;
  checked: boolean;
  onUpdateChecked: (checked: boolean, cx: Context) => void;
  description?: string;
  size?: "sm" | "md";
  disabled?: boolean;
  tooltip?: string;
  onHoverChange?: (hovered: boolean, cx: Context) => void;
  onClick?: (event: ClickEvent, cx: Context) => void;
  ui?: Partial<Record<SwitchSlot, Style>>;
};

const THUMB_TRANSITION = {
  duration: TOGGLE_SWITCH_THUMB__TRANSITION_DURATION_MS,
  easing: "ease-out",
} as const;

function token(key: string): Color {
  return theme()[key] as Color;
}

function selection(props: OSwitchProps): { size: "sm" | "md"; state: "on" | "off" } {
  return {
    size: props.size ?? "md",
    state: props.checked ? "on" : "off",
  };
}

function handleClick(props: OSwitchProps): ((event: ClickEvent, cx: Context) => void) | undefined {
  if ((props.size ?? "md") === "md" && props.disabled) return undefined;
  return (event, cx) => {
    if (props.onClick) props.onClick(event, cx);
    else props.onUpdateChecked(!props.checked, cx);
  };
}

function smallSwitch(
  props: OSwitchProps,
  {
    widthPx = TOGGLE_SWITCH__WIDTH_PX,
    heightPx = TOGGLE_SWITCH__HEIGHT_PX,
  }: {
    widthPx?: number;
    heightPx?: number;
  } = {},
): NativeElement {
  const geometry = {
    widthPx,
    heightPx,
    thumbSizePx: SWITCH_GEOMETRY.sm.thumbSizePx,
    thumbInsetPx: SWITCH_GEOMETRY.sm.thumbInsetPx,
  };
  const trackColor = props.checked ? token("accent") : token("ring");
  const thumbLeft = props.checked
    ? geometry.widthPx - geometry.thumbSizePx - 4
    : geometry.thumbInsetPx;
  const onClick = handleClick(props);
  return (
    <div
      id={props.id}
      w={geometry.widthPx}
      h={geometry.heightPx}
      flex
      items_center
      justify_center
      role="switch"
      checked={props.checked}
      accessibility_label={props.label}
      cursor_pointer
      on_click={onClick}
      on_hover={props.onHoverChange ? props.onHoverChange : undefined}
    >
      <div
        relative
        w={geometry.widthPx}
        h={geometry.heightPx}
        rounded_full
        bg={trackColor}
        border_1
        border_color={trackColor}
        hover={(s) => s.border_color(token("foreground"))}
      >
        <div
          absolute
          top={geometry.thumbInsetPx}
          left={thumbLeft}
          size={geometry.thumbSizePx}
          rounded_full
          bg={token("foreground")}
          transition={["left", THUMB_TRANSITION]}
        />
      </div>
    </div>
  );
}

function mediumSwitch(props: OSwitchProps): NativeElement {
  const geometry = SWITCH_GEOMETRY.md;
  const disabled = props.disabled ?? false;
  const onClick = handleClick(props);
  return (
    <div
      id={props.id}
      w={geometry.widthPx}
      h={geometry.heightPx}
      flex_none
      flex
      items_center
      justify_end={props.checked}
      p={geometry.thumbInsetPx}
      rounded_full
      bg={props.checked ? token("foreground") : token("input")}
      opacity={disabled ? SWITCH_DISABLED_OPACITY : undefined}
      cursor_pointer={!disabled}
      role="switch"
      checked={props.checked}
      accessibility_label={props.label}
      tooltip={props.tooltip}
      on_click={onClick}
    >
      <div
        size={geometry.thumbSizePx}
        rounded_full
        bg={props.checked ? token("background") : token("muted")}
      />
    </div>
  );
}

export function OSwitch(props: OSwitchProps): NativeElement {
  resolveStyles(switchStyles, selection(props), props.ui);
  if (props.description) {
    return (
      <div flex flex_col gap={4}>
        {props.size === "sm" ? smallSwitch(props) : mediumSwitch(props)}
        <div>{props.description}</div>
      </div>
    );
  }
  if (props.size === "sm") return smallSwitch(props);
  return mediumSwitch(props);
}
