import { type Color, type NativeElement, type Point } from "gpui-kit";
import { closeOverlay, setShared, shared, theme } from "herdr";
import { openOverlay } from "@/apis/native/herdr/core-routing";
import { PROVIDER_ORDER } from "@/config/definitions/status-bar-provider-logo-icons";
import {
  BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_KEY,
  BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY,
  type BottomStatusBarSegmentVisibility,
  type BottomStatusBarUsageVisibility,
} from "@/config/definitions/bottom-status-bar-state";
import { MOD__BOTTOM_STATUS_BAR_ID } from "@/config/definitions/mod-ids";
import {
  BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_TOGGLE_ID_PREFIX,
  BOTTOM_STATUS_BAR__USAGE_VISIBILITY_TOGGLE_ID_PREFIX,
  BOTTOM_STATUS_BAR__VISIBILITY_MENU_ID,
} from "@/config/definitions/ui-ids/bottom-status-bar-ids";
import { footerPopoverPosition } from "@/ui/regions/bottom-status-bar/footer-popover-placement";
import {
  PRODUCT_ASSET__BOTTOM_BAR_ACTIVITY_SVG,
  PRODUCT_ASSET__BOTTOM_BAR_PLUG_SVG,
} from "@/config/definitions/product-assets";
import * as UI from "@/config/ui-settings/bottom-status-bar-layout";
import { usageProviderLabel } from "@/services/usage/usage-sources";
import { providerLogoIcon } from "@/ui/regions/bottom-status-bar/usage-meter";
import { themeColor } from "@/ui/runtime/theme-color";

declare const window: { viewport_size(): { width: number; height: number } };

const providerName = (provider: string): string => {
  if (["claude", "anthropic"].includes(provider)) return "Claude";
  if (["codex", "openai"].includes(provider)) return "Codex";
  return usageProviderLabel(provider);
};

type OptionParts = { icon: NativeElement; toggle: () => void; rowHeightPx?: number };

function option(
  id: string,
  label: string,
  checked: boolean,
  { icon, toggle, rowHeightPx = 28 }: OptionParts,
): NativeElement {
  const t = theme();
  return (
    <h_flex
      id={id}
      w_full
      h={rowHeightPx}
      px={8}
      gap={8}
      items_center
      role="check_box"
      checked={checked}
      accessibility_label={label}
      tab_index={0}
      cursor_pointer
      hover={(style) => style.bg(themeColor(t.hover))}
      focus={(style) => style.bg(themeColor(t.hover))}
      on_click={toggle}
      on_key_down={(event) => {
        if (event.key === "enter" || event.key === "space") toggle();
      }}
    >
      {icon}
      <div flex_1>{label}</div>
    </h_flex>
  );
}

export function StatusBarVisibilityDropdownMenu(
  overlay: string,
  { menuWidthPx = 224 }: { menuWidthPx?: number } = {},
): NativeElement {
  const t = theme();
  const usage = (shared(BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY) ??
    {}) as BottomStatusBarUsageVisibility;
  const segments = (shared(BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_KEY) ??
    {}) as Partial<BottomStatusBarSegmentVisibility>;
  const icon = { muted: themeColor(t.muted) };
  const providers = PROVIDER_ORDER.map((provider) => {
    const label = `${providerName(provider)} Usage`;
    return option(
      `${BOTTOM_STATUS_BAR__USAGE_VISIBILITY_TOGGLE_ID_PREFIX}${provider}`,
      label,
      usage[provider] !== false,
      {
        icon: providerLogoIcon(icon, provider, UI.PROVIDER_LOGO_ICON__SIZE_PX + 2),
        toggle: () => {
          setShared(BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY, {
            ...usage,
            [provider]: usage[provider] === false,
          });
          closeOverlay(overlay);
        },
      },
    );
  });
  return (
    <v_flex
      id={BOTTOM_STATUS_BAR__VISIBILITY_MENU_ID}
      w={menuWidthPx}
      p={4}
      gap={2}
      bg={themeColor(t.popover)}
      border_1
      border_color={themeColor(t.border)}
      rounded_md
    >
      {providers}
      {segmentOptions(segments, overlay, icon.muted)}
    </v_flex>
  );
}

function segmentOptions(
  segments: Partial<BottomStatusBarSegmentVisibility>,
  overlay: string,
  muted: Color,
): NativeElement[] {
  return [
    {
      key: "resourceManager",
      label: "Resource Manager",
      asset: PRODUCT_ASSET__BOTTOM_BAR_ACTIVITY_SVG,
    },
    { key: "ports", label: "Ports", asset: PRODUCT_ASSET__BOTTOM_BAR_PLUG_SVG },
  ].map(({ key, label, asset }) =>
    option(
      `${BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_TOGGLE_ID_PREFIX}${key}`,
      label,
      segments[key as keyof BottomStatusBarSegmentVisibility] !== false,
      {
        icon: (
          <svg
            path={asset}
            size={UI.PROVIDER_LOGO_ICON__SIZE_PX + 2}
            flex_none
            text_color={muted}
          />
        ),
        toggle: () => {
          setShared(BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_KEY, {
            ...segments,
            [key]: segments[key as keyof BottomStatusBarSegmentVisibility] === false,
          });
          closeOverlay(overlay);
        },
      },
    ),
  );
}

export function openVisibilityMenu(at: Point): void {
  const size = { width: 224, height: 316 };
  const position = footerPopoverPosition(
    { position: at },
    {
      side: "top",
      align: "start",
      offset: 8,
      size,
      collisionPadding: { top: 8, right: 8, bottom: 32, left: 8 },
    },
    window.viewport_size(),
  );
  openOverlay({
    mod: MOD__BOTTOM_STATUS_BAR_ID,
    kind: "popup",
    key: "visibility-menu",
    ...size,
    at: position,
    props: { route: "visibility-menu", at },
  });
}
