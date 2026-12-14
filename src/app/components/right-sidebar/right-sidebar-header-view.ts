import type { Color } from "gpui-kit";
import { PRODUCT_ASSET_PREFIX__ASSETS } from "@/settings/definitions/product-assets";
import { RIGHT_SIDEBAR_HEADER__SHARED_ASSET_PATHS } from "@/settings/definitions/right-sidebar-header-assets";

export type Tool = { id: string; icon: string; title: string; gating?: string };

export const INACTIVE_ICON = "#acacac99";

export function tint(hex: string, alpha: number): Color {
  const alphaHex = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return (/^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${alphaHex}` : hex) as Color;
}

export function sharedAsset(path: string): string {
  return (
    RIGHT_SIDEBAR_HEADER__SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}
