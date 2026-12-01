import { layout, settings } from "herdr";
import type { LayoutNode, WindowState } from "../../services/desktop/layout-types.js";
import {
  TAB_BAR__SIDEBAR_TOGGLE_LEFT_FULLSCREEN_PX,
  TAB_BAR__SIDEBAR_TOGGLE_LEFT_MACOS_PX,
  TAB_BAR__SIDEBAR_TOGGLE_LEFT_NON_MACOS_PX,
} from "../../config/ui-settings/header/tab-bar.js";

export function layoutTree(): LayoutNode | undefined {
  return layout() as LayoutNode | undefined;
}

export function find(node: LayoutNode | null | undefined, id: string): LayoutNode | null {
  if (node && node.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

export function scaledWidth(
  node: LayoutNode | null | undefined,
  defaultPx: number,
  zoom: number,
): number {
  return node?.hidden ? 0 : (node?.size?.px ?? defaultPx) / zoom;
}

export function visibleSize(node: LayoutNode | null | undefined, defaultPx: number): number {
  return node?.hidden ? 0 : (node?.size?.px ?? defaultPx);
}

export function toggleLeft(w: WindowState, leftPad = 0): number {
  if (w.platform && w.platform !== "macos") return TAB_BAR__SIDEBAR_TOGGLE_LEFT_NON_MACOS_PX;
  return (
    (w.fullscreen
      ? TAB_BAR__SIDEBAR_TOGGLE_LEFT_FULLSCREEN_PX
      : TAB_BAR__SIDEBAR_TOGGLE_LEFT_MACOS_PX) - leftPad
  );
}

export function zoomOf(): number {
  return (settings()?.zoom as number | undefined) || 1;
}
