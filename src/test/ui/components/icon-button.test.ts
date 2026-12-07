import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { div } from "@/test/stubs/gpui-kit";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { calls, children, clickRecorded, hovered } from "@/test/stubs/gpui-recording";
import { countNodes } from "@/test/support/node-count";
import { IconButton, type IconButtonProps } from "@/ui/components/icon-button";

const theme = {
  muted: "#111111",
  hover: "#222222",
  foreground: "#333333",
  background: "#444444",
  dim: "#555555",
} as const;

type Options = Omit<IconButtonProps, "id" | "label" | "icon">;

type Row = {
  name: string;
  id: string;
  label: string;
  options?: Partial<Options>;
  expected?: Record<string, unknown[]>;
  absent?: string[];
  hover?: [string, unknown[]][];
  iconId?: string;
  icon?: string;
};

beforeEach(() => {
  setAgentConfigRuntime({ key: "icon", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

describe("icon button source behavior", () => {
  test("accepts a single props object", () => {
    const button = IconButton({
      id: "icon-object",
      label: "Refresh",
      icon: "↻",
      t: theme,
      onActivate: vi.fn(),
    });
    expect(calls(button, "id")).toEqual([["icon-object"]]);
    expect(calls(button, "accessibility_label")).toEqual([["Refresh"]]);
    expect(countNodes(button)).toBe(1);
  });

  test.for([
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
        w: 32,
        h: "full",
        radius: "full",
        border: "#666666",
        bg: "#777777",
        textSize: 14,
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
      options: { disabled: true, hoverBg: "#888888" },
      expected: { text_color: [theme.dim] },
      absent: ["cursor_pointer", "hover"],
    },
    {
      name: "suppressed hover background with retained hover foreground",
      id: "icon-transparent",
      label: "Transparent",
      icon: "○",
      options: { color: "#999999", hoverBg: null, hoverFg: "#aaaaaa" },
      expected: { text_color: ["#999999"] },
      hover: [["text_color", ["#aaaaaa"]]],
    },
    {
      name: "null height on a width-only box",
      id: "icon-wide",
      label: "Wide",
      icon: "▭",
      options: { w: 40 },
      expected: { w: [40], h: [null] },
      absent: ["h_full", "size"],
    },
    {
      name: "square box from the explicit size",
      id: "icon-square",
      label: "Square",
      icon: "□",
      options: { size: 16 },
      expected: { size: [16] },
      absent: ["w", "h"],
    },
    {
      name: "square corners when radius is null",
      id: "icon-square-corners",
      label: "Square corners",
      icon: "□",
      options: { radius: null },
      absent: ["rounded", "rounded_full"],
    },
    {
      name: "no tooltip or outline for omitted or null values",
      id: "icon-plain",
      label: "Plain",
      icon: "·",
      options: { tooltip: undefined, border: null, bg: null, textSize: null },
      absent: ["tooltip", "border_1", "border_color", "text_size", "bg"],
    },
  ] as Row[])("$name", (row) => {
    const onActivate = vi.fn();
    const graphic = row.iconId ? div().id(row.iconId) : (row.icon as string);
    const button = IconButton({
      id: row.id,
      label: row.label,
      icon: graphic,
      ...{
        t: theme,
        onActivate,
        ...row.options,
      },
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
    expect(onActivate).toHaveBeenCalledTimes(1);
  });
});
