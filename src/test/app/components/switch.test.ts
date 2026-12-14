import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { agentConfigRuntime } from "@/test/support/agent-config-runtime";
import { calls, children, clickRecorded } from "@/test/stubs/gpui-recording";
import OSwitch from "@/app/components/OSwitch.herdr";

const theme = {
  accent: "#aa0000",
  ring: "#00aa00",
  foreground: "#0000aa",
  background: "#111111",
  input: "#222222",
  muted: "#333333",
} as const;

beforeEach(() => {
  vi.stubGlobal("__herdrTheme", () => theme);
  setAgentConfigRuntime({ key: "settings", argv: [] });
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearAgentConfigRuntime();
});

describe("OSwitch sm", () => {
  test.for([
    { checked: true, track: theme.accent, left: 12 },
    { checked: false, track: theme.ring, left: 2 },
  ])(
    "keeps the 27x17 geometry, accent/ring track and thumb left $left when checked=$checked",
    (row) => {
      const onUpdateChecked = vi.fn();
      const el = OSwitch({
        id: "sw",
        label: "Enable",
        checked: row.checked,
        size: "sm",
        onUpdateChecked,
      });
      expect(calls(el, "id")).toEqual([["sw"]]);
      expect(calls(el, "w")).toEqual([[27]]);
      expect(calls(el, "h")).toEqual([[17]]);
      expect(calls(el, "role")).toEqual([["switch"]]);
      expect(calls(el, "checked")).toEqual([[row.checked]]);
      expect(calls(el, "accessibility_label")).toEqual([["Enable"]]);
      expect(calls(el, "on_hover")).toEqual([]);
      const [track] = children(el);
      expect(calls(track, "bg")).toEqual([[row.track]]);
      const [thumb] = children(track);
      expect(calls(thumb, "left")).toEqual([[row.left]]);
      expect(calls(thumb, "size")).toEqual([[11]]);
      clickRecorded(el);
      expect(onUpdateChecked).toHaveBeenCalledTimes(1);
      expect(onUpdateChecked.mock.calls[0]?.[0]).toBe(!row.checked);
    },
  );

  test("forwards hover changes only when a handler is given", () => {
    const seen: boolean[] = [];
    const el = OSwitch({
      id: "sw",
      label: "x",
      checked: false,
      size: "sm",
      onUpdateChecked: () => undefined,
      onHoverChange: (hovered) => seen.push(hovered),
    });
    const [, handler] = [...agentConfigRuntime()!.handlers]
      .reverse()
      .find(([name]) => name === "on_hover")!;
    (handler as (h: boolean, cx: object) => void)(true, {});
    expect(seen).toEqual([true]);
  });
});

describe("OSwitch md", () => {
  test.for([
    {
      name: "enabled and checked",
      checked: true,
      disabled: false,
      bg: theme.foreground,
      thumb: theme.background,
      justifyEnd: 1,
      dimmed: false,
    },
    {
      name: "disabled and unchecked",
      checked: false,
      disabled: true,
      bg: theme.input,
      thumb: theme.muted,
      justifyEnd: 0,
      dimmed: true,
    },
  ])("keeps the 36x20 track, switch semantics and click when $name", (row) => {
    const onUpdateChecked = vi.fn();
    const el = OSwitch({
      id: "sw",
      label: "Label",
      checked: row.checked,
      disabled: row.disabled,
      tooltip: "Tip",
      onUpdateChecked,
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
    expect(calls(el, "justify_end")).toHaveLength(row.justifyEnd);
    const [thumb] = children(el);
    expect(calls(thumb, "size")).toEqual([[16]]);
    expect(calls(thumb, "bg")).toEqual([[row.thumb]]);
    if (!row.dimmed) {
      clickRecorded(el);
      expect(onUpdateChecked).toHaveBeenCalledTimes(1);
      expect(onUpdateChecked.mock.calls[0]?.[0]).toBe(!row.checked);
    }
  });
});
