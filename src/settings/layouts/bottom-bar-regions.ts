import * as LAYOUT_IDS from "@/settings/definitions/layout-ids";
import * as MOD_IDS from "@/settings/definitions/mod-ids";
import {
  FOOTER_SEGMENTS__ATTENTION_PILL_PULL_PX,
  FOOTER_SEGMENTS__BAR_PADDING_X_PX,
  FOOTER_SEGMENTS__GROUP_GAP_PX,
  FOOTER_SEGMENTS__STRIP_GAP_PX,
} from "@/settings/ui-settings/bottom-footer-segments-layout";

export type BottomBarSlot = { id: string; mod: string; gap: number; px: number };

export const BOTTOM_BAR__LEFT_REGION: readonly BottomBarSlot[] = [
  {
    id: LAYOUT_IDS.LAYOUT__BOTTOM_NAVIGATION_ID,
    mod: MOD_IDS.MOD__BOTTOM_NAVIGATION_ID,
    gap: 0,
    px: 121,
  },
];

export const BOTTOM_BAR__FILL: Pick<BottomBarSlot, "id" | "mod"> = {
  id: LAYOUT_IDS.LAYOUT__BOTTOM_STATUS_BAR_ID,
  mod: MOD_IDS.MOD__BOTTOM_STATUS_BAR_ID,
};

export const BOTTOM_BAR__RIGHT_REGION: readonly BottomBarSlot[] = [
  {
    id: LAYOUT_IDS.LAYOUT__BOTTOM_FLOATING_WORKSPACE_SEGMENT_ID,
    mod: MOD_IDS.MOD__BOTTOM_FLOATING_WORKSPACE_ID,
    gap: FOOTER_SEGMENTS__STRIP_GAP_PX,
    px: 32,
  },
  {
    id: LAYOUT_IDS.LAYOUT__BOTTOM_ATTENTION_ID,
    mod: MOD_IDS.MOD__BOTTOM_ATTENTION_ID,
    gap: FOOTER_SEGMENTS__GROUP_GAP_PX - FOOTER_SEGMENTS__ATTENTION_PILL_PULL_PX,
    px: 1,
  },
  {
    id: LAYOUT_IDS.LAYOUT__BOTTOM_WORKSPACE_CLEANUP_ID,
    mod: MOD_IDS.MOD__BOTTOM_WORKSPACE_CLEANUP_ID,
    gap: FOOTER_SEGMENTS__GROUP_GAP_PX,
    px: 1,
  },
  {
    id: LAYOUT_IDS.LAYOUT__BOTTOM_PORTS_ID,
    mod: MOD_IDS.MOD__STATUS_PORTS_ID,
    gap: FOOTER_SEGMENTS__STRIP_GAP_PX,
    px: 45,
  },
  {
    id: LAYOUT_IDS.LAYOUT__BOTTOM_RESOURCE_MANAGER_ID,
    mod: MOD_IDS.MOD__BOTTOM_RESOURCE_MANAGER_ID,
    gap: FOOTER_SEGMENTS__STRIP_GAP_PX,
    px: 71,
  },
  {
    id: LAYOUT_IDS.LAYOUT__BOTTOM_KEEP_AWAKE_ID,
    mod: MOD_IDS.MOD__BOTTOM_KEEP_AWAKE_ID,
    gap: FOOTER_SEGMENTS__GROUP_GAP_PX,
    px: 36,
  },
];

export const BOTTOM_BAR__RIGHT_REGION_PX = BOTTOM_BAR__RIGHT_REGION.reduce(
  (sum, slot) => sum + slot.px,
  0,
);

export const BOTTOM_BAR__RIGHT_EDGE_PADDING_PX = FOOTER_SEGMENTS__BAR_PADDING_X_PX;
