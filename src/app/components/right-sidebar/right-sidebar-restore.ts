import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import { layoutChildForView } from "@/app/components/right-sidebar/right-sidebar-tool-views";

export type RightSidebarRestoreCommand = [name: string, args: Record<string, unknown>];

export type RightSidebarRestorePlan = {
  pendingWant: string | null | undefined;
  commands: RightSidebarRestoreCommand[];
};

export type RightSidebarRestoreInput = {
  stored: string | null | undefined;
  known: boolean;
  enabled: readonly (string | null)[];
  current: string | null;
  hidden: boolean;
  bodyId: string;
  rightSidebarId: string;
};

export function storedRightSidebarTools(): Record<string, string | null> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem("panels") ?? "{}");
    return stored && typeof stored === "object" ? (stored as Record<string, string | null>) : {};
  } catch {
    return {};
  }
}

export function planRightSidebarRestore(input: RightSidebarRestoreInput): RightSidebarRestorePlan {
  const { stored, known, enabled, current, hidden, bodyId, rightSidebarId } = input;
  const remembered = stored ?? null;
  const want = enabled.includes(remembered) ? remembered : null;
  const child = want ? layoutChildForView(want) : null;
  const commands: RightSidebarRestoreCommand[] = [];
  if (child) {
    if (want !== current) commands.push([HERDR__COMMAND_ID.layoutSelect, { stack: bodyId, child }]);
    if (hidden) commands.push([HERDR__COMMAND_ID.layoutShow, { id: rightSidebarId }]);
    return { pendingWant: want !== current || hidden ? want : undefined, commands };
  }
  if (known && stored === null && !hidden) {
    commands.push([HERDR__COMMAND_ID.layoutHide, { id: rightSidebarId }]);
    return { pendingWant: null, commands };
  }
  return { pendingWant: undefined, commands };
}
