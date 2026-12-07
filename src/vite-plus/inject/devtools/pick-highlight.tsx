import { PathBuilder, type NativeElement, type Window as GpuiWindow } from "gpui-kit";
import type { NodeBounds } from "@/vite-plus/inject/observability/component-tree";
import type { LayoutRect } from "@/vite-plus/inject/devtools/layout-bounds";

const HIGHLIGHT_BORDER = "#3b82f6";
const HIGHLIGHT_STROKE_PX = 2;
const OFFSCREEN_ANCHOR_PX = 10_000;

export function selectionOutline(): NativeElement {
  return <div absolute inset_0 border_2 border_color={HIGHLIGHT_BORDER} />;
}

export function pickHighlight(bounds: NodeBounds): NativeElement {
  return (
    <div
      absolute
      left={bounds.x}
      top={bounds.y}
      w={bounds.width}
      h={bounds.height}
      border_2
      border_color={HIGHLIGHT_BORDER}
    />
  );
}

export function windowOutline(
  id: string,
  rect: LayoutRect,
  origin: Readonly<{ x: number; y: number }>,
): NativeElement {
  const half = HIGHLIGHT_STROKE_PX / 2;
  const left = rect.x + half - origin.x;
  const top = rect.y + half - origin.y;
  const right = rect.x + rect.width - half - origin.x;
  const bottom = rect.y + rect.height - half - origin.y;
  const path = PathBuilder.stroke(HIGHLIGHT_STROKE_PX)
    .move_to(left, top)
    .line_to(right, top)
    .line_to(right, bottom)
    .line_to(left, bottom)
    .close()
    .build();
  const hostWindow = globalThis.window as unknown as GpuiWindow;
  return (
    <Popup
      id={id}
      trigger={<div size={0} />}
      absolute
      top={OFFSCREEN_ANCHOR_PX}
      left={OFFSCREEN_ANCHOR_PX}
      size={0}
      content={hostWindow.paint_path(path, HIGHLIGHT_BORDER).w(0).h(0)}
    />
  );
}
