import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { calls, children, clickRecorded, hovered } from "@/test/stubs/gpui-recording";
import ResetDefaultsButton from "@/app/overlays/agent-launch-options/ResetDefaultsButton.herdr";

const t = {
  muted: "#222222",
  hover: "#333333",
} as const;

beforeEach(() => {
  setAgentConfigRuntime({ key: "claude", argv: [] });
  vi.stubGlobal("__herdrTheme", () => t);
});

afterEach(() => {
  clearAgentConfigRuntime();
  vi.unstubAllGlobals();
});

describe("reset defaults button", () => {
  test.for([
    {
      name: "launch options",
      settingsContext: undefined,
      id: "agent-launch-options--reset-launch-defaults-button",
    },
    {
      name: "agent settings",
      settingsContext: {},
      id: "agent-settings--reset-launch-defaults-button",
    },
  ])("renders a muted compact reset action in the $name surface", ({ settingsContext, id }) => {
    const onReset = vi.fn();
    const node = ResetDefaultsButton({ settingsContext: settingsContext as never, onReset });

    expect(calls(node, "id")).toEqual([[id]]);
    expect(calls(node, "h")).toEqual([[24]]);
    expect(calls(node, "px")).toEqual([[6]]);
    expect(calls(node, "gap")).toEqual([[6]]);
    expect(calls(node, "items_center")).toHaveLength(1);
    expect(calls(node, "rounded")).toEqual([[6]]);
    expect(calls(node, "cursor_pointer")).toHaveLength(1);
    expect(calls(hovered(node) as never, "bg")).toEqual([[t.hover]]);

    const [label, icon] = children(node);
    expect(children(node)).toHaveLength(2);
    expect(calls(label, "text_size")).toEqual([[10]]);
    expect(calls(label, "text_color")).toEqual([[t.muted]]);
    expect(calls(label, "child")).toEqual([["Reset defaults"]]);
    expect(icon.name).toBe("svg");
    expect(calls(icon, "size")).toEqual([[14]]);
    expect(calls(icon, "text_color")).toEqual([[t.muted]]);

    clickRecorded(node);
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
