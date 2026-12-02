import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "../../../support/agent-config-runtime.js";
import { handler } from "../../../support/agent-config-test-host.js";
import { saveOptionEditorButton } from "../../../../declarative-ui/definitions/agent-launch/option-editor.js";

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

const t = {
  accent: "#111111",
  accent_foreground: "#ffffff",
  surface: "#222222",
  hover: "#333333",
} as const;

function menu(over: { settingsContext?: boolean } = {}): unknown {
  return {
    settingsContext: over.settingsContext,
    saveOptionEditor: vi.fn(),
  };
}

beforeEach(() => {
  setAgentConfigRuntime({ key: "claude", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

describe("save option editor button", () => {
  it("renders a square save action in the agent-launch-options surface", () => {
    const node = nodeOf(saveOptionEditorButton(menu(), "option", t));

    expect(callOf(node, "id")?.[1]).toEqual([
      "agent-launch-options--save-option-editor-button-option",
    ]);
    expect(callOf(node, "items_center")).toBeDefined();
    expect(callOf(node, "justify_center")).toBeDefined();
    expect(callOf(node, "size")?.[1]).toEqual([22]);
    expect(callOf(node, "rounded")?.[1]).toEqual([5]);
    expect(callOf(node, "bg")?.[1]).toEqual([t.accent]);
    expect(callOf(node, "text_color")?.[1]).toEqual([t.accent_foreground]);
    expect(callOf(node, "cursor_pointer")).toBeDefined();
    expect(callOf(node, "tooltip")?.[1]).toEqual(["Save"]);
    expect(callOf(node, "accessibility_label")?.[1]).toEqual(["Save"]);
    expect(callOf(node, "on_click")).toBeDefined();
    expect(hoverOf(node)).toEqual([]);
    const icon = node.c.find(([call]) => call === "child")?.[1][0] as Rec;
    expect(icon.n).toBe("svg");
    expect(callOf(icon, "size")?.[1]).toEqual([14]);
  });

  it("uses the agent-settings id prefix in the settings surface", () => {
    const node = nodeOf(saveOptionEditorButton(menu({ settingsContext: true }), "option", t));

    expect(callOf(node, "id")?.[1]).toEqual(["agent-settings--save-option-editor-button-option"]);
  });

  it("invokes menu.saveOptionEditor with the id on click", () => {
    const saveOptionEditor = vi.fn();
    const node = nodeOf(saveOptionEditorButton({ ...menu(), saveOptionEditor }, "option", t));
    const id = callOf(node, "id")?.[1][0];
    const press = handler(id, "on_click");
    expect(typeof press).toBe("function");

    press({}, { notify: () => undefined });
    expect(saveOptionEditor).toHaveBeenCalledWith("option", expect.anything());
  });
});
