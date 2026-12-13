import type { NativeElement } from "gpui-kit";
import {
  PRODUCT_ASSET__BOTTOM_BAR_MEMORY_STICK_SVG,
  PRODUCT_ASSET__TERMINAL_SVG,
} from "@/settings/definitions/product-assets";
import { RESOURCE_MANAGER__TRIGGER_ICON_SIZE_PX } from "@/settings/ui-settings/bottom-resource-manager-layout";

export function resourceTriggerContent(
  count: number | null,
  { iconSizePx = RESOURCE_MANAGER__TRIGGER_ICON_SIZE_PX }: { iconSizePx?: number } = {},
): NativeElement {
  return (
    <h_flex items_center gap={6}>
      <svg path={PRODUCT_ASSET__BOTTOM_BAR_MEMORY_STICK_SVG} size={iconSizePx} flex_none />
      <svg path={PRODUCT_ASSET__TERMINAL_SVG} size={iconSizePx} flex_none />
      <div text_size={11}>{count === null ? "–" : String(count)}</div>
    </h_flex>
  );
}
