import { div, type AbsoluteLength, type Color, type NativeElement } from "gpui-kit";
import { theme } from "herdr";
import { appendChild, withProp } from "@/app/runtime/elements";
import { SELECTION__MARK_WIDTH_PX } from "@/settings/ui-settings/primitives/selection-geometry";

const MOTION = { duration: 200, easing: "ease-out" } as const;
const CHECK_MARK = "✓";

function token(key: string): Color {
  return theme()[key] as Color;
}

export function hoverHighlight(hovered: boolean, radius: AbsoluteLength): NativeElement {
  return div()
    .absolute()
    .inset_0()
    .rounded(radius)
    .bg(token("hover"))
    .opacity(hovered ? 1 : 0)
    .transition("opacity", MOTION);
}

export function selectionMark(
  selected: boolean,
  { markWidthPx = SELECTION__MARK_WIDTH_PX }: { markWidthPx?: number } = {},
): NativeElement {
  return appendChild(
    withProp(
      div().flex_none().w(markWidthPx).flex().items_center().justify_center(),
      "text_color",
      selected ? token("accent") : undefined,
    ),
    selected && CHECK_MARK,
  );
}
