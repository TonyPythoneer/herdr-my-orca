import { nextCommand } from "../../../apis/native/herdr/core-routing.js";
import type { AsyncContext } from "gpui-kit";
import { PORTS__SCAN_INTERVAL_MS } from "../../../config/system-settings/ports.js";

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
