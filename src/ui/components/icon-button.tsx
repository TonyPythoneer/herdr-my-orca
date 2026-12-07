import {
  type AbsoluteLength,
  type ClickEvent,
  type Color,
  type Context,
  type Length,
  type NativeElement,
} from "gpui-kit";
import { Button, type ColorTokens } from "gpui-base";
import { themeColor } from "@/ui/runtime/theme-color";
import {
  ICON_BUTTON__HOVER_ENABLED,
  ICON_BUTTON__RADIUS_PX,
  ICON_BUTTON__SIZE_PX,
} from "@/config/ui-settings/primitives/icon-button-geometry";

export type IconButtonTheme = Pick<ColorTokens, "muted" | "foreground" | "background"> & {
  hover: Color;
  dim: Color;
};
type ClickHandler = (event: ClickEvent, cx: Context) => void;

const FULL_EXTENT = "full";

type FullExtent = typeof FULL_EXTENT;

type IconButtonOptions = {
  t: IconButtonTheme;
  active?: boolean;
  disabled?: boolean;
  color?: Color;
  hover?: boolean;
  hoverBg?: Color | null;
  hoverFg?: Color;
  size?: Length;
  w?: Length | null;
  h?: Length | FullExtent | null;
  radius?: AbsoluteLength | FullExtent | null;
  border?: Color | null;
  bg?: Color | null;
  textSize?: AbsoluteLength | null;
  tooltip?: string | null;
  onActivate: ClickHandler;
};

export type IconButtonProps = IconButtonOptions & {
  id: string;
  label: string;
  icon: NativeElement | string;
};

export function activeIconButtonStyle(
  button: NativeElement,
  foreground: string,
  background: string,
): NativeElement {
  return button.bg(themeColor(foreground)).text_color(themeColor(background));
}

export function IconButton({ id, label, icon, ...options }: IconButtonProps): NativeElement {
  const {
    t,
    active = false,
    disabled = false,
    color = themeColor(t.muted),
    hover = ICON_BUTTON__HOVER_ENABLED,
    hoverBg = themeColor(t.hover),
    hoverFg = themeColor(t.foreground),
  } = options;
  const base = frame(id, label, icon, options);
  if (active) return activeIconButtonStyle(base, t.foreground, t.background);
  if (disabled) return base.text_color(themeColor(t.dim));
  const colored = base.text_color(color);
  if (!hover) return colored;
  return applyHover(colored, hoverBg, hoverFg);
}

function frame(
  id: string,
  label: string,
  icon: NativeElement | string,
  {
    size = ICON_BUTTON__SIZE_PX,
    w = null,
    h = null,
    radius = ICON_BUTTON__RADIUS_PX,
    border = null,
    bg = null,
    textSize = null,
    tooltip = null,
    disabled = false,
    onActivate,
  }: IconButtonOptions,
): NativeElement {
  const el = outline(
    corners(box(id, { size, w, h }).flex_none().flex().items_center().justify_center(), radius),
    { border, bg, textSize },
  );
  const named = el
    .when(!disabled, (element) => element.cursor_pointer())
    .role("button")
    .accessibility_label(label);
  return (tooltip ? named.tooltip(tooltip) : named).on_click(onActivate).child(icon);
}

function outline(
  element: NativeElement,
  {
    border,
    bg,
    textSize,
  }: { border: Color | null; bg: Color | null; textSize: AbsoluteLength | null },
): NativeElement {
  let out = element;
  if (border !== null) out = out.border_1().border_color(border);
  if (bg !== null) out = out.bg(bg);
  if (textSize !== null) out = out.text_size(textSize);
  return out;
}

function box(
  id: string,
  { size, w, h }: { size: Length; w: Length | null; h: Length | FullExtent | null },
): NativeElement {
  const element = Button.new(id);
  if (w === null) return element.size(size);
  return h === FULL_EXTENT ? element.w(w).h_full() : element.w(w).h(h as Length);
}

function corners(
  element: NativeElement,
  radius: AbsoluteLength | FullExtent | null,
): NativeElement {
  if (radius === FULL_EXTENT) return element.rounded_full();
  return radius === null ? element : element.rounded(radius);
}

function applyHover(element: NativeElement, bg: Color | null, fg: Color): NativeElement {
  return element.hover((style) => (bg === null ? style : style.bg(bg)).text_color(fg));
}
