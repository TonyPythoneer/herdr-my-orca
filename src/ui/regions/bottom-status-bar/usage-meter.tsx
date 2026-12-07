import type { Color, NativeElement } from "gpui-kit";
import { BOTTOM_STATUS_BAR__SHARED_ASSET_PATHS } from "@/config/definitions/bottom-status-bar-assets";
import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR,
} from "@/config/definitions/product-assets";
import { STATUS_BAR_PROVIDER_LOGO_ICONS } from "@/config/definitions/status-bar-provider-logo-icons";
import * as BottomStatusBarUI from "@/config/ui-settings/bottom-status-bar-layout";
import { themeColor } from "@/ui/runtime/theme-color";

const letterFor = (provider: string): string => (provider.trim()[0] ?? "?").toUpperCase();

export function sharedAsset(path: string): string {
  return (
    BOTTOM_STATUS_BAR__SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}

export function providerLogoIcon(
  t: { muted: Color },
  provider: string,
  size: number,
): NativeElement {
  const m = STATUS_BAR_PROVIDER_LOGO_ICONS[provider];
  if (m?.image)
    return (
      <img
        path={sharedAsset(`${PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR}${m.path}`)}
        w={size}
        h={size}
        flex_none
        rounded={BottomStatusBarUI.PROVIDER_LOGO_ICON__IMAGE_RADIUS_PX}
      />
    );
  if (m)
    return (
      <svg
        path={sharedAsset(`${PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR}${m.path}`)}
        size={size}
        flex_none
        text_color={
          provider === "claude" || provider === "anthropic"
            ? themeColor(BottomStatusBarUI.PROVIDER_LOGO_ICON__CLAUDE_COLOR)
            : undefined
        }
      />
    );
  return (
    <div
      size={size}
      flex_none
      flex
      items_center
      justify_center
      text_size={BottomStatusBarUI.PROVIDER_LOGO_ICON__INITIAL_TEXT_SIZE_PX}
      text_color={t.muted}
    >
      {letterFor(provider)}
    </div>
  );
}

export const usageBar = (
  t: { raised: Color; muted: Color },
  usedPercent: number,
  width = BottomStatusBarUI.USAGE_BAR__WIDTH_PX,
  height = BottomStatusBarUI.USAGE_BAR__HEIGHT_PX,

  fillOpacity = BottomStatusBarUI.USAGE_BAR__FILL_OPACITY,
): NativeElement => (
  <div w={width} h={height} flex_none rounded_full bg={t.raised}>
    <div
      h_full
      w={`${Math.max(0, Math.min(100, usedPercent))}%`}
      rounded_full
      bg={t.muted}
      opacity={fillOpacity}
    />
  </div>
);
