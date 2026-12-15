import type { Color, Context, Element } from "gpui-kit";
import type { Style } from "@/app/runtime/style-properties";
import type { MenuTriggerSlot } from "@/app/components/dropdown-menu.styles";
import type { MenuItem, MenuSlots } from "@/app/components/dropdown-menu";

export type SelectMenuTriggerProps = {
  id: string;
  label: string;
  value: string;
  open: boolean;
  onToggle: (cx: Context) => void;
  valueEl?: Element | null;
  borderColor?: Color | null;
  disabled?: boolean;
  triggerHeightPx?: number;
  ui?: Partial<Record<MenuTriggerSlot, Style>>;
};

export type SelectMenuItem<T = string> = MenuItem & { value: T };

export type OSelectMenuProps<T = string> = {
  id: string;
  label: string;
  items: SelectMenuItem<T>[];
  value: T;
  onUpdateValue: (value: T, cx: Context) => void;
  size?: "sm" | "md";
  listId?: string;
  triggerId?: string;
  open?: boolean;
  onToggle?: (cx: Context) => void;
  valueEl?: Element | null;
  borderColor?: Color | null;
  disabled?: boolean;
  triggerHeightPx?: number;
  fixedHeight?: boolean;
  slots?: MenuSlots<SelectMenuItem<T>>;
  ui?: Partial<Record<MenuTriggerSlot, Style>>;
};
