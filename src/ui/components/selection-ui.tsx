import type { AbsoluteLength, Color, NativeElement } from "gpui-kit";
import type { ColorTokens } from "gpui-base";
import { SELECTION__MARK_WIDTH_PX } from "@/config/ui-settings/primitives/selection-geometry";

type SelectionColors = Pick<ColorTokens, "accent" | "surface"> & { hover: Color };

const MOTION = { duration: 200, easing: "ease-out" } as const;
const CHECK_MARK = "✓";

export function hoverHighlight(hovered: boolean, radius: AbsoluteLength): NativeElement {
  return (
    <div
      absolute
      inset_0
      rounded={radius}
      bg={$theme.hover}
      opacity={hovered ? 1 : 0}
      transition={["opacity", MOTION]}
    />
  );
}

export function selectionMark(
  selected: boolean,
  { markWidthPx = SELECTION__MARK_WIDTH_PX }: { markWidthPx?: number } = {},
): NativeElement {
  return (
    <div
      flex_none
      w={markWidthPx}
      flex
      items_center
      justify_center
      text_color={selected ? $theme.accent : undefined}
    >
      {selected && CHECK_MARK}
    </div>
  );
}
