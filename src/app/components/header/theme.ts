import { readTheme } from "@/app/runtime/theme-color";
import { HeaderTheme } from "@/app/components/header/types";

export function headerTheme(): HeaderTheme {
  const raw = readTheme();
  return {
    surface: raw.surface,
    background: raw.background,
    foreground: raw.foreground,
    muted: raw.muted,
    dim: raw.dim,
    popover: raw.popover,
    border: raw.border,
    solid: raw.solid,
    solid_foreground: raw.solid_foreground,
    input: raw.input,
    raised: raw.raised,
    hover: raw.hover,
  };
}
