import { PRODUCT_ASSET_PREFIX__ASSETS } from "@/settings/definitions/product-assets";
import { RIGHT_SIDEBAR_HEADER__SHARED_ASSET_PATHS } from "@/settings/definitions/right-sidebar-header-assets";
import { sharedAsset as sharedAssetPath } from "@/app/runtime/assets";

export type Tool = { id: string; icon: string; title: string; gating?: string };

export const INACTIVE_ICON = "#acacac99";

export function sharedAsset(path: string): string {
  return sharedAssetPath(
    PRODUCT_ASSET_PREFIX__ASSETS,
    RIGHT_SIDEBAR_HEADER__SHARED_ASSET_PATHS,
    path,
  );
}
