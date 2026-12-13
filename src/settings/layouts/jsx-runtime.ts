import {
  parseLayoutConfig,
  type LayoutConfigNode,
  type LayoutKind,
} from "@/settings/layouts/layout-schema";

export type LayoutChild =
  | LayoutConfigNode
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly LayoutChild[];

export type LayoutProps = Omit<LayoutConfigNode, "type" | "children" | "floating"> & {
  children?: LayoutChild;
  floating?: LayoutChild;
};

export function jsx(tag: string, props: Record<string, unknown> = {}): LayoutConfigNode {
  if (!isLayoutTag(tag)) throw new TypeError(`unsupported layout JSX tag: ${tag}`);
  return parseLayoutConfig({ ...props, type: tag });
}

export const jsxs = jsx;

function isLayoutTag(value: string): value is LayoutKind {
  return value === "column" || value === "row" || value === "block" || value === "stack";
}

export namespace JSX {
  export type Element = LayoutConfigNode;

  export interface ElementChildrenAttribute {
    children: {};
  }

  export interface IntrinsicElements {
    block: LayoutProps;
    column: LayoutProps;
    row: LayoutProps;
    stack: LayoutProps;
  }
}
