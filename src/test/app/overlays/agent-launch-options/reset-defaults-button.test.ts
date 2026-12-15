import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { calls, children, clickRecorded } from "@/test/stubs/gpui-recording";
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
  ])("renders a reset action in the $name surface", ({ settingsContext, id }) => {
    const onReset = vi.fn();
    const node = ResetDefaultsButton({ settingsContext: settingsContext as never, onReset });

    expect(calls(node, "id")).toEqual([[id]]);

    const [label, icon] = children(node);
    expect(children(node)).toHaveLength(2);
    expect(calls(label, "child")).toEqual([["Reset defaults"]]);
    expect(icon.name).toBe("svg");

    clickRecorded(node);
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
