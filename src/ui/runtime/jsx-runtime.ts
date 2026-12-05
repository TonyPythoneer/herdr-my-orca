import type { NativeElement } from "gpui-kit";

export function jsx<Props>(
  component: (props: Props) => NativeElement,
  props: Props,
): NativeElement {
  return component(props);
}

export const jsxs = jsx;

export namespace JSX {
  export type Element = NativeElement;

  export interface ElementChildrenAttribute {
    children: {};
  }

  export interface IntrinsicElements {}
}
