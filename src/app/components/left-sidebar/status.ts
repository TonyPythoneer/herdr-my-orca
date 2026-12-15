import type { Color } from "gpui-kit";
import { readTheme } from "@/app/runtime/theme-color";

export type StatusColors = Partial<Record<string, Color>>;

export function defaultColors(): Record<string, Color> {
  const theme = readTheme();
  return {
    blocked: theme.blocked,
    working: theme.working,
    done: theme.done,
    idle: `${theme.idle}66` as Color,
  };
}

export const statusColor = (colors: StatusColors, key: string) =>
  colors[key] ?? defaultColors()[key];
