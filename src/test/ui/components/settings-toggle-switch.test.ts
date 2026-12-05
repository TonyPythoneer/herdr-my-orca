import { describe, expect, it } from "vite-plus/test";
import { callsOf } from "../../stubs/gpui-kit.ts";
import { SettingsToggleSwitch } from "../../../ui/components/switch/settings-toggle-switch.ts";

const theme = {
  foreground: "#111111",
  background: "#222222",
  input: "#333333",
  muted: "#444444",
} as const;

function find(element: object, name: string) {
  return callsOf(element).find(([method]) => method === name);
}

describe("settings toggle switch primitive", () => {
  it("keeps the 36x20 track, switch semantics and click when enabled", () => {
    const onActivate = () => undefined;
    const el = SettingsToggleSwitch("sw", "Label", {
      t: theme,
      checked: true,
      tooltip: "Tip",
      onActivate,
    });
    expect(find(el, "id")?.[1]).toEqual(["sw"]);
    expect(find(el, "w")?.[1]).toEqual([36]);
    expect(find(el, "h")?.[1]).toEqual([20]);
    expect(find(el, "p")?.[1]).toEqual([2]);
    expect(find(el, "bg")?.[1]).toEqual([theme.foreground]);
    expect(find(el, "role")?.[1]).toEqual(["switch"]);
    expect(find(el, "checked")?.[1]).toEqual([true]);
    expect(find(el, "accessibility_label")?.[1]).toEqual(["Label"]);
    expect(find(el, "tooltip")?.[1]).toEqual(["Tip"]);
    expect(find(el, "cursor_pointer")).toBeDefined();
    expect(find(el, "on_click")?.[1]).toEqual([onActivate]);
    expect(find(el, "opacity")).toBeUndefined();
  });

  it("dims and drops pointer and click when disabled or unchecked", () => {
    const el = SettingsToggleSwitch("sw", "Label", {
      t: theme,
      checked: false,
      disabled: true,
      tooltip: "Tip",
      onActivate: () => undefined,
    });
    expect(find(el, "bg")?.[1]).toEqual([theme.input]);
    expect(find(el, "opacity")?.[1]).toEqual([0.45]);
    expect(find(el, "cursor_pointer")).toBeUndefined();
    expect(find(el, "on_click")).toBeUndefined();
  });
});
