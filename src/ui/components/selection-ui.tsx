import { PRODUCT_ASSET__CHECK_SVG } from "@/config/definitions/product-assets";
import type { AbsoluteLength, Color, NativeElement } from "gpui-kit";
import type { ColorTokens } from "gpui-base";
import { themeColor } from "@/ui/runtime/theme-color";
import {
  SELECTION__CHECK_ICON_SIZE_PX,
  SELECTION__CHECK_OFFSET_PX,
  SELECTION__CHECK_SIZE_PX,
  SELECTION__MARK_WIDTH_PX,
} from "@/config/ui-settings/primitives/selection-geometry";

type SelectionColors = Pick<ColorTokens, "accent" | "surface"> & { hover: Color };

const MOTION = { duration: 200, easing: "ease-out" } as const;
const CHECK_ICON = PRODUCT_ASSET__CHECK_SVG;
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

type SelectedCheckSizes = { checkIconSizePx?: number };

export function selectedCheck(
  selected: boolean,
  t: SelectionColors,
  { checkIconSizePx = SELECTION__CHECK_ICON_SIZE_PX }: SelectedCheckSizes = {},
): NativeElement {
  return (
    <div
      absolute={selected}
      top={selected ? SELECTION__CHECK_OFFSET_PX : undefined}
      right={selected ? SELECTION__CHECK_OFFSET_PX : undefined}
      size={selected ? SELECTION__CHECK_SIZE_PX : undefined}
      rounded_full={selected}
      bg={selected ? themeColor(t.accent) : undefined}
      flex={selected}
      items_center={selected}
      justify_center={selected}
    >
      {selected && (
        <svg path={CHECK_ICON} size={checkIconSizePx} text_color={themeColor(t.surface)} />
      )}
    </div>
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
