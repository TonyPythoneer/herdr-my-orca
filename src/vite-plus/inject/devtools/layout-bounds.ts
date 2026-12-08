import type { LayoutConfigNode } from "@/config/layouts/layout-schema";

export type LayoutRect = Readonly<{ x: number; y: number; width: number; height: number }>;

export type WindowMetrics = Readonly<{
  viewport: Readonly<{ width: number; height: number }>;
  zoom: number;
  platform: string;
  titlebar: string;
}>;

const STACK_HEADER_HEIGHT_PX = 30;
const LINE_DEFAULT_WIDTH_PX = 1;
const MAC_TITLE_STRIP_PX = 28;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;

function numberField(value: unknown, key: string): number | undefined {
  if (typeof value !== "object" || value === null) return;
  const field: unknown = Reflect.get(value, key);
  return typeof field === "number" ? field : undefined;
}

function padding(node: LayoutConfigNode): { x: number; y: number } {
  const value: unknown = node.padding;
  if (typeof value === "number") return { x: value, y: value };
  if (Array.isArray(value) && typeof value[0] === "number" && typeof value[1] === "number")
    return { x: value[1], y: value[0] };
  return { x: 0, y: 0 };
}

function inset(rect: LayoutRect, x: number, y: number): LayoutRect {
  return {
    x: rect.x + x,
    y: rect.y + y,
    width: Math.max(rect.width - 2 * x, 0),
    height: Math.max(rect.height - 2 * y, 0),
  };
}

function weight(node: LayoutConfigNode): number {
  if (numberField(node.size, "px") !== undefined) return 0;
  return numberField(node.size, "weight") ?? 1;
}

function clampSize(node: LayoutConfigNode, size: number): number {
  return Math.max(
    Math.min(size, numberField(node, "max") ?? Infinity),
    numberField(node, "min") ?? 0,
  );
}

function shares(children: readonly LayoutConfigNode[], available: number): number[] {
  const sizes = children.map(() => 0);
  let pending: number[] = [];
  let left = available;
  children.forEach((child, index) => {
    const fixed = numberField(child.size, "px");
    if (fixed === undefined) {
      pending.push(index);
      return;
    }
    sizes[index] = clampSize(child, fixed);
    left -= sizes[index];
  });
  const sumWeights = (indexes: readonly number[]) =>
    Math.max(
      indexes.reduce((sum, index) => sum + weight(children[index]!), 0),
      Number.EPSILON,
    );
  const totalWeight = sumWeights(pending);
  const initialFree = Math.max(left, 0);
  while (pending.length > 0) {
    const total = sumWeights(pending);
    const free = Math.min(Math.max(left, 0), initialFree * (total / totalWeight));
    const violations = pending.map((index) => {
      const share = (free * weight(children[index]!)) / total;
      sizes[index] = clampSize(children[index]!, share);
      return { index, violation: sizes[index] - share };
    });
    const totalViolation = violations.reduce((sum, { violation }) => sum + violation, 0);
    if (totalViolation === 0) break;
    const frozen = violations
      .filter(({ violation }) => (totalViolation > 0 ? violation > 0 : violation < 0))
      .map(({ index }) => index);
    for (const index of frozen) left -= sizes[index]!;
    pending = pending.filter((index) => !frozen.includes(index));
  }
  return sizes;
}

function activeChild(node: LayoutConfigNode): LayoutConfigNode | undefined {
  const visible = (node.children ?? []).filter((child) => child.hidden !== true);
  return visible.find((child) => child.id === node.active) ?? visible[0];
}

function stackBody(node: LayoutConfigNode, rect: LayoutRect): LayoutRect {
  if (typeof node.header !== "object" || node.header === null) return rect;
  const height = numberField(node.header, "height") ?? STACK_HEADER_HEIGHT_PX;
  const top = Reflect.get(node.header, "position") !== "bottom";
  return {
    x: rect.x,
    y: top ? rect.y + height : rect.y,
    width: rect.width,
    height: Math.max(rect.height - height, 0),
  };
}

function lineWidth(line: unknown): number {
  if (typeof line !== "object" || line === null) return 0;
  return numberField(line, "width") ?? LINE_DEFAULT_WIDTH_PX;
}

function separatorWidth(node: LayoutConfigNode): number {
  return (numberField(node, "gap") ?? 0) + lineWidth(node.divider);
}

function contentRect(node: LayoutConfigNode, rect: LayoutRect): LayoutRect {
  const border = lineWidth(node.border);
  const pad = padding(node);
  return inset(inset(rect, border, border), pad.x, pad.y);
}

function childBounds(
  node: LayoutConfigNode,
  target: string,
  inner: LayoutRect,
): LayoutRect | undefined {
  const row = node.type === "row";
  const children = (node.children ?? []).filter((child) => child.hidden !== true);
  const separator = separatorWidth(node);
  const main = row ? inner.width : inner.height;
  const spans = shares(children, main - separator * Math.max(children.length - 1, 0));
  let offset = row ? inner.x : inner.y;
  for (const [index, child] of children.entries()) {
    const span = spans[index] ?? 0;
    const slot = row
      ? { x: offset, y: inner.y, width: span, height: inner.height }
      : { x: inner.x, y: offset, width: inner.width, height: span };
    const found = layoutBounds(child, target, slot);
    if (found) return found;
    offset += span + separator;
  }
  return;
}

export function layoutBounds(
  node: LayoutConfigNode,
  target: string,
  rect: LayoutRect,
): LayoutRect | undefined {
  if (node.hidden === true) return;
  if (node.id === target) return rect;
  if (node.content !== undefined) return;
  const inner = contentRect(node, rect);
  if (node.type === "stack") {
    const child = activeChild(node);
    return child && layoutBounds(child, target, stackBody(node, inner));
  }
  if (node.type !== "row" && node.type !== "column") return;
  return childBounds(node, target, inner);
}

export function windowZoom(zoom: unknown): number {
  return Math.min(Math.max(Number(zoom) || 1, MIN_ZOOM), MAX_ZOOM);
}

export function windowLayoutBounds(
  layout: LayoutConfigNode,
  target: string,
  metrics: WindowMetrics,
): LayoutRect | undefined {
  if (metrics.platform !== "macos") return;
  const zoom = windowZoom(metrics.zoom);
  const top = metrics.titlebar === "none" ? 0 : MAC_TITLE_STRIP_PX / zoom;
  return layoutBounds(layout, target, {
    x: 0,
    y: top,
    width: metrics.viewport.width / zoom,
    height: metrics.viewport.height / zoom - top,
  });
}

export function unionRect(rects: readonly (LayoutRect | undefined)[]): LayoutRect | undefined {
  const shown = rects.filter(
    (rect): rect is LayoutRect => rect !== undefined && rect.width > 0 && rect.height > 0,
  );
  if (shown.length === 0) return;
  const left = Math.min(...shown.map((rect) => rect.x));
  const top = Math.min(...shown.map((rect) => rect.y));
  const right = Math.max(...shown.map((rect) => rect.x + rect.width));
  const bottom = Math.max(...shown.map((rect) => rect.y + rect.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}
