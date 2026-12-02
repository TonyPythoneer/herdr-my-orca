import type { RecordedNode } from "./record.js";

export type Box = { x: number; y: number; w: number; h: number };
type Edges = [number, number, number, number];
type Align = "start" | "center" | "end" | "stretch";
type Justify = "start" | "center" | "end" | "between";

export type Style = {
  flow: "row" | "column";
  w?: number | "full";
  h?: number | "full";
  minW?: number;
  maxW?: number;
  minH?: number;
  maxH?: number;
  grow: number;
  fixedFlex: boolean;
  padding: Edges;
  margin: Edges;
  gapX: number;
  gapY: number;
  align: Align;
  justify: Justify;
  absolute: boolean;
  inset: { top?: number; right?: number; bottom?: number; left?: number };
  textSize?: number;
  textColor?: string;
  bg?: string;
  borderColor?: string;
  border: Edges;
  radius: number;
  opacity?: number;
  truncate: boolean;
  clip: boolean;
  hidden: boolean;
  bold: boolean;
  mono: boolean;
};

export type Laid = {
  node: RecordedNode;
  style: Style;
  box: Box;
  children: Laid[];
  textSize: number;
  textColor: string;
  approximate: boolean;
};

const DEFAULT_TEXT_SIZE = 14;
const ASSET_SIZE = 16;
const num = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;
const color = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

function edges(target: Edges, sides: number[], value: number | undefined): void {
  if (value === undefined) return;
  for (const side of sides) target[side] = value;
}

const PADDING: Record<string, number[]> = {
  p: [0, 1, 2, 3],
  px: [1, 3],
  py: [0, 2],
  pt: [0],
  pr: [1],
  pb: [2],
  pl: [3],
};
const MARGIN: Record<string, number[]> = {
  m: [0, 1, 2, 3],
  mx: [1, 3],
  my: [0, 2],
  mt: [0],
  mr: [1],
  mb: [2],
  ml: [3],
};
const BORDER: Record<string, number[]> = {
  border: [0, 1, 2, 3],
  border_t: [0],
  border_r: [1],
  border_b: [2],
  border_l: [3],
  border_x: [1, 3],
  border_y: [0, 2],
};
const RADIUS: Record<string, number> = {
  rounded_sm: 2,
  rounded_md: 6,
  rounded_lg: 8,
  rounded_xl: 12,
  rounded_full: 9999,
};

function baseStyle(kind: string): Style {
  const row = kind === "h_flex" || kind.startsWith("Button") || kind === "Link";
  return {
    flow: row ? "row" : "column",
    grow: 0,
    fixedFlex: false,
    padding: kind.startsWith("Button") ? [4, 10, 4, 10] : [0, 0, 0, 0],
    margin: [0, 0, 0, 0],
    gapX: kind.startsWith("Button") ? 6 : 0,
    gapY: 0,
    align: kind === "h_flex" || kind.startsWith("Button") ? "center" : "stretch",
    justify: kind.startsWith("Button") ? "center" : "start",
    absolute: false,
    inset: {},
    border: [0, 0, 0, 0],
    radius: 0,
    truncate: false,
    clip: false,
    hidden: kind.startsWith("Scrollbar"),
    bold: false,
    mono: false,
    ...(kind.startsWith("Input") ? { h: 32, w: "full" as const } : {}),
    ...(kind.startsWith("Textarea") ? { h: 80, w: "full" as const } : {}),
  };
}

function applySizing(style: Style, key: string, value: number | undefined): boolean {
  return (
    applyDimension(style, key, value) || applyLimit(style, key, value) || applyFlex(style, key)
  );
}

function applyDimension(style: Style, key: string, value: number | undefined): boolean {
  switch (key) {
    case "w":
      style.w = value ?? style.w;
      return true;
    case "h":
      style.h = value ?? style.h;
      return true;
    case "size":
      style.w = value ?? style.w;
      style.h = value ?? style.h;
      return true;
    case "w_full":
      style.w = "full";
      return true;
    case "h_full":
      style.h = "full";
      return true;
    case "size_full":
      style.w = "full";
      style.h = "full";
      return true;
    default:
      return false;
  }
}

