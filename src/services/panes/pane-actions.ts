import { run } from "../host-roles/core-routing.js";
import { PANE__COMMAND_ID } from "../../config/definitions/pane-commands.js";

export type SplitDirection = "right" | "down";

export const focusPane = (pane: string): void => {
  run(PANE__COMMAND_ID.focus, { pane });
};

export const splitPane = (pane: string, direction: SplitDirection): void => {
  run(PANE__COMMAND_ID.split, { direction, pane });
};

export function closePaneOrTab(pane: string, tab: string, paneCount: number): void {
  if (paneCount > 1) run(PANE__COMMAND_ID.close, { pane });
  else run(PANE__COMMAND_ID.closeTab, { id: tab });
}
