import * as LAYOUT_IDS from "@/settings/definitions/layout-ids";
import * as MOD_IDS from "@/settings/definitions/mod-ids";
import {
  FOOTER_SEGMENTS__BAR_PADDING_X_PX,
  FOOTER_SEGMENTS__GROUP_GAP_PX,
  FOOTER_SEGMENTS__ITEM_GAP_PX,
  FOOTER_SEGMENTS__STRIP_GAP_PX,
} from "@/settings/ui-settings/bottom-footer-segments-layout";
import {
  BOTTOM_NAVIGATION__BUTTON_PX,
  BOTTOM_NAVIGATION__DIVIDER_WIDTH_PX,
} from "@/settings/ui-settings/bottom-navigation-layout";
import {
  KEEP_AWAKE__ICON_SIZE_PX,
  KEEP_AWAKE__TRIGGER_PADDING_X_PX,
} from "@/settings/ui-settings/bottom-keep-awake-layout";

export type BottomBarSlot = { id: string; mod: string; gap: number; px: number };

export const BOTTOM_BAR__NAVIGATION_SEGMENT: BottomBarSlot = {
  id: LAYOUT_IDS.LAYOUT__BOTTOM_NAVIGATION_ID,
  mod: MOD_IDS.MOD__BOTTOM_NAVIGATION_ID,
  gap: 0,
  px:
    FOOTER_SEGMENTS__BAR_PADDING_X_PX +
    5 * BOTTOM_NAVIGATION__BUTTON_PX +
    5 * FOOTER_SEGMENTS__ITEM_GAP_PX +
    BOTTOM_NAVIGATION__DIVIDER_WIDTH_PX,
};

export const BOTTOM_BAR__STATUS_BAR_FILL_SEGMENT: BottomBarSlot = {
  id: LAYOUT_IDS.LAYOUT__BOTTOM_STATUS_BAR_ID,
  mod: MOD_IDS.MOD__BOTTOM_STATUS_BAR_ID,
  gap: 0,
  px: 0,
};

export const BOTTOM_BAR__FLOATING_WORKSPACE_SEGMENT: BottomBarSlot = {
  id: LAYOUT_IDS.LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID,
  mod: MOD_IDS.MOD__BOTTOM_FLOATING_WORKSPACE_ID,
  gap: FOOTER_SEGMENTS__STRIP_GAP_PX,
  px: 32,
};

export const BOTTOM_BAR__PORTS_SEGMENT: BottomBarSlot = {
  id: LAYOUT_IDS.LAYOUT__BOTTOM_PORTS_ID,
  mod: MOD_IDS.MOD__STATUS_PORTS_ID,
  gap: FOOTER_SEGMENTS__STRIP_GAP_PX,
  px: 45,
};

export const BOTTOM_BAR__RESOURCE_MANAGER_SEGMENT: BottomBarSlot = {
  id: LAYOUT_IDS.LAYOUT__BOTTOM_RESOURCE_MANAGER_ID,
  mod: MOD_IDS.MOD__BOTTOM_RESOURCE_MANAGER_ID,
  gap: FOOTER_SEGMENTS__STRIP_GAP_PX,
  px: 71,
};

export const BOTTOM_BAR__KEEP_AWAKE_SEGMENT: BottomBarSlot = {
  id: LAYOUT_IDS.LAYOUT__BOTTOM_KEEP_AWAKE_ID,
  mod: MOD_IDS.MOD__BOTTOM_KEEP_AWAKE_ID,
  gap: FOOTER_SEGMENTS__GROUP_GAP_PX,
  px: 2 * KEEP_AWAKE__TRIGGER_PADDING_X_PX + KEEP_AWAKE__ICON_SIZE_PX,
};

export const BOTTOM_BAR__LEFT_REGION: readonly BottomBarSlot[] = [BOTTOM_BAR__NAVIGATION_SEGMENT];

export const BOTTOM_BAR__FILL: Pick<BottomBarSlot, "id" | "mod"> = {
  id: BOTTOM_BAR__STATUS_BAR_FILL_SEGMENT.id,
  mod: BOTTOM_BAR__STATUS_BAR_FILL_SEGMENT.mod,
};

export const BOTTOM_BAR__RIGHT_REGION: readonly BottomBarSlot[] = [
  BOTTOM_BAR__FLOATING_WORKSPACE_SEGMENT,
  BOTTOM_BAR__PORTS_SEGMENT,
  BOTTOM_BAR__RESOURCE_MANAGER_SEGMENT,
  BOTTOM_BAR__KEEP_AWAKE_SEGMENT,
];

export const BOTTOM_BAR__RIGHT_REGION_PX = BOTTOM_BAR__RIGHT_REGION.reduce(
  (sum, slot) => sum + slot.px,
  0,
);

export const BOTTOM_BAR__RIGHT_EDGE_PADDING_PX = FOOTER_SEGMENTS__BAR_PADDING_X_PX;
