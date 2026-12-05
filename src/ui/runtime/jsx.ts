import { div, type NativeElement } from "gpui-kit";

export type NativeChild =
  | NativeElement
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly NativeChild[];

function isNativeArray(children: NativeChild): children is readonly NativeChild[] {
  return Array.isArray(children);
}

export function nativeChildren(children: NativeChild): NativeElement[] {
  if (children === null || children === undefined || typeof children === "boolean") return [];
  if (isNativeArray(children)) return children.flatMap(nativeChildren);
  if (typeof children === "string" || typeof children === "number")
    return [div().child(String(children))];
  return [children];
}
