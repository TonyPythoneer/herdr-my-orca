import type { AbsoluteLength, ClickEvent, Color, Context, Length, NativeElement } from "gpui-kit";
import { Button } from "gpui-base";
import { theme } from "herdr";
import {
  ICON_BUTTON__HOVER_ENABLED,
  ICON_BUTTON__SIZE_PX,
} from "@/config/ui-settings/primitives/icon-button-geometry";
import {
  DIALOG_BUTTON__DISABLED_OPACITY,
  DIALOG_BUTTON__HEIGHT_PX,
  DIALOG_BUTTON__ICON_GAP_PX,
  DIALOG_BUTTON__PADDING_X_PX,
  DIALOG_BUTTON__PADDING_Y_PX,
  DIALOG_BUTTON__RADIUS_PX,
} from "@/config/ui-settings/primitives/dialog-button-geometry";
import type { Style } from "@/ui/runtime/style-properties";
import { applyStyle, resolveStyles } from "@/ui/runtime/styles";
import {
  dialogButtonStyles,
  iconButtonStyles,
  type ButtonSlot,
} from "@/ui/components/button.styles";

export type OButtonColor = "neutral" | "primary" | "error";
export type OButtonVariant = "solid" | "outline" | "soft" | "ghost" | "link";
export type OButtonSize = "xs" | "sm" | "md" | "lg";

type ClickHandler = (event: ClickEvent, cx: Context) => void;

const FULL_EXTENT = "full";

export type OButtonProps = {
  id: string;
  label: string;
  icon?: NativeElement | string | null;
  children?: NativeElement | string | null;
  color?: OButtonColor;
  variant?: OButtonVariant;
  size?: OButtonSize;
  square?: boolean;
  active?: boolean;
  disabled?: boolean;
  tooltip?: string | null;
  accessibilityName?: string;
  ui?: Partial<Record<ButtonSlot, Style>>;
  onClick: ClickHandler;
  shape?: "icon" | "dialog";
  iconGapPx?: number;
  boxSizePx?: Length;
  boxWidthPx?: Length | null;
  boxHeightPx?: Length | "full" | null;
  boxPaddingXPx?: number | null;
  boxPaddingYPx?: number;
  boxRadiusPx?: AbsoluteLength | "full" | null;
  boxFontSizePx?: AbsoluteLength | null;
  boxMedium?: boolean;
  boxBackground?: Color | "transparent" | null;
  boxColor?: Color | null;
  boxBorderColor?: Color | null;
  boxHover?: boolean;
  boxHoverBackground?: Color | null;
  boxHoverColor?: Color | null;
  boxHoverOpacity?: number | null;
  boxFlexNone?: boolean;
};

type MutableStyle = { -readonly [K in keyof Style]: Style[K] };
type HoverSpec = { bg: Color | null; fg: Color | null; opacity: number | null };
type Resolved = Readonly<Record<ButtonSlot, Style>>;

function themeValues(): Readonly<Record<string, string>> {
  return theme() as unknown as Record<string, string>;
}

function tokenColor(key: string): Color {
  if (key.startsWith("#")) return key as Color;
  return themeValues()[key] as Color;
}

function resolveToken(value: unknown): Color {
  return tokenColor(value as string);
}

function applyHover(el: NativeElement, spec: HoverSpec): NativeElement {
  let out = el;
  if (spec.bg !== null) out = out.bg(spec.bg);
  if (spec.fg !== null) out = out.text_color(spec.fg);
  if (spec.opacity !== null) out = out.opacity(spec.opacity);
  return out;
}

function selectionFor(props: OButtonProps): {
  color: OButtonColor;
  variant: OButtonVariant;
  size: OButtonSize;
} {
  return {
    color: props.color ?? "neutral",
    variant: props.variant ?? "ghost",
    size: props.size ?? "md",
  };
}

function paintBackground(value: Color | "transparent" | null | undefined): Color | undefined {
  if (value === undefined || value === null) return undefined;
  if (value === "transparent") return "#00000000" as Color;
  return resolveToken(value);
}

function applyUi(el: NativeElement, props: OButtonProps, resolved: Resolved): NativeElement {
  if (!props.ui?.base) return el;
  return applyStyle(el, resolved.base, themeValues());
}

