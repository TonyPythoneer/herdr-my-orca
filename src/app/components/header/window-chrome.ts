import type { LayoutNode, WindowState } from "@/app/models/layout";
import { TAB_BAR__TRAFFIC_LIGHT_RESERVED_WIDTH_PX } from "@/settings/ui-settings/header/tab-bar";

export function lightsOverlap(w: WindowState, lights: number[] | undefined): boolean {
  return (
    w.platform === "macos" && w.titlebar === "none" && !w.fullscreen && Boolean(lights?.length)
  );
}

export function trafficLightPadding(
  root: LayoutNode | null | undefined,
  w: WindowState,
  zoom: number,
): number {
  const lights = root?.traffic_lights;
  return lightsOverlap(w, lights) && lights
    ? Math.max(0, (lights[0] + TAB_BAR__TRAFFIC_LIGHT_RESERVED_WIDTH_PX) / zoom)
    : 0;
}
