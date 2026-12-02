import {
  div,
  type AbsoluteLength,
  type ClickEvent,
  type Color,
  type Context,
  type Length,
  type NativeElement,
} from "gpui-kit";
import { Button, type ColorTokens } from "gpui-base";
import { themeColor } from "../extensions/theme-color.js";
import {
  DIALOG_BUTTON__DISABLED_OPACITY,
  DIALOG_BUTTON__HEIGHT_PX,
  DIALOG_BUTTON__ICON_GAP_PX,
  DIALOG_BUTTON__PADDING_X_PX,
  DIALOG_BUTTON__PADDING_Y_PX,
  DIALOG_BUTTON__RADIUS_PX,
  DIALOG_BUTTON__TEXT_SIZE_PX,
} from "../../config/ui-settings/primitives/dialog-button-geometry.js";

type DialogButtonTheme = Pick<ColorTokens, "foreground">;
type ClickHandler = (event: ClickEvent, cx: Context) => void;

type DialogButtonOptions = {
  t: DialogButtonTheme;
  name?: string;
  tooltip?: string | null;
  disabled?: boolean;
  onActivate: ClickHandler;
  icon?: NativeElement | null;
  gap?: number;
  h?: Length | null;
  py?: number;
  px?: number;
  rounded?: AbsoluteLength | null;
  size?: AbsoluteLength;
  medium?: boolean;
  bg?: Color | null;
  color?: Color;
  border?: Color | null;
  hoverBg?: Color | null;
  hoverFg?: Color | null;
  hoverOpacity?: number | null;
};

export function DialogButton(
  id: string,
  label: string,
  options: DialogButtonOptions,
): NativeElement {
  const { name = label, tooltip = null, disabled = false, onActivate, icon = null } = options;
  const named = box(id, options).role("button").accessibility_label(name);
  const tipped = tooltip === null ? named : named.tooltip(tooltip);
  const content =
    icon === null
      ? label
      : div()
          .flex()
          .items_center()
          .gap(options.gap ?? DIALOG_BUTTON__ICON_GAP_PX)
          .child(icon)
          .child(label);
  if (disabled) return tipped.opacity(DIALOG_BUTTON__DISABLED_OPACITY).child(content);
  return hoverable(tipped.cursor_pointer().on_click(onActivate), options).child(content);
}

function box(
  id: string,
  {
    t,
    h = DIALOG_BUTTON__HEIGHT_PX,
    py = DIALOG_BUTTON__PADDING_Y_PX,
    px = DIALOG_BUTTON__PADDING_X_PX,
    rounded = DIALOG_BUTTON__RADIUS_PX,
    size = DIALOG_BUTTON__TEXT_SIZE_PX,
    medium = false,
    bg = null,
    color = themeColor(t.foreground),
    border = null,
  }: DialogButtonOptions,
): NativeElement {
  const element = boxShape(Button.new(id), h, py, px, rounded);
  return boxColor(element, { size, medium, bg, color, border });
}

function boxShape(
  element: NativeElement,
  h: Length | null,
  py: number,
  px: number,
  rounded: AbsoluteLength | null,
): NativeElement {
  let out = element;
  if (h !== null) out = out.h(h);
  if (py > 0) out = out.py(py);
  out = out.px(px).flex_none().flex().items_center().justify_center();
  return rounded === null ? out : out.rounded(rounded);
}

function boxColor(
  element: NativeElement,
  {
    size,
    medium,
    bg,
    color,
    border,
  }: {
    size: AbsoluteLength;
    medium: boolean;
    bg: Color | null;
    color: Color;
    border: Color | null;
  },
): NativeElement {
  let out = element.text_size(size).text_color(color);
  if (medium) out = out.font_medium();
  if (bg !== null) out = out.bg(bg);
  return border === null ? out : out.border_1().border_color(border);
}

function hoverable(
  element: NativeElement,
  { hoverBg = null, hoverFg = null, hoverOpacity = null }: DialogButtonOptions,
): NativeElement {
  if (hoverBg === null && hoverFg === null && hoverOpacity === null) return element;
  return element.hover((style) => hoverStyle(style, hoverBg, hoverFg, hoverOpacity));
}

function hoverStyle(
  element: NativeElement,
  bg: Color | null,
  fg: Color | null,
  opacity: number | null,
): NativeElement {
  let out = element;
  if (bg !== null) out = out.bg(bg);
  if (fg !== null) out = out.text_color(fg);
  if (opacity !== null) out = out.opacity(opacity);
  return out;
}