function applyLimit(style: Style, key: string, value: number | undefined): boolean {
  switch (key) {
    case "min_w":
      style.minW = value;
      return true;
    case "max_w":
      style.maxW = value;
      return true;
    case "min_h":
      style.minH = value;
      return true;
    case "max_h":
      style.maxH = value;
      return true;
    default:
      return false;
  }
}

function applyFlex(style: Style, key: string): boolean {
  switch (key) {
    case "flex_1":
    case "flex_grow":
      style.grow = 1;
      return true;
    case "flex_none":
    case "flex_shrink_0":
      style.fixedFlex = true;
      return true;
    default:
      return false;
  }
}

function applyFlow(style: Style, key: string): boolean {
  return applyAxis(style, key) || applyClip(style, key) || applyVisibility(style, key);
}

function applyAxis(style: Style, key: string): boolean {
  switch (key) {
    case "flex":
    case "flex_row":
      style.flow = "row";
      style.align = "stretch";
      return true;
    case "flex_col":
      style.flow = "column";
      return true;
    case "items_center":
      style.align = "center";
      return true;
    case "items_start":
      style.align = "start";
      return true;
    case "items_end":
      style.align = "end";
      return true;
    case "justify_center":
      style.justify = "center";
      return true;
    case "justify_end":
      style.justify = "end";
      return true;
    case "justify_between":
      style.justify = "between";
      return true;
    case "absolute":
      style.absolute = true;
      return true;
    default:
      return false;
  }
}

function applyClip(style: Style, key: string): boolean {
  switch (key) {
    case "truncate":
    case "text_ellipsis":
      style.truncate = true;
      return true;
    case "overflow_hidden":
    case "overflow_x_hidden":
    case "overflow_y_hidden":
    case "overflow_y_scroll":
    case "overflow_y_scrollbar":
    case "overflow_scroll":
      style.clip = true;
      return true;
    default:
      return false;
  }
}

function applyVisibility(style: Style, key: string): boolean {
  switch (key) {
    case "invisible":
    case "hidden":
      style.hidden = true;
      return true;
    case "font_semibold":
    case "font_bold":
    case "font_medium":
      style.bold = true;
      return true;
    default:
      return false;
  }
}

function applyEdges(style: Style, key: string, value: number | undefined): boolean {
  if (key in PADDING) {
    edges(style.padding, PADDING[key], value);
    return true;
  }
  if (key in MARGIN) {
    edges(style.margin, MARGIN[key], value);
    return true;
  }
  const borderKey = key.replace(/_\d$/, "");
  if (borderKey in BORDER) {
    edges(style.border, BORDER[borderKey], value ?? (Number(key.slice(-1)) || 1));
    return true;
  }
  return false;
}

function applySpacing(style: Style, key: string, value: number | undefined): boolean {
  switch (key) {
    case "gap":
      style.gapX = style.gapY = value ?? 0;
      return true;
    case "gap_x":
      style.gapX = value ?? 0;
      return true;
    case "gap_y":
      style.gapY = value ?? 0;
      return true;
    default:
      return false;
  }
}

function applyRadius(style: Style, key: string, value: number | undefined): boolean {
  if (key === "rounded") {
    style.radius = value ?? 4;
    return true;
  }
  if (key in RADIUS) {
    style.radius = RADIUS[key];
    return true;
  }
  return false;
}

function applyInset(style: Style, key: string, value: number | undefined): boolean {
  switch (key) {
    case "top":
    case "left":
    case "right":
    case "bottom":
      style.inset[key] = value;
      return true;
    case "inset_0":
      style.inset = { top: 0, right: 0, bottom: 0, left: 0 };
      return true;
    default:
      return false;
  }
}

function applyPaint(style: Style, key: string, args: unknown[], value: number | undefined): void {
  if (key === "text_size") style.textSize = value;
  else if (key === "text_color") style.textColor = color(args[0]);
  else if (key === "bg") style.bg = color(args[0]);
  else if (key === "border_color") style.borderColor = color(args[0]);
  else if (key === "opacity") style.opacity = value;
  else if (key === "font_family") style.mono = /mono/i.test(String(args[0]));
}

