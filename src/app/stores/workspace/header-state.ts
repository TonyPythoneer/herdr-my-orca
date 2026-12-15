import { MOD__CONTEXT_MENU_ID, MOD__HEADER_ID } from "@/settings/definitions/mod-ids";
import type { Flag, Point } from "@/app/models/layout";
import { defineState, type SharedState } from "@/app/stores/shared-state";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export type DropTabBar = {
  x: number;
  y: number;
  width: number;
  height: number;
  tabBarHeight: number;
};

export type DropZone = "left" | "right" | "up" | "down";

export type DropRecord = {
  tab?: string | null;
  terminal?: string | null;
  pane?: string | null;
  tabBar?: DropTabBar;
  overlay?: string;
  zone?: DropZone | null;
  released?: DropZone;
  still?: number;
  lastPos?: Point;
};

export type PaneDragRecord = {
  active: boolean;
  pane: string;
  terminal: string | null;
  x: number;
  y: number;
  inTabBar: boolean;
};

export type HeaderAction = {
  kind?: string;
  tab?: string;
  direction?: DropZone;
  terminal?: string | null;
  pane?: string | null;
  dropX?: number;
};

export type SettingsAnchor = { left: number; width: number };

export type ContextSubmenu = { id: string; kind: string };

function parseRecordOrNull<T>(raw: unknown): T | null | undefined {
  if (raw === null) return null;
  if (isRecord(raw)) return raw as T;
  return undefined;
}

function parseNumberOrZero(raw: unknown): number | undefined {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string" && Number.isFinite(Number(raw))) return raw as unknown as number;
  return undefined;
}

function parseSettingsAnchor(raw: unknown): SettingsAnchor | null | undefined {
  if (raw === null) return null;
  if (isRecord(raw) && typeof raw.left === "number" && typeof raw.width === "number") {
    return raw as SettingsAnchor;
  }
  return undefined;
}

function parseStringArray(raw: unknown): string[] | undefined {
  if (Array.isArray(raw) && raw.every((item) => typeof item === "string")) return raw;
  return undefined;
}

export const dropRecordState: SharedState<DropRecord | null> = defineState(
  `${MOD__HEADER_ID}.drop`,
  {
    init: () => null,
    parse: (raw) => parseRecordOrNull<DropRecord>(raw),
  },
);

export const paneDragState: SharedState<PaneDragRecord | null> = defineState(
  `${MOD__HEADER_ID}.pane-drag`,
  {
    init: () => null,
    parse: (raw) => parseRecordOrNull<PaneDragRecord>(raw),
  },
);

export const headerActionState: SharedState<HeaderAction | null> = defineState(
  `${MOD__HEADER_ID}.action`,
  {
    init: () => null,
    parse: (raw) => parseRecordOrNull<HeaderAction>(raw),
  },
);

export const leftSidebarCollapsedState: SharedState<boolean> = defineState(
  "left-sidebar.collapsed",
  {
    init: () => false,
    parse: (raw) => (typeof raw === "boolean" ? raw : undefined),
  },
);

export const leftSidebarOpenPxState: SharedState<number> = defineState("left-sidebar.openPx", {
  init: () => 0,
  parse: parseNumberOrZero,
});

export const rightSidebarOpenPxState: SharedState<number> = defineState("right-sidebar.openPx", {
  init: () => 0,
  parse: parseNumberOrZero,
});

export const panelOpenPxState: SharedState<number> = defineState("panel.openPx", {
  init: () => 0,
  parse: parseNumberOrZero,
});

export const settingsPriorState: SharedState<Flag | null> = defineState(
  "left-sidebar.settingsPrior",
  {
    init: () => null,
    parse: (raw) => parseRecordOrNull<Flag>(raw),
  },
);

export const settingsAnchorState: SharedState<SettingsAnchor | null> = defineState(
  "left-sidebar.settingsAnchor",
  {
    init: () => null,
    parse: parseSettingsAnchor,
  },
);

export const workspacePanelsState: SharedState<string[]> = defineState("workspace.panels", {
  init: () => ["files", "changes"],
  parse: parseStringArray,
});

export const focusModeState: SharedState<string | null> = defineState("t3-focus", {
  init: () => null,
  parse: (raw) => {
    if (typeof raw === "string") return raw;
    if (raw === null) return null;
    return undefined;
  },
});

export const contextSubmenuState: SharedState<ContextSubmenu | null> = defineState(
  `${MOD__CONTEXT_MENU_ID}.submenu`,
  {
    init: () => null,
    parse: (raw) => {
      if (raw === null) return null;
      if (isRecord(raw) && typeof raw.id === "string") return raw as ContextSubmenu;
      return undefined;
    },
  },
);
