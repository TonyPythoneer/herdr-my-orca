import type { LayoutNode } from "../../components/header/types.js";
import { TAB_BAR__SIDEBAR_DEFAULT_OPEN_PX } from "../../config/ui-settings/header/tab-bar.js";
import type { SidebarVisibilityController } from "./sidebar-visibility-controller.js";

export const layoutSidebarEase = (() => {
  const [x1, y1, x2, y2] = [0.32, 0.72, 0, 1];
  const bx = (t: number) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
  const by = (t: number) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
  return (x: number): number => {
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 24; i++) {
      if (bx(t) < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return by(t);
  };
})();

export function sidebarMotionMs(distance: number): number {
  return (320 + 120 * distance) * (0.5 + 0.5 * distance) + 60;
}

export function sidebarPlan(
  controller: SidebarVisibilityController,
  node: LayoutNode | null | undefined,
): { open: number; target: number; from: number } {
  const hidden = Boolean(node?.hidden);
  const open = controller.openPx > 0 ? controller.openPx : TAB_BAR__SIDEBAR_DEFAULT_OPEN_PX;
  if (controller.busy) return { open, target: controller.goal === 1 ? 0 : 1, from: controller.p };
  return {
    open,
    target: hidden ? 1 : 0,
    from: hidden ? 0 : Math.min(1, (node?.size?.px ?? open) / open),
  };
}

export function settingsFrom(sidebar: LayoutNode | null | undefined, restore: number): number {
  return sidebar?.hidden ? 1 : (sidebar?.size?.px ?? restore);
}

export function settingsSettled(
  resize: number,
  sidebar: LayoutNode | null | undefined,
  from: number,
): boolean {
  if (resize === 0 && sidebar?.hidden) return true;
  return !sidebar?.hidden && from === resize;
}
