import { APP_PREFIX } from "@/settings/definitions/app";
import { describe, expect, it, vi } from "vite-plus/test";
import { callsOf } from "@/test/stubs/gpui-kit";
import { hoverHighlight, selectionMark } from "@/app/components/selection-ui";

const theme = { hover: "#222222", accent: "#aabbcc", surface: "#ffffff" } as const;

vi.mock("@/test/stubs/herdr.ts", () => ({
  theme: () => theme,
}));

describe("selection UI builders", () => {
  it("sets hover opacity for both pointer states and preserves the theme and radius", () => {
    const hovered = hoverHighlight(true, 6);
    const idle = hoverHighlight(false, 6);

    expect(callsOf(hovered).find(([name]) => name === "opacity")?.[1]).toEqual([1]);
    expect(callsOf(idle).find(([name]) => name === "opacity")?.[1]).toEqual([0]);
    expect(callsOf(hovered).find(([name]) => name === "rounded")?.[1]).toEqual([6]);
    expect(callsOf(hovered).find(([name]) => name === "bg")?.[1]).toEqual([theme.hover]);
    expect(callsOf(hovered).find(([name]) => name === "transition")?.[1]).toEqual([
      "opacity",
      { duration: 200, easing: "ease-out" },
    ]);
  });

  it("adds the inline marker only for a selected item", () => {
    const unselected = selectionMark(false);
    const selected = selectionMark(true);

    expect(callsOf(unselected).some(([name]) => name === "child")).toBe(false);
    expect(callsOf(selected).find(([name]) => name === "text_color")?.[1]).toEqual([theme.accent]);
    expect(callsOf(selected).find(([name]) => name === "child")?.[1]).toEqual(["✓"]);
  });
});
