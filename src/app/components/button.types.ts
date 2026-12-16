import type {
  AbsoluteLength,
  ClickEvent,
  Color,
  Context,
  FocusHandle,
  KeyEvent,
  Length,
  MouseButtonEvent,
  NativeElement,
} from "gpui-kit";
import type { Style } from "@/app/runtime/style-properties";
import type { ButtonSlot } from "@/app/components/button.styles";

export type ButtonColor = "neutral" | "primary" | "error";
export type ButtonVariant = "solid" | "outline" | "soft" | "ghost" | "link";
export type ButtonSize = "xs" | "sm" | "md" | "lg";

type ClickHandler = (event: ClickEvent, cx: Context) => void;

export type ButtonProps = {
  id: string;
  label: string;
  icon?: NativeElement | string | null;
  children?: NativeElement | string | null;
  color?: ButtonColor;
  variant?: ButtonVariant;
  size?: ButtonSize;
  square?: boolean;
  active?: boolean;
  disabled?: boolean;
  tooltip?: string | null;
  accessibilityName?: string;
  ui?: Partial<Record<ButtonSlot, Style>>;
  onClick: ClickHandler;
  onHover?: (hovered: boolean, cx: Context) => void;
  trackFocus?: FocusHandle;
  role?: string;
  relative?: boolean;
  tabIndex?: number;
  onKeyDown?: (event: KeyEvent, cx: Context) => void;
  onMouseDownLeft?: (event: MouseButtonEvent, cx: Context) => void;
  onMouseDownRight?: (event: MouseButtonEvent, cx: Context) => void;
  onSizeChange?: (size: { width: number }, cx: Context) => void;
  marginLeftPx?: number;
  marginRightPx?: number;
  shape?: "icon" | "dialog";
  iconGapPx?: number;
  iconAfter?: boolean;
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
  boxDisabledOpacity?: number;
  boxFlexNone?: boolean;
};
