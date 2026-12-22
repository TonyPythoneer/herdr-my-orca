import { BOTTOM_STATUS_BAR__SHARED_ASSET_PATHS } from "@/settings/definitions/bottom-status-bar-assets";
import { PRODUCT_ASSET_PREFIX__ASSETS } from "@/settings/definitions/product-assets";
import { sharedAsset as sharedAssetPath } from "@/app/runtime/assets";

export const letterFor = (provider: string): string => (provider.trim()[0] ?? "?").toUpperCase();

export function sharedAsset(path: string): string {
  return sharedAssetPath(PRODUCT_ASSET_PREFIX__ASSETS, BOTTOM_STATUS_BAR__SHARED_ASSET_PATHS, path);
}
