import { Button, h_flex, v_flex } from "gpui-base";
import { div, type ClickEvent, type Color, type Context, type NativeElement } from "gpui-kit";
import { nativeChildren, type NativeChild } from "@/ui/runtime/jsx";

export type NativeStyle = {
  display?: "flex";
  flexDirection?: "row" | "column";
  gap?: number;
  flex?: 1;
  flexGrow?: number;
  minHeight?: number;
  maxHeight?: number;
  overflowY?: "auto" | "scroll";
  padding?: number;
  fontSize?: number;
  color?: Color;
  alignItems?: "center" | "end" | "start" | "stretch";
  justifyContent?: "center" | "flex-end" | "space-between";
};

export type NativeElementProps = {
  id?: string;
  "aria-label"?: string;
  style?: NativeStyle;
  children?: NativeChild;
};

export type NativeButtonProps = NativeElementProps & {
  id: string;
  "aria-label": string;
  onClick?: (event: ClickEvent, cx: Context) => void;
  disabled?: boolean;
};

export interface NativeIntrinsicElements {
  div: NativeElementProps;
  span: NativeElementProps;
  p: NativeElementProps;
  button: NativeButtonProps;
}

export type NativeTag = keyof NativeIntrinsicElements;

export function renderNativeTag(tag: string, value: unknown): NativeElement {
  if (!isNativeTag(tag)) throw new TypeError(`unsupported native JSX tag: ${tag}`);
  const props = jsxProps(value);
  const style = props.style ?? {};
  const element =
    tag === "button"
      ? renderButton(props as NativeButtonProps, style)
      : renderContainer(tag, props, style);
  return element.children(nativeChildren(props.children));
}

function isNativeTag(value: string): value is NativeTag {
  return value === "div" || value === "span" || value === "p" || value === "button";
}

function jsxProps(value: unknown): NativeElementProps | NativeButtonProps {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new TypeError("native JSX props must be an object");
  return value as NativeElementProps | NativeButtonProps;
}

function renderButton(props: NativeButtonProps, style: NativeStyle): NativeElement {
  if (!props.id) throw new TypeError("button requires an id");
  if (!props["aria-label"]) throw new TypeError("button requires an aria-label");

  let element = Button.new(props.id).role("button").accessibility_label(props["aria-label"]);
  if (props.disabled !== undefined) element = element.disabled(props.disabled);
  if (props.onClick !== undefined) element = element.on_click(props.onClick);
  return applyStyle(element, style);
}

function renderContainer(
  tag: Exclude<NativeTag, "button">,
  props: NativeElementProps,
  style: NativeStyle,
): NativeElement {
  let element = applyStyle(createElement(style), style);
  if (props.id !== undefined) element = element.id(props.id);
  if (tag === "p") element = element.role("paragraph");
  if (props["aria-label"] !== undefined) element = element.accessibility_label(props["aria-label"]);
  return element;
}

function createElement(style: NativeStyle): NativeElement {
  if (style.display !== "flex") return div();
  return style.flexDirection === "column" ? v_flex() : h_flex();
}

function applyStyle(element: NativeElement, style: NativeStyle): NativeElement {
  return applyAlignmentStyle(applyTextStyle(applySpacingStyle(element, style), style), style);
}

function applySpacingStyle(element: NativeElement, style: NativeStyle): NativeElement {
  if (style.gap !== undefined) element = element.gap(style.gap);
  if (style.flex === 1) element = element.flex_1();
  if (style.flexGrow !== undefined) element = element.flex_grow(style.flexGrow);
  if (style.minHeight !== undefined) element = element.min_h(style.minHeight);
  if (style.maxHeight !== undefined) element = element.max_h(style.maxHeight);
  if (style.overflowY !== undefined) element = element.overflow_y_scroll();
  if (style.padding !== undefined) element = element.p(style.padding);
  return element;
}

function applyTextStyle(element: NativeElement, style: NativeStyle): NativeElement {
  if (style.fontSize !== undefined) element = element.text_size(style.fontSize);
  if (style.color !== undefined) element = element.text_color(style.color);
  return element;
}

function applyAlignmentStyle(element: NativeElement, style: NativeStyle): NativeElement {
  switch (style.alignItems) {
    case "center":
      element = element.items_center();
      break;
    case "end":
      element = element.items_end();
      break;
    case "start":
      element = element.items_start();
      break;
    case "stretch":
      element = element.items_stretch();
      break;
  }
  switch (style.justifyContent) {
    case "center":
      element = element.justify_center();
      break;
    case "flex-end":
      element = element.justify_end();
      break;
    case "space-between":
      element = element.justify_between();
      break;
  }
  return element;
}