function applyDeclaration(style: Style, key: string, args: unknown[]): void {
  const value = num(args[0]);
  if (applySizing(style, key, value) || applyFlow(style, key)) return;
  if (applyEdges(style, key, value) || applySpacing(style, key, value)) return;
  if (applyRadius(style, key, value) || applyInset(style, key, value)) return;
  applyPaint(style, key, args, value);
}

function isAsset(node: RecordedNode): boolean {
  return node.kind === "svg" || node.kind === "image";
}

export function computeStyle(node: RecordedNode): Style {
  const style = baseStyle(node.kind);
  for (const [key, args] of node.styles) applyDeclaration(style, key, args);
  if (isAsset(node)) {
    style.w ??= ASSET_SIZE;
    style.h ??= ASSET_SIZE;
  }
  return style;
}

export function textWidth(text: string, size: number): number {
  let units = 0;
  for (const char of text) units += char.charCodeAt(0) > 0x2e80 ? 1 : 0.56;
  return Math.ceil(units * size);
}

type Size = { w: number; h: number };

function measureText(text: string, style: Style, inner: number, textSize: number): Size {
  const full = textWidth(text, textSize);
  const lines = style.truncate || full <= inner || inner <= 0 ? 1 : Math.ceil(full / inner);
  return { w: Math.min(full, inner || full), h: Math.round(textSize * 1.4) * lines };
}

function clamp(value: number, min?: number, max?: number): number {
  return Math.min(max ?? Infinity, Math.max(min ?? 0, value));
}

function fixedWidth(style: Style, avail: number): number | undefined {
  if (typeof style.w === "number") return style.w;
  return style.w === "full" ? avail : undefined;
}

function insetStart(
  origin: number,
  extent: number,
  size: number,
  start?: number,
  end?: number,
): number {
  if (start !== undefined) return origin + start;
  if (end !== undefined) return origin + extent - end - size;
  return origin;
}

type RowItem = {
  child: RecordedNode;
  childStyle: Style;
  w: number;
  canShrink: boolean;
  marginX: number;
};

function rowItemWidth(childStyle: Style, measuredW: number, innerW: number): number {
  if (childStyle.w === "full") return innerW;
  if (childStyle.grow) return Math.min(measuredW, childStyle.minW ?? 0);
  return measuredW;
}

function rowItemHeight(
  child: RecordedNode,
  childStyle: Style,
  align: Align,
  innerH: number,
  measuredH: number,
): number {
  if (typeof childStyle.h === "number") return childStyle.h;
  if (childStyle.h === "full" || (align === "stretch" && !isAsset(child))) return innerH;
  return measuredH;
}

function rowItemY(align: Align, inner: Box, h: number): number {
  if (align === "center") return inner.y + (inner.h - h) / 2;
  if (align === "end") return inner.y + inner.h - h;
  return inner.y;
}

function resizeRowItems(items: RowItem[], free: number): number {
  const growth = items.reduce((sum, item) => sum + item.childStyle.grow, 0);
  if (free > 0 && growth > 0) {
    for (const item of items) item.w += (free * item.childStyle.grow) / growth;
    return 0;
  }
  if (free < 0) {
    const shrinkable = items
      .filter((item) => item.canShrink)
      .reduce((sum, item) => sum + item.w, 0);
    for (const item of items)
      if (item.canShrink && shrinkable > 0)
        item.w = Math.max(0, item.w + (free * item.w) / shrinkable);
    return 0;
  }
  return free;
}

function justifyOffset(justify: Justify, free: number): number {
  if (justify === "center") return free / 2;
  if (justify === "end") return free;
  return 0;
}

function columnItemX(align: Align, inner: Box, itemW: number, marginLeft: number): number {
  if (align === "center") return inner.x + (inner.w - itemW) / 2;
  if (align === "end") return inner.x + inner.w - itemW;
  return inner.x + marginLeft;
}

class Resolver {
  private styles = new Map<RecordedNode, Style>();
  private sizes = new Map<RecordedNode, Map<number, Size>>();

  style(node: RecordedNode): Style {
    let style = this.styles.get(node);
    if (!style) this.styles.set(node, (style = computeStyle(node)));
    return style;
  }

