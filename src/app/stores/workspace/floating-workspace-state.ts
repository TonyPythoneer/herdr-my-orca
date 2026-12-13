import { MOD__FLOATING_WORKSPACE_ID } from "@/settings/definitions/mod-ids";
import { defineState, type SharedState } from "@/app/stores/shared-state";

export type FloatingWorkspaceLayout = { width?: number; height?: number };

const MOD = MOD__FLOATING_WORKSPACE_ID;

export const floatingWorkspaceHiddenState: SharedState<boolean> = defineState(`${MOD}.hidden`, {
  init: () => false,
  parse: (raw) => (typeof raw === "boolean" ? raw : undefined),
});

export const floatingWorkspaceOpenState: SharedState<boolean> = defineState(`${MOD}.open`, {
  init: () => false,
  parse: (raw) => (typeof raw === "boolean" ? raw : undefined),
});

export const floatingWorkspaceAttentionState: SharedState<boolean> = defineState(
  `${MOD}.attention`,
  {
    init: () => false,
    parse: (raw) => (typeof raw === "boolean" ? raw : undefined),
  },
);

export const floatingWorkspaceLocationChangedState: SharedState<number> = defineState(
  `${MOD}.trigger-location-changed`,
  {
    init: () => 0,
    parse: (raw) => {
      const value = Number(raw ?? 0);
      return Number.isFinite(value) ? value : undefined;
    },
  },
);

export const floatingWorkspaceLayoutState: SharedState<FloatingWorkspaceLayout | null> =
  defineState(`${MOD}.layout`, {
    init: () => null,
    parse: (raw) =>
      raw === null || (typeof raw === "object" && raw !== null)
        ? (raw as FloatingWorkspaceLayout | null)
        : undefined,
  });
