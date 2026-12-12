import { USAGE_STATS__OVERLAY_KEY } from "@/config/definitions/usage-stats-storage";
import { defineState, type SharedState } from "@/stores/shared-state";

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
