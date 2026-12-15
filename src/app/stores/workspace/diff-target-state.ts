import type { DiffTarget } from "@/app/apis/system/git/diff-data";
import { MOD__DIFF_ID } from "@/settings/definitions/mod-ids";
import { defineState, type SharedState } from "@/app/stores/shared-state";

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
