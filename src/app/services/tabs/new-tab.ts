import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import { spaces } from "herdr";
import { run } from "@/app/apis/native/herdr/core-routing";

type TabSpace = { id?: string; folder?: string | null };
type NewTabTarget = { space?: string; folder?: string };

export function newTabArgs(space: TabSpace | null | undefined): NewTabTarget {
  if (!space?.id) return {};
  return { space: space.id, ...(space.folder ? { folder: space.folder } : {}) };
}

export function activeNewTabArgs(fallbackSpace?: TabSpace | null): NewTabTarget {
  const allSpaces = spaces();
  const fallback = fallbackSpace?.id
    ? (allSpaces.find((candidate) => candidate.id === fallbackSpace.id) ?? fallbackSpace)
    : null;
  const space = fallback ?? allSpaces.find((candidate) => candidate.active);
  return newTabArgs(space);
}

export function openTabLast(args: NewTabTarget & { argv?: string[] }): void {
  const space = spaces().find((item) => item.id === args.space);
  run(HERDR__COMMAND_ID.tabNew, args);

  if (space?.id) run(HERDR__COMMAND_ID.tabMove, { index: (space.tabs?.length ?? 0) + 1 });
}

export function openNewTabInActiveSpace(): void {
  openTabLast(activeNewTabArgs());
}
