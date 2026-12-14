import type { Color, Context, Role } from "gpui-kit";
import type { Style } from "@/app/runtime/style-properties";
import type { InputSlot } from "@/app/components/input.styles";
import type { Model, TextareaModel } from "@/app/runtime/model";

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
