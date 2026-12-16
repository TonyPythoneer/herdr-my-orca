import type { ClickEvent, Context } from "gpui-kit";

export type SwitchProps = {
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
  absolute?: boolean;
  topPx?: number;
  leftPx?: number;
  widthPx?: number;
  heightPx?: number;
  thumbSizePx?: number;
  thumbInsetPx?: number;
};
