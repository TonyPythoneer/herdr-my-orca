import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import { run } from "@/apis/native/herdr/core-routing";
import { find, layoutTree } from "@/ui/regions/header/header-layout";
import { syncRightRegion } from "@/ui/regions/bottom-status-bar/footer-right-region";

export function hideFooterSegment(slotId: string): void {
  run(HERDR__COMMAND_ID.layoutHide, { id: slotId });
  syncRightRegion((id) => (id === slotId ? true : find(layoutTree(), id)?.hidden === true));
}

export function showFooterSegment(slotId: string): void {
  run(HERDR__COMMAND_ID.layoutShow, { id: slotId });
  syncRightRegion((id) => (id === slotId ? false : find(layoutTree(), id)?.hidden === true));
}

export function resizeFooterSegment(slotId: string, width: number): void {
  if (!Number.isFinite(width) || width < 0) return;
  run(HERDR__COMMAND_ID.layoutResize, { id: slotId, px: width });
}
