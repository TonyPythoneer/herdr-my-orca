import {
  BOTTOM_STATUS_BAR__CLI_UPDATES_KEY,
  BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY,
  BOTTOM_STATUS_BAR__REFRESH_REQUEST_KEY,
  BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_KEY,
  BOTTOM_STATUS_BAR__SKIP_CODEX_RESET_CONFIRM_KEY,
  BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY,
  BOTTOM_STATUS_BAR__USAGE_DETAIL_OVERLAY_KEY,
  BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY,
  BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY,
  BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY,
  type BottomStatusBarSegmentVisibility,
  type BottomStatusBarUsageVisibility,
} from "@/settings/definitions/bottom-status-bar-state";
import { defineState, type SharedState } from "@/app/stores/shared-state";

export type UsageDisplay = "left" | "used";
export type UsageDensity = "compact" | "detailed";

export type { UsageReading } from "@/app/models/usage";
export type { CliUpdate } from "@/app/services/system/cli-updates";
import type { UsageReading } from "@/app/models/usage";
import type { CliUpdate } from "@/app/services/system/cli-updates";

export type DetailOverlay = { id: string; provider: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const usageDisplayState: SharedState<UsageDisplay> = defineState(
  BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY,
  {
    init: () => "used",
    parse: (raw) => (raw === "left" || raw === "used" ? raw : undefined),
  },
);

export const usageDensityState: SharedState<UsageDensity> = defineState(
  BOTTOM_STATUS_BAR__USAGE_DENSITY_KEY,
  {
    init: () => "detailed",
    parse: (raw) => (raw === "compact" || raw === "detailed" ? raw : undefined),
  },
);

export const usageVisibilityState: SharedState<BottomStatusBarUsageVisibility> = defineState(
  BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY,
  {
    init: () => ({}),
    parse: (raw) => (isRecord(raw) ? (raw as BottomStatusBarUsageVisibility) : undefined),
  },
);

export const segmentVisibilityState: SharedState<Partial<BottomStatusBarSegmentVisibility>> =
  defineState(BOTTOM_STATUS_BAR__SEGMENT_VISIBILITY_KEY, {
    init: () => ({}),
    parse: (raw) =>
      isRecord(raw) ? (raw as Partial<BottomStatusBarSegmentVisibility>) : undefined,
  });

export const usageDetailOverlayState: SharedState<DetailOverlay | null> = defineState(
  BOTTOM_STATUS_BAR__USAGE_DETAIL_OVERLAY_KEY,
  {
    init: () => null,
    parse: (raw) => (raw === null || isRecord(raw) ? (raw as DetailOverlay | null) : undefined),
  },
);

export const usageSnapshotState: SharedState<UsageReading[] | null | undefined> = defineState(
  BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY,
  {
    init: () => undefined,
    parse: (raw) => {
      if (raw === null) return null;
      if (Array.isArray(raw)) return raw as UsageReading[];
      return undefined;
    },
  },
);

export const cliUpdatesState: SharedState<CliUpdate[]> = defineState(
  BOTTOM_STATUS_BAR__CLI_UPDATES_KEY,
  {
    init: () => [],
    parse: (raw) => (Array.isArray(raw) ? (raw as CliUpdate[]) : undefined),
  },
);

export const codexResetSyncState: SharedState<UsageReading | null> = defineState(
  BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY,
  {
    init: () => null,
    parse: (raw) => (raw === null || isRecord(raw) ? (raw as UsageReading | null) : undefined),
  },
);

export const refreshRequestState: SharedState<number> = defineState(
  BOTTOM_STATUS_BAR__REFRESH_REQUEST_KEY,
  {
    init: () => 0,
    parse: (raw) => {
      const value = Number(raw ?? 0);
      return Number.isFinite(value) ? value : undefined;
    },
  },
);

export const skipCodexResetConfirmState: SharedState<boolean> = defineState(
  BOTTOM_STATUS_BAR__SKIP_CODEX_RESET_CONFIRM_KEY,
  {
    init: () => false,
    parse: (raw) => (typeof raw === "boolean" ? raw : undefined),
  },
);

import {
  MOD__BOTTOM_ATTENTION_ID,
  MOD__BOTTOM_STATUS_BAR_ID,
} from "@/settings/definitions/mod-ids";

export const failedCliUpdatesState: SharedState<string[]> = defineState(
  `${MOD__BOTTOM_ATTENTION_ID}.failed-cli-updates`,
  {
    init: () => [],
    parse: (raw) => (Array.isArray(raw) ? (raw as string[]) : undefined),
  },
);

export const usageEmptyDismissedState: SharedState<boolean> = defineState(
  `${MOD__BOTTOM_STATUS_BAR_ID}.usage-empty-dismissed`,
  {
    init: () => false,
    parse: (raw) => (typeof raw === "boolean" ? raw : undefined),
  },
);
