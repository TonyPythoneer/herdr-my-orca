import METHOD_ARITY from "@/vite-plus/compiler/native-jsx/method-arity.json";
import type { NativeElement } from "gpui-kit";

const METHOD_ARITY_BY_NAME: Readonly<Record<string, number>> = METHOD_ARITY;

export function applyNativeProps<T extends object>(el: T, props: Record<string, unknown>): T {
  let builder: Record<string, unknown> = el as unknown as Record<string, unknown>;
  for (const [method, value] of Object.entries(props)) {
    if (value === null || value === undefined) continue;
    const apply: unknown = builder[method];
    if (typeof apply !== "function") continue;
    if (METHOD_ARITY_BY_NAME[method] === 1) {
      if (value === true) builder = Reflect.apply(apply, builder, []) as Record<string, unknown>;
      continue;
    }
    const args = Array.isArray(value) ? value : [value];
    builder = Reflect.apply(apply, builder, args) as Record<string, unknown>;
  }
  return builder as T;
}

type NativeValue = NativeElement | string | number;

function flattenChildren(children: readonly unknown[]): NativeValue[] {
  const flattened: NativeValue[] = [];
  for (const child of children) {
    if (child === null || child === undefined || typeof child === "boolean") continue;
    if (Array.isArray(child)) flattened.push(...flattenChildren(child));
    else if (typeof child === "string" || typeof child === "number" || typeof child === "object")
      flattened.push(child as NativeValue);
  }
  return flattened;
}

export function appendChild(el: NativeElement, value: unknown): NativeElement {
  if (value === null || value === undefined || typeof value === "boolean") return el;
  if (Array.isArray(value)) return el.children(flattenChildren(value));
  if (typeof value === "string" || typeof value === "number") return el.child(value);
  if (typeof value === "object") return el.child(value as NativeElement);
  return el;
}
