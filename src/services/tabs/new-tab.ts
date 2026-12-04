import { HERDR__COMMAND_ID } from "../../config/definitions/herdr-commands.js";
import { focused, spaces } from "herdr";
import { run } from "../../apis/native/herdr/core-routing.js";

type TabSpace = { id?: string; folder?: string };

export function newTabArgs(
  space: TabSpace | null | undefined,
  cwd?: string | null,
): {
  space?: string;
  folder?: string;
} {
  if (!space?.id) return {};
  const folder = cwd?.trim() || space.folder;
  return { space: space.id, ...(folder ? { folder } : {}) };
}

export function focusedNewTabArgs(fallbackSpace?: TabSpace | null): {
  space?: string;
  folder?: string;
} {
  const focus = focused();
  const allSpaces = spaces();
  const space =
    allSpaces.find((candidate) => candidate.id === focus?.space) ??
    fallbackSpace ??
    allSpaces.find((candidate) => candidate.active);
  return newTabArgs(space, focus?.cwd);
}

export function openNewTabInActiveSpace(): void {
  const target = focusedNewTabArgs();
  const space = spaces().find((item) => item.id === target.space);
  run(HERDR__COMMAND_ID.tabNew, target);

  if (space?.id) run(HERDR__COMMAND_ID.tabMove, { index: (space.tabs?.length ?? 0) + 1 });
}
