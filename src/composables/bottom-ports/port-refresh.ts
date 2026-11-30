import { nextCommand } from "herdr";
import type { AsyncContext, Task } from "gpui-kit";
import { PORTS__SCAN_INTERVAL_MS } from "../../config/system-settings/ports.js";

export type PortRefreshHandlers = {
  refresh(cx: AsyncContext): void;
  openPanel(): void;
};

export function startPortRefresh(cx: AsyncContext, handlers: PortRefreshHandlers): Task {
  const timer = cx.timer.every(PORTS__SCAN_INTERVAL_MS, (tickCx) => handlers.refresh(tickCx));
  cx.spawn(async (jobCx) => {
    for (;;) {
      const command = await nextCommand();
      if (command === "open") handlers.openPanel();
      else if (command === "refresh") handlers.refresh(jobCx);
    }
  });
  return timer;
}
