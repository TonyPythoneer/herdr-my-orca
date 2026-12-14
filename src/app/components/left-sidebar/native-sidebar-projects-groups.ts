import { run } from "@/app/apis/native/herdr/core-routing";
import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import {
  LAYOUT__MAIN_CONTENT_ID,
  LAYOUT__TERMINAL_PAGE_ID,
} from "@/settings/definitions/layout-ids";
import type { GitInfo, Workspace } from "@/app/services/worktrees/worktree-plan";

export function newSpaceIn(w: Workspace, g: GitInfo | null | undefined): void {
  run(HERDR__COMMAND_ID.spaceNew, { folder: g?.top ?? w.folder, machine: w.machine ?? "" });
  run(HERDR__COMMAND_ID.layoutSelect, {
    stack: LAYOUT__MAIN_CONTENT_ID,
    child: LAYOUT__TERMINAL_PAGE_ID,
  });
}
