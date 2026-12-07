import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { div } from "@/test/stubs/gpui-kit";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { calls, child, children, clickRecorded, hovered } from "@/test/stubs/gpui-recording";
import { DialogButton, type DialogButtonProps } from "@/ui/components/dialog-button";

const theme = { foreground: "#111111" } as const;

type Options = Omit<DialogButtonProps, "id" | "label">;

type Row = {
  name: string;
  id: string;
  label: string;
  iconId?: string;
  options?: Partial<Options>;
  expected?: Record<string, unknown[]>;
  absent?: string[];
  hover?: [string, unknown[]][];
  gap?: number;
  clickable?: boolean;
};

beforeEach(() => {
  setAgentConfigRuntime({ key: "dialog", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

describe("dialog button source behavior", () => {
  test.for([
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
        name: "Save document",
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
        h: null,
        py: 5,
        px: 8,
        rounded: null,
        size: 13,
        medium: true,
        bg: "#222222",
        color: "#ffffff",
        border: "#333333",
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
        hoverBg: "#444444",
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
        hoverBg: "#555555",
        hoverFg: "#eeeeee",
        hoverOpacity: 0.85,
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
        gap: 9,
        hoverBg: null,
        hoverFg: "#dddddd",
        hoverOpacity: null,
      },
      hover: [["text_color", ["#dddddd"]]],
      gap: 9,
    },
    {
      name: "explicit null height, radius, border and background",
      id: "dialog-bare",
      label: "Bare",
      options: { h: null, rounded: null, border: null, bg: null },
      expected: { text_color: [theme.foreground] },
      absent: ["h", "rounded", "border_1", "bg", "py"],
    },
  ] as Row[])("$name", (row) => {
    const onActivate = vi.fn();
    const icon = row.iconId ? div().id(row.iconId) : null;
    const button = DialogButton({
      id: row.id,
      label: row.label,
      ...{
        t: theme,
        onActivate,
        ...row.options,
        ...(icon ? { icon } : {}),
      },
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
    expect(onActivate).toHaveBeenCalledTimes(1);
  });
});
