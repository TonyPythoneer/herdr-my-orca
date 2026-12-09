import type { Point, Size } from "gpui-kit";
import type { ElementBounds } from "gpui-shell";

export function footerPopoverPosition(
  trigger: { bounds?: ElementBounds; position: Point },
  placement: {
    side: "top" | "bottom";
    align: "start" | "center" | "end";
    offset: number;
    size: Size;
    collisionPadding: { top: number; right: number; bottom: number; left: number };
  },
  viewport: Size,
): Point {
  const bounds = trigger.bounds ?? { ...trigger.position, width: 1, height: 1 };
  const { size, collisionPadding: padding } = placement;
  let x = bounds.x;
  if (placement.align === "end") x += bounds.width - size.width;
  else if (placement.align === "center") x += (bounds.width - size.width) / 2;
  const y =
    placement.side === "top"
      ? bounds.y - placement.offset - size.height
      : bounds.y + bounds.height + placement.offset;
  return {
    x: Math.min(
      Math.max(x, padding.left),
      Math.max(padding.left, viewport.width - padding.right - size.width),
    ),
    y: Math.min(
      Math.max(y, padding.top),
      Math.max(padding.top, viewport.height - padding.bottom - size.height),
    ),
  };
}
