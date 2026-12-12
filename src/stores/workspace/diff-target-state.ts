import type { DiffTarget } from "@/apis/system/git/diff-data";
import { MOD__DIFF_ID } from "@/config/definitions/mod-ids";
import { defineState, type SharedState } from "@/stores/shared-state";

export const diffTargetState: SharedState<DiffTarget | null> = defineState(
  `${MOD__DIFF_ID}.target`,
  {
    init: () => null,
    parse: (raw) => {
      if (raw === null) return null;
      if (raw === undefined) return undefined;
      return raw as DiffTarget;
    },
  },
);
