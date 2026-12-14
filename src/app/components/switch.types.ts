import type { ClickEvent, Context } from "gpui-kit";
import type { Style } from "@/app/runtime/style-properties";
import type { SwitchSlot } from "@/app/components/switch.styles";

export type OSwitchProps = {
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
  ui?: Partial<Record<SwitchSlot, Style>>;
};
