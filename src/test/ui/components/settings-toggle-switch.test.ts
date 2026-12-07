import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { calls, children, clickRecorded } from "@/test/stubs/gpui-recording";
import { SettingsToggleSwitch } from "@/ui/components/switch/settings-toggle-switch";

const theme = {
  foreground: "#111111",
  background: "#222222",
  input: "#333333",
  muted: "#444444",
} as const;

beforeEach(() => {
  setAgentConfigRuntime({ key: "settings", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

describe("settings toggle switch primitive", () => {
  test.for([
    {
      name: "enabled and checked",
      checked: true,
      disabled: false,
      bg: theme.foreground,
      thumb: theme.background,
      justify: "justify_end",
      dimmed: false,
    },
    {
      name: "disabled and unchecked",
      checked: false,
      disabled: true,
      bg: theme.input,
      thumb: theme.muted,
      justify: "justify_start",
      dimmed: true,
    },
  ])("keeps the 36x20 track, switch semantics and click when $name", (row) => {
    const onActivate = vi.fn();
    const el = SettingsToggleSwitch({
      id: "sw",
      label: "Label",
      ...{
        t: theme,
        checked: row.checked,
        disabled: row.disabled,
        tooltip: "Tip",
        onActivate,
      },
    });

    expect(calls(el, "id")).toEqual([["sw"]]);
    expect(calls(el, "w")).toEqual([[36]]);
    expect(calls(el, "h")).toEqual([[20]]);
    expect(calls(el, "role")).toEqual([["switch"]]);
    expect(calls(el, "checked")).toEqual([[row.checked]]);
    expect(calls(el, "accessibility_label")).toEqual([["Label"]]);
    expect(calls(el, "tooltip")).toEqual([["Tip"]]);
    expect(calls(el, "bg")).toEqual([[row.bg]]);
    expect(calls(el, "opacity")).toEqual(row.dimmed ? [[0.45]] : []);
    expect(calls(el, "cursor_pointer")).toHaveLength(row.dimmed ? 0 : 1);
    expect(calls(el, "on_click")).toHaveLength(row.dimmed ? 0 : 1);

    const [track] = children(el);
    expect(calls(track, row.justify)).toHaveLength(1);
    const [thumb] = children(track);
    expect(calls(thumb, "size")).toEqual([[16]]);
    expect(calls(thumb, "bg")).toEqual([[row.thumb]]);

    if (!row.dimmed) {
      clickRecorded(el);
      expect(onActivate).toHaveBeenCalledTimes(1);
    }
  });
});
