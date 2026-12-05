import { h_flex } from "gpui-base";
import type { NativeElement } from "gpui-kit";
import { nativeChildren, type NativeChild } from "../runtime/jsx.js";

type RowProps = {
  gap?: number;
  justify?: "end";
  align?: "center";
  children?: NativeChild;
};

export function Row({ gap = 0, justify, align, children }: RowProps): NativeElement {
  return h_flex()
    .gap(gap)
    .when(justify === "end", (element) => element.justify_end())
    .when(align === "center", (element) => element.items_center())
    .children(nativeChildren(children));
}
