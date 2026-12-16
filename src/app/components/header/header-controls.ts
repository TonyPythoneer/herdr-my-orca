import type { LayoutNode, WindowState } from "@/app/models/layout";
import { HEADER_CONTROLS__SHARED_ASSET_PATHS } from "@/settings/definitions/header-controls-assets";
import { PRODUCT_ASSET_PREFIX__ASSETS } from "@/settings/definitions/product-assets";
import { toggleLeft, zoomOf } from "@/app/components/header/header-layout";
import { sharedAsset as sharedAssetPath } from "@/app/runtime/assets";

export function sharedAsset(path: string): string {
  return sharedAssetPath(PRODUCT_ASSET_PREFIX__ASSETS, HEADER_CONTROLS__SHARED_ASSET_PATHS, path);
}

export function sidebarGapWidth(sidebar: LayoutNode | null | undefined, w: WindowState): number {
  const toggleRight = toggleLeft(w) + 36;
  return Math.max(0, (sidebar?.size?.px ?? 0) / zoomOf() - toggleRight);
}

export type SidebarFrame = {
  sidebar: LayoutNode | null | undefined;
  w: WindowState;
  leftPad: number;
};
