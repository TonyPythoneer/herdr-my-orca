import { HERDR__COMMAND_ID } from "../../config/definitions/herdr-commands.js";
import {
  LAYOUT__RIGHT_SIDEBAR_BODY_ID,
  LAYOUT__RIGHT_SIDEBAR_ID,
} from "../../config/definitions/layout-ids.js";

type ViewTarget = { child: string; mod?: string };
type ViewCommand = { name: string; args?: Record<string, string> };

export const VIEW_REVEALS: Record<string, ViewTarget> = {
  files: { child: "files" },
  search: { child: "files", mod: "orca-files.search" },
  changes: { child: "changes" },
  ports: { child: "ports" },
};

export function viewCommands(view: string): ViewCommand[] | null {
  const target = VIEW_REVEALS[view];
  if (!target) return null;
  const commands: ViewCommand[] = [
    { name: HERDR__COMMAND_ID.layoutShow, args: { id: LAYOUT__RIGHT_SIDEBAR_ID } },
    {
      name: HERDR__COMMAND_ID.layoutSelect,
      args: { stack: LAYOUT__RIGHT_SIDEBAR_BODY_ID, child: target.child },
    },
  ];
  if (target.mod) commands.push({ name: target.mod });
  return commands;
}
