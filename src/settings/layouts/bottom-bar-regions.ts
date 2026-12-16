import * as LAYOUT_IDS from "@/settings/definitions/layout-ids";
import * as MOD_IDS from "@/settings/definitions/mod-ids";
import {
  FOOTER_SEGMENTS__BAR_PADDING_X_PX,
  FOOTER_SEGMENTS__GROUP_GAP_PX,
  FOOTER_SEGMENTS__STRIP_GAP_PX,
} from "@/settings/ui-settings/bottom-footer-segments-layout";
import { BOTTOM_NAVIGATION__SEGMENT_DEFAULT_WIDTH_PX } from "@/settings/ui-settings/bottom-navigation-layout";
import { FLOATING_WORKSPACE__SEGMENT_DEFAULT_WIDTH_PX } from "@/settings/ui-settings/bottom-floating-workspace-layout";
import { BOTTOM_PORTS__SEGMENT_DEFAULT_WIDTH_PX } from "@/settings/ui-settings/bottom-ports-layout";
import { RESOURCE_MANAGER__SEGMENT_DEFAULT_WIDTH_PX } from "@/settings/ui-settings/bottom-resource-manager-layout";
import { KEEP_AWAKE__SEGMENT_DEFAULT_WIDTH_PX } from "@/settings/ui-settings/bottom-keep-awake-layout";

export type BottomBarSlot = { id: string; mod: string; gap: number; px: number };

export const BOTTOM_BAR__NAVIGATION_SEGMENT: BottomBarSlot = {
  id: LAYOUT_IDS.LAYOUT__BOTTOM_NAVIGATION_ID,
  mod: MOD_IDS.MOD__BOTTOM_NAVIGATION_ID,
  gap: 0,
  px: BOTTOM_NAVIGATION__SEGMENT_DEFAULT_WIDTH_PX,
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
  px: FLOATING_WORKSPACE__SEGMENT_DEFAULT_WIDTH_PX,
};

export const BOTTOM_BAR__PORTS_SEGMENT: BottomBarSlot = {
  id: LAYOUT_IDS.LAYOUT__BOTTOM_PORTS_ID,
  mod: MOD_IDS.MOD__STATUS_PORTS_ID,
  gap: FOOTER_SEGMENTS__STRIP_GAP_PX,
  px: BOTTOM_PORTS__SEGMENT_DEFAULT_WIDTH_PX,
};

export const BOTTOM_BAR__RESOURCE_MANAGER_SEGMENT: BottomBarSlot = {
  id: LAYOUT_IDS.LAYOUT__BOTTOM_RESOURCE_MANAGER_ID,
  mod: MOD_IDS.MOD__BOTTOM_RESOURCE_MANAGER_ID,
  gap: FOOTER_SEGMENTS__STRIP_GAP_PX,
  px: RESOURCE_MANAGER__SEGMENT_DEFAULT_WIDTH_PX,
};

export const BOTTOM_BAR__KEEP_AWAKE_SEGMENT: BottomBarSlot = {
  id: LAYOUT_IDS.LAYOUT__BOTTOM_KEEP_AWAKE_ID,
  mod: MOD_IDS.MOD__BOTTOM_KEEP_AWAKE_ID,
  gap: FOOTER_SEGMENTS__GROUP_GAP_PX,
  px: KEEP_AWAKE__SEGMENT_DEFAULT_WIDTH_PX,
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
