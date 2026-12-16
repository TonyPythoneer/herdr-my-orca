import type { Point, Size } from "gpui-kit";

export type ViewportPadding = { top: number; right: number; bottom: number; left: number };

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function clampPointToViewport(
  point: Point,
  size: Size,
  viewport: Size,
  padding: ViewportPadding,
): Point {
  return {
    x: clamp(point.x, padding.left, viewport.width - padding.right - size.width),
    y: clamp(point.y, padding.top, viewport.height - padding.bottom - size.height),
  };
}
