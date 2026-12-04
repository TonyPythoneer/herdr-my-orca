import { MOD__BOTTOM_STATUS_BAR_ID } from "./mod-ids.js";
import type { UsageReading } from "../../services/usage/usage.js";
import type { CliUpdate } from "../../services/cli-updates/status-cli-updates.js";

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
export type BottomStatusBarUsageSnapshot = UsageReading[] | null;
export type BottomStatusBarCliUpdates = CliUpdate[];
export type BottomStatusBarOverlayRoute =
  | { overlay: "usage-roster" }
  | { overlay: "provider-detail"; provider: string }
  | { overlay: "codex-reset-confirm"; offerId: string }
  | { overlay: "visibility-menu"; at: import("gpui-kit").Point }
  | { route: "attention-list" }
  | { route: "cli-update-failure"; agent: string }
  | { route: "keep-awake-menu" }
  | { overlay: "resource-manager" }
  | { overlay: "end-terminals-confirm"; terminalIds: string[] }
  | { overlay: "space-manager" }
  | { overlay: "space-delete-confirm"; workspaceIds: string[]; ignoredPaths: string[] }
  | { overlay: "ports" }
  | { route: "floating-workspace-menu" }
  | { overlay: "cleanup-progress"; runId: string };
