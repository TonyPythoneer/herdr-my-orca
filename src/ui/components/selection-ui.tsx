import type { AbsoluteLength, Color, NativeElement } from "gpui-kit";
import type { ColorTokens } from "gpui-base";
import { themeColor } from "@/ui/runtime/theme-color";
import { SELECTION__MARK_WIDTH_PX } from "@/config/ui-settings/primitives/selection-geometry";

type SelectionColors = Pick<ColorTokens, "accent" | "surface"> & { hover: Color };

const MOTION = { duration: 200, easing: "ease-out" } as const;
const CHECK_MARK = "✓";

export function hoverHighlight(
  hovered: boolean,
  t: SelectionColors,
  radius: AbsoluteLength,
): NativeElement {
  return (
    <div
      absolute
      inset_0
      rounded={radius}
      bg={themeColor(t.hover)}
      opacity={hovered ? 1 : 0}
      transition={["opacity", MOTION]}
    />
  );
}

export function selectionMark(
  selected: boolean,
  t: SelectionColors,
  { markWidthPx = SELECTION__MARK_WIDTH_PX }: { markWidthPx?: number } = {},
): NativeElement {
  return (
    <div
      flex_none
      w={markWidthPx}
      flex
      items_center
      justify_center
      text_color={selected ? themeColor(t.accent) : undefined}
    >
      {selected && CHECK_MARK}
    </div>
  );
}
