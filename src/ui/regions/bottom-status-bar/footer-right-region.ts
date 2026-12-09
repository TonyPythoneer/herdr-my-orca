import { run } from "@/apis/native/herdr/core-routing";
import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import { LAYOUT__FOOTER_RIGHT_REGION_ID } from "@/config/definitions/layout-ids";
import { BOTTOM_BAR__RIGHT_REGION } from "@/config/layouts/bottom-bar-regions";

const widths = new Map(BOTTOM_BAR__RIGHT_REGION.map((slot) => [slot.id, slot.px]));

let sent: number | undefined;

function isRightSlot(slotId: string): boolean {
  return BOTTOM_BAR__RIGHT_REGION.some((slot) => slot.id === slotId);
}

export function recordRightSlotWidth(slotId: string, px: number): void {
  if (!isRightSlot(slotId)) return;
  widths.set(slotId, px);
}

export function syncRightRegion(hidden: (slotId: string) => boolean): void {
  let total = 0;
  for (const slot of BOTTOM_BAR__RIGHT_REGION)
    if (!hidden(slot.id)) total += widths.get(slot.id) ?? slot.px;
  const px = Math.max(1, Math.ceil(total));
  if (px === sent) return;
  sent = px;
  run(HERDR__COMMAND_ID.layoutResize, { id: LAYOUT__FOOTER_RIGHT_REGION_ID, px });
}
