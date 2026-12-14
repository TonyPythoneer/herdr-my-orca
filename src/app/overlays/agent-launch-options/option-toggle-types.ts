import type { Color, Context } from "gpui-kit";

export type OptionToggleTheme = Record<string, Color>;

export type OptionToggleInput = {
  id: string;
  on: boolean;
  enabled: boolean;
  onToggle: (cx: Context) => void;
};
