import type { AbsoluteLength, ClickEvent, Color, Context, Length, NativeElement } from "gpui-kit";
import type { ColorTokens } from "gpui-base";
import { themeColor } from "@/ui/runtime/theme-color";
import {
  DIALOG_BUTTON__DISABLED_OPACITY,
  DIALOG_BUTTON__HEIGHT_PX,
  DIALOG_BUTTON__ICON_GAP_PX,
  DIALOG_BUTTON__PADDING_X_PX,
  DIALOG_BUTTON__PADDING_Y_PX,
  DIALOG_BUTTON__RADIUS_PX,
  DIALOG_BUTTON__TEXT_SIZE_PX,
} from "@/config/ui-settings/primitives/dialog-button-geometry";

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

type ResolvedDialogButtonOptions = {
  name: string;
  tooltip: string | null;
  disabled: boolean;
  onActivate: ClickHandler;
  icon: NativeElement | null;
  h: Length | null;
  py: number;
  px: number;
  rounded: AbsoluteLength | null;
  size: AbsoluteLength;
  medium: boolean;
  bg: Color | null;
  color: Color;
  border: Color | null;
  hoverBg: Color | null;
  hoverFg: Color | null;
  hoverOpacity: number | null;
};

export type DialogButtonProps = DialogButtonOptions & { id: string; label: string };

export function DialogButton({ id, label, ...options }: DialogButtonProps): NativeElement {
  const resolved = resolveDialogButtonOptions(options, label);
  const content = buttonContent(label, resolved.icon, options.gap ?? DIALOG_BUTTON__ICON_GAP_PX);
  return (
    <Button
      id={id}
      h={defined(resolved.h)}
      py={positive(resolved.py)}
      px={resolved.px}
      flex_none
      flex
      items_center
      justify_center
      rounded={defined(resolved.rounded)}
      text_size={resolved.size}
      text_color={resolved.color}
      font_medium={resolved.medium}
      bg={defined(resolved.bg)}
      border_1={present(resolved.border)}
      border_color={defined(resolved.border)}
      role="button"
      accessibility_label={resolved.name}
      tooltip={defined(resolved.tooltip)}
      opacity={resolved.disabled ? DIALOG_BUTTON__DISABLED_OPACITY : undefined}
      cursor_pointer={!resolved.disabled}
      on_click={resolved.disabled ? undefined : resolved.onActivate}
      hover={
        hoverChanging(resolved) && !resolved.disabled
          ? (style) => hoverStyle(style, resolved.hoverBg, resolved.hoverFg, resolved.hoverOpacity)
          : undefined
      }
    >
      {content}
    </Button>
  );
}

function resolveDialogButtonOptions(
  options: DialogButtonOptions,
  label: string,
): ResolvedDialogButtonOptions {
  return {
    name: options.name ?? label,
    tooltip: nullable(options.tooltip),
    disabled: options.disabled ?? false,
    onActivate: options.onActivate,
    icon: options.icon ?? null,
    h: sized(options.h, DIALOG_BUTTON__HEIGHT_PX),
    py: options.py ?? DIALOG_BUTTON__PADDING_Y_PX,
    px: options.px ?? DIALOG_BUTTON__PADDING_X_PX,
    rounded: sized(options.rounded, DIALOG_BUTTON__RADIUS_PX),
    size: options.size ?? DIALOG_BUTTON__TEXT_SIZE_PX,
    medium: options.medium ?? false,
    bg: nullable(options.bg),
    color: options.color ?? themeColor(options.t.foreground),
    border: nullable(options.border),
    hoverBg: nullable(options.hoverBg),
    hoverFg: nullable(options.hoverFg),
    hoverOpacity: nullable(options.hoverOpacity),
  };
}

function nullable<T>(value: T | undefined): T | null {
  return value === undefined ? null : value;
}

function sized<T>(value: T | null | undefined, fallback: T): T | null {
  return value === undefined ? fallback : value;
}

function buttonContent(
  label: string,
  icon: NativeElement | null,
  gapPx: number,
): NativeElement | string {
  if (icon === null) return label;
  return (
    <div flex items_center gap={gapPx}>
      {icon}
      {label}
    </div>
  );
}

function defined<T>(value: T | null): T | undefined {
  return value ?? undefined;
}

function present(value: Color | null): true | undefined {
  return value === null ? undefined : true;
}

function positive(value: number): number | undefined {
  return value > 0 ? value : undefined;
}

function hoverChanging(options: ResolvedDialogButtonOptions): boolean {
  return options.hoverBg !== null || options.hoverFg !== null || options.hoverOpacity !== null;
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
