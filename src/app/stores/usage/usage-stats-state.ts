import {
  USAGE_STATS__ALL_SCOPE,
  USAGE_STATS__FREEBUFF_KEY,
  USAGE_STATS__OVERLAY_KEY,
  USAGE_STATS__RAIL_KEY,
  USAGE_STATS__SCOPE_KEY,
} from "@/settings/definitions/usage-stats-storage";
import { defineState, type SharedState } from "@/app/stores/shared-state";

export type UsageStatsRailRow = {
  key: string;
  name: string;
  label: string;
  icon?: string;
  tint?: boolean;
};

export const usageStatsOverlayState: SharedState<string | null> = defineState(
  USAGE_STATS__OVERLAY_KEY,
  {
    init: () => null,
    parse: (raw) => {
      if (typeof raw === "string" && raw) return raw;
      if (raw === null) return null;
      return undefined;
    },
  },
);

export const usageStatsScopeState: SharedState<string> = defineState(USAGE_STATS__SCOPE_KEY, {
  init: () => USAGE_STATS__ALL_SCOPE,
  parse: (raw) => (typeof raw === "string" && raw ? raw : undefined),
});

function isRailRow(value: unknown): value is UsageStatsRailRow {
  if (typeof value !== "object" || value === null) return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.key === "string" && typeof row.name === "string" && typeof row.label === "string"
  );
}

export const usageStatsRailState: SharedState<UsageStatsRailRow[]> = defineState(
  USAGE_STATS__RAIL_KEY,
  {
    init: () => [],
    parse: (raw) => (Array.isArray(raw) ? raw.filter(isRailRow) : undefined),
  },
);

export const usageStatsFreebuffState: SharedState<string | null> = defineState(
  USAGE_STATS__FREEBUFF_KEY,
  {
    init: () => null,
    parse: (raw) => (typeof raw === "string" && raw ? raw : undefined),
  },
);

export function publishUsageStatsFreebuff(text: string | null | undefined): void {
  if (text && usageStatsFreebuffState.get() !== text) usageStatsFreebuffState.set(text);
}