  flowChildren(node: RecordedNode): RecordedNode[] {
    return node.children.filter(
      (child) => !this.style(child).absolute && !this.style(child).hidden,
    );
  }

  measure(node: RecordedNode, avail: number, textSize: number): Size {
    const cached = this.sizes.get(node)?.get(avail);
    if (cached) return cached;
    const size = this.measureUncached(node, avail, textSize);
    if (!this.sizes.has(node)) this.sizes.set(node, new Map());
    this.sizes.get(node)?.set(avail, size);
    return size;
  }

  private measureUncached(node: RecordedNode, avail: number, inherited: number): Size {
    const style = this.style(node);
    if (style.hidden) return { w: 0, h: 0 };
    const textSize = style.textSize ?? inherited;
    const padX = style.padding[1] + style.padding[3] + style.border[1] + style.border[3];
    const padY = style.padding[0] + style.padding[2] + style.border[0] + style.border[2];
    const fixedW = fixedWidth(style, avail);
    const inner = Math.max(0, (fixedW ?? avail) - padX);
    const content =
      node.kind === "text" || (node.text && !node.children.length)
        ? measureText(node.text ?? "", style, inner, textSize)
        : this.measureChildren(node, style, inner, textSize);
    return {
      w: clamp(fixedW ?? content.w + padX, style.minW, style.maxW),
      h: clamp(typeof style.h === "number" ? style.h : content.h + padY, style.minH, style.maxH),
    };
  }

  private measureChildren(node: RecordedNode, style: Style, inner: number, textSize: number): Size {
    const children = this.flowChildren(node).map((child) => {
      const childStyle = this.style(child);
      const size = this.measure(child, inner, textSize);
      return {
        w: size.w + childStyle.margin[1] + childStyle.margin[3],
        h: size.h + childStyle.margin[0] + childStyle.margin[2],
      };
    });
    if (style.flow === "row") {
      return {
        w:
          children.reduce((sum, child) => sum + child.w, 0) +
          style.gapX * Math.max(0, children.length - 1),
        h: Math.max(0, ...children.map((child) => child.h)),
      };
    }
    return {
      w: Math.max(0, ...children.map((child) => child.w)),
      h:
        children.reduce((sum, child) => sum + child.h, 0) +
        style.gapY * Math.max(0, children.length - 1),
    };
  }

  place(node: RecordedNode, box: Box, inheritedSize: number, inheritedColor: string): Laid {
    const style = this.style(node);
    const textSize = style.textSize ?? inheritedSize;
    const textColor = style.textColor ?? inheritedColor;
    const inner: Box = {
      x: box.x + style.padding[3] + style.border[3],
      y: box.y + style.padding[0] + style.border[0],
      w: Math.max(
        0,
        box.w - style.padding[1] - style.padding[3] - style.border[1] - style.border[3],
      ),
      h: Math.max(
        0,
        box.h - style.padding[0] - style.padding[2] - style.border[0] - style.border[2],
      ),
    };
    const flow = this.flowChildren(node);
    const boxes =
      style.flow === "row"
        ? this.rowBoxes(flow, inner, style, textSize)
        : this.columnBoxes(flow, inner, style, textSize);
    const children: Laid[] = [];
    let flowIndex = 0;
    for (const child of node.children) {
      const childStyle = this.style(child);
      if (childStyle.hidden) continue;
      const childBox = childStyle.absolute
        ? this.absoluteBox(child, box, textSize)
        : boxes[flowIndex++];
      children.push(this.place(child, childBox, textSize, textColor));
    }
    const approximate = style.w === undefined || style.h === undefined;
    return { node, style, box, children, textSize, textColor, approximate };
  }

  private absoluteBox(node: RecordedNode, parent: Box, textSize: number): Box {
    const style = this.style(node);
    const size = this.measure(node, parent.w, textSize);
    const { top, right, bottom, left } = style.inset;
    const w =
      style.w === "full" || (left !== undefined && right !== undefined)
        ? parent.w - (left ?? 0) - (right ?? 0)
        : size.w;
    const h =
      style.h === "full" || (top !== undefined && bottom !== undefined)
        ? parent.h - (top ?? 0) - (bottom ?? 0)
        : size.h;
    const x = insetStart(parent.x, parent.w, w, left, right);
    const y = insetStart(parent.y, parent.h, h, top, bottom);
    return { x, y, w, h };
  }

