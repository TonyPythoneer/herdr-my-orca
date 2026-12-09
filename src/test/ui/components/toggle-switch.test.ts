import { describe, expect, it } from "vite-plus/test";
import { callsOf } from "@/test/stubs/gpui-kit";
import { ToggleSwitch } from "@/ui/components/switch/toggle-switch";

const theme = { accent: "#aa0000", ring: "#00aa00", foreground: "#0000aa" } as const;

function find(element: object, name: string) {
  return callsOf(element).find(([method]) => method === name);
}

function track(element: object) {
  return find(element, "child")?.[1][0] as object;
}

function thumb(element: object) {
  return find(track(element), "child")?.[1][0] as object;
}

describe("toggle switch primitive", () => {
  it("keeps the 27x17 geometry and switch semantics", () => {
    const onActivate = () => undefined;
    const el = ToggleSwitch({
      id: "sw",
      label: "Enable Claude",
      ...{ t: theme, checked: true, onActivate },
    });
    expect(find(el, "id")?.[1]).toEqual(["sw"]);
    expect(find(el, "w")?.[1]).toEqual([27]);
    expect(find(el, "h")?.[1]).toEqual([17]);
    expect(find(el, "role")?.[1]).toEqual(["switch"]);
    expect(find(el, "checked")?.[1]).toEqual([true]);
    expect(find(el, "accessibility_label")?.[1]).toEqual(["Enable Claude"]);
    expect(find(el, "on_click")?.[1]).toEqual([onActivate]);
    expect(find(el, "on_hover")).toBeUndefined();
    expect(find(track(el), "bg")?.[1]).toEqual([theme.accent]);
    expect(find(thumb(el), "left")?.[1]).toEqual([12]);
    expect(find(thumb(el), "size")?.[1]).toEqual([11]);
  });

  it("moves the thumb left and uses the ring color when unchecked", () => {
    const el = ToggleSwitch({
      id: "sw",
      label: "Enable",
      ...{
        t: theme,
        checked: false,
        onActivate: () => undefined,
      },
    });
    expect(find(el, "checked")?.[1]).toEqual([false]);
    expect(find(track(el), "bg")?.[1]).toEqual([theme.ring]);
    expect(find(thumb(el), "left")?.[1]).toEqual([2]);
  });

  it("forwards hover changes only when a handler is given", () => {
    const seen: boolean[] = [];
    const el = ToggleSwitch({
      id: "sw",
      label: "x",
      ...{
        t: theme,
        checked: false,
        onActivate: () => undefined,
        onHoverChange: (hovered) => seen.push(hovered),
      },
    });
    (find(el, "on_hover")?.[1][0] as (h: boolean, cx: object) => void)(true, {});
    expect(seen).toEqual([true]);
  });
});
