import { HERDR__COMMAND_ID } from "../../config/definitions/herdr-commands.js";
import {
  LAYOUT__RIGHT_SIDEBAR_AGENT_SESSIONS_ID,
  LAYOUT__RIGHT_SIDEBAR_ATTACHED_WORKTREES_ID,
  LAYOUT__RIGHT_SIDEBAR_CHECKS_ID,
  LAYOUT__RIGHT_SIDEBAR_CONTENT_ID,
  LAYOUT__RIGHT_SIDEBAR_EXPLORER_ID,
  LAYOUT__RIGHT_SIDEBAR_ID,
  LAYOUT__RIGHT_SIDEBAR_PORTS_ID,
  LAYOUT__RIGHT_SIDEBAR_PR_CHECKS_ID,
  LAYOUT__RIGHT_SIDEBAR_SOURCE_CONTROL_ID,
} from "../../config/definitions/layout-ids.js";
import { MOD__ORCA_FILES_ID } from "../../config/definitions/mod-ids.js";

type ViewTarget = { mod?: string };
type ViewCommand = { name: string; args?: Record<string, string> };

const LAYOUT_CHILD_BY_VIEW: Record<string, string> = {
  files: LAYOUT__RIGHT_SIDEBAR_EXPLORER_ID,
  agents: LAYOUT__RIGHT_SIDEBAR_AGENT_SESSIONS_ID,
  workspaces: LAYOUT__RIGHT_SIDEBAR_ATTACHED_WORKTREES_ID,
  "pr-checks-tab": LAYOUT__RIGHT_SIDEBAR_PR_CHECKS_ID,
  changes: LAYOUT__RIGHT_SIDEBAR_SOURCE_CONTROL_ID,
  checks: LAYOUT__RIGHT_SIDEBAR_CHECKS_ID,
  ports: LAYOUT__RIGHT_SIDEBAR_PORTS_ID,
};

export const VIEW_REVEALS: Record<string, ViewTarget> = {
  files: {},
  search: { mod: `${MOD__ORCA_FILES_ID}.search` },
  changes: {},
  ports: {},
};

export function layoutChildForView(view: string): string | null {
  if (view === "search") return LAYOUT_CHILD_BY_VIEW.files;
  return LAYOUT_CHILD_BY_VIEW[view] ?? null;
}

export function viewForLayoutChild(child: string | null | undefined): string | null {
  if (!child) return null;
  return (
    Object.entries(LAYOUT_CHILD_BY_VIEW).find(([, layoutId]) => layoutId === child)?.[0] ?? null
  );
}

export function viewCommands(view: string): ViewCommand[] | null {
  const target = VIEW_REVEALS[view];
  const child = layoutChildForView(view);
  if (!target || !child) return null;
  const commands: ViewCommand[] = [
    { name: HERDR__COMMAND_ID.layoutShow, args: { id: LAYOUT__RIGHT_SIDEBAR_ID } },
    {
      name: HERDR__COMMAND_ID.layoutSelect,
      args: { stack: LAYOUT__RIGHT_SIDEBAR_CONTENT_ID, child },
    },
  ];
  if (target.mod) commands.push({ name: target.mod });
  return commands;
}
