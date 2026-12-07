import type { NativeElement } from "gpui-kit";
import type { BuildProfile } from "@/observability/profile";
import { observeComponentRender } from "@/observability/recorder";
import { jsxDEV as createLayoutNode } from "@/config/layouts/jsx-dev-runtime";
import type { LayoutProps } from "@/config/layouts/jsx-runtime";
import type { LayoutConfigNode, LayoutKind } from "@/config/layouts/layout-schema";
import {
  renderNativeTag,
  type NativeIntrinsicElements,
  type NativeTag,
} from "@/ui/runtime/html-tags";

declare const __ORCA_BUILD_PROFILE__: BuildProfile;

type Component<Props> = (props: Props) => NativeElement;
type JSXType<Props> = Component<Props> | NativeTag | LayoutKind;
type JsxBuilderObserver = (
  builder: NativeElement,
  kind: NativeTag | "component",
  sourceId: string,
  props: unknown,
) => void;
type JsxPropsOverride = <Props>(sourceId: string, props: Props) => Props;

let observeJsxBuilder: JsxBuilderObserver | undefined;
let overrideJsxProps: JsxPropsOverride | undefined;

export function installJsxBuilderObserver(observer: JsxBuilderObserver): void {
  observeJsxBuilder = observer;
}

export function installJsxPropsOverride(override: JsxPropsOverride): void {
  overrideJsxProps = override;
}

type JSXSource = { fileName: string; lineNumber: number; columnNumber: number };

function sourceSymbolId(source: JSXSource | undefined): string | undefined {
  if (
    !source ||
    !source.fileName ||
    !Number.isInteger(source.lineNumber) ||
    !Number.isInteger(source.columnNumber)
  )
    return;
  const fileName = source.fileName.replaceAll("\\", "/").replace(/^(\.\/)+/, "");
  if (!fileName.startsWith("src/")) return;
  return `${fileName}#L${source.lineNumber}:C${source.columnNumber}`;
}

export function jsxDEV<Props>(
  component: Component<Props> | NativeTag,
  props: Props,
  _key?: unknown,
  _isStaticChildren?: boolean,
  source?: JSXSource,
): NativeElement;
export function jsxDEV(
  component: LayoutKind,
  props: LayoutProps,
  _key?: unknown,
  _isStaticChildren?: boolean,
  _source?: JSXSource,
): LayoutConfigNode;
export function jsxDEV<Props>(
  component: JSXType<Props>,
  props: Props,
  _key?: unknown,
  _isStaticChildren?: boolean,
  source?: JSXSource,
): NativeElement | LayoutConfigNode {
  if (typeof component === "string" && isLayoutTag(component))
    return createLayoutNode(component, props);

  const symbolId = sourceSymbolId(source);
  const effectiveProps = symbolId && overrideJsxProps ? overrideJsxProps(symbolId, props) : props;
  const render = () =>
    typeof component === "string"
      ? renderNativeTag(component, effectiveProps)
      : component(effectiveProps);
  if (!symbolId) return render();
  const builder = observeComponentRender(symbolId, render);
  if (typeof __ORCA_BUILD_PROFILE__ === "undefined" || __ORCA_BUILD_PROFILE__ === "debug")
    observeJsxBuilder?.(
      builder,
      typeof component === "string" ? component : "component",
      symbolId,
      effectiveProps,
    );
  return builder;
}

export { jsxDEV as jsx, jsxDEV as jsxs };

export namespace JSX {
  export type Element = NativeElement;

  export interface ElementChildrenAttribute {
    children: {};
  }

  type LayoutPropsForDev = Omit<LayoutProps, "children" | "floating"> & {
    children?: unknown;
    floating?: unknown;
  };

  export interface IntrinsicElements extends NativeIntrinsicElements {
    block: LayoutPropsForDev;
    column: LayoutPropsForDev;
    row: LayoutPropsForDev;
    stack: LayoutPropsForDev;
  }
}

function isLayoutTag(value: string): value is LayoutKind {
  return value === "column" || value === "row" || value === "block" || value === "stack";
}
