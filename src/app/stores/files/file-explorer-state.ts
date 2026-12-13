import type { DeleteTarget } from "@/app/apis/system/files/delete-target";
import { MOD__FILES_ID } from "@/settings/definitions/mod-ids";
import { defineState, type SharedState } from "@/app/stores/shared-state";

export type FileFilter = { dotfiles: boolean; ignored: boolean };
export type FileFilterMap = Record<string, Partial<FileFilter>>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseFileFilterMap(raw: unknown): FileFilterMap | undefined {
  if (!isRecord(raw)) return undefined;
  const valid = Object.values(raw).every(
    (filter) =>
      isRecord(filter) &&
      (filter.dotfiles === undefined || typeof filter.dotfiles === "boolean") &&
      (filter.ignored === undefined || typeof filter.ignored === "boolean"),
  );
  return valid ? (raw as FileFilterMap) : undefined;
}

export const fileFiltersState: SharedState<FileFilterMap> = defineState(
  `${MOD__FILES_ID}.filters`,
  {
    init: () => ({}),
    parse: parseFileFilterMap,
  },
);

export const fileViewFileState: SharedState<string | null> = defineState(
  `${MOD__FILES_ID}.viewFile`,
  {
    init: () => null,
    parse: (raw) => {
      if (typeof raw === "string") return raw;
      if (raw === null) return null;
      return undefined;
    },
  },
);

export const fileOpenInState: SharedState<string | null> = defineState(`${MOD__FILES_ID}.openIn`, {
  init: () => null,
  parse: (raw) => {
    if (typeof raw === "string") return raw;
    if (raw === null) return null;
    return undefined;
  },
});

function parseDeleteTarget(raw: unknown): DeleteTarget | null | undefined {
  if (raw === null) return null;
  if (
    isRecord(raw) &&
    typeof raw.cwd === "string" &&
    "space" in raw &&
    typeof raw.path === "string" &&
    (raw.on === undefined || raw.on === null || typeof raw.on === "string")
  ) {
    return raw as DeleteTarget;
  }
  return undefined;
}

const deleteTargetStates = new Map<string, SharedState<DeleteTarget | null>>();

export function fileDeleteTargetState(token: string): SharedState<DeleteTarget | null> {
  const key = `${MOD__FILES_ID}.target.${token}`;
  const existing = deleteTargetStates.get(key);
  if (existing) return existing;
  const state = defineState(key, {
    init: () => null,
    parse: parseDeleteTarget,
  });
  deleteTargetStates.set(key, state);
  return state;
}
