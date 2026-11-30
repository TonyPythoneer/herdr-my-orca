import { HERDR__COMMAND_ID } from "../../config/definitions/herdr-commands.js";

export type PanelRestoreCommand = [name: string, args: Record<string, unknown>];

export type PanelRestorePlan = {
  pendingWant: string | null | undefined;
  commands: PanelRestoreCommand[];
};

export type PanelRestoreInput = {
  stored: string | null | undefined;
  known: boolean;
  enabled: readonly (string | null)[];
  current: string | null;
  hidden: boolean;
  bodyId: string;
  panelId: string;
};

export function storedPanels(): Record<string, string | null> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem("panels") ?? "{}");
    return stored && typeof stored === "object" ? (stored as Record<string, string | null>) : {};
  } catch {
    return {};
  }
}

export function planPanelRestore(input: PanelRestoreInput): PanelRestorePlan {
  const { stored, known, enabled, current, hidden, bodyId, panelId } = input;
  const remembered = stored ?? null;
  const want = enabled.includes(remembered) ? remembered : null;
  const commands: PanelRestoreCommand[] = [];
  if (want) {
    if (want !== current)
      commands.push([HERDR__COMMAND_ID.layoutSelect, { stack: bodyId, child: want }]);
    if (hidden) commands.push([HERDR__COMMAND_ID.layoutShow, { id: panelId }]);
    return { pendingWant: want !== current || hidden ? want : undefined, commands };
  }
  if (known && stored === null && !hidden) {
    commands.push([HERDR__COMMAND_ID.layoutHide, { id: panelId }]);
    return { pendingWant: null, commands };
  }
  return { pendingWant: undefined, commands };
}