function iconBaseStyle(props: OButtonProps, resolved: Resolved): MutableStyle {
  const base: MutableStyle = { ...resolved.base };
  if (props.boxColor !== undefined && props.boxColor !== null) base.color = props.boxColor;
  if (props.boxBackground !== undefined) {
    if (props.boxBackground === null) delete base.background;
    else base.background = props.boxBackground;
  }
  if (props.boxBorderColor !== undefined && props.boxBorderColor !== null)
    base.borderColor = props.boxBorderColor;
  if (props.boxFontSizePx !== undefined) {
    if (props.boxFontSizePx === null) delete base.fontSize;
    else base.fontSize = props.boxFontSizePx;
  }
  if (props.square) base.radius = "full";
  return base;
}

function iconHoverSpec(props: OButtonProps, base: MutableStyle): HoverSpec | null {
  const enabled = props.boxHover ?? ICON_BUTTON__HOVER_ENABLED;
  if (props.active || props.disabled || !enabled) return null;
  const hover = base.hover;
  let bg: Color | null;
  let fg: Color | null;
  if (props.boxHoverBackground !== undefined) bg = props.boxHoverBackground;
  else if (hover?.background !== undefined) bg = resolveToken(hover.background);
  else bg = tokenColor("hover");
  if (props.boxHoverColor !== undefined && props.boxHoverColor !== null) fg = props.boxHoverColor;
  else if (hover?.color !== undefined) fg = resolveToken(hover.color);
  else fg = tokenColor("foreground");
  return { bg, fg, opacity: null };
}

function iconHasWidth(props: OButtonProps): boolean {
  return props.boxWidthPx !== undefined && props.boxWidthPx !== null;
}

function iconSizeValue(props: OButtonProps): Length | undefined {
  if (iconHasWidth(props)) return undefined;
  return props.boxSizePx ?? ICON_BUTTON__SIZE_PX;
}

function iconHeightProp(props: OButtonProps): Length | "full" | null {
  if (props.boxHeightPx !== undefined) return props.boxHeightPx;
  return null;
}

function iconIsFullHeight(props: OButtonProps): boolean {
  return iconHasWidth(props) && iconHeightProp(props) === FULL_EXTENT;
}

function iconHeightValue(props: OButtonProps): Length | null | undefined {
  const value = iconHeightProp(props);
  if (value === FULL_EXTENT) return undefined;
  if (!iconHasWidth(props) && value === null) return undefined;
  return value as Length | null;
}

function iconPaddingXValue(props: OButtonProps, base: MutableStyle): number | undefined {
  if (props.boxPaddingXPx !== undefined && props.boxPaddingXPx !== null) return props.boxPaddingXPx;
  if (props.boxPaddingXPx === null) return undefined;
  return base.paddingX;
}

function iconRadiusValue(
  props: OButtonProps,
  base: MutableStyle,
): AbsoluteLength | "full" | null | undefined {
  if (props.square) return FULL_EXTENT;
  if (props.boxRadiusPx !== undefined) return props.boxRadiusPx;
  return base.radius as AbsoluteLength | "full" | undefined;
}

function iconBackgroundValue(props: OButtonProps, base: MutableStyle): Color | undefined {
  if (props.active) return tokenColor("foreground");
  if (props.boxBackground !== undefined) return paintBackground(props.boxBackground);
  if (base.background !== undefined) return paintBackground(base.background as Color);
  return undefined;
}

function iconForegroundValue(props: OButtonProps, base: MutableStyle): Color {
  if (props.active) return tokenColor("background");
  if (props.disabled) return tokenColor("dim");
  if (props.boxColor !== undefined && props.boxColor !== null) return props.boxColor;
  if (props.color !== undefined) return resolveToken(base.color);
  return tokenColor("muted");
}

function applyIconSize(el: NativeElement, props: OButtonProps): NativeElement {
  let out = el;
  const sizeValue = iconSizeValue(props);
  if (sizeValue !== undefined) out = out.size(sizeValue);
  if (iconHasWidth(props)) out = out.w(props.boxWidthPx as Length);
  if (iconIsFullHeight(props)) out = out.h_full();
  else {
    const heightValue = iconHeightValue(props);
    if (heightValue !== undefined) out = out.h(heightValue as Length);
  }
  return out;
}

