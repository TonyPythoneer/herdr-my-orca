import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { calls, children, clickRecorded, hovered } from "@/test/stubs/gpui-recording";
import SaveOptionEditorButton from "@/app/overlays/agent-launch-options/SaveOptionEditorButton.herdr";

const t = {
  accent: "#111111",
  accent_foreground: "#ffffff",
  surface: "#222222",
  hover: "#333333",
} as const;

function menu(settingsContext?: unknown) {
  return { settingsContext, saveOptionEditor: vi.fn() };
}

beforeEach(() => {
  setAgentConfigRuntime({ key: "claude", argv: [] });
  vi.stubGlobal("__herdrTheme", () => t);
});

afterEach(() => {
  clearAgentConfigRuntime();
  vi.unstubAllGlobals();
});

describe("save option editor button", () => {
  test.for([
    { surface: "agent-launch-options", settingsContext: undefined },
    { surface: "agent-settings", settingsContext: {} },
  ])("renders a square save action in the $surface surface", ({ settingsContext }) => {
    const state = menu(settingsContext);
    const node = SaveOptionEditorButton({ menu: state, id: "option" });

    expect(calls(node, "id")).toEqual([[`${idPrefix(state)}--save-option-editor-button-option`]]);
    expect(calls(node, "items_center")).toHaveLength(1);
    expect(calls(node, "justify_center")).toHaveLength(1);
    expect(calls(node, "size")).toEqual([[22]]);
    expect(calls(node, "rounded")).toEqual([[5]]);
    expect(calls(node, "bg")).toEqual([[t.accent]]);
    expect(calls(node, "text_color")).toEqual([[t.accent_foreground]]);
    expect(calls(node, "cursor_pointer")).toHaveLength(1);
    expect(calls(node, "tooltip")).toEqual([["Save"]]);
    expect(calls(node, "accessibility_label")).toEqual([["Save"]]);
    expect(hovered(node)).toBeUndefined();
    const [icon] = children(node);
    expect(icon.name).toBe("svg");
    expect(calls(icon, "size")).toEqual([[14]]);

    clickRecorded(node);
    expect(state.saveOptionEditor).toHaveBeenCalledWith("option", expect.anything());
  });
});

function idPrefix({ settingsContext }: { settingsContext?: unknown }): string {
  return settingsContext ? "agent-settings" : "agent-launch-options";
}
