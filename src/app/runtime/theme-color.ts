import type { Color } from "gpui-kit";
import { theme } from "herdr";

export type ThemeColors = ThemeColorTokens &
  Readonly<{ ring: Color }> &
  Readonly<Record<string, string>>;

export function readTheme(): ThemeColors {
  return theme() as ThemeColors;
}

export type StatusColors = Partial<Record<string, Color>>;

export function defaultStatusColors(): Record<string, Color> {
  const colors = readTheme();
  return {
    blocked: colors.blocked,
    working: colors.working,
    done: colors.done,
    idle: `${colors.idle}66` as Color,
  };
}

export const statusColor = (colors: StatusColors, key: string) =>
  colors[key] ?? defaultStatusColors()[key];

export function fade(color: Color | string | null | undefined, factor: number): Color {
  if (!color || typeof color !== "string") return "#00000000" as Color;
  const alpha = color.length === 9 ? parseInt(color.slice(7), 16) : 255;
  return (color.slice(0, 7) +
    Math.round(alpha * factor)
      .toString(16)
      .padStart(2, "0")) as Color;
}

export function fadeColor(hex: Color | undefined, alpha: number): Color {
  const value = String(hex ?? "");
  if (!/^#[0-9a-f]{6}$/i.test(value)) return value as Color;
  return `${value}${Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0")}` as Color;
}
