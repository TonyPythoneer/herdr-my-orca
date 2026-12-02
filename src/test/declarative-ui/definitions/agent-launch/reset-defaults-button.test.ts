import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../../support/agent-config-runtime.js";
import { handler } from "../../../support/agent-config-test-host.js";
import { resetDefaultsButton } from "../../../../declarative-ui/definitions/agent-launch/agent-config-view";

type Rec = { n: string; a: unknown[]; c: [string, unknown[]][] };

function nodeOf(element: unknown): Rec {
  return (element as { __node: Rec }).__node;
}

function callOf(node: Rec, name: string): [string, unknown[]] | undefined {
  return node.c.find(([call]) => call === name);
}

function callsOf(node: Rec, name: string): [string, unknown[]][] {
  return node.c.filter(([call]) => call === name);
}

function hoverOf(node: Rec): [string, unknown[]][] {
  const inner = node.c.find(([call]) => call === "hover")?.[1] as Rec | undefined;
  return inner ? inner.c : [];
}

const t = {
  muted: "#222222",
  hover: "#333333",
} as const;

beforeEach(() => {
  setAgentConfigRuntime({ key: "claude", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

describe("reset defaults button", () => {
  it("renders a muted compact reset action in the agent-launch-options surface", () => {
    const onReset = vi.fn();
    const node = nodeOf(resetDefaultsButton(undefined, t, onReset));

    expect(callOf(node, "id")?.[1]).toEqual(["agent-launch-options--reset-launch-defaults-button"]);
    expect(callOf(node, "h")?.[1]).toEqual([24]);
    expect(callOf(node, "px")?.[1]).toEqual([6]);
    expect(callOf(node, "gap")?.[1]).toEqual([6]);
    expect(callOf(node, "items_center")).toBeDefined();
    expect(callOf(node, "rounded")?.[1]).toEqual([6]);
    expect(callOf(node, "cursor_pointer")).toBeDefined();
    expect(hoverOf(node)).toEqual([["bg", [t.hover]]]);
    expect(callOf(node, "on_click")).toBeDefined();
    expect(handler("agent-launch-options--reset-launch-defaults-button", "on_click")).toBe(onReset);

    const children = callsOf(node, "child");
    expect(children).toHaveLength(2);
    const [labelChild, iconChild] = children;
    const label = labelChild[1][0] as Rec;
    expect(label.n).toBe("div");
    expect(callOf(label, "text_size")?.[1]).toEqual([10]);
    expect(callOf(label, "text_color")?.[1]).toEqual([t.muted]);
    expect(callOf(label, "child")?.[1]).toEqual(["Reset defaults"]);
    const icon = iconChild[1][0] as Rec;
    expect(icon.n).toBe("svg");
    expect(callOf(icon, "size")?.[1]).toEqual([14]);
    expect(callOf(icon, "text_color")?.[1]).toEqual([t.muted]);
  });

  it("uses the agent-settings id when a settings context is present", () => {
    const node = nodeOf(resetDefaultsButton({} as never, t, () => undefined));

    expect(callOf(node, "id")?.[1]).toEqual(["agent-settings--reset-launch-defaults-button"]);
  });
});
