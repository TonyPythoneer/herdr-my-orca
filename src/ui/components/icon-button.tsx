import {
  type AbsoluteLength,
  type ClickEvent,
  type Color,
  type Context,
  type Length,
  type NativeElement,
} from "gpui-kit";
import type { ColorTokens } from "gpui-base";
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
  px?: number | null;
  radius?: AbsoluteLength | FullExtent | null;
  border?: Color | null;
  bg?: Color | null;
  textSize?: AbsoluteLength | null;
  tooltip?: string | null;
  flex_none?: boolean;
  onActivate: ClickHandler;
};

export type IconButtonProps = IconButtonOptions & {
  id: string;
  label: string;
  icon: NativeElement | string;
  children?: NativeElement | null;
};

type IconButtonViewProps = {
  id: string;
  label: string;
  icon: NativeElement | string;
  children?: NativeElement | null;
  sizePx: Length;
  wPx: Length | null;
  hPx: Length | FullExtent | null;
  pxPx: number | null;
  options: Omit<IconButtonOptions, "size" | "w" | "h" | "px">;
};

type ResolvedIconButtonOptions = Omit<
  IconButtonOptions,
  | "active"
  | "disabled"
  | "color"
  | "hover"
  | "hoverBg"
  | "hoverFg"
  | "radius"
  | "border"
  | "bg"
  | "textSize"
  | "tooltip"
  | "flex_none"
> & {
  active: boolean;
  disabled: boolean;
  color: Color;
  hover: boolean;
  hoverBg: Color | null;
  hoverFg: Color;
  radius: AbsoluteLength | FullExtent | null;
  border: Color | null;
  bg: Color | null;
  textSize: AbsoluteLength | null;
  tooltip: string | null;
  flex_none: boolean;
};

export function activeIconButtonStyle(
  button: NativeElement,
  foreground: string,
  background: string,
): NativeElement {
  return button.bg(themeColor(foreground)).text_color(themeColor(background));
}

export function IconButton({
  id,
  label,
  icon,
  children,
  size: sizePx = ICON_BUTTON__SIZE_PX,
  w: wPx = null,
  h: hPx = null,
  px: pxPx = null,
  ...options
}: IconButtonProps): NativeElement {
  return iconButtonView({
    id,
    label,
    icon,
    children,
    sizePx,
    wPx,
    hPx,
    pxPx,
    options,
  });
}

function iconButtonView({
  id,
  label,
  icon,
  children,
  sizePx,
  wPx,
  hPx,
  pxPx,
  options,
}: IconButtonViewProps): NativeElement {
  const {
    t,
    active,
    disabled,
    color,
    hover,
    hoverBg,
    hoverFg,
    radius,
    border,
    bg,
    textSize,
    tooltip,
    flex_none,
    onActivate,
  } = resolveIconButtonOptions(options);
  return (
    <Button
      id={id}
      size={buttonSize(wPx, sizePx)}
      w={buttonWidth(wPx)}
      h_full={buttonHasFullHeight(wPx, hPx)}
      h={buttonHeight(wPx, hPx)}
      flex_none={flex_none}
      flex
      items_center
      justify_center
      px={optionalValue(pxPx)}
      rounded_full={isFullRadius(radius)}
      rounded={buttonRadius(radius)}
      border_1={hasBorder(border)}
      border_color={optionalValue(border)}
      bg={buttonBackground(active, t.foreground, bg)}
      text_size={optionalValue(textSize)}
      cursor_pointer={!disabled}
      role="button"
      accessibility_label={label}
      tooltip={nonEmptyTooltip(tooltip)}
      on_click={onActivate}
      text_color={buttonForeground(active, disabled, t, color)}
      hover={buttonHoverStyle(active, disabled, hover, hoverBg, hoverFg)}
    >
      {icon}
      {children}
    </Button>
  );
}

function resolveIconButtonOptions(
  options: Omit<IconButtonOptions, "size" | "w" | "h" | "px">,
): ResolvedIconButtonOptions {
  const { t } = options;
  const defaults: ResolvedIconButtonOptions = {
    t,
    active: false,
    disabled: false,
    color: themeColor(t.muted),
    hover: ICON_BUTTON__HOVER_ENABLED,
    hoverBg: themeColor(t.hover),
    hoverFg: themeColor(t.foreground),
    radius: ICON_BUTTON__RADIUS_PX,
    border: null,
    bg: null,
    textSize: null,
    tooltip: null,
    flex_none: true,
    onActivate: options.onActivate,
  };
  return { ...defaults, ...definedOptions(options) } as ResolvedIconButtonOptions;
}

function definedOptions<T extends object>(options: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(options).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}

function buttonSize(w: Length | null, size: Length): Length | undefined {
  return w === null ? size : undefined;
}

function buttonWidth(w: Length | null): Length | undefined {
  return w ?? undefined;
}

function buttonHasFullHeight(w: Length | null, h: Length | FullExtent | null): boolean {
  return w !== null && h === FULL_EXTENT;
}

function buttonHeight(w: Length | null, h: Length | FullExtent | null): Length | undefined {
  return w === null || h === FULL_EXTENT ? undefined : (h as Length);
}

function optionalValue<T>(value: T | null): T | undefined {
  return value ?? undefined;
}

function isFullRadius(radius: AbsoluteLength | FullExtent | null): boolean {
  return radius === FULL_EXTENT;
}

function buttonRadius(radius: AbsoluteLength | FullExtent | null): AbsoluteLength | undefined {
  return radius === FULL_EXTENT ? undefined : optionalValue(radius);
}

function hasBorder(border: Color | null): boolean {
  return border !== null;
}

function buttonBackground(
  active: boolean,
  foreground: string,
  bg: Color | null,
): Color | undefined {
  return active ? themeColor(foreground) : optionalValue(bg);
}

function buttonForeground(
  active: boolean,
  disabled: boolean,
  t: IconButtonTheme,
  color: Color,
): Color {
  if (active) return themeColor(t.background);
  if (disabled) return themeColor(t.dim);
  return color;
}

function nonEmptyTooltip(tooltip: string | null): string | undefined {
  return tooltip ? tooltip : undefined;
}

function buttonHoverStyle(
  active: boolean,
  disabled: boolean,
  hover: boolean,
  bg: Color | null,
  fg: Color,
): ((style: NativeElement) => NativeElement) | undefined {
  if (active || disabled || !hover) return undefined;
  return (style) => (bg === null ? style : style.bg(bg)).text_color(fg);
}
