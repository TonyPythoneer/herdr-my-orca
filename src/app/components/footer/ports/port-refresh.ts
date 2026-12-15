import { nextCommand } from "@/app/apis/native/herdr/core-routing";
import type { AsyncContext } from "gpui-kit";
import { PORTS__SCAN_INTERVAL_MS } from "@/settings/system-settings/ports";

export type PortRefreshHandlers = {
  refresh(cx: AsyncContext): void;
  openPanel(): void;
};

export function startPortRefresh(cx: AsyncContext, handlers: PortRefreshHandlers): () => void {
  let active = true;
  const timer = cx.timer.every(PORTS__SCAN_INTERVAL_MS, (tickCx) => {
    if (active) handlers.refresh(tickCx);
  });
  cx.spawn(async (jobCx) => {
    while (active) {
      const command = await nextCommand();
      if (!active) return;
      if (command === "open") handlers.openPanel();
      else if (command === "refresh") handlers.refresh(jobCx);
    }
  });
  return () => {
    active = false;
    timer.cancel();
  };
}
