import type { Color } from "gpui-kit";
import { theme } from "herdr";

export type ThemeColors = ThemeColorTokens &
  Readonly<{ ring: Color }> &
  Readonly<Record<string, string>>;

export function readTheme(): ThemeColors {
  return theme() as unknown as ThemeColors;
}

export function fadeColor(hex: Color | undefined, alpha: number): Color {
  const value = String(hex ?? "");
  if (!/^#[0-9a-f]{6}$/i.test(value)) return value as Color;
  return `${value}${Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0")}` as Color;
}
