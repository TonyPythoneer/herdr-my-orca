import { Popup } from "gpui-base";
import {
  div,
  PathBuilder,
  type Context,
  type MouseButtonEvent,
  type NativeElement,
  type Window as GpuiWindow,
} from "gpui-kit";
import type { HighlightBounds } from "@/devtools/observability/component-tree";
import type { LayoutRect } from "@/devtools/ui/layout-bounds";

const HIGHLIGHT_BORDER = "#3b82f6";
const HIGHLIGHT_FILL = "#3b82f624";
const HIGHLIGHT_LABEL_BG = "#2563eb";
const HIGHLIGHT_STROKE_PX = 2;
const LABEL_HEIGHT_PX = 20;
const OFFSCREEN_ANCHOR_PX = 10_000;

export type PickOverlayHandler = (event: MouseButtonEvent, cx: Context) => void;

export function selectionOutline(): NativeElement {
  return div().absolute().inset_0().border_2().border_color(HIGHLIGHT_BORDER);
}

function swallow(_event: unknown, cx: Context): void {
  cx.stop_propagation();
}

function pickLabel(bounds: HighlightBounds, onPick?: PickOverlayHandler): NativeElement[] {
  if (!bounds.label) return [];
  const above = bounds.y >= LABEL_HEIGHT_PX;
  const label = div()
    .absolute()
    .left(bounds.x)
    .top(above ? bounds.y - LABEL_HEIGHT_PX : bounds.y)
    .h(LABEL_HEIGHT_PX)
    .px(6)
    .flex()
    .items_center()
    .rounded_sm()
    .bg(HIGHLIGHT_LABEL_BG)
    .text_size(11)
    .text_color("#ffffff")
    .whitespace_nowrap()
    .child(bounds.label);
  if (onPick) label.on_mouse_down("left", onPick).on_mouse_down("right", onPick);
  return [label];
}

export function pickHighlight(bounds: HighlightBounds, onPick?: PickOverlayHandler): NativeElement {
  const frame = div()
    .absolute()
    .left(bounds.x)
    .top(bounds.y)
    .w(bounds.width)
    .h(bounds.height)
    .border_2()
    .border_color(HIGHLIGHT_BORDER)
    .bg(HIGHLIGHT_FILL);
  const overlay = div().absolute().inset_0();
  if (onPick) {
    frame
      .on_mouse_down("left", onPick)
      .on_mouse_down("right", onPick)
      .on_mouse_up("left", swallow)
      .on_mouse_up("right", swallow)
      .on_click(swallow);
    overlay
      .on_mouse_down("left", swallow)
      .on_mouse_down("right", swallow)
      .on_mouse_up("left", swallow)
      .on_mouse_up("right", swallow)
      .on_click(swallow);
  }
  return overlay.child(frame).children(pickLabel(bounds, onPick));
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
  return Popup.new(id, div().size(0))
    .absolute()
    .top(OFFSCREEN_ANCHOR_PX)
    .left(OFFSCREEN_ANCHOR_PX)
    .size(0)
    .content(hostWindow.paint_path(path, HIGHLIGHT_BORDER).w(0).h(0));
}
