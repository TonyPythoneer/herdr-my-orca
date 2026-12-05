import { HERDR__COMMAND_ID } from "../../config/definitions/herdr-commands.js";
import { spaces } from "herdr";
import { run } from "../../apis/native/herdr/core-routing.js";

export function newTabArgs(space: { id?: string; folder?: string } | null | undefined): {
  space?: string;
  folder?: string;
} {
  if (!space?.id) return {};
  return { space: space.id, ...(space.folder ? { folder: space.folder } : {}) };
}

export function openNewTabInActiveSpace(): void {
  const space = spaces().find((item) => item.active);
  run(HERDR__COMMAND_ID.tabNew, newTabArgs(space));

  if (space?.id) run(HERDR__COMMAND_ID.tabMove, { index: (space.tabs?.length ?? 0) + 1 });
}
