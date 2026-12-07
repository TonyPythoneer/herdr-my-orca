import { jsx as createLayoutNode, type LayoutProps } from "@/config/layouts/jsx-runtime";
import type { LayoutConfigNode } from "@/config/layouts/layout-schema";

export function jsxDEV(
  tag: string,
  props: unknown = {},
  _key?: unknown,
  _isStaticChildren?: boolean,
  _source?: unknown,
): LayoutConfigNode {
  if (typeof props !== "object" || props === null || Array.isArray(props))
    throw new TypeError("layout JSX props must be an object");
  return createLayoutNode(tag, props as LayoutProps);
}

export { jsxDEV as jsx, jsxDEV as jsxs };
export type { JSX } from "@/config/layouts/jsx-runtime";
