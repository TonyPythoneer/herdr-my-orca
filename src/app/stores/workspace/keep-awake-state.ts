import {
  KEEP_AWAKE__MODE_REQUEST_KEY,
  KEEP_AWAKE__STATUS_KEY,
  type KeepAwakeMode,
  type KeepAwakeStatus,
} from "@/app/services/workspace/keep-awake";
import { defineState, type SharedState } from "@/app/stores/shared-state";

export const keepAwakeModeRequestState: SharedState<KeepAwakeMode | null> = defineState(
  KEEP_AWAKE__MODE_REQUEST_KEY,
  {
    init: () => null,
    parse: (raw) => {
      if (raw === "off" || raw === "on" || raw === "agent" || raw === null) return raw;
      return undefined;
    },
  },
);

export const keepAwakeStatusState: SharedState<KeepAwakeStatus> = defineState(
  KEEP_AWAKE__STATUS_KEY,
  {
    init: () => ({ mode: "off", active: false }),
    parse: (raw) => {
      if (typeof raw !== "object" || raw === null) return undefined;
      const status = raw as Partial<KeepAwakeStatus>;
      const modeOk = status.mode === "off" || status.mode === "on" || status.mode === "agent";
      if (modeOk && typeof status.active === "boolean") return status as KeepAwakeStatus;
      return undefined;
    },
  },
);