  private rowItem(child: RecordedNode, innerW: number, textSize: number): RowItem {
    const childStyle = this.style(child);
    const measured = this.measure(child, innerW, textSize);
    const fixed = typeof childStyle.w === "number";
    return {
      child,
      childStyle,
      w: rowItemWidth(childStyle, measured.w, innerW),
      canShrink: !fixed && !childStyle.fixedFlex,
      marginX: childStyle.margin[1] + childStyle.margin[3],
    };
  }

  private rowBoxes(children: RecordedNode[], inner: Box, style: Style, textSize: number): Box[] {
    const items = children.map((child) => this.rowItem(child, inner.w, textSize));
    const gaps = style.gapX * Math.max(0, items.length - 1);
    const used = items.reduce((sum, item) => sum + item.w + item.marginX, 0) + gaps;
    const free = resizeRowItems(items, inner.w - used);
    const spacing = style.justify === "between" && items.length > 1 ? free / (items.length - 1) : 0;
    let x = inner.x + justifyOffset(style.justify, free);
    return items.map((item) => {
      const childStyle = item.childStyle;
      const measuredH = this.measure(item.child, item.w, textSize).h;
      const h = rowItemHeight(item.child, childStyle, style.align, inner.h, measuredH);
      const box = {
        x: x + childStyle.margin[3],
        y: rowItemY(style.align, inner, h) + childStyle.margin[0],
        w: item.w,
        h: Math.max(h, 0),
      };
      x += item.w + item.marginX + style.gapX + spacing;
      return box;
    });
  }

  private columnItemWidth(
    child: RecordedNode,
    stretch: boolean,
    inner: Box,
    textSize: number,
  ): number {
    const childStyle = this.style(child);
    if (typeof childStyle.w === "number") return childStyle.w;
    if (stretch) return inner.w - childStyle.margin[1] - childStyle.margin[3];
    return Math.min(this.measure(child, inner.w, textSize).w, inner.w);
  }

  private columnBoxes(children: RecordedNode[], inner: Box, style: Style, textSize: number): Box[] {
    const items = children.map((child) => {
      const childStyle = this.style(child);
      const stretch =
        childStyle.w === "full" ||
        (childStyle.w === undefined && style.align === "stretch" && !isAsset(child));
      const w = this.columnItemWidth(child, stretch, inner, textSize);
      const measured = this.measure(child, w, textSize).h;
      return { child, childStyle, w, h: childStyle.h === "full" ? inner.h : measured };
    });
    const gaps = style.gapY * Math.max(0, items.length - 1);
    const used =
      items.reduce(
        (sum, item) => sum + item.h + item.childStyle.margin[0] + item.childStyle.margin[2],
        0,
      ) + gaps;
    let free = inner.h - used;
    const growth = items.reduce((sum, item) => sum + item.childStyle.grow, 0);
    if (free > 0 && growth > 0) {
      for (const item of items) item.h += (free * item.childStyle.grow) / growth;
      free = 0;
    }
    free = Math.max(0, free);
    const spacing = style.justify === "between" && items.length > 1 ? free / (items.length - 1) : 0;
    let y = inner.y + justifyOffset(style.justify, free);
    return items.map((item) => {
      const x = columnItemX(style.align, inner, item.w, item.childStyle.margin[3]);
      const box = { x, y: y + item.childStyle.margin[0], w: Math.max(0, item.w), h: item.h };
      y += item.h + item.childStyle.margin[0] + item.childStyle.margin[2] + style.gapY + spacing;
      return box;
    });
  }
}

export function layoutTree(
  root: RecordedNode,
  box: Box,
  textColor: string,
  fitHeight = false,
): Laid {
  const resolver = new Resolver();
  const height = fitHeight ? resolver.measure(root, box.w, DEFAULT_TEXT_SIZE).h : box.h;
  return resolver.place(root, { ...box, h: height }, DEFAULT_TEXT_SIZE, textColor);
}

export function measureWidth(root: RecordedNode): number {
  return new Resolver().measure(root, 10_000, DEFAULT_TEXT_SIZE).w;
}
