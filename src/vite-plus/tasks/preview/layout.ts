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

export function computeStyle(node: RecordedNode): Style {
  const style = baseStyle(node.kind);
  for (const [key, args] of node.styles) {
    const value = num(args[0]);
    if (applySizing(style, key, value) || applyFlow(style, key)) continue;
    if (key in PADDING) edges(style.padding, PADDING[key], value);
    else if (key in MARGIN) edges(style.margin, MARGIN[key], value);
    else if (key.replace(/_\d$/, "") in BORDER)
      edges(style.border, BORDER[key.replace(/_\d$/, "")], value ?? (Number(key.slice(-1)) || 1));
    else if (key === "gap") style.gapX = style.gapY = value ?? 0;
    else if (key === "gap_x") style.gapX = value ?? 0;
    else if (key === "gap_y") style.gapY = value ?? 0;
    else if (key === "rounded") style.radius = value ?? 4;
    else if (key in RADIUS) style.radius = RADIUS[key];
    else if (key === "top" || key === "left" || key === "right" || key === "bottom")
      style.inset[key] = value;
    else if (key === "inset_0") style.inset = { top: 0, right: 0, bottom: 0, left: 0 };
    else if (key === "text_size") style.textSize = value;
    else if (key === "text_color") style.textColor = color(args[0]);
    else if (key === "bg") style.bg = color(args[0]);
    else if (key === "border_color") style.borderColor = color(args[0]);
    else if (key === "opacity") style.opacity = value;
    else if (key === "font_family") style.mono = /mono/i.test(String(args[0]));
  }
  if (node.kind === "svg" || node.kind === "image") {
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
    const fixedW = typeof style.w === "number" ? style.w : style.w === "full" ? avail : undefined;
    const inner = Math.max(0, (fixedW ?? avail) - padX);
    let contentW = 0;
    let contentH = 0;
    if (node.kind === "text" || (node.text && !node.children.length)) {
      const full = textWidth(node.text ?? "", textSize);
      const lines = style.truncate || full <= inner || inner <= 0 ? 1 : Math.ceil(full / inner);
      contentW = Math.min(full, inner || full);
      contentH = Math.round(textSize * 1.4) * lines;
    } else {
      const children = this.flowChildren(node).map((child) => {
        const childStyle = this.style(child);
        const size = this.measure(child, inner, textSize);
        return {
          w: size.w + childStyle.margin[1] + childStyle.margin[3],
          h: size.h + childStyle.margin[0] + childStyle.margin[2],
        };
      });
      if (style.flow === "row") {
        contentW =
          children.reduce((sum, child) => sum + child.w, 0) +
          style.gapX * Math.max(0, children.length - 1);
        contentH = Math.max(0, ...children.map((child) => child.h));
      } else {
        contentW = Math.max(0, ...children.map((child) => child.w));
        contentH =
          children.reduce((sum, child) => sum + child.h, 0) +
          style.gapY * Math.max(0, children.length - 1);
      }
    }
    const clamp = (value: number, min?: number, max?: number) =>
      Math.min(max ?? Infinity, Math.max(min ?? 0, value));
    return {
      w: clamp(fixedW ?? contentW + padX, style.minW, style.maxW),
      h: clamp(typeof style.h === "number" ? style.h : contentH + padY, style.minH, style.maxH),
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
    const x =
      left !== undefined
        ? parent.x + left
        : right !== undefined
          ? parent.x + parent.w - right - w
          : parent.x;
    const y =
      top !== undefined
        ? parent.y + top
        : bottom !== undefined
          ? parent.y + parent.h - bottom - h
          : parent.y;
    return { x, y, w, h };
  }

  private rowBoxes(children: RecordedNode[], inner: Box, style: Style, textSize: number): Box[] {
    const items = children.map((child) => {
      const childStyle = this.style(child);
      const measured = this.measure(child, inner.w, textSize);
      const fixed = typeof childStyle.w === "number";
      return {
        child,
        childStyle,
        w:
          childStyle.w === "full"
            ? inner.w
            : childStyle.grow
              ? Math.min(measured.w, childStyle.minW ?? 0)
              : measured.w,
        canShrink: !fixed && !childStyle.fixedFlex,
        marginX: childStyle.margin[1] + childStyle.margin[3],
      };
    });
    const gaps = style.gapX * Math.max(0, items.length - 1);
    const used = items.reduce((sum, item) => sum + item.w + item.marginX, 0) + gaps;
    let free = inner.w - used;
    const growth = items.reduce((sum, item) => sum + item.childStyle.grow, 0);
    if (free > 0 && growth > 0) {
      for (const item of items) item.w += (free * item.childStyle.grow) / growth;
      free = 0;
    } else if (free < 0) {
      const shrinkable = items
        .filter((item) => item.canShrink)
        .reduce((sum, item) => sum + item.w, 0);
      for (const item of items)
        if (item.canShrink && shrinkable > 0)
          item.w = Math.max(0, item.w + (free * item.w) / shrinkable);
      free = 0;
    }
    const spacing = style.justify === "between" && items.length > 1 ? free / (items.length - 1) : 0;
    let x = inner.x + (style.justify === "center" ? free / 2 : style.justify === "end" ? free : 0);
    return items.map((item) => {
      const childStyle = item.childStyle;
      const measuredH = this.measure(item.child, item.w, textSize).h;
      const h =
        typeof childStyle.h === "number"
          ? childStyle.h
          : childStyle.h === "full" ||
              (style.align === "stretch" &&
                !(item.child.kind === "svg" || item.child.kind === "image"))
            ? inner.h
            : measuredH;
      const y =
        style.align === "center"
          ? inner.y + (inner.h - h) / 2
          : style.align === "end"
            ? inner.y + inner.h - h
            : inner.y;
      const box = {
        x: x + childStyle.margin[3],
        y: y + childStyle.margin[0],
        w: item.w,
        h: Math.max(h, 0),
      };
      x += item.w + item.marginX + style.gapX + spacing;
      return box;
    });
  }

  private columnBoxes(children: RecordedNode[], inner: Box, style: Style, textSize: number): Box[] {
    const items = children.map((child) => {
      const childStyle = this.style(child);
      const stretch =
        childStyle.w === "full" ||
        (childStyle.w === undefined &&
          style.align === "stretch" &&
          child.kind !== "svg" &&
          child.kind !== "image");
      const w =
        typeof childStyle.w === "number"
          ? childStyle.w
          : stretch
            ? inner.w - childStyle.margin[1] - childStyle.margin[3]
            : Math.min(this.measure(child, inner.w, textSize).w, inner.w);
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
    let y = inner.y + (style.justify === "center" ? free / 2 : style.justify === "end" ? free : 0);
    return items.map((item) => {
      const x =
        style.align === "center"
          ? inner.x + (inner.w - item.w) / 2
          : style.align === "end"
            ? inner.x + inner.w - item.w
            : inner.x + item.childStyle.margin[3];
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
