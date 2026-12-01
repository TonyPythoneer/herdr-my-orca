import { STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS, STATUS_BAR__GATEWAY_REFRESH_INTERVAL_MS } from "./status-bar-settings.js";
import { watchUsageFolders } from "./usage-sources.js";
import { nextCommand } from "herdr";

                                                      
function startStatusPolling(cx, handlers) {
	handlers.refreshGateway(cx);
	cx.timer.every(STATUS_BAR__GATEWAY_REFRESH_INTERVAL_MS, (tickCx) => handlers.refreshGateway(tickCx));
	handlers.refreshUsage(cx);
	watchUsageFolders(cx, (jobCx) => handlers.refreshUsage(jobCx));
	handlers.startFollow(cx);
	cx.spawn(async (jobCx) => {
		for (;;) if (await nextCommand() === "refresh") handlers.refreshUsage(jobCx, true);
	});
	cx.timer.every(STATUS_BAR__FALLBACK_REFRESH_INTERVAL_MS, (tickCx) => handlers.refreshUsage(tickCx));
}

export { startStatusPolling };
