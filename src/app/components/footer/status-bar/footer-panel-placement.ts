import type { Point, Size } from "gpui-kit";
import {
  FOOTER_PANEL__OFFSET_PX,
  FOOTER_PANEL__WINDOW_MARGIN_PX,
} from "@/settings/ui-settings/bottom-footer-segments-layout";
import { BOTTOM_STATUS_BAR__HEIGHT_PX } from "@/settings/ui-settings/bottom-status-bar-layout";
import { clamp } from "@/app/runtime/placement";

export type FooterPanelPlacement = { at: Point; width: number; height: number };

export function footerPanelPlacement(
  triggerRight: number | null,
  width: number,
  viewport: Size,
): FooterPanelPlacement {
  const margin = FOOTER_PANEL__WINDOW_MARGIN_PX;
  const panelWidth = Math.max(1, Math.min(width, viewport.width - 2 * margin));
  const right = triggerRight ?? viewport.width - margin;
  const x = clamp(right - panelWidth, margin, viewport.width - margin - panelWidth);
  const bottom = viewport.height - BOTTOM_STATUS_BAR__HEIGHT_PX - FOOTER_PANEL__OFFSET_PX;
  return {
    at: { x: Math.max(0, x), y: margin },
    width: panelWidth,
    height: Math.max(1, bottom - margin),
  };
}
