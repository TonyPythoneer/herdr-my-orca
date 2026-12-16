import { div, type Element } from "gpui-kit";
import { Scrollbar, v_flex } from "gpui-base";
import {
  LIST_ITEM,
  VISIBLE_ITEM_COUNT,
  scrolls,
  viewportHeight,
} from "@/app/components/list-viewport";
import { appendChild } from "@/app/runtime/elements";

export function selectionScrollArea(
  id: string,
  rows: Element[],
  fixedHeight = false,
  rowCount = rows.length,
): Element {
  const { height, gap } = LIST_ITEM;
  const overflow = scrolls(rowCount);
  if (!overflow && !fixedHeight) return appendChild(v_flex().w_full().gap(gap), rows);
  const viewportHeightPx = viewportHeight(
    fixedHeight ? VISIBLE_ITEM_COUNT : rows.length,
    height,
    gap,
  );
  if (!overflow)
    return appendChild(
      div().w_full().flex_none().relative().overflow_hidden().h(viewportHeightPx),
      appendChild(v_flex().w_full().gap(gap), rows),
    );
  let root = div()
    .w_full()
    .flex_none()
    .relative()
    .overflow_hidden()
    .h(viewportHeightPx)
    .on_scroll_wheel((_e, cx) => cx.stop_propagation());
  root = appendChild(
    root,
    appendChild(v_flex().id(id).w_full().absolute().inset_0().overflow_y_scroll().gap(gap), rows),
  );
  return appendChild(root, Scrollbar.vertical(id).absolute().inset_0());
}
