import type { NativeElement } from "gpui-kit";
import {
  renderNativeTag,
  type NativeIntrinsicElements,
  type NativeTag,
} from "@/ui/runtime/html-tags";

export function jsx<Props>(
  component: ((props: Props) => NativeElement) | NativeTag,
  props: Props,
): NativeElement {
  return typeof component === "string" ? renderNativeTag(component, props) : component(props);
}

export const jsxs = jsx;

export namespace JSX {
  export type Element = NativeElement;

  type LayoutProps = { children?: unknown; floating?: unknown; [key: string]: unknown };

  export interface ElementChildrenAttribute {
    children: {};
  }

  export interface IntrinsicElements extends NativeIntrinsicElements {
    block: LayoutProps;
    column: LayoutProps;
    row: LayoutProps;
    stack: LayoutProps;
  }
}
