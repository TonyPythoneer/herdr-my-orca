import type { Color } from "gpui-kit";

type ThemeToken =
  | "background"
  | "canvas"
  | "chrome"
  | "surface"
  | "popover"
  | "raised"
  | "ring"
  | "hover"
  | "selected"
  | "border"
  | "input"
  | "foreground"
  | "muted"
  | "dim"
  | "accent"
  | "accent_foreground"
  | "solid"
  | "solid_foreground"
  | "selection"
  | "working"
  | "blocked"
  | "done"
  | "idle"
  | "unknown"
  | "ansi0"
  | "ansi1"
  | "ansi2"
  | "ansi3"
  | "ansi4"
  | "ansi5"
  | "ansi6"
  | "ansi7"
  | "ansi8"
  | "ansi9"
  | "ansi10"
  | "ansi11"
  | "ansi12"
  | "ansi13"
  | "ansi14"
  | "ansi15";

declare global {
  const $theme: Readonly<Record<ThemeToken, Color>>;
  type ThemeColorTokens = Readonly<Record<ThemeToken, Color>>;
}

export {};
