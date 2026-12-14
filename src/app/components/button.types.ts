import type { AbsoluteLength, ClickEvent, Color, Context, Length, NativeElement } from "gpui-kit";
import type { Style } from "@/app/runtime/style-properties";
import type { ButtonSlot } from "@/app/components/button.styles";

export type OButtonColor = "neutral" | "primary" | "error";
export type OButtonVariant = "solid" | "outline" | "soft" | "ghost" | "link";
export type OButtonSize = "xs" | "sm" | "md" | "lg";

type ClickHandler = (event: ClickEvent, cx: Context) => void;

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
  onHover?: (hovered: boolean, cx: Context) => void;
  shape?: "icon" | "dialog";
  iconGapPx?: number;
  boxSizePx?: Length;
  boxWidthPx?: Length | null;
  boxHeightPx?: Length | "full" | null;
  boxPaddingXPx?: number | null;
  boxPaddingYPx?: number | null;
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
