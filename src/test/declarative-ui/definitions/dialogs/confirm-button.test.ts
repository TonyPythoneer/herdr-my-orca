import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../../support/agent-config-runtime.js";
import { handler } from "../../../support/agent-config-test-host.js";
import { confirmButton } from "../../../../declarative-ui/definitions/dialogs/native-confirm";

type Rec = { n: string; a: unknown[]; c: [string, unknown[]][] };

function nodeOf(element: unknown): Rec {
  return (element as { __node: Rec }).__node;
}

function callOf(node: Rec, name: string): [string, unknown[]] | undefined {
  return node.c.find(([call]) => call === name);
}

function hoverOf(node: Rec): [string, unknown[]][] {
  const inner = node.c.find(([call]) => call === "hover")?.[1] as Rec | undefined;
  return inner ? inner.c : [];
}

const style = {
  border: "#333333",
  bg: "#111111",
  fg: "#ffffff",
} as const;

beforeEach(() => {
  setAgentConfigRuntime({ key: "confirm", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

describe("confirm button", () => {
  it("renders a styled confirm action with the confirm id", () => {
    const onClick = () => undefined;
    const node = nodeOf(confirmButton("yes", "Confirm", style, onClick));

    expect(callOf(node, "id")?.[1]).toEqual(["yes"]);
    expect(callOf(node, "h")?.[1]).toEqual([32]);
    expect(callOf(node, "px")?.[1]).toEqual([14]);
    expect(callOf(node, "items_center")).toBeDefined();
    expect(callOf(node, "rounded")?.[1]).toEqual([8]);
    expect(callOf(node, "border_1")).toBeDefined();
    expect(callOf(node, "border_color")?.[1]).toEqual([style.border]);
    expect(callOf(node, "bg")?.[1]).toEqual([style.bg]);
    expect(callOf(node, "text_color")?.[1]).toEqual([style.fg]);
    expect(callOf(node, "cursor_pointer")).toBeDefined();
    expect(hoverOf(node)).toEqual([["opacity", [0.88]]]);
    expect(callOf(node, "on_click")).toBeDefined();
    expect(handler("yes", "on_click")).toBe(onClick);
    expect(callOf(node, "child")?.[1]).toEqual(["Confirm"]);
    expect(callOf(node, "role")?.[1]).toEqual(["button"]);
    expect(callOf(node, "accessibility_label")?.[1]).toEqual(["Confirm"]);
    expect(callOf(node, "text_size")?.[1]).toEqual([12]);
  });

  it("renders the cancel button with the cancel id", () => {
    const node = nodeOf(confirmButton("no", "Cancel", style, () => undefined));

    expect(callOf(node, "id")?.[1]).toEqual(["no"]);
    expect(callOf(node, "accessibility_label")?.[1]).toEqual(["Cancel"]);
    expect(callOf(node, "child")?.[1]).toEqual(["Cancel"]);
  });
});
