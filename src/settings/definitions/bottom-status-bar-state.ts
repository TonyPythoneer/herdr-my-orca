import { MOD__BOTTOM_STATUS_BAR_ID } from "@/settings/definitions/mod-ids";

export const BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY = `${MOD__BOTTOM_STATUS_BAR_ID}.codex-reset-sync`;
export const BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY = `${MOD__BOTTOM_STATUS_BAR_ID}.usage-display`;
export const BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY = `${MOD__BOTTOM_STATUS_BAR_ID}.usage-density`;
export const BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY = `${MOD__BOTTOM_STATUS_BAR_ID}.usage-visibility`;
export const BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_KEY = `${MOD__BOTTOM_STATUS_BAR_ID}.segment-visibility`;
export const BOTTOM_STATUS_BAR__USAGE_DETAIL_OVERLAY_KEY = `${MOD__BOTTOM_STATUS_BAR_ID}.usage-detail-overlay`;
export const BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY = `${MOD__BOTTOM_STATUS_BAR_ID}.usage-snapshot`;
export const BOTTOM_STATUS_BAR__CLI_UPDATES_KEY = `${MOD__BOTTOM_STATUS_BAR_ID}.cli-updates`;
export const BOTTOM_STATUS_BAR__REFRESH_REQUEST_KEY = `${MOD__BOTTOM_STATUS_BAR_ID}.refresh-request`;
export const BOTTOM_STATUS_BAR__SKIP_CODEX_RESET_CONFIRM_KEY = `${MOD__BOTTOM_STATUS_BAR_ID}.skip-codex-reset-confirm`;
export type BottomStatusBarSegmentVisibility = { resourceManager: boolean; ports: boolean };
export type BottomStatusBarUsageVisibility = Record<string, boolean>;
