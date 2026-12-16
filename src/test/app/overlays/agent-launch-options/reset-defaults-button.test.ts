import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { calls, children, clickRecorded } from "@/test/stubs/gpui-recording";
import ResetDefaultsButton from "@/app/overlays/agent-launch-options/ResetDefaultsButton.herdr";
import { PRODUCT_ASSET__REFRESH_CW_SVG } from "@/settings/definitions/product-assets";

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

    const kids = calls(node, "child").map(([value]) => value);
    expect(kids).toHaveLength(2);
    expect(kids[0]).toBe("Reset defaults");
    const [icon] = children(node);
    expect(icon.name).toBe("svg");
    expect(JSON.stringify(icon.__node)).toContain(PRODUCT_ASSET__REFRESH_CW_SVG);
    expect(JSON.stringify(icon.__node)).not.toContain("rotate-ccw--agent-flyout");

    clickRecorded(node);
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
