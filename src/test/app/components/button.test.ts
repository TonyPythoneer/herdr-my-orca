import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { div } from "@/test/stubs/gpui-kit";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { calls, child, children, clickRecorded, hovered } from "@/test/stubs/gpui-recording";
import { countNodes } from "@/test/support/node-count";
import OButton from "@/app/components/OButton.herdr";
import type { OButtonProps } from "@/app/components/button.types";

const theme = {
  muted: "#111111",
  hover: "#222222",
  foreground: "#333333",
  background: "#444444",
  dim: "#555555",
} as const;

type IconOptions = Omit<OButtonProps, "id" | "label" | "icon" | "onClick" | "shape">;
type DialogOptions = IconOptions;

type IconRow = {
  name: string;
  id: string;
  label: string;
  options?: Partial<IconOptions>;
  expected?: Record<string, unknown[]>;
  absent?: string[];
  hover?: [string, unknown[]][];
  iconId?: string;
  icon?: string;
};

type DialogRow = {
  name: string;
  id: string;
  label: string;
  iconId?: string;
  options?: Partial<DialogOptions>;
  expected?: Record<string, unknown[]>;
  absent?: string[];
  hover?: [string, unknown[]][];
  gap?: number;
  clickable?: boolean;
};

beforeEach(() => {
  setAgentConfigRuntime({ key: "button", argv: [] });
  vi.stubGlobal("__herdrTheme", () => theme);
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearAgentConfigRuntime();
});

