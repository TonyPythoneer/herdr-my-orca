import { nextCommand } from "herdr";
import {
  STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS,
  STATUS_BAR__GATEWAY_REFRESH_INTERVAL_MS,
} from "../../config/system-settings/status-bar.js";
import { watchUsageFolders } from "../../services/usage/usage-sources.js";
import type { Cx } from "../../services/worktrees/follow-terminal.js";

export type StatusPollingHandlers = {
  refreshGateway(cx: Cx): void;
  refreshUsage(cx: Cx, force?: boolean): void;
  startFollow(cx: Cx): void;
};

export function startStatusPolling(cx: Cx, handlers: StatusPollingHandlers): void {
  handlers.refreshGateway(cx);
  cx.timer.every(STATUS_BAR__GATEWAY_REFRESH_INTERVAL_MS, (tickCx) =>
    handlers.refreshGateway(tickCx),
  );
  handlers.refreshUsage(cx);
  watchUsageFolders(cx, (jobCx) => handlers.refreshUsage(jobCx));
  handlers.startFollow(cx);
  cx.spawn(async (jobCx) => {
    for (;;) {
      if ((await nextCommand()) === "refresh") handlers.refreshUsage(jobCx, true);
    }
  });
  cx.timer.every(STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS, (tickCx) =>
    handlers.refreshUsage(tickCx),
  );
}
