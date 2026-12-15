import { MOD__BOTTOM_NAVIGATION_ID, MOD__USAGE_STATS_ID } from "@/settings/definitions/mod-ids";

export const USAGE_STATS__CACHE_FILE = "usage-stats.json";
export const USAGE_STATS__FREEBUFF_FILE = "usage-stats-freebuff.json";
export const USAGE_STATS__FREEBUFF_IMPORT_FILE = "usage-stats-freebuff-import.json";
export const FREEBUFF__AGENT_KEY = "freebuff";
export const USAGE_STATS__CACHE_VERSION = 1;

export const USAGE_STATS__OVERLAY_KEY = `${MOD__BOTTOM_NAVIGATION_ID}.usage-stats-overlay`;
export const USAGE_STATS__SCOPE_KEY = `${MOD__USAGE_STATS_ID}.scope`;
export const USAGE_STATS__RAIL_KEY = `${MOD__USAGE_STATS_ID}.rail`;
export const USAGE_STATS__FREEBUFF_KEY = `${MOD__USAGE_STATS_ID}.freebuff`;
export const USAGE_STATS__ALL_SCOPE = "all";

export const USAGE_STATS__ROUTE = "usage-stats";

export const USAGE_STATS__AGENTS = ["claude", "codex", "opencode", "pi", "omp"] as const;
export const USAGE_STATS__FREEBUFF_USAGE_URL = "https://freebuff.com/?settings=usage";
export const USAGE_STATS__RANGES = ["7d", "30d", "90d"] as const;
export type UsageStatsRange = "24h" | (typeof USAGE_STATS__RANGES)[number];
export const USAGE_STATS__RANGE_LABELS: Readonly<Record<UsageStatsRange, string>> = {
  "24h": "Past 24h",
  "7d": "7 days",
  "30d": "30 days",
  "90d": "90 days",
};
export const USAGE_STATS__DEFAULT_RANGE: UsageStatsRange = "30d";