function applyIconFrame(el: NativeElement, props: OButtonProps, base: MutableStyle): NativeElement {
  let out = el;
  const flexNone = props.boxFlexNone ?? base.flex === "none";
  if (flexNone) out = out.flex_none();
  out = out.flex().items_center().justify_center();
  const paddingX = iconPaddingXValue(props, base);
  if (paddingX !== undefined) out = out.px(paddingX);
  return out;
}

function applyIconPaint(el: NativeElement, props: OButtonProps, base: MutableStyle): NativeElement {
  let out = el;
  const radiusValue = iconRadiusValue(props, base);
  if (radiusValue === FULL_EXTENT) out = out.rounded_full();
  else if (radiusValue !== undefined && radiusValue !== null)
    out = out.rounded(radiusValue as AbsoluteLength);
  const borderValue: Color | null =
    props.boxBorderColor !== undefined ? props.boxBorderColor : null;
  if (borderValue !== null) out = out.border_1().border_color(borderValue);
  const background = iconBackgroundValue(props, base);
  if (background !== undefined) out = out.bg(background);
  if (base.fontSize !== undefined && base.fontSize !== null)
    out = out.text_size(base.fontSize as AbsoluteLength);
  return out;
}

function applyIconActions(
  el: NativeElement,
  props: OButtonProps,
  base: MutableStyle,
): NativeElement {
  let out = el;
  const disabled = props.disabled ?? false;
  if (!disabled) out = out.cursor_pointer();
  out = out.role("button").accessibility_label(props.accessibilityName ?? props.label);
  if (props.tooltip) out = out.tooltip(props.tooltip);
  out = out.on_click(props.onClick).text_color(iconForegroundValue(props, base));
  const hover = iconHoverSpec(props, base);
  if (hover !== null) out = out.hover((style) => applyHover(style, hover));
  return out;
}

function applyIconChildren(el: NativeElement, props: OButtonProps): NativeElement {
  let out = el;
  if (props.icon !== undefined && props.icon !== null) out = out.child(props.icon);
  if (props.children !== undefined && props.children !== null) out = out.child(props.children);
  return out;
}

function iconButtonElement(props: OButtonProps): NativeElement {
  const resolved = resolveStyles(iconButtonStyles, selectionFor(props), props.ui);
  const base = iconBaseStyle(props, resolved);
  let el = Button.new(props.id);
  el = applyIconSize(el, props);
  el = applyIconFrame(el, props, base);
  el = applyIconPaint(el, props, base);
  el = applyIconActions(el, props, base);
  el = applyIconChildren(el, props);
  return applyUi(el, props, resolved);
}

function dialogHoverSpec(props: OButtonProps): HoverSpec | null {
  if (props.disabled) return null;
  const bg: Color | null = props.boxHoverBackground ?? null;
  const fg: Color | null = props.boxHoverColor ?? null;
  const opacity: number | null = props.boxHoverOpacity ?? null;
  if (bg === null && fg === null && opacity === null) return null;
  return { bg, fg, opacity };
}

function dialogContent(props: OButtonProps): NativeElement | string {
  if (props.icon === undefined || props.icon === null) return props.label;
  return (
    <div flex items_center gap={props.iconGapPx ?? DIALOG_BUTTON__ICON_GAP_PX}>
      {props.icon as NativeElement}
      {props.label}
    </div>
  );
}

function dialogHeightValue(props: OButtonProps): Length | undefined {
  if (props.boxHeightPx === null) return undefined;
  if (props.boxHeightPx !== undefined) return props.boxHeightPx as Length;
  return DIALOG_BUTTON__HEIGHT_PX;
}

function dialogPaddingYValue(props: OButtonProps): number | undefined {
  const value = props.boxPaddingYPx ?? DIALOG_BUTTON__PADDING_Y_PX;
  if (value > 0) return value;
  return undefined;
}

