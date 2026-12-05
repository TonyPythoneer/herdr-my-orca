import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import { run } from "../../../apis/native/herdr/core-routing.js";

export function hideFooterSegment(slotId: string): void {
  run(HERDR__COMMAND_ID.layoutHide, { id: slotId });
}

export function showFooterSegment(slotId: string): void {
  run(HERDR__COMMAND_ID.layoutShow, { id: slotId });
}

export function resizeFooterSegment(slotId: string, width: number): void {
  if (!Number.isFinite(width) || width < 0) return;
  run(HERDR__COMMAND_ID.layoutResize, { id: slotId, px: width });
}
