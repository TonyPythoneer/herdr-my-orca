import type { Color, NativeElement } from "gpui-kit";
import { BOTTOM_STATUS_BAR__SHARED_ASSET_PATHS } from "@/settings/definitions/bottom-status-bar-assets";
import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR,
} from "@/settings/definitions/product-assets";
import { STATUS_BAR_PROVIDER_LOGO_ICONS } from "@/settings/definitions/status-bar-provider-logo-icons";
import * as BottomStatusBarUI from "@/settings/ui-settings/bottom-status-bar-layout";

const letterFor = (provider: string): string => (provider.trim()[0] ?? "?").toUpperCase();

export function sharedAsset(path: string): string {
  return (
    BOTTOM_STATUS_BAR__SHARED_ASSET_PATHS[path] ??
    `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`
  );
}

export function providerLogoIcon(provider: string, size: number): NativeElement {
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
            ? BottomStatusBarUI.PROVIDER_LOGO_ICON__CLAUDE_COLOR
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
      text_color={$theme.muted}
    >
      {letterFor(provider)}
    </div>
  );
}

export const usageBar = (
  usedPercent: number,
  {
    width = BottomStatusBarUI.USAGE_BAR__WIDTH_PX,
    height = BottomStatusBarUI.USAGE_BAR__HEIGHT_PX,
    fillOpacity = BottomStatusBarUI.USAGE_BAR__FILL_OPACITY,
    fill,
  }: { width?: number; height?: number; fillOpacity?: number; fill?: Color } = {},
): NativeElement => (
  <div w={width} h={height} flex_none rounded_full bg={$theme.raised}>
    <div
      h_full
      w={`${Math.max(0, Math.min(100, usedPercent))}%`}
      rounded_full
      bg={fill ?? $theme.muted}
      opacity={fillOpacity}
    />
  </div>
);
