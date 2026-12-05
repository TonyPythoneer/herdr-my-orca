import type { NativeElement } from "gpui-kit";

type Component<Props> = (props: Props) => NativeElement;

export function jsxDEV<Props>(
  component: Component<Props>,
  props: Props,
  ..._metadata: unknown[]
): NativeElement {
  return component(props);
}

export { jsxDEV as jsx, jsxDEV as jsxs };

export namespace JSX {
  export type Element = NativeElement;

  export interface ElementChildrenAttribute {
    children: {};
  }

  export interface IntrinsicElements {}
}