describe("icon button source behavior", () => {
  test.concurrent.each([
    {
      name: "default frame, tooltip and icon",
      id: "icon-refresh",
      label: "Refresh",
      iconId: "icon",
      options: { tooltip: "Refresh now" },
      expected: {
        id: ["icon-refresh"],
        size: [24],
        rounded: [6],
        role: ["button"],
        accessibility_label: ["Refresh"],
        tooltip: ["Refresh now"],
        cursor_pointer: [],
        text_color: [theme.muted],
      },
      hover: [
        ["bg", [theme.hover]],
        ["text_color", [theme.foreground]],
      ],
    },
    {
      name: "explicit width, full height, border, fill, text size and full rounding",
      id: "icon-close",
      label: "Close",
      icon: "×",
      options: {
        boxWidthPx: 32,
        boxHeightPx: "full",
        boxRadiusPx: "full",
        boxBorderColor: "#666666",
        boxBackground: "#777777",
        boxFontSizePx: 14,
        tooltip: "",
      },
      expected: {
        w: [32],
        h_full: [],
        rounded_full: [],
        border_color: ["#666666"],
        bg: ["#777777"],
        text_size: [14],
      },
      absent: ["tooltip"],
    },
    {
      name: "active styling ahead of disabled styling",
      id: "icon-active",
      label: "Active",
      icon: "✓",
      options: { active: true, disabled: true },
      expected: {
        bg: [theme.foreground],
        text_color: [theme.background],
      },
      absent: ["cursor_pointer", "hover"],
    },
    {
      name: "disabled dimming without hover or pointer",
      id: "icon-disabled",
      label: "Unavailable",
      icon: "×",
      options: { disabled: true, boxHoverBackground: "#888888" },
      expected: { text_color: [theme.dim] },
      absent: ["cursor_pointer", "hover"],
    },
    {
      name: "suppressed hover background with retained hover foreground",
      id: "icon-transparent",
      label: "Transparent",
      icon: "○",
      options: { boxColor: "#999999", boxHoverBackground: null, boxHoverColor: "#aaaaaa" },
      expected: { text_color: ["#999999"] },
      hover: [["text_color", ["#aaaaaa"]]],
    },
    {
      name: "null height on a width-only box",
      id: "icon-wide",
      label: "Wide",
      icon: "▭",
      options: { boxWidthPx: 40 },
      expected: { w: [40], h: [null] },
      absent: ["h_full", "size"],
    },
    {
      name: "square box from the explicit size",
      id: "icon-square",
      label: "Square",
      icon: "□",
      options: { boxSizePx: 16 },
      expected: { size: [16] },
      absent: ["w", "h"],
    },
    {
      name: "square corners when radius is null",
      id: "icon-square-corners",
      label: "Square corners",
      icon: "□",
      options: { boxRadiusPx: null },
      absent: ["rounded", "rounded_full"],
    },
    {
      name: "no tooltip or outline for omitted or null values",
      id: "icon-plain",
      label: "Plain",
      icon: "·",
      options: {
        tooltip: undefined,
        boxBorderColor: null,
        boxBackground: null,
        boxFontSizePx: null,
      },
      absent: ["tooltip", "border_1", "border_color", "text_size", "bg"],
    },
  ] as IconRow[])("$name", (row) => {
    const onClick = vi.fn();
    const graphic = row.iconId ? div().id(row.iconId) : (row.icon as string);
    const button = OButton({
      shape: "icon",
      id: row.id,
      label: row.label,
      icon: graphic,
      onClick,
      ...row.options,
    });

    expect(button.name).toBe("Button");
    if (row.iconId) expect(children(button)[0]).toBe(graphic);
    else expect(calls(button, "child")[0]).toEqual([graphic]);
    for (const [method, args] of Object.entries(row.expected ?? {})) {
      expect(calls(button, method)).toEqual([args]);
    }
    for (const method of row.absent ?? []) {
      expect(calls(button, method)).toHaveLength(0);
    }
    for (const [method, args] of row.hover ?? []) {
      expect(calls(hovered(button) as never, method)).toEqual([args]);
    }
    if (row.options?.disabled) {
      expect(calls(button, "on_click")).toHaveLength(1);
      expect(calls(button, "hover")).toHaveLength(0);
      return;
    }
    clickRecorded(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test.concurrent("accepts a single props object", () => {
    const onClick = vi.fn();
    const button = OButton({
      shape: "icon",
      id: "icon-object",
      label: "Refresh",
      icon: "↻",
      onClick,
    });
    expect(calls(button, "id")).toEqual([["icon-object"]]);
    expect(calls(button, "accessibility_label")).toEqual([["Refresh"]]);
    expect(countNodes(button)).toBe(1);
  });
});

describe("dialog button source behavior", () => {
  test.concurrent.each([
    {
      name: "plain labeled button with default shape",
      id: "dialog-cancel",
      label: "Cancel",
      expected: {
        id: ["dialog-cancel"],
        role: ["button"],
        accessibility_label: ["Cancel"],
        h: [32],
        px: [12],
        rounded: [6],
        text_size: [12],
        text_color: [theme.foreground],
        cursor_pointer: [],
      },
      absent: ["hover"],
    },
    {
      name: "custom accessible name, tooltip and icon",
      id: "dialog-save",
      label: "Save",
      iconId: "save-icon",
      options: {
        accessibilityName: "Save document",
        tooltip: "Save the current document",
      },
      expected: {
        accessibility_label: ["Save document"],
        tooltip: ["Save the current document"],
      },
      gap: 6,
    },
    {
      name: "custom dimensions, padding, shape, weight, background and border",
      id: "dialog-confirm",
      label: "Confirm",
      options: {
        boxHeightPx: null,
        boxPaddingYPx: 5,
        boxPaddingXPx: 8,
        boxRadiusPx: null,
        boxFontSizePx: 13,
        boxMedium: true,
        boxBackground: "#222222",
        boxColor: "#ffffff",
        boxBorderColor: "#333333",
      },
      expected: {
        py: [5],
        px: [8],
        text_size: [13],
        font_medium: [],
        bg: ["#222222"],
        border_color: ["#333333"],
        text_color: ["#ffffff"],
      },
      absent: ["h", "rounded"],
    },
    {
      name: "disabled button without click handling",
      id: "dialog-disabled",
      label: "Unavailable",
      options: {
        disabled: true,
        tooltip: "Unavailable right now",
        boxHoverBackground: "#444444",
      },
      expected: {
        tooltip: ["Unavailable right now"],
        opacity: [0.4],
      },
      absent: ["cursor_pointer", "on_click", "hover"],
      clickable: false,
    },
    {
      name: "configured hover background, foreground and opacity",
      id: "dialog-hover",
      label: "Run",
      options: {
        boxHoverBackground: "#555555",
        boxHoverColor: "#eeeeee",
        boxHoverOpacity: 0.85,
      },
      hover: [
        ["bg", ["#555555"]],
        ["text_color", ["#eeeeee"]],
        ["opacity", [0.85]],
      ],
    },
    {
      name: "custom icon gap and isolated hover foreground",
      id: "dialog-copy",
      label: "Copy",
      iconId: "copy-icon",
      options: {
        iconGapPx: 9,
        boxHoverBackground: null,
        boxHoverColor: "#dddddd",
        boxHoverOpacity: null,
      },
      hover: [["text_color", ["#dddddd"]]],
      gap: 9,
    },
    {
      name: "explicit null height, radius, border and background",
      id: "dialog-bare",
      label: "Bare",
      options: { boxHeightPx: null, boxRadiusPx: null, boxBorderColor: null, boxBackground: null },
      expected: { text_color: [theme.foreground] },
      absent: ["h", "rounded", "border_1", "bg", "py"],
    },
  ] as DialogRow[])("$name", (row) => {
    const onClick = vi.fn();
    const icon = row.iconId ? div().id(row.iconId) : null;
    const button = OButton({
      id: row.id,
      label: row.label,
      onClick,
      ...row.options,
      ...(icon ? { icon } : {}),
    });

    for (const [method, args] of Object.entries(row.expected ?? {})) {
      expect(calls(button, method)).toEqual([args]);
    }
    for (const method of row.absent ?? []) {
      expect(calls(button, method)).toHaveLength(0);
    }
    for (const [method, args] of row.hover ?? []) {
      expect(calls(hovered(button) as never, method)).toEqual([args]);
    }

    if (icon === null) {
      expect(calls(button, "child")).toEqual([[row.label]]);
    } else {
      const wrapper = child(button, (candidate) => calls(candidate, "child").length > 0);
      expect(calls(wrapper as never, "gap")).toEqual([[row.gap]]);
      expect(children(wrapper as never)[0]).toBe(icon);
      expect(calls(wrapper as never, "child")[1]).toEqual([row.label]);
    }

    if (row.clickable === false) return;
    clickRecorded(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
