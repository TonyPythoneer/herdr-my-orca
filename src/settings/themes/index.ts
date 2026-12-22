import { APP_PREFIX } from "@/settings/definitions/app";

export type ThemeColors = {
  canvas: string;
  chrome: string;
  background: string;
  surface: string;
  popover: string;
  raised: string;
  hover: string;
  selected: string;
  border: string;
  input: string;
  foreground: string;
  muted: string;
  dim: string;
  accent: string;
  accent_foreground: string;
  ring: string;
  selection: string;
  working: string;
  blocked: string;
  done: string;
  idle: string;
  unknown: string;
};

export const THEMES = {
  "atom-one-dark": {
    background: "#21252b",
    foreground: "#abb2bf",
    selection: "#323844",
    cursor: "#abb2bf",
    ansi: [
      "#454c59",
      "#e06c75",
      "#98c379",
      "#e5c07b",
      "#61afef",
      "#c678dd",
      "#56b6c2",
      "#abb2bf",
      "#767676",
      "#e06c75",
      "#98c379",
      "#e5c07b",
      "#61afef",
      "#c678dd",
      "#56b6c2",
      "#abb2bf",
    ],
  },
  [`${APP_PREFIX}-dark`]: {
    background: "#282c34",
    foreground: "#f0f0f0",
    selection: "#5a7898",
    cursor: "#ffffff",
    ansi: [
      "#1d1f21",
      "#cc6666",
      "#b5bd68",
      "#f0c674",
      "#81a2be",
      "#b294bb",
      "#8abeb7",
      "#c5c8c6",
      "#666666",
      "#d54e53",
      "#b9ca4a",
      "#e7c547",
      "#7aa6da",
      "#c397d8",
      "#70c0b1",
      "#eaeaea",
    ],
    colors: {
      canvas: "#0a0a0a",
      chrome: "#2a2a2a",
      background: "#282c34",
      surface: "#171717",
      popover: "#171717",
      raised: "#262626",
      hover: "#404040",
      selected: "#404040",
      border: "#ffffff12",
      input: "#ffffff26",
      foreground: "#f0f0f0",
      muted: "#acacac",
      dim: "#acacacb3",
      accent: "#3b82f6",
      accent_foreground: "#f0f0f0",
      ring: "#737373",
      selection: "#404040",
      working: "#eab308",
      blocked: "#f97316",
      done: "#10b981",
      idle: "#737373",
      unknown: "#acacac",
    } satisfies ThemeColors,
  },
  [`${APP_PREFIX}-light`]: {
    background: "#ffffff",
    foreground: "#2e3434",
    selection: "#accef7",
    cursor: "#2e3434",
    ansi: [
      "#2e3436",
      "#cc0000",
      "#4e9a06",
      "#8e7700",
      "#3465a4",
      "#75507b",
      "#05727e",
      "#6a6a6a",
      "#555753",
      "#ef2929",
      "#1b7a1b",
      "#6d5a00",
      "#204a87",
      "#ad7fa8",
      "#034b50",
      "#3d3d3d",
    ],
    colors: {
      canvas: "#ffffff",
      chrome: "#fafafa",
      background: "#ffffff",
      surface: "#ffffff",
      popover: "#ffffff",
      raised: "#f5f5f5",
      hover: "#f0f0f0",
      selected: "#eaeaea",
      border: "#e5e5e5",
      input: "#e5e5e5",
      foreground: "#0a0a0a",
      muted: "#696969",
      dim: "#8a8a8a",
      accent: "#e5e5e5",
      accent_foreground: "#171717",
      ring: "#a1a1a1",
      selection: "#accef7",
      working: "#3465a4",
      blocked: "#b45309",
      done: "#1b7a1b",
      idle: "#696969",
      unknown: "#8a8a8a",
    } satisfies ThemeColors,
  },
} as const;
