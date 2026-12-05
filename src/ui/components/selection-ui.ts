import { PRODUCT_ASSET__CHECK_SVG } from "../../config/definitions/product-assets.js";
import { div, svg, type AbsoluteLength, type Color, type NativeElement } from "gpui-kit";
import type { ColorTokens } from "gpui-base";
import { themeColor } from "../runtime/theme-color.js";
import {
  SELECTION__CHECK_ICON_SIZE_PX,
  SELECTION__CHECK_OFFSET_PX,
  SELECTION__CHECK_SIZE_PX,
  SELECTION__MARK_WIDTH_PX,
} from "../../config/ui-settings/primitives/selection-geometry.js";

type SelectionColors = Pick<ColorTokens, "accent" | "surface"> & { hover: Color };

const MOTION = { duration: 200, easing: "ease-out" } as const;
const CHECK_ICON = PRODUCT_ASSET__CHECK_SVG;
const CHECK_MARK = "✓";

export function hoverHighlight(
  hovered: boolean,
  t: SelectionColors,
  radius: AbsoluteLength,
): NativeElement {
  return div()
    .absolute()
    .inset_0()
    .rounded(radius)
    .bg(themeColor(t.hover))
    .opacity(hovered ? 1 : 0)
    .transition("opacity", MOTION);
}

export function selectedCheck(selected: boolean, t: SelectionColors): NativeElement {
  return div().when(selected, (el) =>
    el
      .absolute()
      .top(SELECTION__CHECK_OFFSET_PX)
      .right(SELECTION__CHECK_OFFSET_PX)
      .size(SELECTION__CHECK_SIZE_PX)
      .rounded_full()
      .bg(themeColor(t.accent))
      .flex()
      .items_center()
      .justify_center()
      .child(svg(CHECK_ICON).size(SELECTION__CHECK_ICON_SIZE_PX).text_color(themeColor(t.surface))),
  );
}

export function selectionMark(selected: boolean, t: SelectionColors): NativeElement {
  return div()
    .flex_none()
    .w(SELECTION__MARK_WIDTH_PX)
    .flex()
    .items_center()
    .justify_center()
    .when(selected, (el) => el.text_color(themeColor(t.accent)).child(CHECK_MARK));
}
