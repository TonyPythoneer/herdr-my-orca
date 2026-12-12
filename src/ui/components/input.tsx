import type { Color, Context, NativeElement, Role } from "gpui-kit";
import { theme } from "herdr";
import type { Style } from "@/ui/runtime/style-properties";
import { applyStyle, resolveStyles } from "@/ui/runtime/styles";
import { inputStyles, type InputSlot } from "@/ui/components/input.styles";
import type { Model, TextareaModel } from "@/ui/runtime/model";

export type OInputProps = {
  id?: string;
  label?: string;
  model: Model;
  size?: "sm" | "md";
  color?: "neutral" | "error";
  disabled?: boolean;
  ui?: Partial<Record<InputSlot, Style>>;
  accessibilityLabel?: string;
  role?: Role;
  boxWidthFull?: boolean;
  boxFlex1?: boolean;
  boxSizeFull?: boolean;
  boxItemsCenter?: boolean;
  boxMinWidthPx?: number;
  boxHeightPx?: number;
  boxPaddingXPx?: number;
  boxPaddingYPx?: number;
  boxRadiusPx?: number;
  boxBorderColor?: Color;
  boxBackground?: Color;
  boxTextSizePx?: number;
  boxTextColor?: Color;
  boxFontFamily?: string;
  boxCursorText?: boolean;
  onKeyDown?: (event: { key: string }, cx: Context) => void;
};

export type OTextareaProps = Omit<OInputProps, "model"> & { model: TextareaModel };

function themeValues(): Readonly<Record<string, string>> {
  return theme() as unknown as Record<string, string>;
}

function token(key: string): Color {
  return themeValues()[key] as Color;
}

type ResolvedBase = ReturnType<typeof resolveStyles>["base"];

type BoxValues = {
  heightPx: number | undefined;
  paddingXPx: number | undefined;
  paddingYPx: number | undefined;
  radiusPx: number | undefined;
  background: Color | undefined;
  textSizePx: number | undefined;
};

function resolveBox(props: Omit<OInputProps, "model">, resolved: ResolvedBase): BoxValues {
  return {
    heightPx: props.boxHeightPx ?? (resolved.height as number | undefined),
    paddingXPx: props.boxPaddingXPx ?? (resolved.paddingX as number | undefined),
    paddingYPx: props.boxPaddingYPx ?? (resolved.paddingY as number | undefined),
    radiusPx: props.boxRadiusPx ?? (resolved.radius as number | undefined),
    background: props.boxBackground ?? (resolved.background as Color | undefined),
    textSizePx: props.boxTextSizePx ?? (resolved.fontSize as number | undefined),
  };
}

function borderColorOf(props: Omit<OInputProps, "model">): Color | undefined {
  return props.color === "error" ? token("blocked") : props.boxBorderColor;
}

function finish(
  el: NativeElement,
  props: Omit<OInputProps, "model">,
  resolved: ResolvedBase,
): NativeElement {
  if (!props.ui?.base) return el;
  return applyStyle(el, resolved, themeValues());
}

function borderedInput(props: OInputProps, box: BoxValues, borderColor: Color): NativeElement {
  return (
    <Input
      id={props.id}
      state={props.model?.state}
      w_full={props.boxWidthFull}
      flex_1={props.boxFlex1}
      size_full={props.boxSizeFull}
      items_center={props.boxItemsCenter}
      min_w={props.boxMinWidthPx}
      h={box.heightPx}
      px={box.paddingXPx}
      py={box.paddingYPx}
      rounded={box.radiusPx}
      border_1={true}
      border_color={borderColor}
      bg={box.background}
      text_size={box.textSizePx}
      text_color={props.boxTextColor}
      font_family={props.boxFontFamily}
      accessibility_label={props.accessibilityLabel}
      role={props.role}
      cursor_text={props.boxCursorText}
      on_key_down={props.onKeyDown}
    />
  );
}

function plainInput(props: OInputProps, box: BoxValues): NativeElement {
  return (
    <Input
      id={props.id}
      state={props.model?.state}
      w_full={props.boxWidthFull}
      flex_1={props.boxFlex1}
      size_full={props.boxSizeFull}
      items_center={props.boxItemsCenter}
      min_w={props.boxMinWidthPx}
      font_family={props.boxFontFamily}
      h={box.heightPx}
      px={box.paddingXPx}
      py={box.paddingYPx}
      rounded={box.radiusPx}
      text_size={box.textSizePx}
      text_color={props.boxTextColor}
      bg={box.background}
      accessibility_label={props.accessibilityLabel}
      role={props.role}
      cursor_text={props.boxCursorText}
      on_key_down={props.onKeyDown}
    />
  );
}

function borderedTextarea(
  props: OTextareaProps,
  box: BoxValues,
  borderColor: Color,
): NativeElement {
  return (
    <Textarea
      id={props.id}
      state={props.model?.state}
      w_full={props.boxWidthFull}
      flex_1={props.boxFlex1}
      size_full={props.boxSizeFull}
      items_center={props.boxItemsCenter}
      min_w={props.boxMinWidthPx}
      h={box.heightPx}
      px={box.paddingXPx}
      py={box.paddingYPx}
      rounded={box.radiusPx}
      border_1={true}
      border_color={borderColor}
      bg={box.background}
      text_size={box.textSizePx}
      text_color={props.boxTextColor}
      font_family={props.boxFontFamily}
      accessibility_label={props.accessibilityLabel}
      role={props.role}
      cursor_text={props.boxCursorText}
      on_key_down={props.onKeyDown}
    />
  );
}

function plainTextarea(props: OTextareaProps, box: BoxValues): NativeElement {
  return (
    <Textarea
      id={props.id}
      state={props.model?.state}
      w_full={props.boxWidthFull}
      flex_1={props.boxFlex1}
      size_full={props.boxSizeFull}
      items_center={props.boxItemsCenter}
      min_w={props.boxMinWidthPx}
      font_family={props.boxFontFamily}
      h={box.heightPx}
      px={box.paddingXPx}
      py={box.paddingYPx}
      rounded={box.radiusPx}
      text_size={box.textSizePx}
      text_color={props.boxTextColor}
      bg={box.background}
      accessibility_label={props.accessibilityLabel}
      role={props.role}
      cursor_text={props.boxCursorText}
      on_key_down={props.onKeyDown}
    />
  );
}

export function OInput(props: OInputProps): NativeElement {
  const resolved = resolveStyles(
    inputStyles,
    {},
    props.ui?.base ? { base: props.ui.base } : undefined,
  ).base;
  const box = resolveBox(props, resolved);
  const borderColor = borderColorOf(props);
  const el =
    borderColor !== undefined ? borderedInput(props, box, borderColor) : plainInput(props, box);
  return finish(el, props, resolved);
}

export function OTextarea(props: OTextareaProps): NativeElement {
  const resolved = resolveStyles(
    inputStyles,
    {},
    props.ui?.base ? { base: props.ui.base } : undefined,
  ).base;
  const box = resolveBox(props, resolved);
  const borderColor = borderColorOf(props);
  const el =
    borderColor !== undefined
      ? borderedTextarea(props, box, borderColor)
      : plainTextarea(props, box);
  return finish(el, props, resolved);
}