function dialogPaddingXValue(props: OButtonProps): number | undefined {
  if (props.boxPaddingXPx !== undefined && props.boxPaddingXPx !== null) return props.boxPaddingXPx;
  if (props.boxPaddingXPx === null) return undefined;
  return DIALOG_BUTTON__PADDING_X_PX;
}

function dialogRadiusValue(props: OButtonProps): AbsoluteLength | "full" | null | undefined {
  if (props.boxRadiusPx !== undefined) return props.boxRadiusPx;
  return DIALOG_BUTTON__RADIUS_PX;
}

function dialogFontSizeValue(props: OButtonProps, base: MutableStyle): AbsoluteLength | undefined {
  if (props.boxFontSizePx !== undefined) {
    if (props.boxFontSizePx === null) return undefined;
    return props.boxFontSizePx;
  }
  return base.fontSize as AbsoluteLength | undefined;
}

function dialogForegroundValue(props: OButtonProps, base: MutableStyle): Color {
  if (props.boxColor !== undefined && props.boxColor !== null) return props.boxColor;
  if (props.color !== undefined) return resolveToken(base.color);
  return tokenColor("foreground");
}

function dialogBackgroundValue(props: OButtonProps, base: MutableStyle): Color | undefined {
  if (props.boxBackground !== undefined) return paintBackground(props.boxBackground);
  if (base.background !== undefined) return paintBackground(base.background as Color);
  return undefined;
}

function applyDialogSize(el: NativeElement, props: OButtonProps): NativeElement {
  let out = el;
  const height = dialogHeightValue(props);
  if (height !== undefined) out = out.h(height);
  const paddingY = dialogPaddingYValue(props);
  if (paddingY !== undefined) out = out.py(paddingY);
  const paddingX = dialogPaddingXValue(props);
  if (paddingX !== undefined) out = out.px(paddingX);
  return out.flex_none().flex().items_center().justify_center();
}

function applyDialogPaint(
  el: NativeElement,
  props: OButtonProps,
  base: MutableStyle,
): NativeElement {
  let out = el;
  const radiusValue = dialogRadiusValue(props);
  if (radiusValue === FULL_EXTENT) out = out.rounded_full();
  else if (radiusValue !== undefined && radiusValue !== null)
    out = out.rounded(radiusValue as AbsoluteLength);
  const fontSize = dialogFontSizeValue(props, base);
  if (fontSize !== undefined && fontSize !== null) out = out.text_size(fontSize);
  out = out.text_color(dialogForegroundValue(props, base));
  const medium = props.boxMedium ?? base.fontWeight === 500;
  if (medium) out = out.font_medium();
  const background = dialogBackgroundValue(props, base);
  if (background !== undefined) out = out.bg(background);
  const borderValue: Color | null = props.boxBorderColor ?? null;
  if (borderValue !== null) out = out.border_1().border_color(borderValue);
  return out;
}

function applyDialogActions(el: NativeElement, props: OButtonProps): NativeElement {
  let out = el;
  const disabled = props.disabled ?? false;
  out = out.role("button").accessibility_label(props.accessibilityName ?? props.label);
  if (props.tooltip !== undefined && props.tooltip !== null) out = out.tooltip(props.tooltip);
  if (disabled) out = out.opacity(DIALOG_BUTTON__DISABLED_OPACITY);
  if (!disabled) out = out.cursor_pointer().on_click(props.onClick);
  const hover = dialogHoverSpec(props);
  if (hover !== null) out = out.hover((style) => applyHover(style, hover));
  return out.child(dialogContent(props));
}

function dialogButtonElement(props: OButtonProps): NativeElement {
  const resolved = resolveStyles(dialogButtonStyles, selectionFor(props), props.ui);
  const base: MutableStyle = { ...resolved.base };
  let el = Button.new(props.id);
  el = applyDialogSize(el, props);
  el = applyDialogPaint(el, props, base);
  el = applyDialogActions(el, props);
  return applyUi(el, props, resolved);
}

export function activeButtonStyle(
  button: NativeElement,
  foreground: Color,
  background: Color,
): NativeElement {
  return button.bg(foreground).text_color(background);
}

export function OButton(props: OButtonProps): NativeElement {
  if (props.shape === "icon") return iconButtonElement(props);
  return dialogButtonElement(props);
}
