import { v_flex } from "gpui-base";
import type { NativeElement } from "gpui-kit";
import { nativeChildren, type NativeChild } from "../runtime/jsx.js";

type ColumnProps = {
  gap?: number;
  grow?: boolean;
  minHeight?: number;
  scrollY?: boolean;
  children?: NativeChild;
};

export function Column({
  gap = 0,
  grow = false,
  minHeight,
  scrollY = false,
  children,
}: ColumnProps): NativeElement {
  return v_flex()
    .gap(gap)
    .when(grow, (element) => element.flex_1())
    .when(minHeight !== undefined, (element) => element.min_h(minHeight ?? 0))
    .when(scrollY, (element) => element.overflow_y_scroll())
    .children(nativeChildren(children));
}
