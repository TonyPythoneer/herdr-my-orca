import { shared } from "herdr";
import { MOD__FLOATING_WORKSPACE_ID } from "@/settings/definitions/mod-ids";
import { defineState, type SharedState } from "@/app/stores/shared-state";

export type FloatingWorkspaceLayout = { width?: number; height?: number };

export type FloatingWorkspaceVisibility =
  | { kind: "hidden" }
  | { kind: "open" }
  | { kind: "attention" }
  | { kind: "closed" };

const MOD = MOD__FLOATING_WORKSPACE_ID;

function parseVisibility(raw: unknown): FloatingWorkspaceVisibility | undefined {
  if (typeof raw === "object" && raw !== null && "kind" in raw) {
    const kind = (raw as { kind: unknown }).kind;
    if (kind === "hidden" || kind === "open" || kind === "attention" || kind === "closed") {
      return { kind };
    }
  }
  return undefined;
}

function legacyVisibility(): FloatingWorkspaceVisibility | undefined {
  if (shared(`${MOD}.hidden`) === true) return { kind: "hidden" };
  if (shared(`${MOD}.open`) === true) return { kind: "open" };
  if (shared(`${MOD}.attention`) === true) return { kind: "attention" };
  if (
    shared(`${MOD}.hidden`) === false ||
    shared(`${MOD}.open`) === false ||
    shared(`${MOD}.attention`) === false
  ) {
    return { kind: "closed" };
  }
  return undefined;
}

const floatingWorkspaceVisibilityInner: SharedState<FloatingWorkspaceVisibility> = defineState(
  `${MOD}.state`,
  {
    init: () => ({ kind: "closed" }),
    parse: parseVisibility,
  },
);

function getVisibility(): FloatingWorkspaceVisibility {
  return (
    parseVisibility(shared(floatingWorkspaceVisibilityInner.key)) ??
    legacyVisibility() ??
    floatingWorkspaceVisibilityInner.get()
  );
}

export const floatingWorkspaceVisibilityState: SharedState<FloatingWorkspaceVisibility> = {
  key: floatingWorkspaceVisibilityInner.key,
  accepts: (value) => parseVisibility(value) !== undefined,
  get: getVisibility,
  set: (value) => floatingWorkspaceVisibilityInner.set(value),
  update: (change) => floatingWorkspaceVisibilityInner.set(change(getVisibility())),
};

export function floatingWorkspaceVisibilityFor(
  open: boolean,
  attention: boolean,
): FloatingWorkspaceVisibility {
  if (open) return { kind: "open" };
  if (attention) return { kind: "attention" };
  return { kind: "closed" };
}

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
