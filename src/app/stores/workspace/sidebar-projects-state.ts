import { MOD__SIDEBAR_PROJECTS_ID } from "@/settings/definitions/mod-ids";
import { defineState, sharedStateFor, type SharedState } from "@/app/stores/shared-state";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseRecord<T>(raw: unknown): T | undefined {
  if (isRecord(raw)) return raw as T;
  return undefined;
}

function parseStringArray(raw: unknown): string[] | undefined {
  if (Array.isArray(raw) && raw.every((item) => typeof item === "string")) return raw;
  return undefined;
}

function parseBoolean(raw: unknown): boolean | undefined {
  if (typeof raw === "boolean") return raw;
  return undefined;
}

function parseCount(raw: unknown): number | undefined {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  return undefined;
}

export type ProjectForgetAsk = { repo?: string; at?: number };

export const spacesUnreadState: SharedState<string[]> = defineState("spaces.unread.v1", {
  init: () => [],
  parse: parseStringArray,
});

export const projectForgetState: SharedState<ProjectForgetAsk | null> = defineState(
  `${MOD__SIDEBAR_PROJECTS_ID}.forget`,
  {
    init: () => null,
    parse: (raw) => {
      if (raw === null) return null;
      if (isRecord(raw)) return raw as ProjectForgetAsk;
      return undefined;
    },
  },
);

export const spaceColorsState: SharedState<Record<string, string>> = defineState("space.colors", {
  init: () => ({}),
  parse: (raw) => parseRecord<Record<string, string>>(raw),
});

export const sidebarProjectsActivityState: SharedState<boolean> = defineState(
  "sidebar-projects.activity",
  { init: () => false, parse: parseBoolean },
);

export const sidebarProjectsSectionCollapsedState: SharedState<boolean> = defineState(
  "sidebar-projects.sectionCollapsed",
  { init: () => false, parse: parseBoolean },
);

export const sidebarProjectsCountState: SharedState<number> = defineState(
  "sidebar-projects.count",
  {
    init: () => 0,
    parse: parseCount,
  },
);

export const sidebarProjectsAllCollapsedState: SharedState<boolean> = defineState(
  "sidebar-projects.allCollapsed",
  { init: () => false, parse: parseBoolean },
);

export function footerPanelState(mod: string): SharedState<string | null> {
  return sharedStateFor(`${mod}.open-panel`) as SharedState<string | null>;
}
